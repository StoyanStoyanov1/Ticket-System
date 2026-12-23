import { NestFactory } from '@nestjs/core';
import { UserServiceModule } from './user-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(UserServiceModule);
  app.enableShutdownHooks();
  await app.listen(process.env.USER_PORT ?? 3001);
}
await bootstrap();
