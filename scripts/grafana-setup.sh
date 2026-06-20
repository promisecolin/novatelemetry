#!/bin/bash
# Creates Amazon Managed Grafana workspace for NovaTelemetry
# Usage: ./grafana-setup.sh [aws-region]
set -e

REGION="${1:-us-east-1}"
WORKSPACE_NAME="NovaTelemetry-Observability"

echo "=== Amazon Managed Grafana Setup ==="

echo "[1/3] Creating Grafana workspace..."
WORKSPACE_ID=$(aws grafana create-workspace \
  --region "$REGION" \
  --workspace-name "$WORKSPACE_NAME" \
  --account-access-type "CURRENT_ACCOUNT" \
  --authentication-providers "AWS_SSO" \
  --permission-type "SERVICE_MANAGED" \
  --data-sources "CLOUDWATCH" "XRAY" \
  --output text \
  --query 'workspace.id')

echo "[OK] Workspace created: $WORKSPACE_ID"

echo "[2/3] Waiting for workspace to become active..."
while true; do
  STATUS=$(aws grafana describe-workspace \
    --region "$REGION" \
    --workspace-id "$WORKSPACE_ID" \
    --output text \
    --query 'workspace.status')
  echo "  Status: $STATUS"
  if [ "$STATUS" = "ACTIVE" ]; then
    break
  fi
  sleep 10
done

ENDPOINT=$(aws grafana describe-workspace \
  --region "$REGION" \
  --workspace-id "$WORKSPACE_ID" \
  --output text \
  --query 'workspace.endpoint')

echo "[OK] Workspace active at: https://$ENDPOINT"

echo "[3/3] Saving workspace info..."
cat << INFO > /home/ubuntu/grafana-info.txt
NovaTelemetry Grafana Workspace
================================
Workspace ID: $WORKSPACE_ID
URL: https://$ENDPOINT
Region: $REGION
Data Sources: CloudWatch, AWS X-Ray

Setup Steps:
1. Open https://$ENDPOINT in a browser
2. Sign in with AWS SSO (you need to set this up in IAM Identity Center)
3. CloudWatch and X-Ray data sources are pre-configured
4. Create dashboards using the CloudWatch data source:
   - Select "CloudWatch" as data source
   - Use metric namespace: NovaTelemetry
   - Available metrics:
     * novatelemetry.revenue_per_min
     * novatelemetry.orders_per_min
     * novatelemetry.active_users
     * novatelemetry.service.cpu_usage
     * novatelemetry.service.memory_usage
     * novatelemetry.service.error_rate
     * novatelemetry.service.latency
     * novatelemetry.service.request_rate
     * novatelemetry.service.network_throughput
     * novatelemetry.payment_success_rate
     * novatelemetry.conversion_rate
INFO

echo "=== Grafana setup complete ==="
echo "URL: https://$ENDPOINT"
echo "Info saved to: /home/ubuntu/grafana-info.txt"
