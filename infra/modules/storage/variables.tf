variable "bucket_name" {
  description = "Globally unique S3 bucket for exercise videos."
  type        = string
}

variable "cors_origins" {
  description = "Browser origins allowed to upload/read videos directly."
  type        = list(string)
}

variable "force_destroy" {
  description = "Allow terraform destroy to delete a non-empty bucket (staging only)."
  type        = bool
  default     = false
}

variable "tags" {
  type    = map(string)
  default = {}
}
