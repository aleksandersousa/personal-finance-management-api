import { Injectable } from '@nestjs/common';
import { Counter, Gauge, Histogram, register } from 'prom-client';
import { Metrics } from '@data/protocols/metrics';

@Injectable()
export class FinancialMetricsService implements Metrics {
  private readonly httpRequestsTotal: Counter<string>;
  private readonly httpRequestDuration: Histogram<string>;
  private readonly authEventsTotal: Counter<string>;
  private readonly financialTransactionsTotal: Counter<string>;
  private readonly apiErrorsTotal: Counter<string>;
  private readonly activeUsersGauge: Gauge<string>;
  private readonly dbQueriesTotal: Counter<string>;
  private readonly dbQueryDuration: Histogram<string>;
  private readonly jobsProcessedTotal: Counter<string>;
  private readonly jobDuration: Histogram<string>;
  private readonly activeUserSeen = new Map<string, number>();
  private readonly activeUserWindowMs = 5 * 60 * 1000;
  private readonly hourlyUserWindowMs = 60 * 60 * 1000;

  constructor() {
    register.clear();

    this.httpRequestsTotal = new Counter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'route', 'status_code'],
    });

    this.httpRequestDuration = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'route'],
      buckets: [0.1, 0.5, 1, 2, 5],
    });

    this.authEventsTotal = new Counter({
      name: 'auth_events_total',
      help: 'Total number of authentication events',
      labelNames: ['event_type', 'status'],
    });

    this.financialTransactionsTotal = new Counter({
      name: 'financial_transactions_total',
      help: 'Total number of financial transactions',
      labelNames: ['type', 'status'],
    });

    this.apiErrorsTotal = new Counter({
      name: 'api_errors_total',
      help: 'Total number of API errors',
      labelNames: ['endpoint', 'error_type'],
    });

    this.dbQueriesTotal = new Counter({
      name: 'db_queries_total',
      help: 'Total number of database queries',
      labelNames: ['operation', 'table', 'status'],
    });

    this.dbQueryDuration = new Histogram({
      name: 'db_query_duration_seconds',
      help: 'Duration of database queries in seconds',
      labelNames: ['operation', 'table', 'status'],
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
    });

    this.activeUsersGauge = new Gauge({
      name: 'financial_active_users',
      help: 'Number of active users',
      labelNames: ['period'],
    });

    this.jobsProcessedTotal = new Counter({
      name: 'jobs_processed_total',
      help: 'Total number of queue jobs processed',
      labelNames: ['queue', 'status'],
    });

    this.jobDuration = new Histogram({
      name: 'job_duration_seconds',
      help: 'Duration of queue jobs in seconds',
      labelNames: ['queue', 'status'],
      buckets: [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30],
    });

    register.registerMetric(this.httpRequestsTotal);
    register.registerMetric(this.httpRequestDuration);
    register.registerMetric(this.authEventsTotal);
    register.registerMetric(this.financialTransactionsTotal);
    register.registerMetric(this.apiErrorsTotal);
    register.registerMetric(this.activeUsersGauge);
    register.registerMetric(this.dbQueriesTotal);
    register.registerMetric(this.dbQueryDuration);
    register.registerMetric(this.jobsProcessedTotal);
    register.registerMetric(this.jobDuration);
  }

  recordHttpRequest(
    method: string,
    route: string,
    statusCode: number,
    duration: number,
  ) {
    this.httpRequestsTotal.inc({
      method,
      route,
      status_code: statusCode.toString(),
    });
    this.httpRequestDuration.observe({ method, route }, duration / 1000);
  }

  recordAuthEvent(eventType: string, status: string) {
    this.authEventsTotal.inc({ event_type: eventType, status });
  }

  recordTransaction(type: string, status: string) {
    try {
      this.financialTransactionsTotal.inc({ type, status });
    } catch (error) {
      console.error('Error recording transaction metric:', error);
    }
  }

  recordApiError(endpoint: string, errorType: string) {
    this.apiErrorsTotal.inc({ endpoint, error_type: errorType });
  }

  recordDbQuery(
    operation: string,
    table: string,
    status: 'success' | 'error',
    duration: number,
  ) {
    this.dbQueriesTotal.inc({ operation, table, status });
    this.dbQueryDuration.observe({ operation, table, status }, duration / 1000);
  }

  recordJob(queue: string, status: 'success' | 'error', duration: number) {
    this.jobsProcessedTotal.inc({ queue, status });
    this.jobDuration.observe({ queue, status }, duration / 1000);
  }

  trackActiveUser(userId: string) {
    this.activeUserSeen.set(userId, Date.now());
    this.refreshActiveUserGauges();
  }

  updateActiveUsers(period: string, count: number) {
    this.activeUsersGauge.set({ period }, count);
  }

  async getMetrics(): Promise<string> {
    this.refreshActiveUserGauges();
    return register.metrics();
  }

  private refreshActiveUserGauges(now = Date.now()) {
    let last5m = 0;
    let last1h = 0;

    for (const [userId, lastSeen] of this.activeUserSeen) {
      if (now - lastSeen > this.hourlyUserWindowMs) {
        this.activeUserSeen.delete(userId);
        continue;
      }
      last1h += 1;
      if (now - lastSeen <= this.activeUserWindowMs) {
        last5m += 1;
      }
    }

    this.activeUsersGauge.set({ period: '5m' }, last5m);
    this.activeUsersGauge.set({ period: '1h' }, last1h);
  }
}
