# NovaTelemetry AWS Deployment Guide

## Prerequisites

- AWS account (see `aws-setup.md`)
- Terraform v1.5+ installed
- AWS CLI v2 installed and configured (`aws configure`)
- SSH key pair created in your AWS region
- GitHub repository pushed with NovaTelemetry code

## Step 1: Configure Variables

Edit `terraform/variables.tf` or create `terraform/terraform.tfvars`:

```hcl
aws_region   = "us-east-1"
github_repo  = "https://github.com/your-org/novatelemetry.git"
alerts_email = "your-email@example.com"
```

## Step 2: Provision Infrastructure

```bash
cd terraform
terraform init
terraform plan
terraform apply
```

Output will show:
- `ec2_public_ip` - EC2 instance public IP
- `dashboard_url` - NovaTelemetry UI URL
- `grafana_workspace_url` - Grafana URL
- `ssh_command` - SSH connection command

## Step 3: Wait for Bootstrap

The EC2 instance runs `user-data.sh` on first boot, which:
1. Installs Docker and Docker Compose
2. Installs AWS CLI
3. Clones NovaTelemetry from GitHub
4. Builds and starts containers

Monitor progress:

```bash
ssh -i your-key.pem ubuntu@<public-ip>
sudo tail -f /var/log/novatelemetry-bootstrap.log
```

Bootstrap takes 3-5 minutes.

## Step 4: Validate Deployment

```bash
# From your local machine
ssh -i your-key.pem ubuntu@<public-ip> './novatelemetry/scripts/validate-deployment.sh'
```

Or access the UI directly:

```
http://<public-ip>:3000
```

## Step 5: Create CloudWatch Dashboards

```bash
# Run from your local machine with AWS credentials
./scripts/create-dashboards.sh
```

## Step 6: Create Alarms

```bash
./scripts/create-alarms.sh your-email@example.com
```

Confirm the SNS subscription email you receive.

## Step 7: Set Up Grafana

```bash
./scripts/grafana-setup.sh
```

After workspace is active:
1. Go to the Grafana URL from the script output
2. Sign in with AWS SSO (configure IAM Identity Center first)
3. CloudWatch and X-Ray data sources are pre-configured
4. Build dashboards using the `NovaTelemetry` metric namespace

## Architecture Overview

```
EC2 t3.micro (Ubuntu 22.04)
  ├── NovaTelemetry (Node.js + OTEL SDK)  :3000
  └── ADOT Collector (AWS Distro OTEL)    :4317, :4318
       ├── CloudWatch Metrics (awsemf)
       ├── CloudWatch Logs (awscloudwatchlogs)
       └── AWS X-Ray (awsxray)

Amazon Managed Grafana
  ├── CloudWatch data source
  └── X-Ray data source
```

## Clean Up

To avoid charges:

```bash
cd terraform
terraform destroy
```

This terminates EC2, removes dashboards, alarms, IAM roles, and security groups.
