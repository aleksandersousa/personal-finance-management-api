import { Injectable, LoggerService } from '@nestjs/common';
import * as winston from 'winston';
import {
  Logger,
  BusinessEvent,
  SecurityEvent,
  PerformanceEvent,
} from '@data/protocols/logger';
import { getTraceContext } from '../tracing/trace-context';

const injectTraceContext = winston.format(info => {
  const ctx = getTraceContext();
  if (ctx) {
    if (info.traceId === undefined) {
      info.traceId = ctx.traceId;
    }
    if (info.spanId === undefined) {
      info.spanId = ctx.spanId;
    }
  }
  return info;
});

@Injectable()
export class ContextAwareLoggerService implements LoggerService, Logger {
  private readonly logger: winston.Logger;

  constructor() {
    const consoleFormat =
      process.env.LOG_FORMAT === 'json'
        ? winston.format.json()
        : winston.format.combine(
            winston.format.colorize(),
            winston.format.simple(),
          );

    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: winston.format.combine(
        injectTraceContext(),
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json(),
      ),
      defaultMeta: {
        environment: process.env.NODE_ENV || 'development',
        service: process.env.OTEL_SERVICE_NAME || 'pfm-api',
      },
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(injectTraceContext(), consoleFormat),
        }),
        new winston.transports.File({
          filename: 'logs/error.log',
          level: 'error',
        }),
        new winston.transports.File({
          filename: 'logs/combined.log',
        }),
      ],
    });
  }

  log(message: any, context?: string) {
    this.logger.info(message, { context });
  }

  error(message: any, trace?: string, context?: string) {
    this.logger.error(message, { trace, context });
  }

  warn(message: any, context?: string) {
    this.logger.warn(message, { context });
  }

  debug(message: any, context?: string) {
    this.logger.debug(message, { context });
  }

  verbose(message: any, context?: string) {
    this.logger.verbose(message, { context });
  }

  logBusinessEvent(event: BusinessEvent) {
    this.logger.info({
      type: 'business_event',
      timestamp: new Date().toISOString(),
      ...event,
    });
  }

  logSecurityEvent(event: SecurityEvent) {
    this.logger.warn({
      type: 'security_event',
      timestamp: new Date().toISOString(),
      ...event,
    });
  }

  logPerformanceEvent(event: PerformanceEvent) {
    this.logger.info({
      type: 'performance_event',
      timestamp: new Date().toISOString(),
      ...event,
    });
  }
}
