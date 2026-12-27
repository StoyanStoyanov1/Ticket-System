import { randomUUID } from 'node:crypto';

const url = (port) => `http://localhost:${port}`;
const USER_URL = url(process.env.USER_PORT ?? 3001);
const EVENT_URL = url(process.env.EVENT_PORT ?? 3002);
const BOOKING_URL = url(process.env.BOOKING_PORT ?? 3003);
const NOTIFICATION_URL = url(process.env.NOTIFICATION_PORT ?? 3004);
const MAILPIT_URL = process.env.MAILPIT_URL ?? url(8025);
const PASSWORD = 'Smoke1234!';
const TIMEOUT_MS = 60_000;

async function call(method, target, { body, token, headers, status } = {}) {
  const response = await fetch(target, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: body && JSON.stringify(body),
  }).catch(() => {
    throw new Error(`Cannot reach ${target}. Is everything running?`);
  });
  const text = await response.text();
  if (status ? response.status !== status : !response.ok) {
    throw new Error(`${method} ${target} -> ${response.status} ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

const get = (target, options) => call('GET', target, options);
const post = (target, body, token, options) =>
  call('POST', target, { body, token, ...options });

function check(condition, message) {
  if (!condition) {
    throw new Error(`Check failed: ${message}`);
  }
}

const step = (message) => console.log(`ok  ${message}`);

async function eventually(message, probe) {
  const deadline = Date.now() + TIMEOUT_MS;
  for (;;) {
    const result = await probe().catch(() => undefined);
    if (result) {
      return result;
    }
    if (Date.now() > deadline) {
      throw new Error(`Timed out waiting for ${message}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

const register = (email, name) =>
  post(`${USER_URL}/auth/register`, { email, password: PASSWORD, name });
const login = async (email, password = PASSWORD) =>
  (await post(`${USER_URL}/auth/login`, { email, password })).accessToken;

const expectEmails = (email, subjects) =>
  eventually(`${subjects.length} emails to ${email}`, async () => {
    const query = encodeURIComponent(`to:${email}`);
    const { messages } = await get(
      `${MAILPIT_URL}/api/v1/search?query=${query}`,
    );
    const received = messages.map(({ Subject }) => Subject);
    return subjects.every((subject) => received.includes(subject));
  });

async function main() {
  for (const service of [
    USER_URL,
    EVENT_URL,
    BOOKING_URL,
    NOTIFICATION_URL,
  ]) {
    const health = await get(`${service}/health`);
    check(health.status === 'ok', `${service} is ${health.status}`);
  }
  step('all services are healthy');

  const suffix = Array.from({ length: 6 }, () =>
    String.fromCharCode(97 + Math.floor(Math.random() * 26)),
  ).join('');
  const admin = await login(
    process.env.ADMIN_EMAIL,
    process.env.ADMIN_PASSWORD,
  );

  const fanEmail = `fan-${suffix}@example.com`;
  await register(fanEmail, 'Smoke Fan');
  const fan = await login(fanEmail);
  const { id: fanId } = await get(`${USER_URL}/users/me`, { token: fan });

  const organizerEmail = `organizer-${suffix}@example.com`;
  await register(organizerEmail, 'Smoke Organizer');
  const request = await post(
    `${USER_URL}/organizer-requests`,
    {
      organizationName: 'Smoke Org',
      eik: '831650349',
      phone: '+359888123456',
      description: 'Organizer created by the smoke test',
    },
    await login(organizerEmail),
  );
  await post(
    `${USER_URL}/admin/organizer-requests/${request.id}/approve`,
    {},
    admin,
  );
  const organizer = await login(organizerEmail);
  step('users are registered and the organizer is approved');

  const country = await post(
    `${EVENT_URL}/admin/countries`,
    { name: `Smoke ${suffix}` },
    admin,
  );
  const city = await post(
    `${EVENT_URL}/cities`,
    { countryId: country.id, name: 'Smoke City' },
    admin,
  );
  const music = await post(
    `${EVENT_URL}/admin/categories`,
    { name: `Music ${suffix}`, slug: `music-${suffix}` },
    admin,
  );
  const rock = await post(
    `${EVENT_URL}/admin/categories`,
    { name: `Rock ${suffix}`, slug: `rock-${suffix}`, parentId: music.id },
    admin,
  );
  await call(
    'PUT',
    `${NOTIFICATION_URL}/notifications/favorite-categories/${music.id}`,
    { token: fan },
  );
  step('the fan follows the parent category');

  const title = `Rock Night ${suffix}`;
  const event = await post(
    `${EVENT_URL}/events`,
    {
      title,
      description: 'Event created by the smoke test',
      startsAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      categoryId: rock.id,
      address: { cityId: city.id, street: 'Smoke 1', venueName: 'Hall' },
      ticketTypes: [{ name: 'Normal', price: 30, quantity: 10 }],
    },
    organizer,
  );
  await post(`${EVENT_URL}/admin/events/${event.id}/approve`, {}, admin);
  step('the event is approved');

  const availability = async () => {
    const { ticketTypes } = await get(
      `${BOOKING_URL}/inventory/events/${event.id}`,
    );
    return ticketTypes[0];
  };
  const ticket = await eventually('the tickets to reach Booking', availability);
  check(ticket.available === 10, 'all 10 tickets are available');

  const order = { ticketTypeId: ticket.id, quantity: 2 };
  const options = { headers: { 'Idempotency-Key': randomUUID() } };
  const booking = await post(`${BOOKING_URL}/bookings`, order, fan, options);
  const repeated = await post(`${BOOKING_URL}/bookings`, order, fan, options);
  check(booking.id === repeated.id, 'a repeated request books only once');
  check((await availability()).available === 8, '8 tickets are left');
  step('2 tickets are booked once');

  await post(
    `${BOOKING_URL}/bookings`,
    { ticketTypeId: ticket.id, quantity: 9 },
    fan,
    { headers: { 'Idempotency-Key': randomUUID() }, status: 409 },
  );
  step('overselling is refused');

  await expectEmails(fanEmail, [
    `New event: ${title}`,
    `Your booking for ${title} is confirmed`,
  ]);
  await call('DELETE', `${BOOKING_URL}/bookings/${booking.id}`, { token: fan });
  check((await availability()).available === 10, 'the tickets are returned');
  step('the booking is cancelled and the tickets are returned');

  await expectEmails(fanEmail, [`Your booking for ${title} is cancelled`]);
  await expectEmails(organizerEmail, [
    'Your organizer request was approved',
    `Your event ${title} was approved`,
  ]);
  step('all emails arrived');

  const sent = await eventually('the notification history', async () => {
    const { items } = await get(`${NOTIFICATION_URL}/notifications/${fanId}`, {
      token: fan,
    });
    return items.length === 3 && items.every(({ status }) => status === 'SENT')
      ? items
      : undefined;
  });
  step(`the history shows ${sent.length} sent notifications`);

  console.log('\nSmoke test passed');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
