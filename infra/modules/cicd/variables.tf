variable "environment" {
  type = string
}

variable "github_owner" {
  type = string
}

variable "github_repo" {
  type = string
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
