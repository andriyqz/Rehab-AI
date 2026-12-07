output "site_url" {
  description = "Public URL of the production environment."
  value       = "https://${var.domain}"
}

output "domain" {
  value = module.stack.domain
}

output "instance_id" {
  description = "EC2 instance id used by SSM deployments."
  value       = module.stack.instance_id
}

output "public_ip" {
  value = module.stack.public_ip
}

output "artifacts_bucket" {
  description = "S3 bucket for deploy bundles and database backups."
  value       = module.stack.artifacts_bucket
}

output "videos_bucket" {
  value = module.stack.videos_bucket
}

output "deploy_role_arn" {
  description = "IAM role assumed by the production GitHub Actions deployment job."
  value       = module.stack.deploy_role_arn
}

output "ecr_registry" {
  value = module.stack.ecr_registry
}

output "ecr_backend_repository" {
  value = module.stack.ecr_backend_repository
}

output "ecr_frontend_repository" {
  value = module.stack.ecr_frontend_repository
}

output "ssm_parameter_path" {
  value = module.stack.ssm_parameter_path
}
