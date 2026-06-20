#!/bin/bash
# NovaTelemetry EC2 Bootstrap for Ubuntu
# Run this manually if user_data didn't execute, or on an existing instance
set -e

echo "=== NovaTelemetry EC2 Bootstrap ==="

echo "[1/6] Updating system packages..."
sudo apt update -y
sudo apt upgrade -y

echo "[2/6] Installing Docker..."
sudo apt install -y docker.io
sudo systemctl enable docker --now
sudo usermod -aG docker ubuntu

echo "[3/6] Installing Docker Compose..."
sudo apt install -y docker-compose-v2

echo "[4/6] Installing AWS CLI..."
sudo snap install aws-cli --classic

echo "[5/6] Cloning NovaTelemetry..."
cd /home/ubuntu
git clone https://github.com/your-org/novatelemetry.git
cd novatelemetry

echo "[6/6] Deploying with Docker Compose..."
docker compose -f docker-compose.yml -f docker-compose.aws.yml up -d --build

echo "=== Bootstrap complete ==="
echo "Generator UI: http://$(curl -s http://checkip.amazonaws.com):3000"
echo ""
echo "NOTE: This EC2 instance needs these IAM policies attached:"
echo "  - CloudWatchAgentServerPolicy"
echo "  - AWSXrayWriteOnlyAccess"
echo ""
echo "If using an IAM role, no further action needed."
echo "If not, configure AWS CLI with: aws configure"
