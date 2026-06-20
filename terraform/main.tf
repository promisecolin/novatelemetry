terraform {
  required_version = ">= 1.5"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

data "aws_vpc" "default" {
  default = true
}

data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
}

resource "aws_security_group" "novatelemetry" {
  name        = "novatelemetry-sg"
  description = "NovaTelemetry security group"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description = "SSH"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "NovaTelemetry UI"
    from_port   = 3000
    to_port     = 3000
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "OTLP gRPC"
    from_port   = 4317
    to_port     = 4317
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "OTLP HTTP"
    from_port   = 4318
    to_port     = 4318
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "novatelemetry-sg" }
}

data "aws_ami" "ubuntu" {
  most_recent = true
  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-22.04-amd64-server-*"]
  }
  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
  owners = ["099720109477"]
}

resource "aws_iam_role" "novatelemetry" {
  name = "novatelemetry-ec2-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
    }]
  })

  tags = { Name = "novatelemetry-ec2-role" }
}

resource "aws_iam_role_policy_attachment" "cloudwatch" {
  role       = aws_iam_role.novatelemetry.name
  policy_arn = "arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy"
}

resource "aws_iam_role_policy_attachment" "xray" {
  role       = aws_iam_role.novatelemetry.name
  policy_arn = "arn:aws:iam::aws:policy/AWSXrayWriteOnlyAccess"
}

resource "aws_iam_instance_profile" "novatelemetry" {
  name = "novatelemetry-instance-profile"
  role = aws_iam_role.novatelemetry.name
}

resource "aws_instance" "novatelemetry" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = "t3.micro"
  subnet_id              = data.aws_subnets.default.ids[0]
  vpc_security_group_ids = [aws_security_group.novatelemetry.id]
  iam_instance_profile   = aws_iam_instance_profile.novatelemetry.name

  root_block_device {
    volume_size = 20
    volume_type = "gp2"
    delete_on_termination = true
    tags = { Name = "novatelemetry-root" }
  }

  user_data = templatefile("${path.module}/user-data.sh", {
    github_repo = var.github_repo
    aws_region  = var.aws_region
  })

  tags = {
    Name = "NovaTelemetry"
    Environment = "Production"
    Project = "NovaTelemetry"
  }
}

resource "aws_cloudwatch_dashboard" "novatelemetry" {
  dashboard_name = "NovaTelemetry"
  dashboard_body = jsonencode({
    widgets = [
      {
        type = "metric"
        x = 0
        y = 0
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.service.cpu_usage", { stat = "Average", label = "CPU Usage" }]
          ]
          period = 60
          stat = "Average"
          region = var.aws_region
          title = "CPU Usage by Service"
          view = "timeSeries"
          stacked = false
        }
      },
      {
        type = "metric"
        x = 6
        y = 0
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.service.memory_usage", { stat = "Average", label = "Memory" }]
          ]
          period = 60
          stat = "Average"
          region = var.aws_region
          title = "Memory Usage by Service"
          view = "timeSeries"
          stacked = false
        }
      },
      {
        type = "metric"
        x = 12
        y = 0
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.service.request_rate", { stat = "Sum", label = "Requests" }]
          ]
          period = 60
          stat = "Sum"
          region = var.aws_region
          title = "Request Rate"
          view = "timeSeries"
          stacked = false
        }
      },
      {
        type = "metric"
        x = 18
        y = 0
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.service.error_rate", { stat = "Average", label = "Errors" }]
          ]
          period = 60
          stat = "Average"
          region = var.aws_region
          title = "Error Rate"
          view = "timeSeries"
          stacked = false
        }
      },
      {
        type = "metric"
        x = 0
        y = 6
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.service.network_throughput", { stat = "Average", label = "Network" }]
          ]
          period = 60
          stat = "Average"
          region = var.aws_region
          title = "Network Throughput"
          view = "timeSeries"
          stacked = false
        }
      },
      {
        type = "metric"
        x = 6
        y = 6
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.service.latency", { stat = "Average", label = "Latency" }]
          ]
          period = 60
          stat = "Average"
          region = var.aws_region
          title = "Service Latency"
          view = "timeSeries"
          stacked = false
        }
      },
      {
        type = "metric"
        x = 12
        y = 6
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.revenue_per_min", { stat = "Sum", label = "Revenue" }]
          ]
          period = 60
          stat = "Sum"
          region = var.aws_region
          title = "Revenue per Minute (USD)"
          view = "timeSeries"
          stacked = false
        }
      },
      {
        type = "metric"
        x = 18
        y = 6
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.orders_per_min", { stat = "Sum", label = "Orders" }]
          ]
          period = 60
          stat = "Sum"
          region = var.aws_region
          title = "Orders per Minute"
          view = "timeSeries"
          stacked = false
        }
      },
      {
        type = "metric"
        x = 0
        y = 12
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.active_users", { stat = "Average", label = "Active Users" }]
          ]
          period = 60
          stat = "Average"
          region = var.aws_region
          title = "Active Users"
          view = "timeSeries"
          stacked = false
        }
      },
      {
        type = "metric"
        x = 6
        y = 12
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.payment_success_rate", { stat = "Average", label = "Payment Success" }]
          ]
          period = 60
          stat = "Average"
          region = var.aws_region
          title = "Payment Success Rate"
          view = "timeSeries"
          stacked = false
        }
      },
      {
        type = "metric"
        x = 12
        y = 12
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.conversion_rate", { stat = "Average", label = "Conversion" }]
          ]
          period = 60
          stat = "Average"
          region = var.aws_region
          title = "Conversion Rate"
          view = "timeSeries"
          stacked = false
        }
      },
      {
        type = "metric"
        x = 18
        y = 12
        width = 6
        height = 6
        properties = {
          metrics = [
            ["NovaTelemetry", "novatelemetry.service.disk_usage", { stat = "Average", label = "Disk" }]
          ]
          period = 60
          stat = "Average"
          region = var.aws_region
          title = "Disk Usage by Service"
          view = "timeSeries"
          stacked = false
        }
      }
    ]
  })
}

resource "aws_sns_topic" "novatelemetry_alerts" {
  name = "novatelemetry-alerts"
  tags = { Name = "novatelemetry-alerts" }
}

resource "aws_sns_topic_subscription" "alerts_email" {
  count     = var.alerts_email != "" ? 1 : 0
  topic_arn = aws_sns_topic.novatelemetry_alerts.arn
  protocol  = "email"
  endpoint  = var.alerts_email
}

resource "aws_cloudwatch_metric_alarm" "high_cpu" {
  alarm_name          = "NovaTelemetry-HighCPU"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "novatelemetry.service.cpu_usage"
  namespace           = "NovaTelemetry"
  period              = 60
  statistic           = "Average"
  threshold           = 80
  alarm_description   = "CPU usage exceeded 80%"
  alarm_actions       = [aws_sns_topic.novatelemetry_alerts.arn]
  ok_actions          = [aws_sns_topic.novatelemetry_alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "high_memory" {
  alarm_name          = "NovaTelemetry-HighMemory"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "novatelemetry.service.memory_usage"
  namespace           = "NovaTelemetry"
  period              = 60
  statistic           = "Average"
  threshold           = 85
  alarm_description   = "Memory usage exceeded 85%"
  alarm_actions       = [aws_sns_topic.novatelemetry_alerts.arn]
  ok_actions          = [aws_sns_topic.novatelemetry_alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "high_error_rate" {
  alarm_name          = "NovaTelemetry-HighErrorRate"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "novatelemetry.service.error_rate"
  namespace           = "NovaTelemetry"
  period              = 60
  statistic           = "Average"
  threshold           = 5.0
  alarm_description   = "Error rate exceeded 5%"
  alarm_actions       = [aws_sns_topic.novatelemetry_alerts.arn]
  ok_actions          = [aws_sns_topic.novatelemetry_alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "high_latency" {
  alarm_name          = "NovaTelemetry-HighLatency"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "novatelemetry.service.latency"
  namespace           = "NovaTelemetry"
  period              = 60
  statistic           = "Average"
  threshold           = 1000
  alarm_description   = "Latency exceeded 1000ms"
  alarm_actions       = [aws_sns_topic.novatelemetry_alerts.arn]
  ok_actions          = [aws_sns_topic.novatelemetry_alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "payment_failure" {
  alarm_name          = "NovaTelemetry-PaymentFailure"
  comparison_operator = "LessThanThreshold"
  evaluation_periods  = 1
  metric_name         = "novatelemetry.payment_success_rate"
  namespace           = "NovaTelemetry"
  period              = 60
  statistic           = "Average"
  threshold           = 90
  alarm_description   = "Payment success rate fell below 90%"
  alarm_actions       = [aws_sns_topic.novatelemetry_alerts.arn]
  ok_actions          = [aws_sns_topic.novatelemetry_alerts.arn]
}

resource "aws_grafana_workspace" "novatelemetry" {
  name           = "NovaTelemetry-Observability"
  account_access = "CURRENT_ACCOUNT"
  authentication_providers = ["AWS_SSO"]
  permission_type = "SERVICE_MANAGED"
  data_sources   = ["CLOUDWATCH", "XRAY"]

  tags = { Name = "NovaTelemetry-Grafana" }
}
