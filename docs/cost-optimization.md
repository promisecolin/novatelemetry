# Cost Optimization Guide

## Free Tier Budget

| Resource | Free Tier | NovaTelemetry Usage | Cost |
|----------|-----------|-------------------|------|
| EC2 t3.micro | 750 hours/month | ~730 hours | $0 |
| EBS 20GB gp2 | 30 GB | 20 GB | $0 |
| CloudWatch Metrics | 10 custom + 50 basic | ~19 metrics | $0 |
| CloudWatch Logs | 5 GB ingestion | ~0.5 GB/month | $0 |
| X-Ray Traces | 100K traces/month | ~86K/month | $0 |
| Managed Grafana | 1 workspace | 1 workspace | $0 |
| SNS | 1M publishes | <100 | $0 |
| Data Transfer | 100 GB/month | ~2 GB | $0 |
| **Total** | | | **~$0** |

## Shutdown Procedure

To stop incurring any costs:

### Option A: Stop EC2 (keep data)
```bash
aws ec2 stop-instances --instance-ids $(terraform output -raw instance_id)
```
- EBS costs continue (~$2/month for 20GB)
- Start with: `aws ec2 start-instances --instance-ids <id>`

### Option B: Destroy Everything
```bash
cd terraform
terraform destroy
```
- Complete cleanup, no ongoing costs
- Requires re-deploying from scratch next time

## Cost Monitoring

1. **AWS Budgets**: Set up $5 monthly budget (see `aws-setup.md`)
2. **Cost Explorer**: Check daily at https://console.aws.amazon.com/cost-management
3. **CloudWatch Billing Alarm**: Alert if costs exceed $5

## Daily Cost Estimate

| Running 24/7 | Monthly |
|-------------|---------|
| EC2 (t3.micro, stopped when not in use) | $0 (free tier) |
| EBS (20GB gp2) | $2.00 (if EC2 stopped >750h) |
| Data transfer out (~100MB/day) | $0 |
| **Total (full month)** | **~$0-$2** |

## Tips to Stay Free

- Stop EC2 when not actively demoing
- Delete old CloudWatch Log groups manually
- Set CloudWatch Log retention to 7 days
- X-Ray traces: 100K/month = ~1 trace every 26 seconds
- Grafana: delete workspace when not in use
