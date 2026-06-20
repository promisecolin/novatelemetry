variable "aws_region" {
  description = "AWS region for deployment"
  type        = string
  default     = "us-east-1"
}

variable "github_repo" {
  description = "GitHub repository URL for NovaTelemetry"
  type        = string
  default     = "https://github.com/your-org/novatelemetry.git"
}

variable "alerts_email" {
  description = "Email for CloudWatch alarm notifications (leave empty to skip)"
  type        = string
  default     = ""
}

variable "instance_type" {
  description = "EC2 instance type"
  type        = string
  default     = "t3.micro"
}

variable "volume_size" {
  description = "EBS root volume size in GB"
  type        = number
  default     = 20
}
