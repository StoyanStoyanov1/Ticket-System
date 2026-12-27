# Event Ticket System

A ticket booking platform built as four NestJS microservices in one monorepo. Organizers publish events, admins review them, users book tickets and receive email notifications.

## Architecture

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

| Service | Responsibility |
| --- | --- |
| User | Registration, login, tokens, roles, organizer requests |
| Event | Events, categories, locations, admin review, cached public search |
| Booking | Ticket inventory, bookings, cancellations |
| Notification | Email delivery, notification history, user preferences |

Each service owns its database. Services never call each other over HTTP: they exchange messages through Kafka.

## Key decisions

| Problem | Solution |
| --- | --- |
| Two users buy the last ticket | A single atomic `UPDATE` on the inventory row in PostgreSQL |
| The same request arrives twice | `Idempotency-Key` header on `POST /bookings` |
| A record is saved but the message is lost | Transactional outbox, published by a relay |
| A message is delivered twice | Consumers are idempotent |
| A message cannot be processed | It is moved to a `<topic>.dlq` topic after three attempts |
| The database is unreachable while reading messages | The consumer waits and retries the same message |
| The Kafka container is recreated | Messages and offsets are kept in the `kafka-data` volume |
| Services need to verify a token | RS256: only User Service holds the private key |
| Popular searches hit the database | Redis cache in Event Service |
| A new event has many followers | One insert for all recipients, sent with a lower priority than personal emails |
| Abuse of the API | Rate limits in nginx |
| A request crosses several services | A correlation id in the JSON logs |

Booking Service follows Domain-Driven Design (`domain`, `application`, `infrastructure`, `api`) because it holds the riskiest business rules. The other services use simpler layers.

## Run with Docker

Requirements: Docker and Node.js 24.

```bash
cp .env.example .env
node scripts/generate-jwt-keys.mjs
```

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. The password needs 8 to 64 characters with a lowercase letter, an uppercase letter, a digit and a special character.

```bash
docker compose --profile app up -d --build --wait
```

| Address | What |
| --- | --- |
| http://localhost:8088 | API gateway (change it with `GATEWAY_PORT`) |
| http://localhost:8025 | Mailpit, where all emails arrive |
| http://localhost:3001 – 3004 | The services, bound to localhost only |

## Run for development

Start only the infrastructure, then the services in watch mode, each in its own terminal:

```bash
docker compose up -d --wait
npm install
npm run start:dev user-service
npm run start:dev event-service
npm run start:dev booking-service
npm run start:dev notification-service
```

Run the services either in Docker or in watch mode. Running both makes them share the Kafka consumer groups and compete for the same ports.

## Tests

```bash
npm install
npm test
npm run test:e2e
npm run smoke
```

- `npm test` runs the unit tests.
- `npm run test:e2e` tests each service over HTTP. It needs PostgreSQL and Redis running.
- `npm run smoke` runs a whole scenario against the running services with real Kafka: organizer, event, favorite category, booking, cancellation and the emails. It creates demo data in the database and calls the services directly, so the gateway rate limits do not apply.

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
- The admin list of organizer requests uses page numbers instead of a cursor.
- Booking responses do not include the event title or the ticket name.
