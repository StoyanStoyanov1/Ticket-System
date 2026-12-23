import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { EventServiceModule } from './event-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(EventServiceModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();
  await app.listen(process.env.EVENT_PORT ?? 3002);
}
await bootstrap();
