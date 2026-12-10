variable "name" {
  description = "Resource name prefix."
  type        = string
}

variable "environment" {
  description = "Environment name (staging/production)."
  type        = string
}

variable "aws_region" {
  type = string
}

variable "availability_zone" {
  description = "AZ shared by the instance and its data volume."
  type        = string
}

variable "subnet_id" {
  type = string
}

variable "ami_id" {
  type = string
}

variable "instance_type" {
  type = string
}

variable "root_volume_size" {
  description = "Root EBS volume size in GiB."
  type        = number
  default     = 30
}

variable "data_volume_size" {
  description = "Separate EBS volume for Docker/PostgreSQL data. 0 keeps data on the root volume."
  type        = number
  default     = 50
}

variable "videos_bucket_arn" {
  type = string
}

variable "artifacts_bucket_arn" {
  type = string
}

variable "ssm_parameter_path" {
  description = "SSM path prefix, for example /rehab/staging."
  type        = string
}

variable "log_group_arn" {
  type = string
}

variable "ssh_cidr" {
  description = "Optional CIDR allowed to SSH. Empty disables SSH entirely (use SSM)."
  type        = string
  default     = ""
}

variable "user_data_template" {
  description = "cloud-init script content with @@PLACEHOLDER@@ markers."
  type        = string
}

variable "compose_project_name" {
  type = string
}

variable "site_domain" {
  type = string
}

variable "frontend_port" {
  type    = number
  default = 3000
}

variable "backend_port" {
  type    = number
  default = 8001
}

variable "tags" {
  type    = map(string)
  default = {}
}
