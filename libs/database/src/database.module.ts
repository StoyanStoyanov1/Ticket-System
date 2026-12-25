import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { MigrationInterface } from 'typeorm';
import { ObservabilityModule } from '@app/observability';
import { DatabaseHealthService } from './database-health.service.js';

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
        ObservabilityModule,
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
      providers: [DatabaseHealthService],
    };
  }
}
