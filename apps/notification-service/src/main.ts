import { NestFactory } from '@nestjs/core';
import { configureApp } from './configure-app.js';
import { NotificationServiceModule } from './notification-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(NotificationServiceModule);
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(process.env.NOTIFICATION_PORT ?? 3004);
}
await bootstrap();
