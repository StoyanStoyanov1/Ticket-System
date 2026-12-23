import { NestFactory } from '@nestjs/core';
import { EventServiceModule } from './event-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(EventServiceModule);
  app.enableShutdownHooks();
  await app.listen(process.env.EVENT_PORT ?? 3002);
}
await bootstrap();
