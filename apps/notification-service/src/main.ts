import { NestFactory } from '@nestjs/core';
import { AppLogger } from '@app/observability';
import { configureApp } from './configure-app.js';
import { NotificationServiceModule } from './notification-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(NotificationServiceModule, {
    logger: new AppLogger(),
  });
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(process.env.NOTIFICATION_PORT ?? 3004);
}
await bootstrap();
