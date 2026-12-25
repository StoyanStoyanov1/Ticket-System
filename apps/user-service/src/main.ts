import { NestFactory } from '@nestjs/core';
import { AppLogger } from '@app/observability';
import { configureApp } from './configure-app.js';
import { UserServiceModule } from './user-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(UserServiceModule, {
    logger: new AppLogger(),
  });
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(process.env.USER_PORT ?? 3001);
}
await bootstrap();
