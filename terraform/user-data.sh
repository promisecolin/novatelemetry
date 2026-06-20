#!/bin/bash
set -e

exec > /var/log/novatelemetry-bootstrap.log 2>&1

echo "=== NovaTelemetry EC2 Bootstrap ==="

echo "[1/6] Updating system packages..."
apt update -y
apt upgrade -y

echo "[2/6] Installing Docker..."
apt install -y docker.io
systemctl enable docker --now
usermod -aG docker ubuntu

echo "[3/6] Installing Docker Compose..."
apt install -y docker-compose-v2

echo "[4/6] Installing AWS CLI..."
snap install aws-cli --classic

echo "[5/6] Cloning NovaTelemetry..."
cd /home/ubuntu
git clone ${github_repo} novatelemetry
cd novatelemetry

echo "[6/6] Deploying with Docker Compose..."
docker compose -f docker-compose.yml -f docker-compose.aws.yml up -d --build

echo "=== Bootstrap complete ==="
echo "Generator UI: http://$$(curl -s http://checkip.amazonaws.com):3000"
