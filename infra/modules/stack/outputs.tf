output "domain" {
  value = var.route53_zone_name != "" ? module.dns[0].fqdn : var.domain
}

output "instance_id" {
  value = module.host.instance_id
}

output "public_ip" {
  value = module.host.public_ip
}

output "artifacts_bucket" {
  value = aws_s3_bucket.artifacts.bucket
}

output "videos_bucket" {
  value = module.videos.bucket_name
}

output "deploy_role_arn" {
  value = module.cicd.deploy_role_arn
}

output "ecr_registry" {
  value = local.ecr_registry
}

output "ecr_backend_repository" {
  value = var.ecr_backend_repository
}

output "ecr_frontend_repository" {
  value = var.ecr_frontend_repository
}

output "ssm_parameter_path" {
  value = "/rehab/${var.environment}"
}

output "sns_topic_arn" {
  value = module.observability.sns_topic_arn
}
