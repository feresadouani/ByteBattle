import { Counter, Histogram, Registry, collectDefaultMetrics } from 'prom-client';

export const metricsRegister = new Registry();

collectDefaultMetrics({
  register: metricsRegister,
  prefix: 'nodejs_',
});

export const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [metricsRegister],
});

export const httpRequestDurationSeconds = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [metricsRegister],
});

export async function renderMetrics(): Promise<string> {
  return metricsRegister.metrics();
}

export function recordHttpRequest(
  method: string,
  route: string,
  statusCode: number,
  startNs: bigint,
): void {
  const seconds = Number(process.hrtime.bigint() - startNs) / 1e9;
  const routeLabel = route && route.length > 0 ? route : 'unknown';
  const status = String(statusCode);
  httpRequestsTotal.inc({ method, route: routeLabel, status_code: status });
  httpRequestDurationSeconds.observe(
    { method, route: routeLabel, status_code: status },
    seconds,
  );
}
