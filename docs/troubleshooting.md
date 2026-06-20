# NovaTelemetry Troubleshooting Guide

## EC2 Issues

### Can't SSH into EC2
- Verify security group allows port 22 from your IP
- Check key pair name matches `terraform apply` output
- Wait 2-3 minutes after instance creation for SSH to start

### Bootstrap script didn't run
SSH into the instance and run manually:

```bash
sudo bash /home/ubuntu/novatelemetry/scripts/setup-ec2-ubuntu.sh
```

### Docker not starting
```bash
sudo systemctl status docker
sudo journalctl -u docker -n 50
```

## Application Issues

### NovaTelemetry UI not loading (port 3000)
```bash
# Check container status
docker ps -a | grep novatelemetry

# View logs
docker logs novatelemetry_generator --tail 50

# Restart
docker compose -f docker-compose.yml -f docker-compose.aws.yml restart telemetry-generator
```

### No telemetry data in CloudWatch
```bash
# Check collector status
docker ps -a | grep otel_collector
docker logs otel_collector --tail 50

# Check IAM permissions
aws sts get-caller-identity
aws iam list-instance-profiles-for-role --role-name $(curl -s http://169.254.169.254/latest/meta-data/iam/security-credentials/)
```

### Collector crashing
```bash
# Check OTLP port conflicts
sudo ss -tlnp | grep -E '4317|4318'

# Verify config file
docker exec otel_collector cat /etc/otel-collector-config.yaml
```

## AWS Issues

### CloudWatch no data visible
- Wait 1-2 minutes after deployment for first metric export
- Verify namespace: `NovaTelemetry` (not `AWS/EC2`)
- Metrics export every 5 seconds, CloudWatch updates every 60 seconds

### X-Ray no traces
- X-Ray service map takes 5-10 minutes to populate
- Need at least one error trace to appear
- Check `awsxray` exporter in collector config

### Grafana can't access data sources
- Workspace must have `CLOUDWATCH` and `XRAY` in data_sources
- User must be added as a Grafana admin (IAM Identity Center)
- Verify workspace status is `ACTIVE`

## Common Errors

### "no such host" in collector logs
- Network issue reaching AWS endpoints
- Check EC2 has internet access (NAT/IGW)
- Verify security group egress allows all traffic

### "AccessDenied" in collector logs
- IAM role missing required policies
- Attach: `CloudWatchAgentServerPolicy`, `AWSXrayWriteOnlyAccess`
- Instance must have IAM role assigned (not static keys)

### "connection refused" between generator and collector
- Collector container not fully started yet
- Add `restart: unless-stopped` and `depends_on` to docker-compose
- Wait 10 seconds after `docker compose up`

## Validation Quick Reference

```bash
curl http://localhost:3000/api/telemetry/state                    # System health
curl http://localhost:3000/api/telemetry/traces | python3 -m json.tool  # Trace check
docker logs otel_collector --tail 30                              # Collector health
docker logs novatelemetry_generator --tail 30                     # Generator health
aws cloudwatch list-metrics --namespace NovaTelemetry             # Metric check
```
