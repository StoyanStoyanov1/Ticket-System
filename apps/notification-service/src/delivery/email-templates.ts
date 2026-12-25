import { TOPICS, type MessageData, type ReviewDecision } from '@app/contracts';

type Template<T extends keyof MessageData> = (data: MessageData[T]) => {
  subject: string;
  body: string;
};

const date = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Europe/Sofia',
});

const tickets = ({
  quantity,
  ticketName,
  unitPrice,
  startsAt,
}: MessageData[typeof TOPICS.ticketBooked]) =>
  [
    `Tickets: ${quantity} x ${ticketName}`,
    `Total: €${(quantity * Number(unitPrice)).toFixed(2)}`,
    `Starts: ${date.format(new Date(startsAt))}`,
  ].join('\n');

const verdict = (decision: ReviewDecision) =>
  decision === 'APPROVED' ? 'approved' : 'rejected';

const reasonLine = (reason: string | null) =>
  reason ? `\nReason: ${reason}` : '';

const templates: {
  [TOPICS.ticketBooked]: Template<typeof TOPICS.ticketBooked>;
  [TOPICS.ticketCancelled]: Template<typeof TOPICS.ticketCancelled>;
  [TOPICS.eventCreated]: Template<typeof TOPICS.eventCreated>;
  [TOPICS.eventReviewed]: Template<typeof TOPICS.eventReviewed>;
  [TOPICS.organizerRequestReviewed]: Template<
    typeof TOPICS.organizerRequestReviewed
  >;
} = {
  [TOPICS.ticketBooked]: (data) => ({
    subject: `Your booking for ${data.eventTitle} is confirmed`,
    body: `Your booking is confirmed.\n\n${tickets(data)}`,
  }),
  [TOPICS.ticketCancelled]: (data) => ({
    subject: `Your booking for ${data.eventTitle} is cancelled`,
    body: `Your booking has been cancelled.${reasonLine(data.reason)}\n\n${tickets(data)}`,
  }),
  [TOPICS.eventCreated]: ({ title, startsAt }) => ({
    subject: `New event: ${title}`,
    body: `There is a new event in a category you follow.\n\n${title}\nStarts: ${date.format(new Date(startsAt))}`,
  }),
  [TOPICS.eventReviewed]: ({ title, decision, reason }) => ({
    subject: `Your event ${title} was ${verdict(decision)}`,
    body: `Your event "${title}" was ${verdict(decision)}.${reasonLine(reason)}`,
  }),
  [TOPICS.organizerRequestReviewed]: ({ decision, reason }) => ({
    subject: `Your organizer request was ${verdict(decision)}`,
    body: `Your organizer request was ${verdict(decision)}.${reasonLine(reason)}`,
  }),
};

export function renderEmail(type: string, data: object, name: string) {
  if (!(type in templates)) {
    throw new Error(`There is no email template for ${type}`);
  }
  const template = templates[type as keyof typeof templates] as (
    data: object,
  ) => { subject: string; body: string };
  const { subject, body } = template(data);
  return { subject, text: `Hi ${name},\n\n${body}\n` };
}
