import { Global, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { HealthRegistry } from './health-registry.js';
import { HealthController } from './health.controller.js';
import { HttpMetricsMiddleware } from './http-metrics.middleware.js';
import { MetricsController } from './metrics.controller.js';
import { MetricsService } from './metrics.service.js';
import { RequestLoggingMiddleware } from './request-logging.middleware.js';

@Global()
@Module({
  controllers: [HealthController, MetricsController],
  providers: [HealthRegistry, MetricsService],
  exports: [HealthRegistry, MetricsService],
})
export class ObservabilityModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(RequestLoggingMiddleware, HttpMetricsMiddleware)
      .forRoutes('{*path}');
  }
}
