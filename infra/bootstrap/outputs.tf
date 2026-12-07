output "state_bucket" {
  description = "S3 bucket for Terraform state (use it in backend.hcl)."
  value       = aws_s3_bucket.state.bucket
}

output "lock_table" {
  description = "DynamoDB locking table (use it in backend.hcl)."
  value       = aws_dynamodb_table.lock.name
}

output "github_oidc_provider_arn" {
  description = "ARN of the GitHub Actions OIDC provider."
  value       = local.github_oidc_arn
}

output "github_build_role_arn" {
  description = "Role assumed by GitHub Actions to build and push images."
  value       = aws_iam_role.github_build.arn
}

output "ecr_registry" {
  description = "ECR registry hostname."
  value       = "${local.account_id}.dkr.ecr.${var.aws_region}.amazonaws.com"
}

output "ecr_backend_repository" {
  value = aws_ecr_repository.backend.name
}

output "ecr_frontend_repository" {
  value = aws_ecr_repository.frontend.name
}
