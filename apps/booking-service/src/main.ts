import { NestFactory } from '@nestjs/core';
import { BookingServiceModule } from './booking-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(BookingServiceModule);
  app.enableShutdownHooks();
  await app.listen(process.env.BOOKING_PORT ?? 3003);
}
await bootstrap();
