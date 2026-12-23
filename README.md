# Event Ticket System

```bash
cp .env.example .env
docker compose up -d --wait
npm install
npm run keys
npm run start:dev user-service
```

| Service | Health |
| --- | --- |
| user-service | http://localhost:3001/health |
| event-service | http://localhost:3002/health |
| booking-service | http://localhost:3003/health |
| notification-service | http://localhost:3004/health |
# Ticket-System
