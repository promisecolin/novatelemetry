#!/bin/bash
# Creates CloudWatch dashboard for NovaTelemetry
# Usage: ./create-dashboards.sh [aws-region]
set -e

REGION="${1:-us-east-1}"
DASHBOARD_NAME="NovaTelemetry"

echo "=== Creating CloudWatch Dashboard: $DASHBOARD_NAME ==="

aws cloudwatch put-dashboard --region "$REGION" --dashboard-name "$DASHBOARD_NAME" --dashboard-body <<'EOF'
{
  "widgets": [
    {
      "type": "metric",
      "x": 0, "y": 0, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.service.cpu_usage", {"stat": "Average"}]
        ],
        "period": 60,
        "stat": "Average",
        "region": "us-east-1",
        "title": "CPU Usage by Service",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "metric",
      "x": 6, "y": 0, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.service.memory_usage", {"stat": "Average"}]
        ],
        "period": 60,
        "stat": "Average",
        "region": "us-east-1",
        "title": "Memory Usage by Service",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "metric",
      "x": 12, "y": 0, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.service.request_rate", {"stat": "Sum"}]
        ],
        "period": 60,
        "stat": "Sum",
        "region": "us-east-1",
        "title": "Request Rate",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "metric",
      "x": 18, "y": 0, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.service.error_rate", {"stat": "Average"}]
        ],
        "period": 60,
        "stat": "Average",
        "region": "us-east-1",
        "title": "Error Rate",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "metric",
      "x": 0, "y": 6, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.service.network_throughput", {"stat": "Average"}]
        ],
        "period": 60,
        "stat": "Average",
        "region": "us-east-1",
        "title": "Network Throughput",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "metric",
      "x": 6, "y": 6, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.service.latency", {"stat": "Average"}]
        ],
        "period": 60,
        "stat": "Average",
        "region": "us-east-1",
        "title": "Service Latency",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "metric",
      "x": 12, "y": 6, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.revenue_per_min", {"stat": "Sum"}]
        ],
        "period": 60,
        "stat": "Sum",
        "region": "us-east-1",
        "title": "Revenue per Minute (USD)",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "metric",
      "x": 18, "y": 6, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.orders_per_min", {"stat": "Sum"}]
        ],
        "period": 60,
        "stat": "Sum",
        "region": "us-east-1",
        "title": "Orders per Minute",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "metric",
      "x": 0, "y": 12, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.active_users", {"stat": "Average"}]
        ],
        "period": 60,
        "stat": "Average",
        "region": "us-east-1",
        "title": "Active Users",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "metric",
      "x": 6, "y": 12, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.payment_success_rate", {"stat": "Average"}]
        ],
        "period": 60,
        "stat": "Average",
        "region": "us-east-1",
        "title": "Payment Success Rate",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "metric",
      "x": 12, "y": 12, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.conversion_rate", {"stat": "Average"}]
        ],
        "period": 60,
        "stat": "Average",
        "region": "us-east-1",
        "title": "Conversion Rate",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "metric",
      "x": 18, "y": 12, "width": 6, "height": 6,
      "properties": {
        "metrics": [
          ["NovaTelemetry", "novatelemetry.service.disk_usage", {"stat": "Average"}]
        ],
        "period": 60,
        "stat": "Average",
        "region": "us-east-1",
        "title": "Disk Usage by Service",
        "view": "timeSeries",
        "stacked": false
      }
    },
    {
      "type": "log",
      "x": 0, "y": 18, "width": 24, "height": 6,
      "properties": {
        "query": "SOURCE '/aws/novatelemetry/logs' | fields @timestamp, service, level, message\n| filter level in ['ERROR', 'CRITICAL']\n| sort @timestamp desc\n| limit 50",
        "region": "us-east-1",
        "title": "Recent Errors & Critical Logs",
        "view": "table"
      }
    }
  ]
}
EOF

echo "=== Dashboard created: $DASHBOARD_NAME ==="
echo "View at: https://$REGION.console.aws.amazon.com/cloudwatch/home?region=$REGION#dashboards:name=$DASHBOARD_NAME"
