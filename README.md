# Event Ticket System

A backend for selling event tickets, written with NestJS as four services in one monorepo.

Organizers publish events, an admin reviews them, and users book tickets and get emails about their bookings and about new events in the categories they follow. There is no frontend and no payment step.

I built it to work through the problems that show up once an application is split into services: not overselling tickets, not losing messages, handling the same message twice and keeping the data of each service separate.

## Services

```mermaid
flowchart TB
  client([Client]) --> nginx[nginx<br/>routing and rate limiting]

  nginx --> user[User Service<br/>:3001]
  nginx --> event[Event Service<br/>:3002]
  nginx --> booking[Booking Service<br/>:3003]
  nginx --> notification[Notification Service<br/>:3004]

  user --- userdb[(user_db)]
  event --- eventdb[(event_db)]
  event --- redis[(Redis)]
  booking --- bookingdb[(booking_db)]
  notification --- notificationdb[(notification_db)]

  user --> kafka{{Kafka}}
  event --> kafka
  booking --> kafka
  kafka --> booking
  kafka --> notification

  notification -- SMTP --> mailpit[Mailpit]
```

| Service | Port | What it does |
| --- | --- | --- |
| User | 3001 | Registration, login, tokens, roles, organizer requests |
| Event | 3002 | Events, categories, locations, admin review, public search |
| Booking | 3003 | Available tickets, bookings, cancellations |
| Notification | 3004 | Emails, notification history, preferences |

Each service has its own PostgreSQL database and never reads another one. The services do not call each other over HTTP. What one of them needs to know about another arrives as a Kafka message.

Stack: NestJS, TypeScript, PostgreSQL with TypeORM, Kafka, Redis, nginx, Prometheus, Grafana, Vitest, Docker Compose.

## How the harder parts work

### Booking the last ticket

The number of available tickets is checked and decreased by a single `UPDATE` statement. PostgreSQL locks the row, so of two requests for the last ticket one succeeds and the other one is refused. A booking can have at most 10 tickets.

`POST /bookings` requires an `Idempotency-Key` header. A client that repeats a request after a timeout does not end up with two bookings.

### Publishing messages

A service does not send to Kafka while it handles a request. It writes the message to an `outbox_messages` table in the same transaction as the data, and a relay publishes it afterwards. If Kafka is down, the message waits in the table.

The relay can publish a message more than once, so every consumer is written to give the same result the second time.

### Failures

A message that cannot be processed is retried and, after three attempts, moved to `<topic>.dlq`. An unreachable database is treated differently: the consumer waits and keeps retrying the same message, because there is nothing wrong with the message itself.

### Authentication

Access tokens are signed with RS256. Only the User Service has the private key, the others can verify a token but cannot issue one. Refresh tokens are replaced on every use and passwords are hashed with Argon2id.

### Caching

The Event Service keeps event details and search results in Redis and invalidates them when an event changes.

### Code structure

The Booking Service is split into `domain`, `application`, `infrastructure` and `api`, since the business rules that matter most live there. The other services use plain controllers and services. Code shared by the services is in `libs`.

## Running it

You need Docker and Node.js 24.

```bash
cp .env.example .env
node scripts/generate-jwt-keys.mjs
```

Open `.env` and set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `GRAFANA_ADMIN_PASSWORD`. The admin password needs 8 to 64 characters with a lowercase letter, an uppercase letter, a digit and a special character.

```bash
docker compose --profile app up -d --build --wait
```

| Address | What is there |
| --- | --- |
| http://localhost:8088 | The API, through nginx (`GATEWAY_PORT` changes the port) |
| http://localhost:8025 | Mailpit, which catches all outgoing email |
| http://localhost:3005 | Grafana |
| http://localhost:9096 | Prometheus |
| http://localhost:9095 | Alertmanager |

### Development

Start the infrastructure in Docker and each service in its own terminal:

```bash
docker compose up -d --wait
npm install
npm run start:dev user-service
npm run start:dev event-service
npm run start:dev booking-service
npm run start:dev notification-service
```

Do not run the same services in Docker at the same time. They would use the same ports and Kafka consumer groups.

## Tests

```bash
npm test
npm run test:e2e
npm run smoke
```

`npm test` runs the unit tests. `npm run test:e2e` tests each service over HTTP and needs PostgreSQL and Redis running. `npm run smoke` goes through a full scenario against the running services with real Kafka, from registering an organizer to the cancellation email. It leaves demo data behind.

The tests are in the `test` folder of each app and library.

## API

All requests go through the gateway. Protected requests need `Authorization: Bearer <accessToken>`. An access token lives 15 minutes and a refresh token 7 days.

### User Service

| Method and path | Who | What |
| --- | --- | --- |
| `POST /auth/register` | anyone | Create an account |
| `POST /auth/login` | anyone | Get an access and a refresh token |
| `POST /auth/refresh` | anyone | Exchange a refresh token |
| `POST /auth/logout` | user | Log out |
| `GET /users/me` | user | Own profile |
| `POST /organizer-requests` | user | Apply to become an organizer |
| `GET /organizer-requests/me` | user | Own applications |
| `GET /admin/organizer-requests` | admin | List applications |
| `POST /admin/organizer-requests/:id/approve` or `/reject` | admin | Review an application |
| `DELETE /admin/users/:id/organizer-role` | admin | Remove the organizer role |
| `POST /admin/users/:id/admin-role` | primary admin | Make a user an admin |
| `DELETE /admin/users/:id/admin-role` | primary admin | Turn an admin back into a user |

### Event Service

| Method and path | Who | What |
| --- | --- | --- |
| `GET /events` | anyone | Search by category, country, city, dates and price |
| `GET /events/:id` | anyone | Event details |
| `POST /events` | organizer | Create an event, pending review |
| `PUT /events/:id` | organizer | Request a change, pending review |
| `DELETE /events/:id` | organizer | Remove an event |
| `GET /organizer/events` | organizer | Own events |
| `GET /categories`, `GET /countries`, `GET /countries/:id/cities` | anyone | Reference data |
| `POST /cities` | organizer, admin | Suggest or create a city |
| `GET /admin/events` | admin | Events by review status |
| `POST /admin/events/:id/approve` or `/reject` | admin | Review a new event |
| `DELETE /admin/events/:id` | admin | Take an event down |
| `GET /admin/change-requests` | admin | Requested changes |
| `POST /admin/change-requests/:id/approve` or `/reject` | admin | Review a change |
| `POST /admin/categories`, `PUT /admin/categories/:id` | admin | Manage categories |
| `POST /admin/countries` | admin | Add a country |
| `GET /admin/cities`, `POST /admin/cities/:id/approve`, `PUT /admin/cities/:id`, `POST /admin/cities/:id/replace` | admin | Manage suggested cities |

### Booking Service

| Method and path | Who | What |
| --- | --- | --- |
| `GET /inventory/events/:eventId` | anyone | Available tickets |
| `PATCH /inventory/ticket-types/:ticketTypeId` | organizer | Change the total number of tickets |
| `POST /bookings` | user | Book tickets, needs an `Idempotency-Key` UUID header |
| `GET /bookings` | user | Own bookings |
| `GET /bookings/:id` | user | One booking |
| `DELETE /bookings/:id` | user | Cancel, at least 24 hours before the event |

### Notification Service

| Method and path | Who | What |
| --- | --- | --- |
| `GET /notifications/:userId` | the user, admin | Notification history |
| `GET /preferences/:userId` | the user, admin | Followed categories |
| `PUT /preferences/:userId` | the user | Replace the followed categories with `{ "categoryIds": [] }`, up to 50 |
| `GET /notifications/favorite-categories` | user | Followed categories |
| `PUT /notifications/favorite-categories/:categoryId` | user | Follow a category and its subcategories, up to 50 |
| `DELETE /notifications/favorite-categories/:categoryId` | user | Unfollow |

## Rate limits

| Path | Limit per IP |
| --- | --- |
| `/auth/login` and `/auth/register` together | 5 per minute, bursts of 5 |
| `POST /bookings` | 30 per minute, bursts of 10 |
| everything else | 10 per second, bursts of 21 |

A request over the limit gets `429`. After editing `nginx/nginx.conf`, recreate the gateway:

```bash
docker compose --profile app up -d --force-recreate nginx
```

## Observability

Every service exposes `GET /health` and `GET /metrics` (Prometheus format) on its own port. They are not reachable through the gateway. The containers log JSON with a `correlationId` that follows a request into the messages and emails it causes:

```bash
docker compose --profile app logs | grep <correlationId>
```

With the `app` profile, Prometheus scrapes the four services every 15 seconds and is available at `http://localhost:9096`. The targets are listed in `prometheus/prometheus.yml`.

Grafana is at `http://localhost:3005` with the user `admin` and the password from `GRAFANA_ADMIN_PASSWORD` in `.env`. It has one dashboard, `Ticket System`.

The alert rules are in `prometheus/alerts.yml`: a service is down, more than 5% of the requests fail, the outbox is growing, or a notification could not be sent. Alertmanager (`http://localhost:9095`) sends them by email, which Mailpit shows at `http://localhost:8025`.

## Known limitations

- No email is sent when a change to an event is approved or rejected.
- Messages in the dead letter topics have to be replayed by hand.
- The category ids saved as preferences are not checked against the Event Service.
- The admin list of organizer requests uses page numbers instead of a cursor.
- Booking responses do not include the event title or the ticket name.
- There is no OpenAPI description and no CI pipeline yet.
