#!/bin/bash
set -e

echo "=== NovaTelemetry AWS EC2 Bootstrap ==="

echo "[1/5] Updating system packages..."
sudo yum update -y

echo "[2/5] Installing Docker..."
sudo amazon-linux-extras install docker -y
sudo systemctl enable docker --now
sudo usermod -aG docker ec2-user

echo "[3/5] Installing Docker Compose..."
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

echo "[4/5] Cloning NovaTelemetry..."
cd /home/ec2-user
# Replace with your repo URL
git clone https://github.com/your-org/novatelemetry.git
cd novatelemetry

echo "[5/5] Deploying with Docker Compose..."
# For AWS mode, use the aws docker-compose override
docker compose -f docker-compose.yml -f docker-compose.aws.yml up -d

echo "=== Bootstrap complete ==="
echo "Telemetry Generator: http://$(curl -s http://checkip.amazonaws.com):3000"
echo ""
echo "NOTE: Ensure this EC2 instance has these IAM policies attached:"
echo "  - CloudWatchAgentServerPolicy"
echo "  - AWSXrayWriteOnlyAccess"
