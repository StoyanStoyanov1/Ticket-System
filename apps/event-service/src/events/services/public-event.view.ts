import type { Event } from '../entities/event.entity.js';

export function toPublicEvent(event: Event) {
  const { address, category } = event;
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    startsAt: event.startsAt,
    category: { id: category.id, name: category.name, slug: category.slug },
    address: {
      street: address.street,
      venueName: address.venueName,
      city: { id: address.city.id, name: address.city.name },
      country: {
        id: address.city.country.id,
        name: address.city.country.name,
      },
    },
    ticketTypes: event.ticketTypes
      .map(({ id, name, price }) => ({ id, name, price }))
      .sort((a, b) => Number(a.price) - Number(b.price)),
  };
}
