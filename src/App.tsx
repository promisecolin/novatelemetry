import React, { useState, useEffect, useRef } from 'react';
import { 
  Activity, 
  Server, 
  Cpu, 
  Terminal, 
  TrendingUp, 
  AlertTriangle, 
  Zap, 
  Download, 
  Copy, 
  Check, 
  RefreshCw, 
  Search, 
  Layers, 
  ShieldAlert, 
  Clock, 
  Flame, 
  Database, 
  Radio, 
  CheckCircle,
  HelpCircle,
  Code,
  Network,
  Eye,
  FileText
} from 'lucide-react';
import { 
  LiveTelemetryState, 
  BusinessMetrics, 
  ServiceMetrics, 
  Incident, 
  Alert, 
  ServiceLog, 
  DistributedTrace, 
  TraceSpan,
  ChaosTrigger
} from './types';

// List of all 14 simulated services
const SERVICES = [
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

export default function App() {
  const [activeTab, setActiveTab] = useState<'overview' | 'traces' | 'logs' | 'incidents' | 'chaos' | 'aws'>('overview');
  const [state, setState] = useState<LiveTelemetryState | null>(null);
  const [history, setHistory] = useState<{ timestamp: string; business: BusinessMetrics; infrastructure: Record<string, ServiceMetrics> }[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [tickRate, setTickRate] = useState<number>(2000);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Filter States for Logs
  const [logFilterService, setLogFilterService] = useState<string>('');
  const [logFilterLevel, setLogFilterLevel] = useState<string>('');
  const [logSearchQuery, setLogSearchQuery] = useState<string>('');
  const [selectedLogJson, setSelectedLogJson] = useState<ServiceLog | null>(null);

  // Selected Trace State
  const [selectedTrace, setSelectedTrace] = useState<DistributedTrace | null>(null);

  // Selected Incident State for AI Diagnostic
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [generatingNarrative, setGeneratingNarrative] = useState<boolean>(false);
  const [narrativeError, setNarrativeError] = useState<string | null>(null);

  // Selected Config State in AWS Deliverables Tab
  const [selectedConfigTab, setSelectedConfigTab] = useState<'architecture' | 'dockerfile' | 'compose' | 'otelConfig' | 'setupScript' | 'validationScript' | 'testProcedures'>('architecture');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [configPackages, setConfigPackages] = useState<Record<string, string>>({});

  // Fetch telemetry state
  const fetchState = async (showRefreshIndicator = false) => {
    if (showRefreshIndicator) setIsRefreshing(true);
    try {
      const res = await fetch('/api/telemetry/state');
      if (!res.ok) throw new Error('Failed to retrieve synthetic telemetry state');
      const data = await res.json();
      setState(data);
      
      // Auto-set selected trace/incident if not set/deleted
      if (data.latestTraces.length > 0 && !selectedTrace) {
        setSelectedTrace(data.latestTraces[0]);
      }
      setApiError(null);
    } catch (err: any) {
      setApiError(err.message || 'Error syncing observability data');
    } finally {
      setLoading(false);
      if (showRefreshIndicator) setIsRefreshing(false);
    }
  };

  // Fetch metrics history for trend lines
  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/telemetry/history');
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (err) {
      console.error('History metrics sync failed', err);
    }
  };

  // Fetch config packages
  const fetchConfigPackages = async () => {
    try {
      const res = await fetch('/api/packages');
      if (res.ok) {
        const data = await res.json();
        setConfigPackages(data);
      }
    } catch (err) {
      console.error('Failed fetching deliverable package configurations', err);
    }
  };

  // Poll simulator loops
  useEffect(() => {
    fetchState();
    fetchHistory();
    fetchConfigPackages();

    const interval = setInterval(() => {
      fetchState();
      fetchHistory();
    }, tickRate);

    return () => clearInterval(interval);
  }, [tickRate]);

  // Handle Chaos Trigger Injection
  const handleInjectChaos = async (service: string, alarmType: string) => {
    try {
      const res = await fetch('/api/telemetry/chaos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service, type: alarmType }),
      });
      if (res.ok) {
        await fetchState();
      }
    } catch (err) {
      console.error('Injecting failure error:', err);
    }
  };

  // Handle Chaos Healing
  const handleHealChaos = async (service: string) => {
    try {
      const res = await fetch('/api/telemetry/chaos/heal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service }),
      });
      if (res.ok) {
        await fetchState();
      }
    } catch (err) {
      console.error('Heal failure error:', err);
    }
  };

  // Handle Acknowledge Alert
  const handleAcknowledgeAlert = async (alertId: string) => {
    try {
      const res = await fetch('/api/telemetry/alerts/acknowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertId }),
      });
      if (res.ok) {
        await fetchState();
      }
    } catch (err) {
      console.error('Failed acknowledging alarm:', err);
    }
  };

  // Request AI-Powered SRE incident narrative via Gemini 3.5 Flash
  const fetchIncidentNarrative = async (incidentId: string) => {
    setGeneratingNarrative(true);
    setNarrativeError(null);
    try {
      const res = await fetch(`/api/telemetry/narrative/${incidentId}`);
      if (!res.ok) throw new Error('AI Engine failed to compute logs correlation');
      const data = await res.json();
      
      // Update our active selected state immediately with returned Gemini output
      if (state) {
        const updatedIncidents = state.activeIncidents.map(inc => {
          if (inc.id === incidentId) {
            return { ...inc, narrative: data };
          }
          return inc;
        });
        setState({ ...state, activeIncidents: updatedIncidents });
        // Re-focus selected incident
        const target = updatedIncidents.find(i => i.id === incidentId);
        if (target) setSelectedIncident(target);
      }
    } catch (err: any) {
      setNarrativeError(err.message || 'Downstream API processing error');
    } finally {
      setGeneratingNarrative(false);
    }
  };

  // Copy-to-Clipboard tool
  const triggerCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 2500);
  };

  // Download config file helper
  const triggerDownload = (fileName: string, content: string) => {
    const element = document.createElement("a");
    const file = new Blob([content], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = fileName;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6" id="loading-root">
        <div className="flex flex-col items-center space-y-4 max-w-md text-center">
          <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          <h2 className="text-xl font-mono font-bold tracking-tight text-emerald-400">CONNECTING TO OBSERVED CLUSTER</h2>
          <p className="text-slate-400 text-sm">Initialising OpenTelemetry pipeline tracers, seeding synthetic shopping transaction funnels, and mapping microservice node connections...</p>
        </div>
      </div>
    );
  }

  const activeIncidents = state?.activeIncidents || [];
  const activeAlerts = state?.activeAlerts || [];
  const latestLogs = state?.latestLogs || [];
  const latestTraces = state?.latestTraces || [];
  const chaosTriggers = state?.chaosTriggers || {};
  const business = state?.business || {
    revenuePerMin: 0, ordersPerMin: 0, usersPerMin: 0, activeUsers: 0,
    cartAbandonmentRate: 0, conversionRate: 0, averageOrderValue: 0,
    customerLifetimeValue: 0, refundRate: 0, paymentSuccessRate: 0,
    searchSuccessRate: 0, inventoryAvailability: 0
  };

  // Count active failures running in Chaos Engineering Simulator
  const activeChaosCount = Object.keys(chaosTriggers).length;

  return (
    <div className="min-h-screen bg-[#060a13] text-slate-100 font-sans selection:bg-emerald-500 selection:text-slate-900" id="novatelemetry-app">
      
      {/* GLOBAL SRE TOP BAR */}
      <header className="border-b border-slate-900 bg-[#090f1f]/80 backdrop-blur sticky top-0 z-50 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4" id="global-header">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-tr from-emerald-500 to-teal-500 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-500/10">
            <Radio className="w-5 h-5 text-slate-950 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl font-bold font-mono tracking-tight text-slate-100">NovaTelemetry</h1>
              <span className="text-[10px] bg-slate-900 text-slate-400 border border-slate-800 px-1.5 py-0.5 rounded uppercase tracking-wider font-mono">v1.2.0</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">Enterprise Synthetic Observability & OpenTelemetry Platform Daemon</p>
          </div>
        </div>

        {/* CLUSTER DIAGNOSTIC TELEMETRY */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Active Incidents Badge */}
          {activeIncidents.filter(i => i.status === 'ACTIVE').length > 0 ? (
            <div className="flex items-center space-x-1.5 bg-red-950/40 text-red-400 border border-red-900/50 px-2.5 py-1 rounded text-xs font-mono animate-pulse">
              <Flame className="w-3.5 h-3.5" />
              <span>{activeIncidents.filter(i => i.status === 'ACTIVE').length} DEGRADED SYSTEM INCIDENTS</span>
            </div>
          ) : (
            <div className="flex items-center space-x-1.5 bg-emerald-950/30 text-emerald-400 border border-emerald-900/50 px-2.5 py-1 rounded text-xs font-mono">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>ALL SYSTEMS OPERATIONAL</span>
            </div>
          )}

          {/* Active Chaos Test Badge */}
          {activeChaosCount > 0 && (
            <div className="flex items-center space-x-1.5 bg-amber-950/40 text-amber-400 border border-amber-900/50 px-2.5 py-1 rounded text-xs font-mono">
              <Zap className="w-3.5 h-3.5 animate-bounce" />
              <span>{activeChaosCount} CHAOS EXERCISES ACTIVE</span>
            </div>
          )}

          {/* Sync status */}
          <div className="text-slate-500 text-xs font-mono flex items-center space-x-1 border border-slate-900 bg-[#0c1429] px-2.5 py-1 rounded">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>UTC TICK: {new Date(state?.timestamp || '').toLocaleTimeString()}</span>
          </div>

          {/* Dynamic refresh indicators */}
          <button 
            onClick={() => fetchState(true)} 
            disabled={isRefreshing}
            className="p-1 px-2 text-slate-400 hover:text-white border border-slate-800 hover:border-slate-700 rounded bg-slate-900 flex items-center space-x-1 text-xs cursor-pointer disabled:opacity-50"
            title="Manual sync with the pipeline telemetry simulator state."
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin text-emerald-400' : ''}`} />
            <span>FORCE REFRESH</span>
          </button>
        </div>
      </header>

      {/* ERROR BANNER IF COMMUNICATION LOSS */}
      {apiError && (
        <div className="bg-red-950/40 border-b border-red-900/60 text-red-300 p-3 px-6 flex items-center space-x-3 text-sm font-mono animate-slideDown" id="err-banner">
          <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
          <span><strong>Telemetry Connection Disturbed:</strong> {apiError}. Simulator daemon state will retry.</span>
        </div>
      )}

      {/* ROOT DESKTOP LAYOUT GRID */}
      <div className="max-w-[1600px] mx-auto p-4 md:p-6" id="dashboard-body">
        
        {/* TAB SWITCHER */}
        <nav className="flex flex-wrap items-center border-b border-slate-900 mb-6 gap-1" id="main-navigation">
          <button 
            onClick={() => setActiveTab('overview')}
            className={`py-3 px-5 text-sm font-medium font-mono border-b-2 transition-colors flex items-center space-x-2 shrink-0 ${activeTab === 'overview' ? 'border-emerald-500 text-emerald-400 bg-emerald-950/10' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          >
            <Layers className="w-4 h-4" />
            <span>METRICS & SERVICE MAP</span>
          </button>
          
          <button 
            onClick={() => setActiveTab('traces')}
            className={`py-3 px-5 text-sm font-medium font-mono border-b-2 transition-colors flex items-center space-x-2 shrink-0 ${activeTab === 'traces' ? 'border-emerald-500 text-emerald-400 bg-emerald-950/10' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          >
            <Network className="w-4 h-4" />
            <span>DISTRIBUTED TRACES {latestTraces.some(t => t.status === 'ERROR') && <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping"></span>}</span>
          </button>

          <button 
            onClick={() => setActiveTab('logs')}
            className={`py-3 px-5 text-sm font-medium font-mono border-b-2 transition-colors flex items-center space-x-2 shrink-0 ${activeTab === 'logs' ? 'border-emerald-500 text-emerald-400 bg-emerald-950/10' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          >
            <Terminal className="w-4 h-4" />
            <span>LIVE logs STREAM</span>
          </button>

          <button 
            onClick={() => setActiveTab('incidents')}
            className={`py-3 px-5 text-sm font-medium font-mono border-b-2 transition-colors flex items-center space-x-2 shrink-0 ${activeTab === 'incidents' ? 'border-emerald-500 text-emerald-400 bg-emerald-950/10' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>ALERTS & AI INCIDENTS {activeIncidents.filter(i => i.status === 'ACTIVE').length > 0 && <span className="bg-red-500 text-slate-950 text-[10px] font-bold px-1.5 py-0.2 rounded-full animate-pulse">{activeIncidents.filter(i => i.status === 'ACTIVE').length}</span>}</span>
          </button>

          <button 
            onClick={() => setActiveTab('chaos')}
            className={`py-3 px-5 text-sm font-medium font-mono border-b-2 transition-colors flex items-center space-x-2 shrink-0 ${activeTab === 'chaos' ? 'border-emerald-500 text-emerald-400 bg-emerald-950/10' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          >
            <Zap className="w-4 h-4 text-emerald-400" />
            <span>CHAOS CONTROL HUB</span>
          </button>

          <button 
            onClick={() => setActiveTab('aws')}
            className={`py-3 px-5 text-sm font-medium font-mono border-b-2 transition-colors flex items-center space-x-2 shrink-0 ${activeTab === 'aws' ? 'border-emerald-500 text-emerald-400 bg-emerald-950/10' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          >
            <Code className="w-4 h-4" />
            <span>AWS OTEL DELIVERY PACK</span>
          </button>
        </nav>

        {/* ====================================================================== */}
        {/*                           TAB: METRICS & OVERVIEW                     */}
        {/* ====================================================================== */}
        {activeTab === 'overview' && (
          <div className="space-y-6" id="tab-overview">
            
            {/* BUSINESS PERFORMANCE CARD KPIs */}
            <div>
              <div className="flex items-center space-x-2 mb-3">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs uppercase font-mono font-bold tracking-wider text-slate-400">Continuous E-Commerce Business KPIs (Simulated)</h3>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {/* 1. Revenue */}
                <div className="bg-[#090f1f] border border-slate-900 p-3.5 rounded-lg">
                  <div className="text-[10px] font-mono text-slate-500 uppercase">Revenue Per Min</div>
                  <div className="text-lg font-bold text-slate-100 mt-1 font-mono">${business.revenuePerMin.toLocaleString()}</div>
                  <div className="text-[10px] text-emerald-400 font-mono mt-1 flex items-center">
                    <span>Active purchases routing</span>
                  </div>
                </div>
                {/* 2. Conversions */}
                <div className="bg-[#090f1f] border border-slate-900 p-3.5 rounded-lg">
                  <div className="text-[10px] font-mono text-slate-500 uppercase">Conversion Rate</div>
                  <div className="text-lg font-bold text-slate-100 mt-1 font-mono">{business.conversionRate}%</div>
                  <div className="w-full bg-slate-950 h-1 rounded overflow-hidden mt-1.5">
                    <div className="bg-emerald-500 h-full transition-all" style={{ width: `${Math.min(100, business.conversionRate * 12)}%` }}></div>
                  </div>
                </div>
                {/* 3. Abandonment Rate */}
                <div className="bg-[#090f1f] border border-slate-900 p-3.5 rounded-lg">
                  <div className="text-[10px] font-mono text-slate-500 uppercase">Cart Abandonment</div>
                  <div className="text-lg font-bold text-slate-100 mt-1 font-mono text-amber-400">{business.cartAbandonmentRate}%</div>
                  <div className="w-full bg-slate-950 h-1 rounded overflow-hidden mt-1.5">
                    <div className="bg-amber-500 h-full transition-all" style={{ width: `${business.cartAbandonmentRate}%` }}></div>
                  </div>
                </div>
                {/* 4. Active Users */}
                <div className="bg-[#090f1f] border border-slate-900 p-3.5 rounded-lg">
                  <div className="text-[10px] font-mono text-slate-500 uppercase">Active Users</div>
                  <div className="text-lg font-bold text-slate-100 mt-1 font-mono">{business.activeUsers.toLocaleString()}</div>
                  <div className="text-[10px] text-slate-500 font-mono mt-1">Simulated sessions</div>
                </div>
                {/* 5. Payment Success */}
                <div className="bg-[#090f1f] border border-slate-900 p-3.5 rounded-lg">
                  <div className="text-[10px] font-mono text-slate-500 uppercase">Payment Success</div>
                  <div className={`text-lg font-bold mt-1 font-mono ${business.paymentSuccessRate < 90 ? 'text-red-400' : 'text-slate-100'}`}>
                    {business.paymentSuccessRate}%
                  </div>
                  <div className="w-full bg-slate-950 h-1 rounded overflow-hidden mt-1.5">
                    <div className={`h-full transition-all ${business.paymentSuccessRate < 90 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${business.paymentSuccessRate}%` }}></div>
                  </div>
                </div>
                {/* 6. Inventory availability */}
                <div className="bg-[#090f1f] border border-slate-900 p-3.5 rounded-lg">
                  <div className="text-[10px] font-mono text-slate-500 uppercase">Inventory Stock</div>
                  <div className="text-lg font-bold text-slate-100 mt-1 font-mono">{business.inventoryAvailability}%</div>
                  <div className="text-[10px] text-slate-500 font-mono mt-1">Catalog warehouse checks</div>
                </div>
              </div>
            </div>

            {/* DUAL WORKSPACE: INTERACTIVE DEPENDENCY SERVICE MAP & SYSTEM HEALTH METRICS */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* INTERACTIVE COMPREHENSIVE SERVICE MAP DESIGN (7 COLS) */}
              <div className="lg:col-span-12 bg-[#090f1f] border border-slate-900 rounded-lg p-5 flex flex-col justify-between" id="service-map-layout">
                <div className="flex items-center justify-between border-b border-slate-850 pb-3 mb-4">
                  <div className="flex items-center space-x-2">
                    <Layers className="w-4 h-4 text-emerald-400" />
                    <div>
                      <h4 className="text-sm font-bold font-mono text-slate-200">Simulated Microelectronics Retail System Topology (14 Nodes)</h4>
                      <p className="text-slate-500 text-xs">Presents continuous connection loops & operational metrics cascade between upstream clients and underlying data tiers.</p>
                    </div>
                  </div>
                  <span className="text-[10px] bg-slate-950 text-slate-400 border border-slate-900 px-2 py-0.5 rounded font-mono">MAP LEVEL: OTEL EXPORTER V1</span>
                </div>

                {/* GRAPHIC TOPOLOGY */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3 mb-4">
                  {SERVICES.map((srv) => {
                    const metrics = state?.infrastructure[srv] || { cpuUsage: 0, memoryUsage: 0, latency: 0, errorRate: 0, containerRestarts: 0 };
                    const hasChaos = !!chaosTriggers[srv];
                    const isHighError = metrics.errorRate > 5.0;

                    let bgStyle = 'bg-slate-950 border-slate-850 hover:border-slate-700';
                    let textStyle = 'text-slate-300';
                    let pulseIndicator = '';
                    
                    if (hasChaos) {
                      bgStyle = 'bg-red-950/40 border-red-500/70 shadow-lg shadow-red-500/5 animate-pulse';
                      textStyle = 'text-red-400 font-bold';
                      pulseIndicator = '<span class="flex h-2 w-2 relative"><span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span><span class="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span></span>';
                    } else if (isHighError) {
                      bgStyle = 'bg-amber-950/40 border-amber-500/60 shadow-md shadow-amber-500/5';
                      textStyle = 'text-amber-400';
                    }

                    return (
                      <div 
                        key={srv}
                        className={`p-3.5 rounded border transition-all text-left flex flex-col justify-between space-y-2 cursor-pointer ${bgStyle}`}
                        onClick={() => {
                          setLogFilterService(srv);
                          setActiveTab('logs');
                        }}
                        title={`Click to analyze live console logs stream for ${srv}`}
                      >
                        <div className="flex items-center justify-between" id={`node-${srv.replace(/\s+/g, '-').toLowerCase()}`}>
                          <span className={`text-[10px] font-bold font-mono tracking-tight truncate max-w-[80%] ${textStyle}`}>{srv}</span>
                          {hasChaos ? (
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                          ) : isHighError ? (
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          ) : (
                            <span className="w-1 px-1 text-[8px] bg-slate-900 text-slate-500 border border-slate-800 rounded font-mono uppercase">Node</span>
                          )}
                        </div>

                        <div>
                          {/* Mini Stats widget */}
                          <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-1">
                            <span>CPU</span>
                            <span className={metrics.cpuUsage > 80 ? 'text-amber-400 font-bold' : ''}>{metrics.cpuUsage}%</span>
                          </div>
                          <div className="flex justify-between text-[10px] font-mono text-slate-400">
                            <span>LATENCY</span>
                            <span className={metrics.latency > 1000 ? 'text-red-400 font-bold' : ''}>{metrics.latency.toFixed(0)}ms</span>
                          </div>
                          <div className="flex justify-between text-[10px] font-mono text-slate-400">
                            <span>ERR RATE</span>
                            <span className={metrics.errorRate > 1.0 ? 'text-red-400 font-bold' : ''}>{metrics.errorRate.toFixed(2)}%</span>
                          </div>
                        </div>

                        <div className="border-t border-slate-900 pt-1.5 flex justify-between items-center">
                          <span className="text-[8px] font-mono text-slate-500 uppercase">Traced Path</span>
                          <span className="text-[9px] font-mono text-emerald-400 hover:underline">Inspect Logs</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="bg-slate-950/60 rounded border border-slate-850 p-2 text-xs flex flex-wrap gap-4 items-center justify-between text-slate-400 font-mono">
                  <div className="flex items-center space-x-2">
                    <span className="text-slate-500">LEGEND STATUS:</span>
                    <span className="flex items-center space-x-1"><span className="w-2.5 h-2.5 rounded bg-slate-900 border border-slate-800 inline-block"></span> <span>Nominal</span></span>
                    <span className="flex items-center space-x-1"><span className="w-2.5 h-2.5 rounded bg-amber-950 border border-amber-500/50 inline-block"></span> <span>High Latency/Error Warning</span></span>
                    <span className="flex items-center space-x-1"><span className="w-2.5 h-2.5 rounded bg-red-950 border border-red-500/70 inline-block animate-pulse"></span> <span>Chaos failure injected active</span></span>
                  </div>
                  <p className="text-[10px] text-slate-500 uppercase">TIP: Click any node to instantly view its logs stream filters</p>
                </div>
              </div>

              {/* SERVICE INFRASTRUCTURE HEALTH CARD DATA (12 COLS - Bento styled table) */}
              <div className="lg:col-span-12 bg-[#090f1f] border border-slate-900 rounded-lg p-5">
                <div className="flex items-center justify-between border-b border-slate-850 pb-3 mb-4">
                  <div className="flex items-center space-x-2">
                    <Server className="w-4 h-4 text-emerald-400" />
                    <div>
                      <h4 className="text-sm font-bold font-mono text-slate-200">OpenTelemetry Host Metric Registers</h4>
                      <p className="text-slate-500 text-xs">Simulated continuous infrastructure gauges reporting real-time CPU, RAM, network bandwidth, container status and microsecond responses.</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-slate-400">Total Gauges: {SERVICES.length * 9} metrics</span>
                </div>

                {/* Table details */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono" id="infrastructure-dashboard-table">
                    <thead>
                      <tr className="border-b border-slate-900 text-slate-500 text-[10px] uppercase">
                        <th className="py-2.5 pb-3">Service Container Name</th>
                        <th className="py-2.5 pb-3 font-semibold text-center">Status</th>
                        <th className="py-2.5 pb-3 text-right">CPU</th>
                        <th className="py-2.5 pb-3 text-right">Memory (JVM)</th>
                        <th className="py-2.5 pb-3 text-right">Network IO</th>
                        <th className="py-2.5 pb-3 text-right">Disk Usage</th>
                        <th className="py-2.5 pb-3 text-right">Throughput</th>
                        <th className="py-2.5 pb-3 text-right text-emerald-400">Avg Latency</th>
                        <th className="py-2.5 pb-3 text-right">Error Rate</th>
                        <th className="py-2.5 pb-3 text-right">Container Restarts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900">
                      {SERVICES.map((serviceName) => {
                        const m = state?.infrastructure[serviceName] || {
                          cpuUsage: 0, memoryUsage: 0, networkThroughput: 0,
                          diskUsage: 0, diskIOPS: 0, containerRestarts: 0,
                          requestRate: 0, errorRate: 0, latency: 0
                        };
                        const inChaos = !!chaosTriggers[serviceName];
                        const cpuAlert = m.cpuUsage > 80;
                        const memoryAlert = m.memoryUsage > 85;
                        const latencyAlert = m.latency > 1000;
                        const errorAlert = m.errorRate > 5.0;

                        return (
                          <tr key={serviceName} className={`hover:bg-[#0c1429]/50 transition-colors ${inChaos ? 'bg-red-950/10' : ''}`}>
                            <td className="py-2.5 font-bold text-slate-350">{serviceName}</td>
                            <td className="py-2.5 text-center">
                              {inChaos ? (
                                <span className="bg-red-950/60 text-red-400 border border-red-900/50 text-[9px] px-1.5 py-0.5 rounded font-bold tracking-tight uppercase animate-pulse">Degraded</span>
                              ) : errorAlert ? (
                                <span className="bg-amber-950/60 text-amber-400 border border-amber-900/50 text-[9px] px-1.5 py-0.5 rounded tracking-tight uppercase">Warning</span>
                              ) : (
                                <span className="bg-emerald-950/30 text-emerald-400 border border-emerald-900/40 text-[9px] px-1.5 py-0.5 rounded tracking-tight uppercase">Nominal</span>
                              )}
                            </td>
                            <td className={`py-2.5 text-right ${cpuAlert ? 'text-red-400 font-bold' : 'text-slate-300'}`}>{m.cpuUsage.toFixed(1)}%</td>
                            <td className={`py-2.5 text-right ${memoryAlert ? 'text-amber-400 font-bold' : 'text-slate-300'}`}>{m.memoryUsage.toFixed(1)}%</td>
                            <td className="py-2.5 text-right text-slate-400">{m.networkThroughput.toFixed(2)} MB/s</td>
                            <td className="py-2.5 text-right text-slate-400">{m.diskUsage.toFixed(1)}%</td>
                            <td className="py-2.5 text-right text-slate-300">{m.requestRate} req/s</td>
                            <td className={`py-2.5 text-right font-bold ${latencyAlert ? 'text-red-400' : 'text-emerald-400'}`}>
                              {m.latency.toFixed(0)} ms
                            </td>
                            <td className={`py-2.5 text-right font-bold ${errorAlert ? 'text-red-400' : 'text-slate-400'}`}>{m.errorRate.toFixed(3)}%</td>
                            <td className={`py-2.5 text-right ${m.containerRestarts > 0 ? 'text-amber-400 font-bold' : 'text-slate-500'}`}>
                              {m.containerRestarts}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/*                           TAB: DISTRIBUTED TRACES                     */}
        {/* ====================================================================== */}
        {activeTab === 'traces' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="tab-traces">
            
            {/* TRACE INDEX SIDEBAR (5 COLS) */}
            <div className="lg:col-span-5 bg-[#090f1f] border border-slate-900 rounded-lg p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center space-x-2 border-b border-slate-850 pb-3 mb-4">
                  <Network className="w-4 h-4 text-emerald-400" />
                  <div>
                    <h4 className="text-sm font-bold font-mono text-slate-200">Ingested Distributed Traces</h4>
                    <p className="text-slate-500 text-xs">Simulated live trace packages flowing into AWS X-Ray index. Select to view cascading waterfall span trees.</p>
                  </div>
                </div>

                <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
                  {latestTraces.map((trace) => {
                    const isError = trace.status === 'ERROR';
                    const isSelected = selectedTrace?.traceId === trace.traceId;

                    return (
                      <div 
                        key={trace.traceId}
                        onClick={() => setSelectedTrace(trace)}
                        className={`p-3 rounded border text-left cursor-pointer transition-all ${isSelected ? 'bg-[#0c1429] border-emerald-500' : 'bg-slate-950 border-slate-900 hover:border-slate-800'}`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <span className={`text-[11px] font-mono px-1.5 py-0.5 rounded text-slate-950 font-bold ${trace.flowName === 'Checkout Flow' ? 'bg-indigo-400' : trace.flowName === 'Search Flow' ? 'bg-amber-400' : 'bg-teal-400'}`}>
                              {trace.flowName}
                            </span>
                            <div className="text-[10px] text-slate-500 font-mono mt-2 uppercase">Trace-ID: {trace.traceId}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs font-mono font-bold text-slate-200">{trace.duration} ms</div>
                            <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded mt-1.5 inline-block ${isError ? 'bg-red-950 text-red-400 border border-red-900' : 'bg-emerald-950 text-emerald-400 border border-emerald-900'}`}>
                              {trace.status}
                            </span>
                          </div>
                        </div>

                        <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-2.5 pt-2 border-t border-slate-900/60">
                          <span>Spans: {trace.spans.length} hops</span>
                          <span>Timestamp: {new Date(trace.timestamp).toLocaleTimeString()}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-slate-850 pt-3 mt-4 text-[11px] text-slate-500 font-mono text-center uppercase">
                Continuous tracing provided by OpenTelemetry AWS SDK
              </div>
            </div>

            {/* WATERFALL SPANS VISUALIZER (7 COLS) */}
            <div className="lg:col-span-7 bg-[#090f1f] border border-slate-900 rounded-lg p-5">
              {selectedTrace ? (
                <div>
                  <div className="flex justify-between items-center border-b border-slate-850 pb-3 mb-4">
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase font-mono">AWS X-Ray Waterfall Timeline Analyzer</span>
                      <h4 className="text-sm font-bold font-mono text-emerald-400 mt-1">{selectedTrace.flowName} Span Profiler</h4>
                    </div>
                    <span className="text-[10px] bg-slate-950 border border-slate-900 text-slate-400 px-2 py-0.5 rounded font-mono uppercase">
                      TRACE_ID: {selectedTrace.traceId}
                    </span>
                  </div>

                  {/* Summary metric banner */}
                  <div className="grid grid-cols-3 gap-3 bg-slate-950 rounded border border-slate-900 p-3.5 mb-6 text-xs font-mono">
                    <div>
                      <div className="text-slate-500">Execution Block Duration</div>
                      <div className="text-base font-bold text-slate-200 mt-0.5">{selectedTrace.duration} ms</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Service Nodes Visited</div>
                      <div className="text-base font-bold text-slate-200 mt-0.5">
                        {Array.from(new Set(selectedTrace.spans.map(s => s.service))).length} services
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Compliance Status</div>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded border font-bold inline-block mt-1 ${selectedTrace.status === 'ERROR' ? 'bg-red-950 text-red-400 border-red-900 animate-pulse' : 'bg-emerald-950 text-emerald-400 border-emerald-900'}`}>
                        {selectedTrace.status} STATUS
                      </span>
                    </div>
                  </div>

                  {/* Waterfall container panel */}
                  <div className="space-y-4">
                    <div className="flex text-[10px] text-slate-500 uppercase font-mono font-bold pb-1 border-b border-slate-900">
                      <div className="w-[45%]">Span Call & Service Node</div>
                      <div className="w-[15%] text-right font-mono pr-2">Span ID</div>
                      <div className="w-[40%] text-left pl-3">Microsecond Graph Delay Offset Stream</div>
                    </div>

                    {selectedTrace.spans.map((span, index) => {
                      const totalTraceDurationBySpan = selectedTrace.duration;
                      const spanStartOffsetPct = (span.startTime / totalTraceDurationBySpan) * 100;
                      const spanWidthPct = (span.duration / totalTraceDurationBySpan) * 100;
                      const isSpanError = span.status === 'ERROR';

                      return (
                        <div key={span.spanId} className="space-y-1 py-1 hover:bg-slate-950/40 rounded transition-all">
                          <div className="flex text-xs items-center">
                            {/* Service and Call name */}
                            <div className="w-[45%] truncate font-mono text-slate-300 pr-2">
                              <span className="text-[10px] bg-slate-950 text-slate-400 px-1 py-0.2 rounded border border-slate-900 mr-2">
                                {span.service}
                              </span>
                              <span className={`font-semibold ${isSpanError ? 'text-red-400' : 'text-slate-200'}`}>
                                {span.name}
                              </span>
                            </div>

                            {/* Span ID */}
                            <div className="w-[15%] text-right font-mono text-slate-500 pr-2 text-[10px]">
                              {span.spanId}
                            </div>

                            {/* Offset visual bar graph custom representation */}
                            <div className="w-[40%] relative pl-3 flex items-center h-5">
                              {/* Background timeline bounds guide */}
                              <div className="absolute inset-0 border-l border-slate-850 h-full pointer-events-none"></div>
                              
                              {/* Actual width block representation */}
                              <div 
                                className="absolute h-2.5 rounded transition-all group cursor-pointer flex items-center"
                                style={{
                                  left: `calc(12px + ${Math.max(0, Math.min(95, spanStartOffsetPct))}%`,
                                  width: `calc(${Math.max(4, Math.min(100 - spanStartOffsetPct, spanWidthPct))}%`
                                }}
                                title={`${span.duration} ms (starting at +${span.startTime}ms offset)`}
                              >
                                <div className={`w-full h-full rounded ${isSpanError ? 'bg-red-500 shadow shadow-red-500/20' : 'bg-emerald-500 shadow shadow-emerald-500/15'}`} />
                                <span className="absolute left-[105%] whitespace-nowrap text-[9px] font-mono text-slate-500 font-bold">
                                  {span.duration}ms
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Extra metadata block */}
                          {span.metadata && Object.keys(span.metadata).length > 0 && (
                            <div className="flex">
                              <div className="w-[45%] pl-7">
                                <div className="text-[9px] font-mono text-slate-500 bg-slate-950 p-1.5 rounded border border-slate-900">
                                  {Object.entries(span.metadata).map(([k, v]) => (
                                    <div key={k} className="truncate">
                                      <span className="text-emerald-500">{k}:</span> {v}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="bg-[#0c1429] border border-slate-900 rounded p-4.5 text-xs text-slate-400 font-mono mt-8">
                    <p className="font-bold text-slate-200 flex items-center mb-1.5">
                      <HelpCircle className="w-3.5 h-3.5 mr-1 text-emerald-400" />
                      AWS X-Ray Diagnostic Checkpoint
                    </p>
                    <p className="leading-relaxed text-[11px] text-slate-400">
                      These timelines track downstream cascade latency. An increase in parent span transaction totals is often triggered by heavy child queue operations or database transactions blocking connection limits downstream.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="h-96 flex flex-col items-center justify-center text-slate-400 font-mono">
                  <Network className="w-12 h-12 text-slate-600 mb-2" />
                  <p>Inbound distributed traces stream online.</p>
                </div>
              )}
            </div>

          </div>
        )}

        {/* ====================================================================== */}
        {/*                           TAB: LIVE LOGS TERMINAL                     */}
        {/* ====================================================================== */}
        {activeTab === 'logs' && (
          <div className="space-y-4" id="tab-logs">
            
            {/* SEARCH AND FILTERS DOCK */}
            <div className="bg-[#090f1f] border border-slate-900 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                {/* 1. Services Filter */}
                <div className="flex flex-col">
                  <label className="text-[10px] text-slate-500 font-mono uppercase mb-1">Target Service Node</label>
                  <select 
                    value={logFilterService} 
                    onChange={(e) => setLogFilterService(e.target.value)}
                    className="bg-slate-950 border border-slate-900 rounded px-2.5 py-1.5 text-xs font-mono text-slate-300 outline-none focus:border-emerald-550"
                  >
                    <option value="">All Services ({SERVICES.length})</option>
                    {SERVICES.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                {/* 2. Log Level Filter */}
                <div className="flex flex-col">
                  <label className="text-[10px] text-slate-500 font-mono uppercase mb-1">Severity Type</label>
                  <select 
                    value={logFilterLevel} 
                    onChange={(e) => setLogFilterLevel(e.target.value)}
                    className="bg-slate-950 border border-slate-900 rounded px-2.5 py-1.5 text-xs font-mono text-slate-300 outline-none focus:border-emerald-550"
                  >
                    <option value="">All Levels</option>
                    <option value="INFO">INFO</option>
                    <option value="WARN">WARN</option>
                    <option value="ERROR">ERROR</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>

                {/* 3. Text Search Term */}
                <div className="flex flex-col">
                  <label className="text-[10px] text-slate-500 font-mono uppercase mb-1">Text Match / Trace-ID</label>
                  <div className="relative">
                    <input 
                      type="text" 
                      value={logSearchQuery}
                      onChange={(e) => setLogSearchQuery(e.target.value)}
                      placeholder="e.g. timeout, Stripe, trace..."
                      className="bg-slate-950 border border-slate-900 rounded pl-8 pr-3 py-1.5 text-xs font-mono text-slate-300 outline-none focus:border-emerald-550 w-64"
                    />
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                  </div>
                </div>
              </div>

              {/* Reset trigger */}
              <button 
                onClick={() => {
                  setLogFilterService('');
                  setLogFilterLevel('');
                  setLogSearchQuery('');
                }}
                className="p-1.5 px-3 hover:bg-slate-900 border border-slate-900 hover:border-slate-800 rounded bg-[#060a13] text-xs font-mono cursor-pointer transition-all uppercase"
              >
                Clear Filters
              </button>
            </div>

            {/* DUAL SCREEN LOG PANELS */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* TERMINAL EMULATOR (8 COLS) */}
              <div className="lg:col-span-8 bg-[#02050b] border border-slate-900 rounded-lg overflow-hidden flex flex-col justify-between h-[600px]">
                {/* Header title */}
                <div className="bg-slate-950/60 border-b border-slate-900 p-3 px-4 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Terminal className="w-4 h-4 text-emerald-400 animate-pulse" />
                    <span className="text-xs font-bold font-mono tracking-tight text-slate-300">OTel JSON Structured Exporter Logs</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 uppercase">Stream pace: 2000ms updates</span>
                </div>

                {/* Logs Terminal window */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-xs">
                  {latestLogs
                    .filter(log => {
                      if (logFilterService && log.service.toLowerCase() !== logFilterService.toLowerCase()) return false;
                      if (logFilterLevel && log.level.toLowerCase() !== logFilterLevel.toLowerCase()) return false;
                      if (logSearchQuery) {
                        const term = logSearchQuery.toLowerCase();
                        const msgMatch = log.message.toLowerCase().includes(term);
                        const traceMatch = log.traceId?.toLowerCase().includes(term);
                        const userMatch = log.userId?.toLowerCase().includes(term);
                        if (!msgMatch && !traceMatch && !userMatch) return false;
                      }
                      return true;
                    })
                    .map((log) => {
                      let levelColor = 'text-slate-400 bg-slate-950 border-slate-900';
                      if (log.level === 'CRITICAL') levelColor = 'text-red-400 bg-red-950/30 border-red-900/60 font-bold';
                      else if (log.level === 'ERROR') levelColor = 'text-red-300 bg-red-900/10 border-red-900/40';
                      else if (log.level === 'WARN') levelColor = 'text-amber-400 bg-amber-950/20 border-amber-900/40';
                      else if (log.level === 'INFO') levelColor = 'text-emerald-400 bg-emerald-950/10 border-emerald-900/30';

                      return (
                        <div 
                          key={log.id} 
                          onClick={() => setSelectedLogJson(log)}
                          className="p-2 border-b border-slate-950 hover:bg-[#060c1d]/30 cursor-pointer rounded flex flex-col md:flex-row md:items-start gap-2 transition-all"
                        >
                          {/* Time */}
                          <span className="text-[10px] text-slate-500 tracking-tighter w-20 shrink-0">
                            {new Date(log.timestamp).toLocaleTimeString()}
                          </span>

                          {/* Service tag */}
                          <span className="text-[10px] bg-slate-950 text-slate-400 px-1.5 py-0.2 rounded border border-slate-900 w-28 text-center shrink-0 truncate">
                            {log.service}
                          </span>

                          {/* Level badge */}
                          <span className={`text-[9px] border px-1.5 py-0.2 rounded w-16 text-center text-[10px] shrink-0 ${levelColor}`}>
                            {log.level}
                          </span>

                          {/* Msg */}
                          <p className="text-slate-300 truncate max-w-full md:max-w-[40%] flex-1 pl-1">
                            {log.message}
                          </p>

                          {/* Trace correlation ID if available */}
                          {log.traceId ? (
                            <span className="text-[10px] bg-indigo-950/20 border border-indigo-900/40 text-indigo-400 px-1.5 py-0.2 rounded font-mono shrink-0 ml-auto">
                              Trace: {log.traceId.slice(0, 8)}...
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-600 shrink-0 select-none ml-auto">No-trace</span>
                          )}
                        </div>
                      );
                    })}

                  {latestLogs.length === 0 && (
                    <div className="h-64 flex items-center justify-center text-slate-500 font-mono text-center">
                      Waiting for shopping simulation transactions activity logs...
                    </div>
                  )}
                </div>

                <div className="bg-slate-950 border-t border-slate-900 p-2 px-4 text-[10px] font-mono text-slate-500 uppercase flex justify-between">
                  <span>Filtered Stream Limit: 50 packets</span>
                  <span>TIP: Select any line to parse full JSON properties</span>
                </div>
              </div>

              {/* DETAILS AND PROPERTIES CONTAINER (4 COL) */}
              <div className="lg:col-span-4 bg-[#090f1f] border border-slate-900 rounded-lg p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center space-x-2 border-b border-slate-850 pb-3 mb-4">
                    <Code className="w-4 h-4 text-emerald-400" />
                    <div>
                      <h4 className="text-sm font-bold font-mono text-slate-200">Log Properties Insights</h4>
                      <p className="text-slate-500 text-xs">Decodes individual structured log schemas showing precise OpenTelemetry correlation metrics.</p>
                    </div>
                  </div>

                  {selectedLogJson ? (
                    <div className="space-y-4 font-mono text-xs">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase block">Log record identifier</span>
                        <span className="text-slate-200 font-bold block">{selectedLogJson.id}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-900">
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase block">Timestamp</span>
                          <span className="text-slate-200 text-[11px] block">{new Date(selectedLogJson.timestamp).toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase block">Log Level</span>
                          <span className="text-slate-200 text-[11px] block font-bold">{selectedLogJson.level}</span>
                        </div>
                      </div>

                      <div className="space-y-2 pb-3 border-b border-slate-900">
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase block">Structured Message Content</span>
                          <p className="text-slate-200 font-medium leading-relaxed bg-slate-950 p-2.5 rounded border border-slate-900">
                            {selectedLogJson.message}
                          </p>
                        </div>
                      </div>

                      {/* AWS SDK Correlation details */}
                      <div className="space-y-2 bg-[#060a13] p-3 rounded border border-slate-900 text-[11px]">
                        <div className="text-[10px] text-slate-400 font-bold uppercase mb-1.5 border-b border-slate-900 pb-0.5">AWS X-Ray Correlations</div>
                        <div>
                          <span className="text-slate-500 mr-2 uppercase">TraceId:</span>
                          <span className="text-indigo-400 select-all font-bold">
                            {selectedLogJson.traceId || 'null (un-instrumented)'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 mr-2 uppercase">SpanId:</span>
                          <span className="text-indigo-400 select-all font-bold">
                            {selectedLogJson.spanId || 'null'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 mr-2 uppercase">UserID:</span>
                          <span className="text-teal-400 font-bold">
                            {selectedLogJson.userId || 'Guest Session'}
                          </span>
                        </div>
                      </div>

                      {selectedLogJson.metadata && Object.keys(selectedLogJson.metadata).length > 0 && (
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase block mb-1">Payload metadata (JSON)</span>
                          <pre className="bg-slate-950 border border-slate-900 rounded p-2.5 text-[9px] text-slate-300 overflow-x-auto">
                            {JSON.stringify(selectedLogJson.metadata, null, 2)}
                          </pre>
                        </div>
                      )}

                    </div>
                  ) : (
                    <div className="h-64 flex flex-col items-center justify-center text-slate-400 font-mono text-center">
                      <Terminal className="w-8 h-8 text-slate-600 mb-2" />
                      <p>Select a structured trace record inside the terminal panel on the left to examine OTel parameter structures.</p>
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-850 pt-3 mt-4 text-[10px] text-slate-500 font-mono text-center uppercase">
                  Telemetry schema fully compliant with AWS CloudWatch Logs Insights
                </div>
              </div>

            </div>

          </div>
        )}

        {/* ====================================================================== */}
        {/*                           TAB: ALERTS & INCIDENT ROOM                 */}
        {/* ====================================================================== */}
        {activeTab === 'incidents' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="tab-incidents">
            
            {/* INCIDENTS DIRECTORY (5 COLS) */}
            <div className="lg:col-span-12 xl:col-span-5 bg-[#090f1f] border border-slate-900 rounded-lg p-5">
              <div className="flex items-center justify-between border-b border-slate-850 pb-3 mb-4">
                <div className="flex items-center space-x-2">
                  <ShieldAlert className="w-4 h-4 text-emerald-400" />
                  <div>
                    <h4 className="text-sm font-bold font-mono text-slate-200">Incident Severity Board (SRE Desk)</h4>
                    <p className="text-slate-500 text-xs">Presents automated incident aggregation bundles. Select any ticket to load the interactive SRE root cause analysis advisor.</p>
                  </div>
                </div>
              </div>

              {/* Active list */}
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {activeIncidents.map((inc) => {
                  const isActive = inc.status === 'ACTIVE';
                  const isSelected = selectedIncident?.id === inc.id;

                  let severityColor = 'bg-slate-900 border-slate-800 text-slate-400';
                  if (inc.severity === 'P1') severityColor = 'bg-red-950/60 border-red-500/70 text-red-400 font-bold';
                  else if (inc.severity === 'P2') severityColor = 'bg-amber-950/40 border-amber-500/60 text-amber-400';
                  else if (inc.severity === 'P3') severityColor = 'bg-yellow-950/20 border-yellow-800/40 text-yellow-300';

                  return (
                    <div 
                      key={inc.id}
                      onClick={() => setSelectedIncident(inc)}
                      className={`p-4 rounded border text-left cursor-pointer transition-all ${isSelected ? 'bg-[#0c1429] border-emerald-500' : 'bg-slate-950 border-slate-900 hover:border-slate-850'}`}
                    >
                      <div className="flex justify-between items-start">
                        <span className={`text-[9px] border px-2 py-0.5 rounded uppercase font-mono tracking-tight ${severityColor}`}>
                          {inc.severity} Severity
                        </span>
                        <div className="text-right">
                          <span className={`text-[9px] px-2 py-0.5 rounded font-mono ${isActive ? 'bg-red-950 text-red-400 border border-red-900 animate-pulse' : 'bg-emerald-950 text-emerald-400 border border-emerald-900'}`}>
                            {inc.status}
                          </span>
                        </div>
                      </div>

                      <h5 className="font-bold text-sm tracking-tight text-slate-100 mt-2 font-mono leading-tight">
                        {inc.title}
                      </h5>

                      <div className="mt-3 space-y-1.5 text-xs font-mono text-slate-400">
                        <div>
                          <span className="text-slate-500">AFFECTED NODES:</span>{' '}
                          <span className="text-slate-350">{inc.affectedServices.join(', ')}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">TRIGGERED ALARMS COUNT:</span>{' '}
                          <span className="text-slate-350 font-bold">{inc.alertsCount} firing alarms</span>
                        </div>
                        <div>
                          <span className="text-slate-500">START TIMESTAMP:</span>{' '}
                          <span className="text-slate-350">{new Date(inc.startTime).toLocaleTimeString()}</span>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-900/60 flex justify-between items-center text-[10px] font-mono text-emerald-400">
                        <span>OTEL ALARM BUNDLE</span>
                        <span className="hover:underline flex items-center">
                          <Eye className="w-3.5 h-3.5 mr-1" />
                          Load Diagnostic Review
                        </span>
                      </div>
                    </div>
                  );
                })}

                {activeIncidents.length === 0 && (
                  <div className="h-64 flex flex-col items-center justify-center text-slate-500 font-mono text-center">
                    All continuous metrics limits are currently within nominal targets.
                  </div>
                )}
              </div>
            </div>

            {/* AI NARRATIVE & RESOLUTION ROOM (7 COLS - GEMINI-DRIVEN DIAGNOSTIC CHAT) */}
            <div className="lg:col-span-12 xl:col-span-7 bg-[#090f1f] border border-slate-900 rounded-lg p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-slate-850 pb-3 mb-4">
                  <div className="flex items-center space-x-2">
                    <Radio className="w-4 h-4 text-emerald-400" />
                    <div>
                      <h4 className="text-sm font-bold font-mono text-slate-200">AI-Powered SRE root cause analysis Diagnostic Advisor</h4>
                      <p className="text-slate-500 text-xs">Synchronizes telemetry variables, correlates events logs and prompts Gemini model to pinpoint underlying failure dynamics.</p>
                    </div>
                  </div>
                  <span className="text-[10px] bg-indigo-950/20 border border-indigo-900/40 text-indigo-400 px-2 py-0.5 rounded font-mono uppercase">
                    GEMINI MODEL: 3.5 FLASH
                  </span>
                </div>

                {selectedIncident ? (
                  <div className="space-y-6">
                    {/* Active alarm list header */}
                    <div className="bg-slate-950 p-4 rounded-lg border border-slate-900 shadow-inner">
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">Currently correlation diagnostic indices</span>
                        <span className="text-[10px] font-mono text-slate-400 bg-slate-900 border border-slate-800 px-2 py-0.2 rounded">Incident ID: {selectedIncident.id}</span>
                      </div>
                      
                      <div className="space-y-2">
                        {/* Summary status tag */}
                        <div className="flex justify-between text-xs font-mono border-b border-slate-900 pb-2">
                          <span className="text-slate-400 font-bold">Severity Classification:</span>
                          <span className="text-red-400">{selectedIncident.severity} Escalation Node</span>
                        </div>
                        <div className="flex justify-between text-xs font-mono border-b border-slate-900 pb-2">
                          <span className="text-slate-400 font-bold">Impacted Infrastructure Hops:</span>
                          <span className="text-slate-300">{selectedIncident.affectedServices.join(', ')}</span>
                        </div>
                      </div>
                    </div>

                    {/* GEMINI DIAGNOSTIC WORKSPACE RESULTS CONTAINER */}
                    {selectedIncident.narrative ? (
                      <div className="space-y-6 font-mono text-xs">
                        
                        {/* 1. Incident Description */}
                        <div>
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-2 flex items-center">
                            <span className="w-1.5 h-3 bg-emerald-500 inline-block mr-2 rounded-sm" />
                            Incident Technical Description
                          </div>
                          <p className="text-slate-250 leading-relaxed bg-[#060a13] p-3.5 rounded border border-slate-900">
                            {selectedIncident.narrative.description}
                          </p>
                        </div>

                        {/* 2. SRE Root Cause Analysis */}
                        <div>
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-2 flex items-center">
                            <span className="w-1.5 h-3 bg-red-500 inline-block mr-2 rounded-sm" />
                            SRE Root Cause Diagnostics (RCA)
                          </div>
                          <p className="text-slate-250 leading-relaxed bg-[#060a13] p-3.5 rounded border border-slate-900">
                            {selectedIncident.narrative.rootCause}
                          </p>
                        </div>

                        {/* 3. Business Financial Impact */}
                        <div>
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-2 flex items-center">
                            <span className="w-1.5 h-3 bg-amber-500 inline-block mr-2 rounded-sm" />
                            E-Commerce Business Financial Downstream Impact
                          </div>
                          <p className="text-slate-250 leading-relaxed bg-[#060a13] p-3.5 rounded border border-slate-900 text-amber-350">
                            {selectedIncident.narrative.businessImpact}
                          </p>
                        </div>

                        {/* 4. AWS SRE Resolution Command Blocks */}
                        <div>
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-2 flex items-center">
                            <span className="w-1.5 h-3 bg-indigo-500 inline-block mr-2 rounded-sm" />
                            AWS Cloud SRE Mitigation Procedures
                          </div>
                          <div className="space-y-2">
                            {selectedIncident.narrative.recommendedActions.map((act, i) => (
                              <div key={i} className="bg-slate-950 p-3 rounded border border-slate-900 flex items-start space-x-2">
                                <span className="bg-slate-905 border border-slate-900 text-slate-500 w-5 h-5 flex items-center justify-center rounded text-[10px] shrink-0 font-bold">{i+1}</span>
                                <div className="text-slate-250 text-wrap whitespace-pre-wrap">{act}</div>
                              </div>
                            ))}
                          </div>
                        </div>

                      </div>
                    ) : (
                      <div className="py-12 bg-slate-950 rounded border border-slate-900 text-center flex flex-col items-center justify-center px-6">
                        <Activity className="w-12 h-12 text-slate-700 mb-2 animate-pulse" />
                        <h5 className="font-bold text-sm tracking-tight text-slate-400 font-mono">No analysis generated for this incident</h5>
                        <p className="text-slate-500 text-xs mt-1 max-w-sm font-mono leading-relaxed">
                          Request the integrated AI SRE Diagnostic Assistant to analyze active telemetry models variables and print the automated root-cause narrative.
                        </p>
                        
                        <button
                          onClick={() => fetchIncidentNarrative(selectedIncident.id)}
                          disabled={generatingNarrative}
                          className="mt-4 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-955 font-bold font-mono text-xs rounded cursor-pointer transition-all uppercase flex items-center space-x-2"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>{generatingNarrative ? 'GENERATING SRE DIAGNOSTICS...' : 'GENERATE AI INCIDENT NARRATIVE'}</span>
                        </button>
                      </div>
                    )}

                    {/* Generate narrative triggers manually */}
                    {selectedIncident.narrative && (
                      <div className="pt-4 border-t border-slate-900/60 flex justify-between items-center">
                        <button
                          onClick={() => fetchIncidentNarrative(selectedIncident.id)}
                          disabled={generatingNarrative}
                          className="px-3 py-1.5 bg-[#0c1429] border border-slate-800 hover:border-slate-700 text-slate-200 font-bold font-mono text-xs rounded cursor-pointer transition-all uppercase flex items-center space-x-2"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${generatingNarrative ? 'animate-spin' : ''}`} />
                          <span>{generatingNarrative ? 'Evaluating variables models...' : 'RE-RUN AI TELEMETRY ANALYSIS'}</span>
                        </button>
                        <span className="text-[10px] font-mono text-slate-500 uppercase">Analysis grounded in Live metrics, logs, and alarms</span>
                      </div>
                    )}

                  </div>
                ) : (
                  <div className="h-64 flex flex-col items-center justify-center text-slate-400 font-mono text-center">
                    <ShieldAlert className="w-12 h-12 text-slate-700 mb-2" />
                    <p>SRE incident room is currently nominal.</p>
                    <p className="text-xs text-slate-500 max-w-xs mt-1">Select an incident from the left directory column to load deep-dive variables correlation review metrics.</p>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-850 pt-3 mt-4 text-[10px] text-slate-500 font-mono text-center uppercase">
                Diagnostic telemetry utilizes deep context correlation filters
              </div>
            </div>

          </div>
        )}

        {/* ====================================================================== */}
        {/*                           TAB: CHAOS ENGINEERING                      */}
        {/* ====================================================================== */}
        {activeTab === 'chaos' && (
          <div className="space-y-6" id="tab-chaos">
            
            {/* CHAOS INTRO DUCTORY SRE CARD */}
            <div className="bg-[#590d18]/15 border border-red-950/70 rounded-lg p-5 flex flex-col md:flex-row items-center justify-between gap-5 leading-normal">
              <div className="space-y-1.5">
                <h3 className="text-base font-bold font-mono text-red-400 flex items-center">
                  <Flame className="w-5 h-5 mr-2 animate-bounce" />
                  SRE Chaos Engineering failure Injection Suite
                </h3>
                <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                  Chaos Engineering checks real-time resiliency metrics by manually injecting real, simulated network timeouts and hardware thread loops. Watch downstream services instantly trigger alerts and alarms cascades, then fire up the AI-Assistant to auto-aggregate the failures!
                </p>
              </div>
              <div className="shrink-0 flex items-center space-x-2">
                <span className="text-[10px] font-mono bg-red-950/40 text-red-400 border border-red-900 border-dashed p-1.5 px-3 rounded uppercase">
                  Simulating production resilience
                </span>
              </div>
            </div>

            {/* SELECTION PANEL */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              
              {/* Option 1: Payment failure */}
              <div className="bg-[#090f1f] border border-slate-900 rounded-lg p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-mono text-[10px] uppercase">Service: Payment Service</span>
                    {chaosTriggers['Payment Service'] ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping"></span>
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-700"></span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold font-mono text-slate-200 mt-2">Stripe Payment Gateway failure</h4>
                  <p className="text-xs text-slate-400 mt-1 pb-2 border-b border-slate-900" style={{ contentVisibility: 'auto' }}>
                    Simulates credit card declination API errors during submit triggers downstream. Drops transaction clearances upstream.
                  </p>
                </div>
                <div>
                  {chaosTriggers['Payment Service'] ? (
                    <button 
                      onClick={() => handleHealChaos('Payment Service')}
                      className="w-full py-1.5 bg-emerald-950 border border-emerald-900 hover:border-emerald-800 text-emerald-400 font-bold font-mono text-xs rounded uppercase cursor-pointer"
                    >
                      Restore Payment Gateway
                    </button>
                  ) : (
                    <button 
                      onClick={() => handleInjectChaos('Payment Service', 'Stripe Gateway Failure')}
                      className="w-full py-1.5 bg-red-950 border border-red-900 hover:border-red-800 text-red-400 font-bold font-mono text-xs rounded uppercase cursor-pointer"
                    >
                      Inject Gateway Timeout
                    </button>
                  )}
                </div>
              </div>

              {/* Option 2: Database postgres saturation */}
              <div className="bg-[#090f1f] border border-slate-900 rounded-lg p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-mono text-[10px] uppercase">Service: Database Server</span>
                    {chaosTriggers['Database Server'] ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping"></span>
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-700"></span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold font-mono text-slate-200 mt-2">Postgres thread Pool Saturation</h4>
                  <p className="text-xs text-slate-400 mt-1 pb-2 border-b border-slate-900" style={{ contentVisibility: 'auto' }}>
                    Artificially exhausts PostgreSQL thread connections waiting queue. Disturbs order persistance flows cascade upstream.
                  </p>
                </div>
                <div>
                  {chaosTriggers['Database Server'] ? (
                    <button 
                      onClick={() => handleHealChaos('Database Server')}
                      className="w-full py-1.5 bg-emerald-950 border border-emerald-900 hover:border-emerald-800 text-emerald-400 font-bold font-mono text-xs rounded uppercase cursor-pointer"
                    >
                      Restore Postgres Server
                    </button>
                  ) : (
                    <button 
                      onClick={() => handleInjectChaos('Database Server', 'Postgres Thread Pool Saturation')}
                      className="w-full py-1.5 bg-red-950 border border-red-900 hover:border-red-800 text-red-400 font-bold font-mono text-xs rounded uppercase cursor-pointer"
                    >
                      Saturate SQL Connections
                    </button>
                  )}
                </div>
              </div>

              {/* Option 3: Search indexing bottleneck */}
              <div className="bg-[#090f1f] border border-slate-900 rounded-lg p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-mono text-[10px] uppercase">Service: Search Service</span>
                    {chaosTriggers['Search Service'] ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping"></span>
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-700"></span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold font-mono text-slate-200 mt-2">Elasticsearch indexing Bottleneck</h4>
                  <p className="text-xs text-slate-400 mt-1 pb-2 border-b border-slate-900" style={{ contentVisibility: 'auto' }}>
                    Generates severe garbage collection pauses on Lucene catalog directories. Adds heavy search delay.
                  </p>
                </div>
                <div>
                  {chaosTriggers['Search Service'] ? (
                    <button 
                      onClick={() => handleHealChaos('Search Service')}
                      className="w-full py-1.5 bg-emerald-950 border border-emerald-900 hover:border-emerald-800 text-emerald-400 font-bold font-mono text-xs rounded uppercase cursor-pointer"
                    >
                      Restore Elastic Indexes
                    </button>
                  ) : (
                    <button 
                      onClick={() => handleInjectChaos('Search Service', 'Elasticsearch Query Index Bottleneck')}
                      className="w-full py-1.5 bg-red-950 border border-red-900 hover:border-red-800 text-red-400 font-bold font-mono text-xs rounded uppercase cursor-pointer"
                    >
                      Exhaust Search Indexes
                    </button>
                  )}
                </div>
              </div>

              {/* Option 4: Auth cache eviction crash */}
              <div className="bg-[#090f1f] border border-slate-900 rounded-lg p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-mono text-[10px] uppercase">Service: Auth Service</span>
                    {chaosTriggers['Auth Service'] ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping"></span>
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-700"></span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold font-mono text-slate-200 mt-2">Redis Cache Eviction Lockout</h4>
                  <p className="text-xs text-slate-400 mt-1 pb-2 border-b border-slate-900" style={{ contentVisibility: 'auto' }}>
                    Removes all live sessions keys in Redis cluster cache. Prompts widespread registration/MFA login gateway loop block errors.
                  </p>
                </div>
                <div>
                  {chaosTriggers['Auth Service'] ? (
                    <button 
                      onClick={() => handleHealChaos('Auth Service')}
                      className="w-full py-1.5 bg-emerald-950 border border-emerald-900 hover:border-emerald-800 text-emerald-400 font-bold font-mono text-xs rounded uppercase cursor-pointer"
                    >
                      Heal Session Cache
                    </button>
                  ) : (
                    <button 
                      onClick={() => handleInjectChaos('Auth Service', 'MFA Redis Cache Eviction Crash')}
                      className="w-full py-1.5 bg-red-950 border border-red-900 hover:border-red-800 text-red-400 font-bold font-mono text-xs rounded uppercase cursor-pointer"
                    >
                      Crash Redis Session Cache
                    </button>
                  )}
                </div>
              </div>

            </div>

            {/* HEAL ALL EMERGENCY MASTER TOGGLE BUTTON */}
            {activeChaosCount > 0 && (
              <div className="bg-[#0c1429] p-5 rounded-lg border border-slate-900 flex justify-between items-center">
                <div className="flex items-center space-x-3">
                  <Database className="w-5 h-5 text-emerald-400 animate-pulse" />
                  <div>
                    <h5 className="font-mono font-bold text-sm text-slate-100">Simulate Automatic SRE Self-Healing Engine Rollback</h5>
                    <p className="text-slate-400 text-xs mt-0.5">Cleans and flushes all synthetic failures from container memories and restarts system daemons back to nominal targets.</p>
                  </div>
                </div>

                <button 
                  onClick={async () => {
                    for (const s of Object.keys(chaosTriggers)) {
                      await handleHealChaos(s);
                    }
                  }}
                  className="px-5 py-2 hover:bg-emerald-400 bg-emerald-500 text-slate-950 font-bold font-mono text-xs rounded cursor-pointer transition-all uppercase"
                >
                  ROLL BACK CHAOS ALL SYSTEMS NOMINAL
                </button>
              </div>
            )}
          </div>
        )}

        {/* ====================================================================== */}
        {/*                           TAB: AWS OTEL DELIVERY PACK                 */}
        {/* ====================================================================== */}
        {activeTab === 'aws' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="tab-aws">
            
            {/* CONFIG PACKAGES NAVIGATION BAR (3 COLS) */}
            <div className="lg:col-span-3 bg-[#090f1f] border border-slate-900 rounded-lg p-5">
              <div className="border-b border-slate-850 pb-3 mb-4">
                <h4 className="text-sm font-bold font-mono text-slate-200">AWS Observability Packages</h4>
                <p className="text-slate-500 text-xs">Direct OpenTelemetry Collector pipeline integrations configurations ready to spin up alongside AWS infrastructure.</p>
              </div>

              <div className="space-y-1">
                {[
                  { id: 'architecture', title: 'System Architecture Design', icon: Layers, filename: 'architecture.txt' },
                  { id: 'dockerfile', title: 'Dockerfile multi-stage', icon: Server, filename: 'Dockerfile' },
                  { id: 'compose', title: 'docker-compose.yml (ADOT)', icon: Database, filename: 'docker-compose.yml' },
                  { id: 'otelConfig', title: 'otel-collector-config.yaml', icon: Code, filename: 'otel-collector-config.yaml' },
                  { id: 'setupScript', title: 'setup-adot.sh (EC2 target)', icon: FileText, filename: 'setup-adot.sh' },
                  { id: 'validationScript', title: 'validate-pipeline.sh', icon: CheckCircle, filename: 'validate-pipeline.sh' },
                  { id: 'testProcedures', title: 'Integration Load Tests', icon: HelpCircle, filename: 'test-procedures.md' }
                ].map((conf) => {
                  const isSelected = selectedConfigTab === conf.id;
                  const Icon = conf.icon;

                  return (
                    <button
                      key={conf.id}
                      onClick={() => setSelectedConfigTab(conf.id as any)}
                      className={`w-full py-2.5 px-3 rounded text-left font-mono text-xs flex items-center justify-between cursor-pointer transition-all ${isSelected ? 'bg-emerald-950/20 border border-emerald-900/60 text-emerald-400 font-bold' : 'border border-transparent text-slate-400 hover:text-slate-200'}`}
                    >
                      <span className="flex items-center space-x-2">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{conf.title}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* PRE-PRINTED CONFIG CONTENT AND CLI LOGS (9 COLS) */}
            <div className="lg:col-span-9 bg-[#090f1f] border border-slate-900 rounded-lg overflow-hidden flex flex-col justify-between">
              <div>
                {/* Header operations bar */}
                <div className="bg-slate-950/60 border-b border-slate-900 p-3 px-4 flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center space-x-2">
                    <Code className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold font-mono tracking-tight text-slate-300">
                      Export Pack: {selectedConfigTab === 'architecture' ? 'System Topology Spec' : selectedConfigTab}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    {/* Copy trigger */}
                    <button
                      onClick={() => triggerCopy(configPackages[selectedConfigTab] || '')}
                      className="p-1 px-2.5 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 rounded bg-[#060a13] text-xs font-mono flex items-center space-x-1 cursor-pointer"
                    >
                      {copiedText === (configPackages[selectedConfigTab] || '') ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
                          <span className="text-emerald-400">COPIED TO CLIPBOARD</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>COPY CONFIG</span>
                        </>
                      )}
                    </button>

                    {/* Download trigger */}
                    <button
                      onClick={() => {
                        const fileNames: Record<string, string> = {
                          architecture: 'architecture-spec.txt',
                          dockerfile: 'Dockerfile',
                          compose: 'docker-compose.yml',
                          otelConfig: 'otel-collector-config.yaml',
                          setupScript: 'setup-adot.sh',
                          validationScript: 'validate-pipeline.sh',
                          testProcedures: 'test-procedures.md'
                        };
                        triggerDownload(fileNames[selectedConfigTab], configPackages[selectedConfigTab]);
                      }}
                      className="p-1 px-2.5 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 rounded bg-[#060a13] text-xs font-mono flex items-center space-x-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>DOWNLOAD FILE</span>
                    </button>
                  </div>
                </div>

                {/* Preformatted rendering workspace */}
                <div className="p-4 overflow-x-auto max-h-[580px] bg-[#02050b]">
                  <pre className="text-xs font-mono text-zinc-300 select-all leading-relaxed whitespace-pre font-medium p-1">
                    {configPackages[selectedConfigTab] || 'Preparing package configurations files templates...'}
                  </pre>
                </div>
              </div>

              <div className="bg-slate-950 border-t border-slate-900 p-2.5 px-4 text-[11px] font-mono text-slate-500 uppercase">
                Tested to build fully compliant synthetic metrics matching CloudWatch and AWS X-Ray dashboards
              </div>
            </div>

          </div>
        )}

      </div>

      {/* SRE REGULATION COMPLIANT FOOTER */}
      <footer className="border-t border-slate-900 bg-[#090f1f]/60 py-6 text-center text-xs text-slate-500 font-mono mt-12" id="global-footer">
        <p>© 2026 NovaTelemetry Inc. All telemetry generated is synthetic. Not for use in commercial checkout environments.</p>
        <p className="mt-1 text-[11px] text-slate-600">Compliance checklist matches Amazon managed standard OTLP exporters standards.</p>
      </footer>
    </div>
  );
}
