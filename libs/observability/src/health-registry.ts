import { Injectable } from '@nestjs/common';

const TIMEOUT_MS = 2000;

interface HealthCheck {
  critical: boolean;
  run: () => Promise<unknown>;
}

export interface HealthReport {
  status: 'ok' | 'degraded' | 'error';
  [dependency: string]: string;
}

@Injectable()
export class HealthRegistry {
  private readonly checks = new Map<string, HealthCheck>();

  register(
    name: string,
    run: () => Promise<unknown>,
    { critical = false } = {},
  ) {
    this.checks.set(name, { run, critical });
  }

  async report() {
    const report: HealthReport = { status: 'ok' };
    await Promise.all(
      [...this.checks].map(async ([name, { run, critical }]) => {
        const up = await this.succeeds(run);
        report[name] = up ? 'up' : 'down';
        if (!up && report.status !== 'error') {
          report.status = critical ? 'error' : 'degraded';
        }
      }),
    );
    return report;
  }

  private async succeeds(run: () => Promise<unknown>) {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Timed out')), TIMEOUT_MS);
    });
    try {
      await Promise.race([run(), timeout]);
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
}
