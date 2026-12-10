variable "aws_region" {
  description = "AWS region for all resources."
  type        = string
  default     = "eu-central-1"
}

variable "project" {
  description = "Short project name used in resource names."
  type        = string
  default     = "rehab-ai"
}

variable "domain" {
  description = "Public domain of the production environment."
  type        = string
}

variable "route53_zone_name" {
  description = "Existing Route 53 hosted zone that contains the domain. Leave empty when DNS is managed elsewhere, for example DuckDNS."
  type        = string
  default     = ""
}

variable "acme_email" {
  description = "Email used by Let's Encrypt / Caddy for certificate notices."
  type        = string
}

variable "vpc_id" {
  description = "VPC id. Empty uses the account's default VPC."
  type        = string
  default     = ""
}

variable "subnet_id" {
  description = "Public subnet id. Empty picks a public subnet of the VPC."
  type        = string
  default     = ""
}

variable "instance_type" {
  description = "EC2 instance type for the production host."
  type        = string
  default     = "t3.large"
}

variable "root_volume_size" {
  type    = number
  default = 30
}

variable "data_volume_size" {
  description = "Dedicated volume for Docker/PostgreSQL data. 0 keeps data on the root volume."
  type        = number
  default     = 50
}

variable "videos_bucket_name" {
  description = "Globally unique S3 bucket for videos. Empty derives one from the AWS account id."
  type        = string
  default     = ""
}

variable "artifacts_bucket_name" {
  description = "Globally unique S3 bucket for deploy bundles and backups. Empty derives one."
  type        = string
  default     = ""
}

variable "ecr_backend_repository" {
  type    = string
  default = "rehab-ai-backend"
}

variable "ecr_frontend_repository" {
  type    = string
  default = "rehab-ai-frontend"
}

variable "github_owner" {
  description = "GitHub repository owner (user or organisation)."
  type        = string
}

variable "github_repo" {
  description = "GitHub repository name."
  type        = string
}

variable "github_owner_id" {
  description = "Numeric GitHub owner ID. Set together with github_repo_id when the repository uses immutable OIDC subject claims."
  type        = string
  default     = ""
}

variable "github_repo_id" {
  description = "Numeric GitHub repository ID. Set together with github_owner_id when the repository uses immutable OIDC subject claims."
  type        = string
  default     = ""
}

variable "github_oidc_provider_arn" {
  description = "ARN of the GitHub Actions OIDC provider created by infra/bootstrap."
  type        = string
}

variable "email_delivery" {
  description = "console (links in the backend log) or smtp."
  type        = string
  default     = "smtp"
}

variable "smtp_host" {
  type    = string
  default = "email-smtp.eu-central-1.amazonaws.com"
}

variable "smtp_from_email" {
  description = "Verified SES sender, for example no-reply@rehab.example.com."
  type        = string
}

variable "manage_ses_domain" {
  description = "Create SES verification and DKIM records in Route 53."
  type        = bool
  default     = true
}

variable "sns_email" {
  description = "Email for CloudWatch alarm notifications. Empty disables the subscription."
  type        = string
  default     = ""
}

variable "ssh_cidr" {
  description = "Optional CIDR allowed to SSH. Empty disables SSH; use SSM Session Manager."
  type        = string
  default     = ""
}

variable "log_retention_days" {
  type    = number
  default = 30
}

variable "tags" {
  description = "Extra tags applied to all resources."
  type        = map(string)
  default     = {}
}
