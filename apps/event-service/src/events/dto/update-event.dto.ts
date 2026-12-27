import { IsInt, Min } from 'class-validator';
import { EventDetailsDto } from './event-details.dto.js';
import { IsTicketTypeList } from './is-ticket-type-list.decorator.js';
import { UpdateTicketTypeDto } from './ticket-type.dto.js';

export class UpdateEventDto extends EventDetailsDto {
  @IsTicketTypeList(UpdateTicketTypeDto)
  ticketTypes: UpdateTicketTypeDto[];

  @IsInt()
  @Min(1)
  version: number;
}
