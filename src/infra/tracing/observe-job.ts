import { SpanStatusCode, trace } from '@opentelemetry/api';
import type { Metrics } from '@/data/protocols';
import {
  getActiveOtelContext,
  runWithTraceContext,
  createFallbackTraceContext,
} from './trace-context';

export async function observeJob<T>(
  queue: string,
  jobId: string | undefined,
  metrics: Metrics | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  const start = Date.now();
  const tracer = trace.getTracer(process.env.OTEL_SERVICE_NAME || 'pfm-worker');

  return tracer.startActiveSpan(`job.${queue}`, async span => {
    if (jobId) {
      span.setAttribute('messaging.message.id', jobId);
    }
    span.setAttribute('messaging.destination.name', queue);

    const store = getActiveOtelContext() ?? createFallbackTraceContext();

    try {
      const result = await runWithTraceContext(store, fn);
      metrics?.recordJob(queue, 'success', Date.now() - start);
      return result;
    } catch (error) {
      metrics?.recordJob(queue, 'error', Date.now() - start);
      if (error instanceof Error) {
        span.recordException(error);
      }
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw error;
    } finally {
      span.end();
    }
  });
}
