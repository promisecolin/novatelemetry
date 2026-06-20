import { context, trace, metrics, SpanKind, SpanStatusCode } from '@opentelemetry/api';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { Resource } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import { MeterProvider, PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { BasicTracerProvider, BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import type { LiveTelemetryState } from '../src/types.js';

const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4318';
const serviceName = process.env.OTEL_SERVICE_NAME || 'NovaTelemetry';

const resource = new Resource({
  [ATTR_SERVICE_NAME]: serviceName,
});

// Trace Provider
const tracerProvider = new BasicTracerProvider({ resource });
tracerProvider.addSpanProcessor(
  new BatchSpanProcessor(
    new OTLPTraceExporter({ url: `${endpoint}/v1/traces` })
  )
);
tracerProvider.register();
const tracer = trace.getTracer('novatelemetry');

// Meter Provider
const metricExporter = new OTLPMetricExporter({ url: `${endpoint}/v1/metrics` });
const meterProvider = new MeterProvider({
  resource,
  readers: [
    new PeriodicExportingMetricReader({
      exporter: metricExporter,
      exportIntervalMillis: 5000,
    }),
  ],
});
const meter = meterProvider.getMeter('novatelemetry');

// Business metric instruments
const BG = {
  revenuePerMin: meter.createGauge('novatelemetry.revenue_per_min', { description: 'Revenue per minute', unit: 'USD' }),
  ordersPerMin: meter.createGauge('novatelemetry.orders_per_min', { description: 'Orders per minute' }),
  usersPerMin: meter.createGauge('novatelemetry.users_per_min', { description: 'Users per minute' }),
  activeUsers: meter.createGauge('novatelemetry.active_users', { description: 'Active users' }),
  cartAbandonmentRate: meter.createGauge('novatelemetry.cart_abandonment_rate', { description: 'Cart abandonment rate', unit: '%' }),
  conversionRate: meter.createGauge('novatelemetry.conversion_rate', { description: 'Conversion rate', unit: '%' }),
  averageOrderValue: meter.createGauge('novatelemetry.average_order_value', { description: 'Average order value', unit: 'USD' }),
  customerLifetimeValue: meter.createGauge('novatelemetry.customer_lifetime_value', { description: 'Customer lifetime value', unit: 'USD' }),
  refundRate: meter.createGauge('novatelemetry.refund_rate', { description: 'Refund rate', unit: '%' }),
  paymentSuccessRate: meter.createGauge('novatelemetry.payment_success_rate', { description: 'Payment success rate', unit: '%' }),
  searchSuccessRate: meter.createGauge('novatelemetry.search_success_rate', { description: 'Search success rate', unit: '%' }),
  inventoryAvailability: meter.createGauge('novatelemetry.inventory_availability', { description: 'Inventory availability', unit: '%' }),
};

// Service metric instruments
const SG = {
  cpu: meter.createGauge('novatelemetry.service.cpu_usage', { description: 'CPU usage by service', unit: '%' }),
  memory: meter.createGauge('novatelemetry.service.memory_usage', { description: 'Memory usage by service', unit: '%' }),
  latency: meter.createGauge('novatelemetry.service.latency', { description: 'Average latency by service', unit: 'ms' }),
  errorRate: meter.createGauge('novatelemetry.service.error_rate', { description: 'Error rate by service', unit: '%' }),
  requestRate: meter.createGauge('novatelemetry.service.request_rate', { description: 'Request rate by service', unit: 'req/s' }),
  network: meter.createGauge('novatelemetry.service.network_throughput', { description: 'Network throughput by service', unit: 'MB/s' }),
  disk: meter.createGauge('novatelemetry.service.disk_usage', { description: 'Disk usage by service', unit: '%' }),
};

// Logs (experimental, dynamically loaded)
let logsReady = false;
let logEmitter: any = null;
let logProviderInstance: any = null;

async function initLogs() {
  try {
    const { LoggerProvider, BatchLogRecordProcessor } = await import('@opentelemetry/sdk-logs');
    const { OTLPLogExporter } = await import('@opentelemetry/exporter-logs-otlp-http');
    const { logs } = await import('@opentelemetry/api-logs');

    const lp = new LoggerProvider({ resource });
    lp.addLogRecordProcessor(
      new BatchLogRecordProcessor(
        new OTLPLogExporter({ url: `${endpoint}/v1/logs` })
      )
    );
    logs.setGlobalLoggerProvider(lp);
    logEmitter = logs.getLogger('novatelemetry');
    logProviderInstance = lp;
    logsReady = true;
    console.log('[OTEL] Logs SDK initialized successfully');
  } catch {
    console.warn('[OTEL] Logs SDK not available, log export disabled');
  }
}
initLogs();

export function exportTelemetry(state: LiveTelemetryState): void {
  try { exportMetrics(state); } catch {}
  try { exportTraces(state); } catch {}
  try { exportLogs(state); } catch {}
}

function exportMetrics(state: LiveTelemetryState): void {
  const b = state.business;
  BG.revenuePerMin.record(b.revenuePerMin);
  BG.ordersPerMin.record(b.ordersPerMin);
  BG.usersPerMin.record(b.usersPerMin);
  BG.activeUsers.record(b.activeUsers);
  BG.cartAbandonmentRate.record(b.cartAbandonmentRate);
  BG.conversionRate.record(b.conversionRate);
  BG.averageOrderValue.record(b.averageOrderValue);
  BG.customerLifetimeValue.record(b.customerLifetimeValue);
  BG.refundRate.record(b.refundRate);
  BG.paymentSuccessRate.record(b.paymentSuccessRate);
  BG.searchSuccessRate.record(b.searchSuccessRate);
  BG.inventoryAvailability.record(b.inventoryAvailability);

  for (const [svc, m] of Object.entries(state.infrastructure)) {
    const attrs = { service: svc };
    SG.cpu.record(m.cpuUsage, attrs);
    SG.memory.record(m.memoryUsage, attrs);
    SG.latency.record(m.latency, attrs);
    SG.errorRate.record(m.errorRate, attrs);
    SG.requestRate.record(m.requestRate, attrs);
    SG.network.record(m.networkThroughput, attrs);
    SG.disk.record(m.diskUsage, attrs);
  }
}

function exportTraces(state: LiveTelemetryState): void {
  for (const td of state.latestTraces) {
    const spans = td.spans;
    if (spans.length === 0) continue;

    const rootSpan = tracer.startSpan(spans[0].name, {
      kind: SpanKind.SERVER,
      attributes: {
        'service.name': spans[0].service,
        'flow.name': td.flowName,
        'trace.id': td.traceId,
      },
    });
    if (td.status === 'ERROR') {
      rootSpan.setStatus({ code: SpanStatusCode.ERROR });
    }

    const spanMap = new Map<string, typeof rootSpan>();
    spanMap.set(spans[0].spanId, rootSpan);

    for (let i = 1; i < spans.length; i++) {
      const s = spans[i];
      let parent = rootSpan;
      if (s.parentSpanId && spanMap.has(s.parentSpanId)) {
        parent = spanMap.get(s.parentSpanId)!;
      }

      const ctx = trace.setSpan(context.root(), parent);
      const child = tracer.startSpan(s.name, {
        kind: SpanKind.SERVER,
        attributes: {
          'service.name': s.service,
          ...(s.metadata || {}),
        },
      }, ctx);

      if (s.status === 'ERROR') {
        child.setStatus({ code: SpanStatusCode.ERROR });
      }

      spanMap.set(s.spanId, child);
    }

    // End in reverse order (children first, then parent)
    for (let i = spans.length - 1; i >= 1; i--) {
      const child = spanMap.get(spans[i].spanId);
      if (child) child.end();
    }
    rootSpan.end();
  }
}

function exportLogs(state: LiveTelemetryState): void {
  if (!logsReady || !logEmitter) return;

  const SEV: Record<string, number> = {
    INFO: 9, WARN: 13, ERROR: 17, CRITICAL: 21,
  };

  for (const log of state.latestLogs) {
    logEmitter.emit({
      body: log.message,
      severityNumber: SEV[log.level] || 9,
      severityText: log.level,
      attributes: {
        'service.name': log.service,
        'log.id': log.id,
        ...(log.traceId ? { 'trace.id': log.traceId } : {}),
        ...(log.spanId ? { 'span.id': log.spanId } : {}),
        ...(log.userId ? { 'user.id': log.userId } : {}),
      },
      timestamp: new Date(log.timestamp).getTime(),
    });
  }
}

export function shutdownOpenTelemetry(): void {
  try { tracerProvider.shutdown(); } catch {}
  try { meterProvider.shutdown(); } catch {}
  if (logProviderInstance) {
    try { logProviderInstance.shutdown(); } catch {}
  }
}
