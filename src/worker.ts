import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './main/modules/worker.module';
import { ContextAwareLoggerService } from './infra/logging/context-aware-logger.service';
import { FinancialMetricsService } from './infra/metrics/financial-metrics.service';
import {
  startMetricsHttpServer,
  stopMetricsHttpServer,
} from './infra/metrics/metrics-http.server';
import { startTracing, shutdownTracing } from './infra/tracing/opentelemetry';
import * as fs from 'node:fs';
import type * as http from 'node:http';
import * as path from 'node:path';

async function bootstrap() {
  process.env.IS_WORKER = 'true';
  if (!process.env.OTEL_SERVICE_NAME) {
    process.env.OTEL_SERVICE_NAME = 'pfm-worker';
  }

  await startTracing();

  const logsDir = path.join(process.cwd(), 'logs');
  try {
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }
  } catch (error) {
    console.warn(
      `Unable to create logs directory: ${error.message}. This is normal when running in a container.`,
    );
  }

  const app = await NestFactory.createApplicationContext(WorkerModule, {
    logger: new ContextAwareLoggerService(),
    bufferLogs: true,
  });

  const logger = app.get(ContextAwareLoggerService);
  const metricsService = app.get(FinancialMetricsService);
  const metricsPort = parseInt(process.env.WORKER_METRICS_PORT || '9464', 10);
  const metricsServer: http.Server = startMetricsHttpServer(
    metricsService,
    metricsPort,
  );

  app.useLogger(logger);

  logger.logBusinessEvent({
    event: 'worker_startup',
    version: process.env.APP_VERSION || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
  });

  const shutdown = async (signal: string) => {
    logger.log(`Received ${signal}, shutting down gracefully...`);
    try {
      await stopMetricsHttpServer(metricsServer);
      await shutdownTracing();
      await app.close();
      logger.log('Worker shut down successfully');
      process.exit(0);
    } catch (error) {
      logger.error(`Error during shutdown: ${error.message}`, error.stack);
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  logger.logBusinessEvent({
    event: 'worker_ready',
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime(),
    metricsPort,
  });

  console.log(`\n🔧 Queue Worker`);
  console.log(`🔍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`📊 Metrics: http://localhost:${metricsPort}/metrics`);
  console.log(`📝 Logs: ${logsDir}`);
  console.log(`✅ Worker is ready to process jobs\n`);
}

bootstrap().catch(error => {
  console.error('💥 Worker failed to start:', error);
  shutdownTracing().catch(() => undefined);
  process.exit(1);
});
