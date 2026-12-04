import type { ContextAwareLoggerService } from '@/infra/logging/context-aware-logger.service';
import { shutdownTracing } from '@/infra/tracing/opentelemetry';
import type { INestApplication } from '@nestjs/common';

export const gracefulShutdown = (
  app: INestApplication<any>,
  logger: ContextAwareLoggerService,
) => {
  const shutdown = async (signal: string) => {
    logger.logBusinessEvent({
      event: 'application_shutdown',
      reason: signal,
      uptime: process.uptime(),
    });
    await shutdownTracing();
    await app.close();
  };

  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
};
