// Domain types for NovaTelemetry Enterprise Simulation Platform

export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';

export interface ServiceLog {
  id: string;
  timestamp: string;
  service: string;
  level: LogLevel;
  message: string;
  traceId?: string;
  spanId?: string;
  userId?: string;
  metadata?: Record<string, any>;
}

export interface TraceSpan {
  spanId: string;
  parentSpanId?: string;
  name: string;
  service: string;
  startTime: number; // offset ms
  duration: number; // execution duration in ms
  status: 'OK' | 'ERROR';
  metadata?: Record<string, any>;
}

export interface DistributedTrace {
  traceId: string;
  flowName: string;
  timestamp: string;
  duration: number; // total duration in ms
  spans: TraceSpan[];
  status: 'OK' | 'ERROR';
}

export interface BusinessMetrics {
  revenuePerMin: number;
  ordersPerMin: number;
  usersPerMin: number;
  activeUsers: number;
  cartAbandonmentRate: number;
  conversionRate: number;
  averageOrderValue: number;
  customerLifetimeValue: number;
  refundRate: number;
  paymentSuccessRate: number;
  searchSuccessRate: number;
  inventoryAvailability: number;
}

export interface ServiceMetrics {
  cpuUsage: number; // percentage
  memoryUsage: number; // percentage
  networkThroughput: number; // MB/s
  diskUsage: number; // percentage
  diskIOPS: number; // IOPS
  containerRestarts: number;
  requestRate: number; // req/sec
  errorRate: number; // percentage
  latency: number; // average latency in ms
}

export type AlertSeverity = 'CRITICAL' | 'WARNING' | 'INFO';
export type AlertStatus = 'TRIGGERED' | 'ACKNOWLEDGED' | 'RESOLVED';

export interface Alert {
  id: string;
  metricName: string;
  service: string;
  severity: AlertSeverity;
  status: AlertStatus;
  value: string;
  threshold: string;
  triggeredAt: string;
  updatedAt: string;
  message: string;
}

export type IncidentSeverity = 'P1' | 'P2' | 'P3' | 'P4';

export interface Incident {
  id: string;
  title: string;
  severity: IncidentSeverity;
  status: 'ACTIVE' | 'RESOLVED';
  affectedServices: string[];
  startTime: string;
  endTime?: string;
  alertsCount: number;
  narrative?: {
    rootCause: string;
    description: string;
    businessImpact: string;
    recommendedActions: string[];
  };
}

export interface ChaosTrigger {
  type: string;
  service: string;
  active: boolean;
  intensity: number; // 0 to 1
  startedAt?: string;
}

export interface LiveTelemetryState {
  timestamp: string;
  business: BusinessMetrics;
  infrastructure: Record<string, ServiceMetrics>;
  activeIncidents: Incident[];
  activeAlerts: Alert[];
  latestLogs: ServiceLog[];
  latestTraces: DistributedTrace[];
  chaosTriggers: Record<string, ChaosTrigger>;
}
