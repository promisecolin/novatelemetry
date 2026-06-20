import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

// Load environmental variables
dotenv.config();

// Imports from local dependencies
import { TelemetrySimulator } from './server/generator.js';
import * as exportsData from './server/exporter.js';
import { exportTelemetry, shutdownOpenTelemetry } from './server/instrumentation.js';

const app = express();
const PORT = 3000;

// Initialize the live simulator
const simulator = new TelemetrySimulator();

// Continually tick the simulator state every 2 seconds
setInterval(() => {
  try {
    const state = simulator.tick();
    exportTelemetry(state);
  } catch (err) {
    console.error('Error ticking generator simulation:', err);
  }
}, 2000);

app.use(express.json());

// ----------------- API ENDPOINTS -----------------

// 1. Get Live State
app.get('/api/telemetry/state', (req, res) => {
  res.json(simulator.getFullState());
});

// 2. Get Historical Metrics (60-point sliding window)
app.get('/api/telemetry/history', (req, res) => {
  res.json(simulator.getHistory());
});

// 3. Get Logs (supports filter query parameters)
app.get('/api/telemetry/logs', (req, res) => {
  const { service, level, search } = req.query;
  const state = simulator.getFullState();
  let logs = [...state.latestLogs];

  if (service) {
    logs = logs.filter(l => l.service.toLowerCase() === (service as string).toLowerCase());
  }
  if (level) {
    logs = logs.filter(l => l.level.toLowerCase() === (level as string).toLowerCase());
  }
  if (search) {
    const term = (search as string).toLowerCase();
    logs = logs.filter(l => l.message.toLowerCase().includes(term) || (l.traceId && l.traceId.toLowerCase().includes(term)));
  }

  res.json(logs);
});

// 4. Get Traces
app.get('/api/telemetry/traces', (req, res) => {
  res.json(simulator.getFullState().latestTraces);
});

// 5. Get Alarms/Incidents
app.get('/api/telemetry/incidents', (req, res) => {
  const state = simulator.getFullState();
  res.json({
    incidents: state.activeIncidents,
    alerts: state.activeAlerts
  });
});

// 6. Inject Chaos (Endpoint for testing procedures)
app.post('/api/telemetry/chaos', (req, res) => {
  const { service, type } = req.body;
  if (!service || !type) {
    res.status(400).json({ error: 'Missing service or type parameter' });
    return;
  }
  simulator.injectChaos(service, type);
  res.json({ status: 'ok', message: `Successfully injected ${type} on ${service}` });
});

// 7. Heal Chaos (Auto-Recovery simulation endpoint)
app.post('/api/telemetry/chaos/heal', (req, res) => {
  const { service } = req.body;
  if (!service) {
    res.status(400).json({ error: 'Missing service parameter' });
    return;
  }
  simulator.recoverChaos(service);
  res.json({ status: 'ok', message: `Successfully recovered service ${service}` });
});

// 8. Acknowledge Alarm status
app.post('/api/telemetry/alerts/acknowledge', (req, res) => {
  const { alertId } = req.body;
  if (!alertId) {
    res.status(400).json({ error: 'Missing alertId' });
    return;
  }
  simulator.acknowledgeAlert(alertId);
  res.json({ status: 'ok' });
});

// 9. Get Deliverables Configuration Package Templates
app.get('/api/packages', (req, res) => {
  res.json({
    architecture: exportsData.ARCHITECTURE_SPEC,
    dockerfile: exportsData.DOCKERFILE_APP,
    compose: exportsData.DOCKER_COMPOSE,
    otelConfig: exportsData.OTEL_COLLECTOR_CONFIG,
    setupScript: exportsData.SETUP_ADOT_SH,
    validationScript: exportsData.VALIDATION_SH,
    testProcedures: exportsData.TEST_PROCEDURES
  });
});

// 10. AI-Powered Incident Narratives via Gemini 3.5 API
app.get('/api/telemetry/narrative/:incidentId', async (req, res) => {
  const { incidentId } = req.params;
  const state = simulator.getFullState();
  const incident = state.activeIncidents.find(i => i.id === incidentId);

  if (!incident) {
    res.status(404).json({ error: 'Incident not found' });
    return;
  }

  // Active alarms related to services affected by this incident
  const activeAlarms = state.activeAlerts.filter(
    a => incident.affectedServices.includes(a.service) && a.status !== 'RESOLVED'
  );

  const key = process.env.GEMINI_API_KEY;

  if (!key || key === 'MY_GEMINI_API_KEY') {
    // Graceful fallback for missing or placeholder credentials
    const fallbackNarrative = {
      description: `Widespread request slowdown and timeout failures cascading through the retail operation pipeline. Affected nodes include: ${incident.affectedServices.join(', ')}.`,
      rootCause: `High-frequency simulation indicators pinpoint a cascading thread exhaustion or pool saturation caused by heavy synchronous traffic load spikes on subordinate services.`,
      businessImpact: `Critical: Checkout operations are experiencing up to a ${state.business.cartAbandonmentRate}% cart abandonment rate. Est. current impact is $${(state.business.revenuePerMin * 0.45).toFixed(2)} USD in lost sales per minute.`,
      recommendedActions: [
        `Temporarily double the container capacity using Docker Compose replication: 'docker-compose up --scale novatelemetry-engine=3 -d'.`,
        `Inspect active client keep-alive ratios on the API Gateway proxy layer configuration.`,
        `Perform database index validation across tables associated with downstream latency spikes.`
      ]
    };
    simulator.setIncidentNarrative(incidentId, fallbackNarrative);
    res.json(fallbackNarrative);
    return;
  }

  // Real Gemini API Execution
  try {
    const ai = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const prompt = `
    You are an expert Principal Site Reliability Engineer (SRE) and Observability Specialist troubleshooting a large-scale e-commerce system.
    Please write a comprehensive, realistic SRE root cause analysis (RCA) and synthetic narrative for the following e-commerce incident:
    
    Incident Title: ${incident.title}
    Severity: ${incident.severity}
    Affected Services: ${incident.affectedServices.join(', ')}
    Active Alarm Triggers: ${JSON.stringify(activeAlarms)}
    
    Current Business KPI Context:
    - Cart Abandonment Rate: ${state.business.cartAbandonmentRate}%
    - Revenue Per Minute: $${state.business.revenuePerMin} USD
    - Payment Success Rate: ${state.business.paymentSuccessRate}%
    - Average Order Value: $${state.business.averageOrderValue} USD
    
    Deliver your narrative response in JSON matching this schema:
    {
      "description": "An elegant, technical, detailed description of the incident",
      "rootCause": "Detailed explaination of the root cause (e.g. database pool depletion, GC pauses, upstream API delay)",
      "businessImpact": "The financial and service delivery impact on the user base",
      "recommendedActions": ["Action 1 (highly detailed)", "Action 2 (highly detailed)", "Action 3 (highly detailed)"]
    }
    
    Ensure raw text reads like professional SRE dialogue. Do not use markdown tags like bold or bullet lists inside the JSON properties.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            description: { type: Type.STRING },
            rootCause: { type: Type.STRING },
            businessImpact: { type: Type.STRING },
            recommendedActions: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ['description', 'rootCause', 'businessImpact', 'recommendedActions']
        }
      }
    });

    if (response && response.text) {
      const parsedNarrative = JSON.parse(response.text.trim());
      simulator.setIncidentNarrative(incidentId, parsedNarrative);
      res.json(parsedNarrative);
    } else {
      throw new Error('Empirical text response from Gemini model was empty.');
    }
  } catch (error) {
    console.error('Gemini API execution failed:', error);
    // Graceful secondary fallback to ensure SRE user is served
    const errorFallback = {
      description: `Disruption logged across (${incident.affectedServices.join(', ')}). High latency indicators triggered automated alert thresholds client-side.`,
      rootCause: `Suspected performance degradation under synthetic trace ID correlation. API connections show signs of wait locks.`,
      businessImpact: `Critical revenue impairment during concurrent execution period. Checkout latency averages over 1500ms.`,
      recommendedActions: [
        `Initiate thread dump captures on the affected docker container services.`,
        `Verify memory bounds setting on the OpenTelemetry Collector receiver batch buffers.`,
        `Perform rollback deployment on any recent API Gateway updates.`
      ]
    };
    simulator.setIncidentNarrative(incidentId, errorFallback);
    res.json(errorFallback);
  }
});


// ----------------- VITE CONFIGURATION -----------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    // Set up production static assets serving
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NovaTelemetry Enterprise Server online at http://localhost:${PORT}`);
    console.log(`Targeting development environment routing...`);
  });
}

startServer();

process.on('SIGTERM', () => { shutdownOpenTelemetry(); process.exit(0); });
process.on('SIGINT', () => { shutdownOpenTelemetry(); process.exit(0); });
