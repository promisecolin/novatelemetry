output "ec2_public_ip" {
  description = "EC2 instance public IP"
  value       = aws_instance.novatelemetry.public_ip
}

output "ec2_public_dns" {
  description = "EC2 instance public DNS"
  value       = aws_instance.novatelemetry.public_dns
}

output "dashboard_url" {
  description = "NovaTelemetry UI URL"
  value       = "http://${aws_instance.novatelemetry.public_ip}:3000"
}

output "grafana_workspace_url" {
  description = "Amazon Managed Grafana workspace URL"
  value       = "https://${aws_grafana_workspace.novatelemetry.endpoint}"
}

output "ssh_command" {
  description = "SSH command to connect to the instance"
  value       = "ssh -i your-key.pem ubuntu@${aws_instance.novatelemetry.public_ip}"
}

output "security_group_id" {
  description = "Security group ID"
  value       = aws_security_group.novatelemetry.id
}

output "iam_role_name" {
  description = "IAM role name for EC2"
  value       = aws_iam_role.novatelemetry.name
}

output "cloudwatch_dashboard" {
  description = "CloudWatch dashboard name"
  value       = aws_cloudwatch_dashboard.novatelemetry.dashboard_name
}
