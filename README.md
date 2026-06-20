# NovaTelemetry - Enterprise Synthetic Telemetry Generator

Generates realistic enterprise-grade telemetry (metrics, logs, traces, incidents, alerts) simulating a 14-service e-commerce platform. Designed as a workload source for AWS Cloud-Native Observability.

## Architecture

```
Telemetry Generator → OpenTelemetry SDK → OpenTelemetry Collector → CloudWatch + X-Ray → Managed Grafana
```

## Quick Start (Local Docker)

Requires: Docker, Docker Compose

```bash
# Install dependencies
npm install --legacy-peer-deps
# or: pnpm install --no-optional

# Build
npm run build

# Run with Docker Compose
docker compose up -d

# Access UI
open http://localhost:3000
```

Two services start:
- `telemetry-generator` - Express server + OTEL exporter on port 3000
- `otel-collector` - OpenTelemetry Collector on ports 4317/4318

## Quick Start (Local Dev)

```bash
npm install --legacy-peer-deps
npm run dev
```

Runs via `tsx server.ts` without Docker. Dashboard at http://localhost:3000.

## AWS EC2 Deployment

### 1. Launch EC2

- AMI: Amazon Linux 2023 or Ubuntu 22.04
- Instance: t3.micro (free tier)
- IAM Role with: `CloudWatchAgentServerPolicy`, `AWSXrayWriteOnlyAccess`

### 2. Deploy

```bash
# Copy project to EC2
scp -r . ec2-user@<ip>:/home/ec2-user/novatelemetry

# SSH and run bootstrap
ssh ec2-user@<ip>
sudo ./scripts/setup-ec2.sh

# Or manually:
sudo yum update -y
sudo yum install docker -y
sudo systemctl enable docker --now
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
cd /home/ec2-user/novatelemetry
docker compose -f docker-compose.yml -f docker-compose.aws.yml up -d
```

### 3. Verify

```bash
# Check generator health
curl http://localhost:3000/api/telemetry/state

# Check collector health
curl http://localhost:13133/
```

### 4. Connect Grafana

- Create Amazon Managed Grafana workspace
- Add CloudWatch and X-Ray as data sources
- Build dashboards for Infrastructure, Application, Business KPIs

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/telemetry/state` | Live telemetry state |
| GET | `/api/telemetry/history` | 60-point sliding window history |
| GET | `/api/telemetry/logs?service=&level=&search=` | Filtered logs |
| GET | `/api/telemetry/traces` | Distributed traces |
| GET | `/api/telemetry/incidents` | Alerts + Incidents |
| POST | `/api/telemetry/chaos` | Inject failure |
| POST | `/api/telemetry/chaos/heal` | Recover service |
| POST | `/api/telemetry/alerts/acknowledge` | Ack alert |
| GET | `/api/telemetry/narrative/:id` | AI incident analysis |
| GET | `/api/packages` | Config templates |

## OpenTelemetry Configuration

Environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://localhost:4318` | Collector endpoint |
| `OTEL_SERVICE_NAME` | `NovaTelemetry` | Service name in traces/metrics |
| `AWS_REGION` | `us-east-1` | AWS region for CloudWatch/X-Ray |

## Files

```
├── Dockerfile                    # Multi-stage build
├── docker-compose.yml            # Local deployment
├── docker-compose.aws.yml        # AWS deployment override
├── otel-collector-config.yaml    # Collector config (local debug)
├── otel-collector-config.aws.yaml# Collector config (AWS)
├── server/
│   ├── generator.ts             # Core simulation engine
│   ├── exporter.ts              # Config templates
│   └── instrumentation.ts       # OpenTelemetry SDK bridge
├── scripts/
│   ├── setup-ec2.sh             # EC2 bootstrap
│   └── install.ps1              # Retry install (Windows)
└── src/                         # React dashboard
```
