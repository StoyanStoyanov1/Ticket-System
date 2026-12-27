import { describe, expect, it } from 'vitest';
import { renderEmail } from '../../../src/delivery/email-templates.js';

describe('renderEmail', () => {
  const booking = {
    eventTitle: 'Concert',
    startsAt: '2030-07-10T17:00:00Z',
    ticketName: 'VIP',
    quantity: 2,
    unitPrice: '80.00',
  };

  it('describes a confirmed booking', () => {
    const { subject, text } = renderEmail('ticket-booked', booking, 'Ivan');

    expect(subject).toBe('Your booking for Concert is confirmed');
    expect(text).toContain('Hi Ivan,');
    expect(text).toContain('Tickets: 2 x VIP');
    expect(text).toContain('Total: €160.00');
    expect(text).toContain('10 July 2030');
    expect(text).toContain('20:00');
  });

  it('explains why a booking is cancelled', () => {
    const { subject, text } = renderEmail(
      'ticket-cancelled',
      { ...booking, reason: 'Rain' },
      'Ivan',
    );

    expect(subject).toBe('Your booking for Concert is cancelled');
    expect(text).toContain('Reason: Rain');
  });

  it.each([
    ['APPROVED', null, 'approved'],
    ['REJECTED', 'No EIK', 'rejected'],
  ])('reports an %s review', (decision, reason, verdict) => {
    const event = renderEmail(
      'event-reviewed',
      { title: 'Show', decision, reason },
      'Ivan',
    );
    const request = renderEmail(
      'organizer-request-reviewed',
      { decision, reason },
      'Ivan',
    );

    expect(event.subject).toBe(`Your event Show was ${verdict}`);
    expect(request.subject).toBe(`Your organizer request was ${verdict}`);
    expect(event.text.includes('Reason:')).toBe(Boolean(reason));
    expect(request.text.includes('Reason:')).toBe(Boolean(reason));
  });

  it('rejects an unknown type', () => {
    expect(() => renderEmail('unknown', {}, 'Ivan')).toThrow(
      'There is no email template for unknown',
    );
  });

  it('announces a new event', () => {
    const email = renderEmail(
      'event-created',
      { title: 'Show', startsAt: '2030-07-10T17:00:00Z' },
      'Ivan',
    );

    expect(email.subject).toBe('New event: Show');
    expect(email.text).toContain('a category you follow');
    expect(email.text).toContain('10 July 2030');
  });
});
