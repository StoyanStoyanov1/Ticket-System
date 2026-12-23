import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Address } from '../../locations/entities/address.entity.js';
import { CreateEventDto } from '../dto/create-event.dto.js';
import { Event } from '../entities/event.entity.js';
import { ensureValidDetails } from './event-rules.js';

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(Event) private readonly events: Repository<Event>,
  ) {}

  create(dto: CreateEventDto, organizerId: string) {
    return this.events.manager.transaction(async (manager) => {
      await ensureValidDetails(manager, dto);
      const address = await manager.save(manager.create(Address, dto.address));
      const event = await manager.save(
        manager.create(Event, {
          organizerId,
          categoryId: dto.categoryId,
          addressId: address.id,
          title: dto.title,
          description: dto.description,
          startsAt: new Date(dto.startsAt),
          ticketTypes: dto.ticketTypes.map(({ name, price, quantity }) => ({
            name,
            price: price.toFixed(2),
            initialQuantity: quantity,
          })),
        }),
      );
      return manager.findOneOrFail(Event, {
        where: { id: event.id },
        relations: { address: true, ticketTypes: true },
      });
    });
  }
}
