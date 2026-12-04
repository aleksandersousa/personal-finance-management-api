import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import {
  resolveTraceContext,
  runWithTraceContext,
} from '../tracing/trace-context';

declare global {
  namespace Express {
    interface Request {
      traceContext?: {
        traceId: string;
        spanId: string;
      };
    }
  }
}

@Injectable()
export class TraceContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const traceContext = resolveTraceContext(req.headers);
    req.traceContext = traceContext;

    res.setHeader('x-trace-id', traceContext.traceId);
    res.setHeader('x-span-id', traceContext.spanId);

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains',
    );
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    runWithTraceContext(traceContext, () => next());
  }
}
