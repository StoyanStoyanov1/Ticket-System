import { ConsoleLogger, type LogLevel } from '@nestjs/common';
import { currentCorrelationId } from './correlation.js';

export class AppLogger extends ConsoleLogger {
  constructor() {
    const json = process.env.LOG_FORMAT === 'json';
    super({ json, colors: !json });
  }

  protected getJsonLogObject(
    ...args: Parameters<ConsoleLogger['getJsonLogObject']>
  ) {
    const logObject = super.getJsonLogObject(...args);
    const correlationId = currentCorrelationId();
    return correlationId ? { ...logObject, correlationId } : logObject;
  }

  protected formatMessage(
    logLevel: LogLevel,
    message: unknown,
    pidMessage: string,
    formattedLogLevel: string,
    contextMessage: string,
    timestampDiff: string,
    params?: Record<string, unknown>,
  ) {
    const correlationId = currentCorrelationId();
    return super.formatMessage(
      logLevel,
      message,
      pidMessage,
      formattedLogLevel,
      correlationId ? `${contextMessage}[${correlationId}] ` : contextMessage,
      timestampDiff,
      params,
    );
  }
}
