variable "zone_id" {
  description = "Route 53 hosted zone id."
  type        = string
}

variable "record_name" {
  description = "Fully qualified domain name, for example rehab.example.com."
  type        = string
}

variable "target_ip" {
  description = "Elastic IP of the application host."
  type        = string
}

variable "ttl" {
  type    = number
  default = 300
}
