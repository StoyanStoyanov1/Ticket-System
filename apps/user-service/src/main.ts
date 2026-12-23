import { NestFactory } from '@nestjs/core';
import { configureApp } from './configure-app.js';
import { UserServiceModule } from './user-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(UserServiceModule);
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(process.env.USER_PORT ?? 3001);
}
await bootstrap();
