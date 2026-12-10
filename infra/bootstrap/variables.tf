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

variable "github_owner_id" {
  description = "Numeric GitHub owner ID. Set together with github_repo_id when the repository uses immutable OIDC subject claims (renamed or transferred after 2026-07-15)."
  type        = string
  default     = ""
}

variable "github_repo_id" {
  description = "Numeric GitHub repository ID. Set together with github_owner_id when the repository uses immutable OIDC subject claims."
  type        = string
  default     = ""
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
