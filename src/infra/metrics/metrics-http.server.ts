import http from 'node:http';
import type { Metrics } from '@/data/protocols';

export function startMetricsHttpServer(
  metrics: Metrics,
  port: number,
): http.Server {
  const server = http.createServer((req, res) => {
    void (async () => {
      const url = req.url?.split('?')[0];

      if (url === '/metrics' || url === '/api/v1/metrics') {
        try {
          const body = await metrics.getMetrics();
          res.writeHead(200, {
            'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
          });
          res.end(body);
        } catch (error) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              error: 'Failed to retrieve metrics',
              message: error instanceof Error ? error.message : String(error),
            }),
          );
        }
        return;
      }

      if (url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            status: 'ok',
            uptime: Math.floor(process.uptime()),
          }),
        );
        return;
      }

      res.writeHead(404);
      res.end();
    })();
  });

  server.listen(port, '0.0.0.0');
  return server;
}

export function stopMetricsHttpServer(
  server: http.Server | undefined,
): Promise<void> {
  if (!server) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    server.close(err => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });
}
