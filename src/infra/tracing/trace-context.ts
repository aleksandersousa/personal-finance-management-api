import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { context, trace } from '@opentelemetry/api';

export type TraceStore = {
  traceId: string;
  spanId: string;
};

const INVALID_TRACE_ID = '00000000000000000000000000000000';
const INVALID_SPAN_ID = '0000000000000000000000000000';

const traceStorage = new AsyncLocalStorage<TraceStore>();

export function getTraceContext(): TraceStore | undefined {
  const stored = traceStorage.getStore();
  if (stored) {
    return stored;
  }

  return getActiveOtelContext();
}

export function runWithTraceContext<T>(store: TraceStore, fn: () => T): T {
  return traceStorage.run(store, fn);
}

export function getActiveOtelContext(): TraceStore | undefined {
  const span = trace.getSpan(context.active());
  const spanContext = span?.spanContext();
  if (
    !spanContext ||
    spanContext.traceId === INVALID_TRACE_ID ||
    spanContext.spanId === INVALID_SPAN_ID
  ) {
    return undefined;
  }

  return { traceId: spanContext.traceId, spanId: spanContext.spanId };
}

export function parseTraceparent(header?: string): TraceStore | undefined {
  if (!header) {
    return undefined;
  }

  const parts = header.trim().split('-');
  if (parts.length < 4) {
    return undefined;
  }

  const traceId = parts[1];
  const spanId = parts[2];
  if (
    !/^[0-9a-f]{32}$/i.test(traceId) ||
    !/^[0-9a-f]{16}$/i.test(spanId) ||
    traceId === INVALID_TRACE_ID
  ) {
    return undefined;
  }

  return { traceId, spanId };
}

export function headerValue(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) {
    return value[0] || undefined;
  }

  return value || undefined;
}

export function createFallbackTraceContext(
  incomingTraceId?: string,
): TraceStore {
  return {
    traceId: incomingTraceId || randomUUID(),
    spanId: randomUUID().split('-')[0],
  };
}

export function resolveTraceContext(headers?: {
  [key: string]: string | string[] | undefined;
}): TraceStore {
  const otel = getActiveOtelContext();
  if (otel) {
    return otel;
  }

  const fromTraceparent = parseTraceparent(headerValue(headers?.traceparent));
  if (fromTraceparent) {
    return fromTraceparent;
  }

  return createFallbackTraceContext(headerValue(headers?.['x-trace-id']));
}
