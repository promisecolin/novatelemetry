#!/bin/bash
# NovaTelemetry deployment validation script
# Run on the EC2 instance after deployment
set -e

PASS=0
FAIL=0

check() {
  local desc="$1"
  if [ $? -eq 0 ]; then
    echo "  [PASS] $desc"
    PASS=$((PASS + 1))
  else
    echo "  [FAIL] $desc"
    FAIL=$((FAIL + 1))
  fi
}

echo "========================================"
echo " NovaTelemetry Deployment Validation"
echo "========================================"
echo ""

echo "--- Container Status ---"
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" 2>/dev/null
echo ""

echo "--- Port Checks ---"
nc -z localhost 3000; check "Port 3000 (Application)"
nc -z localhost 4317; check "Port 4317 (OTLP gRPC)"
nc -z localhost 4318; check "Port 4318 (OTLP HTTP)"

echo ""
echo "--- Application Health ---"
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/telemetry/state 2>/dev/null)
[ "$HTTP_CODE" = "200" ]; check "API /api/telemetry/state (HTTP $HTTP_CODE)"

echo ""
echo "--- Trace Generation ---"
TRACE_COUNT=$(curl -s http://localhost:3000/api/telemetry/traces 2>/dev/null | python3 -c "import sys,json; print(len(json.load(sys.stdin)))" 2>/dev/null || echo "0")
[ "$TRACE_COUNT" -gt 0 ]; check "Traces generated ($TRACE_COUNT traces)"

echo ""
echo "--- Log Generation ---"
LOG_COUNT=$(curl -s http://localhost:3000/api/telemetry/logs 2>/dev/null | python3 -c "import sys,json; print(len(json.load(sys.stdin)))" 2>/dev/null || echo "0")
[ "$LOG_COUNT" -gt 0 ]; check "Logs generated ($LOG_COUNT log entries)"

echo ""
echo "--- CloudWatch Connectivity ---"
aws sts get-caller-identity &>/dev/null; check "AWS credentials valid"

echo ""
echo "--- Docker Containers Running ---"
docker ps --filter "status=running" --format "{{.Names}}" 2>/dev/null | grep -q "novatelemetry_generator"; check "NovaTelemetry generator container running"
docker ps --filter "status=running" --format "{{.Names}}" 2>/dev/null | grep -q "otel_collector"; check "OTEL collector container running"

echo ""
echo "========================================"
echo " Results: $PASS passed, $FAIL failed"
echo "========================================"

exit $FAIL
