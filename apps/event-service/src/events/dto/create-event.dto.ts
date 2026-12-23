import { EventDetailsDto } from './event-details.dto.js';
import { IsTicketTypeList } from './is-ticket-type-list.decorator.js';
import { CreateTicketTypeDto } from './ticket-type.dto.js';

export class CreateEventDto extends EventDetailsDto {
  @IsTicketTypeList(CreateTicketTypeDto)
  ticketTypes: CreateTicketTypeDto[];
}
