import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { MigrationInterface } from 'typeorm';
import { HealthController } from './health.controller.js';

@Module({})
export class DatabaseModule {
  static forService(
    urlKey: string,
    migrations: (new () => MigrationInterface)[] = [],
  ): DynamicModule {
    return {
      module: DatabaseModule,
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        TypeOrmModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (config: ConfigService) => ({
            type: 'postgres',
            url: config.getOrThrow<string>(urlKey),
            autoLoadEntities: true,
            synchronize: false,
            migrations,
            migrationsRun: true,
          }),
        }),
      ],
      controllers: [HealthController],
    };
  }
}
