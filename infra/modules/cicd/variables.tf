variable "environment" {
  type = string
}

variable "github_owner" {
  type = string
}

variable "github_repo" {
  type = string
}

variable "github_owner_id" {
  description = "Numeric GitHub owner ID for immutable OIDC subject claims. Empty uses the legacy name-only subject."
  type        = string
  default     = ""
}

variable "github_repo_id" {
  description = "Numeric GitHub repository ID for immutable OIDC subject claims. Empty uses the legacy name-only subject."
  type        = string
  default     = ""
}

variable "oidc_provider_arn" {
  type = string
}

variable "instance_id" {
  type = string
}

variable "artifacts_bucket_arn" {
  type = string
}

variable "aws_region" {
  type = string
}

variable "tags" {
  type    = map(string)
  default = {}
}
