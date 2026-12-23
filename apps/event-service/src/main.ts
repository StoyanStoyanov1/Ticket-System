import { NestFactory } from '@nestjs/core';
import { configureApp } from './configure-app.js';
import { EventServiceModule } from './event-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(EventServiceModule);
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(process.env.EVENT_PORT ?? 3002);
}
await bootstrap();
