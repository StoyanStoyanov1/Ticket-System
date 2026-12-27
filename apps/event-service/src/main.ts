import { NestFactory } from '@nestjs/core';
import { AppLogger } from '@app/observability';
import { configureApp } from './configure-app.js';
import { EventServiceModule } from './event-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(EventServiceModule, {
    logger: new AppLogger(),
  });
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(process.env.EVENT_PORT ?? 3002);
}
await bootstrap();
