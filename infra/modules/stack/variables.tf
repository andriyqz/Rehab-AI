variable "project" {
  type    = string
  default = "rehab-ai"
}

variable "environment" {
  type = string
}

variable "aws_region" {
  type = string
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

variable "domain" {
  description = "Public domain of this environment, for example staging.rehab.example.com."
  type        = string
}

variable "route53_zone_name" {
  description = "Existing Route 53 hosted zone, for example rehab.example.com. Empty skips Route 53 and the domain must be managed elsewhere (for example DuckDNS)."
  type        = string
  default     = ""
}

variable "acme_email" {
  description = "Email used by Let's Encrypt / Caddy."
  type        = string
}

variable "instance_type" {
  type    = string
  default = "t3.large"
}

variable "root_volume_size" {
  type    = number
  default = 30
}

variable "data_volume_size" {
  description = "Dedicated Docker/PostgreSQL volume. 0 keeps data on the root volume."
  type        = number
  default     = 50
}

variable "videos_bucket_name" {
  description = "Globally unique S3 bucket for videos."
  type        = string
}

variable "artifacts_bucket_name" {
  description = "Globally unique S3 bucket for deploy bundles and database backups."
  type        = string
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
  type = string
}

variable "github_repo" {
  type = string
}

variable "github_owner_id" {
  description = "Numeric GitHub owner ID for immutable OIDC subject claims. Empty uses the legacy subject format."
  type        = string
  default     = ""
}

variable "github_repo_id" {
  description = "Numeric GitHub repository ID for immutable OIDC subject claims. Empty uses the legacy subject format."
  type        = string
  default     = ""
}

variable "github_oidc_provider_arn" {
  type = string
}

variable "email_delivery" {
  description = "console or smtp."
  type        = string
  default     = "console"
}

variable "smtp_host" {
  type    = string
  default = ""
}

variable "smtp_from_email" {
  type    = string
  default = ""
}

variable "manage_ses_domain" {
  description = "Create SES verification/DKIM records in Route 53 for the hosted zone."
  type        = bool
  default     = true
}

variable "sns_email" {
  description = "Email for CloudWatch alarm notifications. Empty disables the subscription."
  type        = string
  default     = ""
}

variable "ssh_cidr" {
  description = "Optional CIDR allowed to SSH. Empty disables SSH (SSM is used instead)."
  type        = string
  default     = ""
}

variable "log_retention_days" {
  type    = number
  default = 30
}

variable "tags" {
  type    = map(string)
  default = {}
}
