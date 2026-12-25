import { NestFactory } from '@nestjs/core';
import { AppLogger } from '@app/observability';
import { BookingServiceModule } from './booking-service.module.js';
import { configureApp } from './configure-app.js';

async function bootstrap() {
  const app = await NestFactory.create(BookingServiceModule, {
    logger: new AppLogger(),
  });
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(process.env.BOOKING_PORT ?? 3003);
}
await bootstrap();
