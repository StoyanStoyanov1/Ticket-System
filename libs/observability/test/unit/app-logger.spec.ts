import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppLogger } from '../../src/app-logger.js';
import { runWithCorrelationId } from '../../src/correlation.js';

describe('AppLogger', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const written = (work: () => void) => {
    const write = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    work();
    const output = write.mock.calls.map(([line]) => String(line)).join('');
    write.mockRestore();
    return output;
  };

  it('adds the correlation id to a JSON line', () => {
    vi.stubEnv('LOG_FORMAT', 'json');
    const logger = new AppLogger();

    const output = written(() =>
      runWithCorrelationId('abc-12345', () => logger.log('Booked')),
    );

    expect(JSON.parse(output)).toMatchObject({
      message: 'Booked',
      correlationId: 'abc-12345',
    });
  });

  it('adds the correlation id to a text line', () => {
    const logger = new AppLogger();

    const output = written(() =>
      runWithCorrelationId('abc-12345', () => logger.log('Booked')),
    );

    expect(output).toContain('[abc-12345] ');
  });

  it('adds nothing outside a request or a message', () => {
    vi.stubEnv('LOG_FORMAT', 'json');
    const logger = new AppLogger();

    const output = written(() => logger.log('Started'));

    expect(JSON.parse(output)).not.toHaveProperty('correlationId');
  });
});
