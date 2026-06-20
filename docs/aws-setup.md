# AWS Account Setup Guide

## 1. Create AWS Account

1. Go to https://aws.amazon.com and click **Create an AWS Account**
2. Provide email, password, account name
3. Choose **Personal** account type
4. Enter payment information (required even for free tier)
5. Complete identity verification via phone
6. Select **Basic Support Plan (Free)**

## 2. Enable MFA (Root Account)

1. Sign in as root user
2. Go to **IAM > Users > Security credentials**
3. Under **Multi-factor authentication (MFA)**, click **Assign**
4. Choose **Virtual MFA device**
5. Scan QR code with Google Authenticator / Authy
6. Enter 2 consecutive MFA codes to confirm

## 3. Create IAM Admin User

1. Go to **IAM > Users > Create user**
2. Username: `admin`
3. Enable **Provide user access to the AWS Management Console**
4. Attach policy: `AdministratorAccess`
5. Enable **Programmatic access** (for AWS CLI)
6. Save the access key ID and secret access key

## 4. Create Billing Alarm

1. Go to **CloudWatch > Alarms > Billing**
2. Click **Create alarm**
3. Select metric: **Billing > Total Estimated Charge**
4. Set threshold: `$5`
5. Create SNS topic: `billing-alerts`
6. Subscribe your email

## 5. Create AWS Budget ($5)

1. Go to **AWS Budgets > Create budget**
2. Type: **Cost budget**
3. Period: **Monthly**
4. Budget amount: `$5`
5. Email alerts at 50%, 80%, 100% threshold
6. Enable **Budget reforecasting**

## 6. Service Quotas to Track (Free Tier)

| Service | Free Tier Limit |
|---------|----------------|
| EC2 t3.micro | 750 hours/month |
| EBS gp2/gp3 | 30 GB/month |
| CloudWatch Metrics | 10 custom + 50 basic |
| CloudWatch Logs | 5 GB ingestion |
| X-Ray Traces | 100K traces/month |
| Managed Grafana | 1 workspace, 2 users |
| SNS | 1 million publishes |
| Data Transfer Out | 100 GB/month |

## 7. Cost Monitoring

- Check **AWS Cost Explorer** daily during first week
- Set up **AWS Budgets** dashboard as homepage
- Review **Billing & Cost Management** console weekly
