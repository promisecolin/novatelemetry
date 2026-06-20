import { 
  LiveTelemetryState, 
  BusinessMetrics, 
  ServiceMetrics, 
  Incident, 
  Alert, 
  ServiceLog, 
  DistributedTrace, 
  TraceSpan,
  ChaosTrigger,
  LogLevel
} from '../src/types';

// Predefined services list
export const SERVICES = [
  'Frontend',
  'API Gateway',
  'Auth Service',
  'User Service',
  'Product Service',
  'Search Service',
  'Inventory Service',
  'Cart Service',
  'Checkout Service',
  'Order Service',
  'Payment Service',
  'Recommendation Service',
  'Notification Service',
  'Analytics Service'
];

export class TelemetrySimulator {
  private state: LiveTelemetryState;
  private history: { timestamp: string; business: BusinessMetrics; infrastructure: Record<string, ServiceMetrics> }[] = [];
  private historyLimit = 60; // 1 minute of 1-second ticks
  private logBackup: ServiceLog[] = [];
  private traceBackup: DistributedTrace[] = [];
  private activeChaos: Record<string, ChaosTrigger> = {};
  private startTime = Date.now();
  private tickCount = 0;

  constructor() {
    this.state = {
      timestamp: new Date().toISOString(),
      business: this.generateInitialBusiness(),
      infrastructure: this.generateInitialInfrastructure(),
      activeIncidents: [],
      activeAlerts: [],
      latestLogs: [],
      latestTraces: [],
      chaosTriggers: {}
    };

    // Prepopulate background history
    for (let i = 59; i >= 0; i--) {
      const mockTime = new Date(Date.now() - i * 2000);
      const metrics = this.generateSyntheticMetrics(mockTime, i);
      this.history.push({
        timestamp: mockTime.toISOString(),
        business: metrics.business,
        infrastructure: metrics.infrastructure
      });
    }

    // Prepopulate logs & traces
    for (let i = 0; i < 50; i++) {
      this.generateTransactionPacket();
    }
  }

  private generateInitialBusiness(): BusinessMetrics {
    return {
      revenuePerMin: 1250,
      ordersPerMin: 12,
      usersPerMin: 850,
      activeUsers: 4800,
      cartAbandonmentRate: 70,
      conversionRate: 6.0,
      averageOrderValue: 104.2,
      customerLifetimeValue: 340.5,
      refundRate: 1.2,
      paymentSuccessRate: 99.1,
      searchSuccessRate: 98.5,
      inventoryAvailability: 99.8
    };
  }

  private generateInitialInfrastructure(): Record<string, ServiceMetrics> {
    const infra: Record<string, ServiceMetrics> = {};
    for (const service of SERVICES) {
      infra[service] = {
        cpuUsage: 15 + Math.random() * 20,
        memoryUsage: 35 + Math.random() * 15,
        networkThroughput: 5 + Math.random() * 10,
        diskUsage: 45 + Math.random() * 5,
        diskIOPS: 120 + Math.random() * 80,
        containerRestarts: 0,
        requestRate: 80 + Math.random() * 40,
        errorRate: 0.01 + Math.random() * 0.05,
        latency: 12 + Math.random() * 15
      };
    }
    return infra;
  }

  // Generate ID helpers
  private makeId(prefix: string): string {
    return `${prefix}_${Math.random().toString(36).substring(2, 10)}`;
  }

  // Generates complete metrics dataset depending on clock, traffic waves, and chaos states
  private generateSyntheticMetrics(time: Date, relativeTick = 0): { business: BusinessMetrics, infrastructure: Record<string, ServiceMetrics> } {
    const elapsedMinutes = (time.getTime() - this.startTime) / 60000;
    
    // Simulate natural diurnal pattern (hour of day 0-23 based on minutes elapsed or current clock)
    const hour = (time.getHours() + (time.getMinutes() / 60)) % 24;
    
    // Traffic wave factor: Peak at 10 AM - 2 PM (hour 10 - 14) and 7 PM - 10 PM (hour 19 - 22)
    // Low at 2 AM - 5 AM
    let wave = 0.4 + 0.4 * Math.sin(((hour - 6) / 24) * 2 * Math.PI);
    // Add additional waves
    if (hour >= 10 && hour <= 14) wave += 0.25;
    if (hour >= 19 && hour <= 22) wave += 0.20;
    wave = Math.max(0.15, Math.min(1.0, wave));

    // Base active users
    const baseActiveUsers = Math.round(1500 + wave * 6000 + Math.sin(relativeTick / 10) * 150);
    const usersPerMin = Math.round(baseActiveUsers * 0.18);
    
    // Impact of Chaos Engineering Failures!
    let paymentFailureImpact = !!this.activeChaos['Payment Service'];
    let dbTimeoutImpact = !!this.activeChaos['Order Service'] || !!this.activeChaos['Database Server'];
    let searchServiceLatency = !!this.activeChaos['Search Service'];
    let authServiceFailure = !!this.activeChaos['Auth Service'];
    let generalNetworkCongestion = !!this.activeChaos['API Gateway'];
    let highCpuLoad = !!this.activeChaos['Frontend'];

    // Business KPIs
    let paymentSuccessRate = 99.2 - (Math.random() * 0.5);
    if (paymentFailureImpact) paymentSuccessRate = 35.5 + Math.random() * 10;
    else if (dbTimeoutImpact) paymentSuccessRate = 65.0 + Math.random() * 8;

    let checkoutSucceededCount = Math.round(usersPerMin * 0.08);
    if (paymentFailureImpact) checkoutSucceededCount = Math.round(checkoutSucceededCount * 0.2);
    else if (dbTimeoutImpact) checkoutSucceededCount = Math.round(checkoutSucceededCount * 0.5);
    else if (authServiceFailure) checkoutSucceededCount = Math.round(checkoutSucceededCount * 0.1);

    const averageOrderValue = 98.4 + Math.sin(relativeTick / 20) * 2.5 + (Math.random() * 2);
    const revenuePerMin = checkoutSucceededCount * averageOrderValue;
    const ordersPerMin = checkoutSucceededCount;

    let searchSuccessRate = 99.1 - (Math.random() * 0.4);
    if (searchServiceLatency) searchSuccessRate = 58.2 + Math.random() * 5;

    let inventoryAvailability = 99.8;
    if (!!this.activeChaos['Inventory Service']) inventoryAvailability = 85.0 - (Math.random() * 10);

    const cartAbandonmentRate = Math.min(95, Math.max(45, 68 + (paymentFailureImpact ? 22 : 0) + (dbTimeoutImpact ? 15 : 0) + (Math.random() * 4 - 2)));
    const conversionRate = Math.max(0.2, (checkoutSucceededCount / usersPerMin) * 100);

    const business: BusinessMetrics = {
      revenuePerMin: parseFloat(revenuePerMin.toFixed(2)),
      ordersPerMin: Math.max(0, ordersPerMin),
      usersPerMin,
      activeUsers: baseActiveUsers,
      cartAbandonmentRate: parseFloat(cartAbandonmentRate.toFixed(1)),
      conversionRate: parseFloat(conversionRate.toFixed(2)),
      averageOrderValue: parseFloat(averageOrderValue.toFixed(2)),
      customerLifetimeValue: 345.5,
      refundRate: 1.1 + (Math.random() * 0.3),
      paymentSuccessRate: parseFloat(paymentSuccessRate.toFixed(2)),
      searchSuccessRate: parseFloat(searchSuccessRate.toFixed(2)),
      inventoryAvailability: parseFloat(inventoryAvailability.toFixed(2))
    };

    // Infrastructure performance generator
    const infrastructure: Record<string, ServiceMetrics> = {};
    for (const service of SERVICES) {
      let isServiceInChaos = !!this.activeChaos[service];
      let multiplier = 1.0;
      let errorMultiplier = 1.0;
      let latencyMultiplier = 1.0;

      // Handle chaos triggers specifics
      if (isServiceInChaos) {
        multiplier *= 2.2;
        errorMultiplier *= 35.0;
        latencyMultiplier *= 15.0;
      }

      // Propagate dependencies cascade!
      if (service === 'Frontend') {
        if (generalNetworkCongestion) { latencyMultiplier += 8.0; multiplier += 1.2; }
        if (highCpuLoad) { multiplier += 3.0; latencyMultiplier += 5.0; }
        if (authServiceFailure) { errorMultiplier += 10.0; latencyMultiplier += 2.0; }
        if (paymentFailureImpact) { errorMultiplier += 5.0; }
      }
      if (service === 'API Gateway') {
        if (generalNetworkCongestion) { multiplier += 2.5; errorMultiplier += 15.0; latencyMultiplier += 12.0; }
      }
      if (service === 'Order Service' || service === 'Payment Service') {
        if (dbTimeoutImpact) {
          multiplier += 1.8;
          latencyMultiplier += 25.0;
          errorMultiplier += 40.0;
        }
      }
      if (service === 'Checkout Service') {
        if (paymentFailureImpact) errorMultiplier += 20.0;
        if (dbTimeoutImpact) errorMultiplier += 15.0;
      }

      // Base stats
      const baseRequests = (service === 'Frontend' ? (usersPerMin * 1.5) : (usersPerMin * 0.4));
      const requestRate = parseFloat(Math.max(1, baseRequests / 60).toFixed(1));
      
      const cpuUsage = Math.min(99.9, isServiceInChaos && service === 'Frontend' ? 96.2 + Math.random() * 3 : (12 + (requestRate * 0.15 * multiplier) + (Math.random() * 5)));
      const memoryUsage = Math.min(99.9, isServiceInChaos && service === 'Search Service' ? 94.8 + (this.tickCount * 0.1) % 5 : (32 + (multiplier * 4) + (Math.random() * 4)));
      const networkThroughput = (requestRate * 0.08 * multiplier) + Math.random() * 2;
      const diskUsage = Math.min(100, 48.5 + (this.tickCount * 0.002) % 30);
      const diskIOPS = (requestRate * 0.8 * multiplier) + 40 + Math.random() * 30;
      
      let latency = (10 + (Math.random() * 15)) * latencyMultiplier;
      if (service === 'Recommendation Service') latency += 120; // naturally heavier ML workloads
      if (service === 'Search Service' && searchServiceLatency) latency += 2400; // Database index scan issue

      let errorRate = (0.02 + Math.random() * 0.08) * errorMultiplier;
      if (service === 'Auth Service' && authServiceFailure) errorRate = 18.5 + Math.random() * 15;
      errorRate = Math.min(100, Math.max(0.01, errorRate));

      const restarts = isServiceInChaos && Math.random() < 0.05 ? 1 : 0;

      infrastructure[service] = {
        cpuUsage: parseFloat(cpuUsage.toFixed(1)),
        memoryUsage: parseFloat(memoryUsage.toFixed(1)),
        networkThroughput: parseFloat(networkThroughput.toFixed(2)),
        diskUsage: parseFloat(diskUsage.toFixed(1)),
        diskIOPS: Math.round(diskIOPS),
        containerRestarts: restarts, // Accumulate restarts
        requestRate: parseFloat(requestRate.toFixed(1)),
        errorRate: parseFloat(errorRate.toFixed(3)),
        latency: parseFloat(latency.toFixed(1))
      };
    }

    return { business, infrastructure };
  }

  // Inject Chaos manually
  public injectChaos(service: string, type: string) {
    this.activeChaos[service] = {
      service,
      type,
      active: true,
      intensity: 0.8,
      startedAt: new Date().toISOString()
    };
    
    // Instantly generate a massive Alert & trigger an emergency Incident!
    this.checkAlertThresholds(new Date());
  }

  // Recover Chaos manual/auto
  public recoverChaos(service: string) {
    delete this.activeChaos[service];
    // Heal corresponding incident
    this.state.activeIncidents = this.state.activeIncidents.map(inc => {
      if (inc.affectedServices.includes(service)) {
        return {
          ...inc,
          status: 'RESOLVED',
          endTime: new Date().toISOString()
        };
      }
      return inc;
    });
    // Mark alerts resolved
    this.state.activeAlerts = this.state.activeAlerts.map(alt => {
      if (alt.service === service) {
        return {
          ...alt,
          status: 'RESOLVED',
          updatedAt: new Date().toISOString()
        };
      }
      return alt;
    });
  }

  // Full system incident & alert logic check loop
  private checkAlertThresholds(time: Date) {
    const alerts: Alert[] = [...this.state.activeAlerts.filter(a => a.status !== 'RESOLVED')];
    const incidents: Incident[] = [...this.state.activeIncidents];

    const alertsToTrigger: Omit<Alert, 'id' | 'triggeredAt' | 'updatedAt' | 'status'>[] = [];

    // Evaluate CPU, memory, latency, and error thresholds on active services
    for (const [service, metrics] of Object.entries(this.state.infrastructure)) {
      if (metrics.cpuUsage > 80) {
        alertsToTrigger.push({
          metricName: 'CPU Usage',
          service,
          severity: metrics.cpuUsage > 92 ? 'CRITICAL' : 'WARNING',
          value: `${metrics.cpuUsage}%`,
          threshold: '> 80%',
          message: `Host CPU utilization has exceeded warning threshold of 80% on local deployment group.`
        });
      }
      if (metrics.memoryUsage > 85) {
        alertsToTrigger.push({
          metricName: 'Memory Utilization',
          service,
          severity: metrics.memoryUsage > 92 ? 'CRITICAL' : 'WARNING',
          value: `${metrics.memoryUsage}%`,
          threshold: '> 85%',
          message: `Service JVM residency memory is approaching capacity.`
        });
      }
      if (metrics.errorRate > 5.0) {
        alertsToTrigger.push({
          metricName: 'Service Error Rate',
          service,
          severity: metrics.errorRate > 15.0 ? 'CRITICAL' : 'WARNING',
          value: `${metrics.errorRate.toFixed(2)}%`,
          threshold: '> 5.0%',
          message: `Elevated HTTP 5xx responses detected at HTTP Server connection pool.`
        });
      }
      if (metrics.latency > 500) {
        alertsToTrigger.push({
          metricName: 'Request Latency',
          service,
          severity: metrics.latency > 1500 ? 'CRITICAL' : 'WARNING',
          value: `${metrics.latency.toFixed(0)} ms`,
          threshold: '> 500 ms',
          message: `Tail percentile latency spikes observed in active requests.`
        });
      }
    }

    // Process Business metrics alerts too!
    if (this.state.business.paymentSuccessRate < 90) {
      alertsToTrigger.push({
        metricName: 'Payment Success Rate',
        service: 'Payment Service',
        severity: 'CRITICAL',
        value: `${this.state.business.paymentSuccessRate}%`,
        threshold: '< 90%',
        message: `Widespread checkout financial transaction processing errors occurring upstream.`
      });
    }

    // De-duplicate & merge alerts
    for (const raw of alertsToTrigger) {
      const existing = alerts.find(a => a.service === raw.service && a.metricName === raw.metricName && a.status !== 'RESOLVED');
      if (!existing) {
        const id = this.makeId('alt');
        alerts.push({
          id,
          ...raw,
          status: 'TRIGGERED',
          triggeredAt: time.toISOString(),
          updatedAt: time.toISOString()
        });

        // Generate critical/warn SRE logs representing alarms firing
        this.logBackup.unshift({
          id: this.makeId('log'),
          timestamp: time.toISOString(),
          service: raw.service,
          level: raw.severity === 'CRITICAL' ? 'CRITICAL' : 'WARN',
          message: `[ALARM] ${raw.metricName} is currently ${raw.value} (threshold ${raw.threshold}). Alarm state: TRIGGERED.`
        });
      } else {
        // Update values
        existing.value = raw.value;
        existing.updatedAt = time.toISOString();
      }
    }

    // Auto-assemble alerts into SRE incidents
    const unresolvedAlerts = alerts.filter(a => a.status === 'TRIGGERED' || a.status === 'ACKNOWLEDGED');
    const affectedServicesByAlerts = Array.from(new Set(unresolvedAlerts.map(a => a.service)));

    if (affectedServicesByAlerts.length > 0) {
      // Create or update a unified Incident
      const activeInc = incidents.find(i => i.status === 'ACTIVE');
      if (!activeInc) {
        const primaryService = affectedServicesByAlerts[0];
        const isCritical = unresolvedAlerts.some(a => a.severity === 'CRITICAL');
        const incId = this.makeId('inc');

        incidents.unshift({
          id: incId,
          title: `Telemetry disruption affecting ${primaryService} cluster`,
          severity: isCritical ? 'P1' : 'P2',
          status: 'ACTIVE',
          affectedServices: affectedServicesByAlerts,
          startTime: time.toISOString(),
          alertsCount: unresolvedAlerts.length
        });
      } else {
        // Update services & alert counts
        activeInc.affectedServices = Array.from(new Set([...activeInc.affectedServices, ...affectedServicesByAlerts]));
        activeInc.alertsCount = unresolvedAlerts.length;
        if (unresolvedAlerts.some(a => a.severity === 'CRITICAL')) {
          activeInc.severity = 'P1';
        }
      }
    }

    this.state.activeAlerts = alerts;
    this.state.activeIncidents = incidents;
  }

  // Acknowledge alert helper
  public acknowledgeAlert(alertId: string) {
    this.state.activeAlerts = this.state.activeAlerts.map(a => {
      if (a.id === alertId) {
        return { ...a, status: 'ACKNOWLEDGED', updatedAt: new Date().toISOString() };
      }
      return a;
    });
  }

  // Set narrative results from Gemini response
  public setIncidentNarrative(incidentId: string, narrative: NonNullable<Incident['narrative']>) {
    this.state.activeIncidents = this.state.activeIncidents.map(inc => {
      if (inc.id === incidentId) {
        return { ...inc, narrative };
      }
      return inc;
    });
  }

  // Generate continuous logs & realistic distributed span traces
  private generateTransactionPacket() {
    const time = new Date();
    const traceId = Math.random().toString(16).substring(2, 18) + Math.random().toString(16).substring(2, 18);
    const mockUserIds = ['usr_8e41', 'usr_311b', 'usr_df09', 'usr_fa22', 'usr_c991', 'usr_602f', 'usr_09b5'];
    const userId = mockUserIds[Math.floor(Math.random() * mockUserIds.length)];

    // Random choice of transaction flow
    const flows = ['Checkout Flow', 'Search Flow', 'User Login Flow'];
    const selectedFlow = flows[Math.floor(Math.random() * flows.length)];

    const spans: TraceSpan[] = [];
    const logsAdded: ServiceLog[] = [];

    const rootSpanId = Math.random().toString(16).substring(2, 10);

    // Chaos levels impacts
    const paymentFailureImpact = !!this.activeChaos['Payment Service'];
    const dbImpact = !!this.activeChaos['Database Server'] || !!this.activeChaos['Order Service'];
    const searchSlowness = !!this.activeChaos['Search Service'];
    const authLatency = !!this.activeChaos['Auth Service'];

    if (selectedFlow === 'User Login Flow') {
      // Trace path: Frontend -> API Gateway -> Auth Service -> User Service
      const latency1 = 12 + Math.random() * 15 + (authLatency ? 800 : 0);
      const latency2 = 10 + Math.random() * 10 + (authLatency ? 1500 : 0);
      const latency3 = 25 + Math.random() * 45 + (authLatency ? 2500 : 0);
      const latency4 = 15 + Math.random() * 12;

      const sp1: TraceSpan = {
        spanId: rootSpanId,
        name: 'POST /api/v1/auth/login',
        service: 'Frontend',
        startTime: 0,
        duration: Math.round(latency1 + latency2 + latency3 + latency4),
        status: authLatency ? 'ERROR' : 'OK'
      };
      
      const sp2Id = Math.random().toString(16).substring(2, 10);
      const sp2: TraceSpan = {
        spanId: sp2Id,
        parentSpanId: rootSpanId,
        name: 'ProxyAuthLogin',
        service: 'API Gateway',
        startTime: Math.round(latency1),
        duration: Math.round(latency2 + latency3 + latency4),
        status: authLatency ? 'ERROR' : 'OK'
      };

      const sp3Id = Math.random().toString(16).substring(2, 10);
      const sp3: TraceSpan = {
        spanId: sp3Id,
        parentSpanId: sp2Id,
        name: 'VerifyCredentials',
        service: 'Auth Service',
        startTime: Math.round(latency1 + latency2),
        duration: Math.round(latency3),
        status: authLatency ? 'ERROR' : 'OK',
        metadata: { 'auth.strategy': 'mfa_totp', 'auth.realm': 'merchant_security' }
      };

      const sp4Id = Math.random().toString(16).substring(2, 10);
      const sp4: TraceSpan = {
        spanId: sp4Id,
        parentSpanId: sp3Id,
        name: 'RetrieveUserProfile',
        service: 'User Service',
        startTime: Math.round(latency1 + latency2 + Math.round(latency3 * 0.4)),
        duration: Math.round(latency4),
        status: 'OK'
      };

      spans.push(sp1, sp2, sp3, sp4);

      // Add corresponding JSON logs
      logsAdded.push({
        id: this.makeId('log'),
        timestamp: time.toISOString(),
        service: 'Frontend',
        level: 'INFO',
        message: `HTTP POST /api/v1/auth/login initiated from browser`,
        traceId,
        spanId: rootSpanId,
        userId
      });

      if (authLatency) {
        logsAdded.push({
          id: this.makeId('log'),
          timestamp: time.toISOString(),
          service: 'Auth Service',
          level: 'CRITICAL',
          message: `Redis credentials verification lookup timeout. Server pool exhausted waiting for socket.`,
          traceId,
          spanId: sp3Id,
          userId,
          metadata: { connection_idle: 100, max_pool: 20 }
        });
      } else {
        logsAdded.push({
          id: this.makeId('log'),
          timestamp: time.toISOString(),
          service: 'Auth Service',
          level: 'INFO',
          message: `User password matches digital hash. Proceeding to double-factor token challenge`,
          traceId,
          spanId: sp3Id,
          userId
        });
      }

    } else if (selectedFlow === 'Search Flow') {
      // Trace path: Frontend -> API Gateway -> Search Service -> Product Service -> Inventory Service
      const latency1 = 8 + Math.random() * 10;
      const latency2 = 14 + Math.random() * 12 + (searchSlowness ? 3200 : 0);
      const latency3 = 10 + Math.random() * 15;
      const latency4 = 20 + Math.random() * 30;

      const sp1: TraceSpan = {
        spanId: rootSpanId,
        name: 'GET /api/v1/search',
        service: 'Frontend',
        startTime: 0,
        duration: Math.round(latency1 + latency2 + latency3 + latency4),
        status: 'OK'
      };

      const sp2Id = Math.random().toString(16).substring(2, 10);
      const sp2: TraceSpan = {
        spanId: sp2Id,
        parentSpanId: rootSpanId,
        name: 'ExecuteCatalogSearch',
        service: 'API Gateway',
        startTime: Math.round(latency1),
        duration: Math.round(latency2 + latency3 + latency4),
        status: 'OK'
      };

      const sp3Id = Math.random().toString(16).substring(2, 10);
      const sp3: TraceSpan = {
        spanId: sp3Id,
        parentSpanId: sp2Id,
        name: 'ElasticIndexQuery',
        service: 'Search Service',
        startTime: Math.round(latency1 + latency2),
        duration: Math.round(latency3 + latency4),
        status: 'OK',
        metadata: { 'query.keywords': 'gaming controller ultra hd', 'elasticsearch.hits': 24 }
      };

      const sp4Id = Math.random().toString(16).substring(2, 10);
      const sp4: TraceSpan = {
        spanId: sp4Id,
        parentSpanId: sp3Id,
        name: 'GetCachedProducts',
        service: 'Product Service',
        startTime: Math.round(latency1 + latency2 + latency3),
        duration: Math.round(latency4),
        status: 'OK'
      };

      spans.push(sp1, sp2, sp3, sp4);

      logsAdded.push({
        id: this.makeId('log'),
        timestamp: time.toISOString(),
        service: 'Search Service',
        level: searchSlowness ? 'WARN' : 'INFO',
        message: searchSlowness 
          ? `Slow query execution on index 'products-aws'. Garbage collection triggered twice during compilation.`
          : `Processed ElasticIndexQuery successfully. Hits matching: 24 items in 12ms.`,
        traceId,
        spanId: sp3Id
      });

    } else {
      // Checkout Flow: Frontend -> API Gateway -> Cart Service -> Order Service -> Payment Service -> Notification Service
      const latency1 = 15 + Math.random() * 15;
      const latency2 = 12 + Math.random() * 10;
      const latency3 = 35 + Math.random() * 50 + (dbImpact ? 4000 : 0);
      const latency4 = 85 + Math.random() * 120 + (paymentFailureImpact ? 2500 : 0);
      const latency5 = 45 + Math.random() * 50;

      const isError = paymentFailureImpact || dbImpact;

      const sp1: TraceSpan = {
        spanId: rootSpanId,
        name: 'POST /api/v1/checkout/submit',
        service: 'Frontend',
        startTime: 0,
        duration: Math.round(latency1 + latency2 + latency3 + latency4 + latency5),
        status: isError ? 'ERROR' : 'OK'
      };

      const sp2Id = Math.random().toString(16).substring(2, 10);
      const sp2: TraceSpan = {
        spanId: sp2Id,
        parentSpanId: rootSpanId,
        name: 'ProcessOrderSubmission',
        service: 'API Gateway',
        startTime: Math.round(latency1),
        duration: Math.round(latency2 + latency3 + latency4 + latency5),
        status: isError ? 'ERROR' : 'OK'
      };

      const sp3Id = Math.random().toString(16).substring(2, 10);
      const sp3: TraceSpan = {
        spanId: sp3Id,
        parentSpanId: sp2Id,
        name: 'PersistOrderLifecycle',
        service: 'Order Service',
        startTime: Math.round(latency1 + latency2),
        duration: Math.round(latency3 + latency4),
        status: dbImpact ? 'ERROR' : 'OK',
        metadata: { 'order.id': `ord_${userId.slice(4)}92`, 'order.total': 185.5 }
      };

      const sp4Id = Math.random().toString(16).substring(2, 10);
      const sp4: TraceSpan = {
        spanId: sp4Id,
        parentSpanId: sp3Id,
        name: 'AuthorizeStripeGatewayCharge',
        service: 'Payment Service',
        startTime: Math.round(latency1 + latency2 + latency3),
        duration: Math.round(latency4),
        status: paymentFailureImpact ? 'ERROR' : 'OK',
        metadata: { 'stripe.currency': 'USD', 'stripe.merchant': 'NovaStore eCommerce' }
      };

      const sp5Id = Math.random().toString(16).substring(2, 10);
      const sp5: TraceSpan = {
        spanId: sp5Id,
        parentSpanId: sp4Id,
        name: 'DispatchSMSReceipt',
        service: 'Notification Service',
        startTime: Math.round(latency1 + latency2 + latency3 + latency4),
        duration: Math.round(latency5),
        status: 'OK'
      };

      spans.push(sp1, sp2, sp3, sp4, sp5);

      if (paymentFailureImpact) {
        logsAdded.push({
          id: this.makeId('log'),
          timestamp: time.toISOString(),
          service: 'Payment Service',
          level: 'CRITICAL',
          message: `Stripe API Gateway card clearance failed. Raw code: 402 CardDeclined. Retry pipeline depleted.`,
          traceId,
          spanId: sp4Id,
          userId,
          metadata: { card_issuer_brand: 'Visa', fraud_risk_score: 98.4 }
        });
      } else if (dbImpact) {
        logsAdded.push({
          id: this.makeId('log'),
          timestamp: time.toISOString(),
          service: 'Order Service',
          level: 'ERROR',
          message: `Database PostgreSQL transaction aborted due to timeout (statement_timeout limits triggered after 4000ms).`,
          traceId,
          spanId: sp3Id,
          userId
        });
      } else {
        logsAdded.push({
          id: this.makeId('log'),
          timestamp: time.toISOString(),
          service: 'Order Service',
          level: 'INFO',
          message: `Order ord_e4192 created successfully. Cart cleared from cache store.`,
          traceId,
          spanId: sp3Id,
          userId
        });
        logsAdded.push({
          id: this.makeId('log'),
          timestamp: time.toISOString(),
          service: 'Payment Service',
          level: 'INFO',
          message: `Credit card authorized by Stripe core. Response: 200 OK. Transaction ID: txn_8610a.`,
          traceId,
          spanId: sp4Id,
          userId
        });
      }
    }

    // Assemble Trace
    const traceRecord: DistributedTrace = {
      traceId,
      flowName: selectedFlow,
      timestamp: time.toISOString(),
      duration: spans[0]?.duration || 10,
      spans,
      status: spans.some(s => s.status === 'ERROR') ? 'ERROR' : 'OK'
    };

    // Stase in circular backlogs
    this.logBackup.unshift(...logsAdded);
    this.traceBackup.unshift(traceRecord);

    if (this.logBackup.length > 500) this.logBackup = this.logBackup.slice(0, 500);
    if (this.traceBackup.length > 100) this.traceBackup = this.traceBackup.slice(0, 100);
  }

  // Ticks the simulation forwards by 2 seconds
  public tick(): LiveTelemetryState {
    this.tickCount++;
    const now = new Date();

    // 1. Generate new active metrics
    const parsed = this.generateSyntheticMetrics(now, this.tickCount);
    this.state.timestamp = now.toISOString();
    this.state.business = parsed.business;
    this.state.infrastructure = parsed.infrastructure;

    // 2. Append metrics history point (maintain sliding limit)
    this.history.push({
      timestamp: now.toISOString(),
      business: parsed.business,
      infrastructure: parsed.infrastructure
    });
    if (this.history.length > this.historyLimit) {
      this.history.shift();
    }

    // 3. Make some random transactions
    this.generateTransactionPacket();
    if (Math.random() < 0.4) {
      this.generateTransactionPacket();
    }

    // 4. Feed alerts thresholds
    this.checkAlertThresholds(now);

    // 5. Build telemetry representation in state
    this.state.latestLogs = this.logBackup.slice(0, 50);
    this.state.latestTraces = this.traceBackup.slice(0, 20);
    this.state.chaosTriggers = this.activeChaos;

    // Handle random automated Chaos triggers! (SRE Simulation)
    // Every 50 ticks, if we don't have any chaos active, maybe trigger one randomly
    if (this.tickCount % 45 === 0 && Object.keys(this.activeChaos).length === 0) {
      const candidates = [
        { s: 'Payment Service', t: 'Stripe Gateway Failure' },
        { s: 'Database Server', t: 'Postgres Thread Pool Saturation' },
        { s: 'Search Service', t: 'Elasticsearch Query Index Bottleneck' },
        { s: 'Auth Service', t: 'MFA Redis Cache Eviction Crash' }
      ];
      const selected = candidates[Math.floor(Math.random() * candidates.length)];
      this.injectChaos(selected.s, selected.t);
    }

    return this.state;
  }

  public getFullState(): LiveTelemetryState {
    return {
      ...this.state,
      latestLogs: this.logBackup.slice(0, 50),
      latestTraces: this.traceBackup.slice(0, 20)
    };
  }

  public getHistory() {
    return this.history;
  }
}
