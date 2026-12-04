import {
  CallHandler,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  NestInterceptor,
  Inject,
} from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { Request, Response } from 'express';
import type { Metrics } from '@/data/protocols';

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(@Inject('Metrics') private readonly metricsService: Metrics) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const contextType = context.getType();
    if (contextType && contextType !== 'http') {
      return next.handle();
    }

    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();

    const startTime = Date.now();
    const route = req.route?.path || req.path || 'unknown';
    const method = req.method;

    const record = (statusCode: number) => {
      const duration = Date.now() - startTime;
      this.metricsService.recordHttpRequest(
        method,
        route,
        statusCode,
        duration,
      );

      if (statusCode >= 400) {
        this.metricsService.recordApiError(
          `${method} ${route}`,
          String(statusCode),
        );
      }

      const userId = (req as Request & { user?: { id?: string } }).user?.id;
      if (userId) {
        this.metricsService.trackActiveUser(userId);
      }
    };

    return next.handle().pipe(
      tap(() => {
        record(res.statusCode);
      }),
      catchError(err => {
        const status =
          err instanceof HttpException
            ? err.getStatus()
            : HttpStatus.INTERNAL_SERVER_ERROR;
        record(status);
        return throwError(() => err);
      }),
    );
  }
}
