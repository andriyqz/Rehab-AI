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

variable "github_owner" {
  description = "GitHub repository owner (user or organisation)."
  type        = string
}

variable "github_repo" {
  description = "GitHub repository name."
  type        = string
}

variable "state_bucket_name" {
  description = "Globally unique S3 bucket for Terraform state. Empty uses <project>-tf-state-<account>."
  type        = string
  default     = ""
}

variable "lock_table_name" {
  description = "DynamoDB table used for Terraform state locking."
  type        = string
  default     = ""
}

variable "ecr_backend_repository" {
  description = "ECR repository name for the backend image."
  type        = string
  default     = "rehab-ai-backend"
}

variable "ecr_frontend_repository" {
  description = "ECR repository name for the frontend image."
  type        = string
  default     = "rehab-ai-frontend"
}

variable "create_github_oidc_provider" {
  description = "Create the GitHub OIDC provider. Set to false if the account already has one."
  type        = bool
  default     = true
}

variable "tags" {
  description = "Extra tags applied to all resources."
  type        = map(string)
  default     = {}
}
