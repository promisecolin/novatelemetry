#!/bin/bash
# Creates CloudWatch alarms for NovaTelemetry
# Usage: ./create-alarms.sh <alerts-email> [aws-region]
set -e

EMAIL="${1:?Usage: ./create-alarms.sh <email> [region]}"
REGION="${2:-us-east-1}"

echo "=== Creating NovaTelemetry CloudWatch Alarms ==="
echo "Region: $REGION"
echo "Alerts email: $EMAIL"

# Create SNS topic
TOPIC_ARN=$(aws sns create-topic --region "$REGION" --name novatelemetry-alerts --output text --query 'TopicArn')
echo "[OK] SNS topic: $TOPIC_ARN"

# Subscribe email
aws sns subscribe --region "$REGION" --topic-arn "$TOPIC_ARN" --protocol email --notification-endpoint "$EMAIL"
echo "[OK] Subscription pending confirmation for $EMAIL (check your inbox)"

# Helper: create alarm
create_alarm() {
  local NAME=$1
  local METRIC=$2
  local NS=${3:-NovaTelemetry}
  local STAT=${4:-Average}
  local COMP=${5:-GreaterThanThreshold}
  local THRESH=$6
  local PERIOD=${7:-60}
  local EVAL=${8:-2}
  local DESC=$9

  aws cloudwatch put-metric-alarm \
    --region "$REGION" \
    --alarm-name "$NAME" \
    --alarm-description "$DESC" \
    --metric-name "$METRIC" \
    --namespace "$NS" \
    --statistic "$STAT" \
    --period $PERIOD \
    --evaluation-periods $EVAL \
    --comparison-operator "$COMP" \
    --threshold $THRESH \
    --alarm-actions "$TOPIC_ARN" \
    --ok-actions "$TOPIC_ARN"

  echo "[OK] Alarm created: $NAME"
}

create_alarm "NovaTelemetry-HighCPU" \
  "novatelemetry.service.cpu_usage" \
  "NovaTelemetry" "Average" "GreaterThanThreshold" 80 \
  60 2 "CPU usage exceeded 80%"

create_alarm "NovaTelemetry-HighMemory" \
  "novatelemetry.service.memory_usage" \
  "NovaTelemetry" "Average" "GreaterThanThreshold" 85 \
  60 2 "Memory usage exceeded 85%"

create_alarm "NovaTelemetry-HighErrorRate" \
  "novatelemetry.service.error_rate" \
  "NovaTelemetry" "Average" "GreaterThanThreshold" 5.0 \
  60 2 "Error rate exceeded 5%"

create_alarm "NovaTelemetry-HighLatency" \
  "novatelemetry.service.latency" \
  "NovaTelemetry" "Average" "GreaterThanThreshold" 1000 \
  60 2 "Latency exceeded 1000ms"

create_alarm "NovaTelemetry-PaymentFailure" \
  "novatelemetry.payment_success_rate" \
  "NovaTelemetry" "Average" "LessThanThreshold" 90 \
  60 1 "Payment success rate fell below 90%"

echo "=== All alarms created ==="
echo "View at: https://$REGION.console.aws.amazon.com/cloudwatch/home?region=$REGION#alarmsV2:"
