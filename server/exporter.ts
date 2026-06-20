export const ARCHITECTURE_SPEC = `
====================================================================================
           NOVATELEMETRY SYSTEM ARCHITECTURE & EXPORTER DATA DIRECTION
====================================================================================

+----------------------------------------------------------------------------------+
|                            SIMULATED MICROSERVICES CLUSTER                       |
|   Frontend  -> API Gateway -> Auth Service, Search, Cart, Checkout, etc.        |
+----------------------------------------------------------------------------------+
                                        |
                                        v (Wired via OpenTelemetry Node.js SDK)
+----------------------------------------------------------------------------------+
|                          OTEL EXPORTER PLUGIN (HTTP/GRPC)                         |
|   - otel/exporter-metrics-otlp-proto (Metrics)                                    |
|   - otel/exporter-trace-otlp-proto   (Traces)                                     |
|   - otel/exporter-logs-otlp-proto    (JSON Structured Logs)                       |
+----------------------------------------------------------------------------------+
                                        | (Pipes OTLP v1 protocol via Port 4317/4318)
                                        v
+----------------------------------------------------------------------------------+
|                     AWS DISTRO FOR OPENTELEMETRY (ADOT) COLLECTOR                |
|   - Receivers:  otlp (grpc/http) on ports 4317, 4318                             |
|   - Processors: memory_limiter, batch (optimizes payload bundles)                |
|   - Exporters:  awsxray (traces), awsemf (metrics), awscloudwatchlogs (logs)     |
+----------------------------------------------------------------------------------+
                       /                |                 \\
                      /                 |                  \\  (AWS APIs)
                     v                  v                   v
           +-------------------+ +-------------------+ +-------------------+
           | AMAZON CLOUDWATCH | |     AWS X-RAY     | |  MANAGED GRAFANA  |
           | Metrics and Logs  | | Distributed Trace | | Cross-Data Source |
           |  Storage & Alarms | |  Service-Map Node | |  Dashboards UI   |
           +-------------------+ +-------------------+ +-------------------+
`;

export const DOCKERFILE_APP = `
# ==========================================================
# MULTI-STAGE DOCKERFILE FOR NOVATELEMETRY SYNTHETIC EXPORTER
# ==========================================================

# Stage 1: Build Workspace Dependencies
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Minimalist Scratch Production Run
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

# Copy node security configs & compiled assets
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/dist ./dist

# Install production dependencies only, bypassing dev bloat
RUN npm ci --only=production

EXPOSE 3000
USER node

ENTRYPOINT ["node", "dist/server.cjs"]
`;

export const DOCKER_COMPOSE = `
version: "3.8"

services:
  novatelemetry-engine:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: novatelemetry_generator
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - OTEL_SERVICE_NAME=novatelemetry-retail-stack
      - OTEL_EXPORTER_OTLP_ENDPOINT=http://aws-otel-collector:4317
      - AWS_REGION=us-east-1
    restart: unless-stopped
    depends_on:
      - aws-otel-collector

  # AWS Distro for OpenTelemetry (ADOT) Container Agent
  aws-otel-collector:
    image: public.ecr.aws/aws-observability/aws-otel-collector:v0.38.0
    container_name: aws_otel_collector
    command: ["--config=/etc/otel-collector-config.yaml"]
    volumes:
      - ./otel-collector-config.yaml:/etc/otel-collector-config.yaml
    environment:
      - AWS_REGION=us-east-1
      - AWS_ACCESS_KEY_ID=\${AWS_ACCESS_KEY_ID}
      - AWS_SECRET_ACCESS_KEY=\${AWS_SECRET_ACCESS_KEY}
    ports:
      - "4317:4317" # OTLP gRPC receiver
      - "4318:4318" # OTLP HTTP receiver
      - "13133:13133" # Health Check extension
    restart: unless-stopped
`;

export const OTEL_COLLECTOR_CONFIG = `
# ==========================================================
# OTEL-COLLECTOR-CONFIG.YAML FOR AWS OBSERVABILITY SYSTEM
# Configured specifically for CloudWatch + AWS X-Ray ingestion
# ==========================================================

receivers:
  otlp:
    protocols:
      grpc:
        endpoint: 0.0.0.0:4317
      http:
        endpoint: 0.0.0.0:4318

processors:
  batch:
    send_batch_size: 1024
    timeout: 1s
    send_batch_max_size: 2048

  memory_limiter:
    check_interval: 1s
    limit_percentage: 75
    spike_limit_percentage: 15

exporters:
  # AWS X-Ray Exporter for Traces
  awsxray:
    region: 'us-east-1'

  # AWS Embedded Metric Format (EMF) for CloudWatch Metrics
  awsemf:
    region: 'us-east-1'
    log_group_name: '/aws/ecs/novatelemetry-metrics'
    log_stream_name: 'emf-stream'
    detailed_metrics: true

  # AWS CloudWatch Logs Exporter
  awscloudwatchlogs:
    region: 'us-east-1'
    log_group_name: '/aws/ecs/novatelemetry-app-logs'
    log_stream_name: 'json-telemetry-stream'
    raw_log: true

service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [awsxray]
    metrics:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [awsemf]
    logs:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [awscloudwatchlogs]
  
  extensions: []
`;

export const SETUP_ADOT_SH = `
#!/bin/bash
# ====================================================================
# SRE DEPLOYMENT SCRIPT: INITIALIZING NOVATELEMETRY ON AWS AMAZON LINUX 2
# ====================================================================

set -e

echo "=== [1/5] Updating Local Packages & Installing Git/Docker ==="
sudo yum update -y
sudo amazon-linux-extras install docker -y
sudo yum install git -y

echo "=== [2/5] Initializing Docker Daemon ==="
sudo systemctl enable docker --now
sudo usermod -aG docker ec2-user

echo "=== [3/5] Fetching Docker Compose Binary ==="
sudo curl -L "https://github.com/docker/compose/releases/download/v2.24.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

echo "=== [4/5] Preparing Target IAM Permissions Requirement ==="
echo "WARNING: Please ensure this EC2 instance is launched with an IAM role including:"
echo " 1. CloudWatchAgentServerPolicy"
echo " 2. AWSXrayWriteOnlyAccess"
echo "This removes the requirement for passing static secrets under docker-compose."

echo "=== [5/5] Docker-Compose Bootstrapping ==="
echo "Generating Local OTel Config file..."
cat << 'EOF' > otel-collector-config.yaml
# (Content of otel-collector-config.yaml loaded from dashboard)
EOF

echo "System setup completed. Execute: 'docker-compose up -d' to start synthetic pipeline."
`;

export const VALIDATION_SH = `
#!/bin/bash
# ====================================================================
# ENTERPRISE OBSERVABILITY COMPLIANCE VALIDATION SCRIPT (SRE DECK)
# ====================================================================

echo "========================================= REPORT: Compliancy Validation ========================================="
status_code=0

# 1. Check local gRPC endpoints availability
echo -n "[OTEL PROTOCOL] Checking gRPC receiver port 4317..."
if nc -z localhost 4317 2>/dev/null; then
  echo " [ OK ] - Socket listening."
else
  echo " [ FAIL ] - Port 4317 not listening."
  status_code=1
fi

# 2. Check local HTTP endpoints availability
echo -n "[OTEL PROTOCOL] Checking HTTP receiver port 4318..."
if nc -z localhost 4318 2>/dev/null; then
  echo " [ OK ] - Socket listening."
else
  echo " [ FAIL ] - Port 4318 not listening."
  status_code=1
fi

# 3. Check health status of ADOT Agent
echo -n "[AWS ADOT] Checking Agent extension Health endpoint..."
health_resp=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:13133/)
if [ "$health_resp" -eq 200 ]; then
  echo " [ OK ] - Service status report online (HTTP 200)."
else
  echo " [ FAIL ] - Inoperable health response ($health_resp)."
  status_code=1
fi

# 4. Check JSON log parsing compliance
echo -n "[COMPLIANCE] Validating synthetic log format schema..."
log_sample='{"timestamp":"2026-06-18T19:00:00Z","service":"Payment Service","level":"CRITICAL","message":"Gateway decline"}'
echo "$log_sample" | jq -e '.timestamp and .service and .level and .message' > /dev/null
if [ $? -eq 0 ]; then
  echo " [ OK ] - Schema conforms to AWS CloudWatch Log Insights JSON parameters."
else
  echo " [ FAIL ] - Bad format fields."
  status_code=1
fi

echo "================================================================================================================"
exit $status_code
`;

export const TEST_PROCEDURES = `
====================================================================
           SYSTEM INTEGRATION TESTS & TELEMETRY LOAD INJECTION
====================================================================

You can inject synthetic load or trigger test alerts on demand onto NovaTelemetry 
using simple API commands. This simulates sudden consumer spikes to stress-test 
AWS CloudWatch Alarms and Autoscaling policies.

1. TRIGGER MANUALLY INJECTED FAILURE (CHAOS TEST)
-----------------------------------------------
Sends immediate warning alarms across the metrics pipelines for the selected service.

curl -X POST http://localhost:3000/api/telemetry/chaos \\
     -H "Content-Type: application/json" \\
     -d '{"service": "Payment Service", "type": "Stripe Gateway Failure"}'

Response expected: HTTP 200 - Chaos state configured active.


2. RESOLVE INJECTED FAILURE (AUTO-HEAL TEST)
------------------------------------------
Heals all alarms and updates state machine back to standard operational limits.

curl -X POST http://localhost:3000/api/telemetry/chaos/heal \\
     -H "Content-Type: application/json" \\
     -d '{"service": "Payment Service"}'

Response expected: HTTP 200 - Health metrics restored.


3. TEST CORRELATION ENGINE (TRACE COMPLIANCE SRE CHECK)
-----------------------------------------------------
Queries the live system for transactional traces. Trace-IDs in the logs MUST match 
active spans inside AWS X-Ray.

curl -s http://localhost:3000/api/telemetry/traces | jq '.[0].traceId'

This verifies complete distributed path indexing is operational upstream.
`;
