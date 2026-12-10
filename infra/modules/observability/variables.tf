variable "name" {
  type = string
}

variable "environment" {
  type = string
}

variable "instance_id" {
  type = string
}

variable "data_volume_id" {
  description = "Dedicated data volume to snapshot. Empty disables DLM."
  type        = string
  default     = ""
}

variable "sns_email" {
  description = "Email for alarm notifications. Empty creates the topic without a subscription."
  type        = string
  default     = ""
}

variable "tags" {
  type    = map(string)
  default = {}
}
