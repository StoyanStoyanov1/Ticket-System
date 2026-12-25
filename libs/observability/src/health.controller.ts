import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthRegistry } from './health-registry.js';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthRegistry) {}

  @Get()
  async check() {
    const report = await this.health.report();
    if (report.status === 'error') {
      throw new ServiceUnavailableException(report);
    }
    return report;
  }
}
