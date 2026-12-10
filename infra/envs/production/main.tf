data "aws_caller_identity" "current" {}

locals {
  environment = "production"

  videos_bucket_name = (
    var.videos_bucket_name != ""
    ? var.videos_bucket_name
    : "${var.project}-${local.environment}-videos-${data.aws_caller_identity.current.account_id}"
  )

  artifacts_bucket_name = (
    var.artifacts_bucket_name != ""
    ? var.artifacts_bucket_name
    : "${var.project}-${local.environment}-artifacts-${data.aws_caller_identity.current.account_id}"
  )
}

module "stack" {
  source = "../../modules/stack"

  project     = var.project
  environment = local.environment
  aws_region  = var.aws_region

  vpc_id    = var.vpc_id
  subnet_id = var.subnet_id

  domain            = var.domain
  route53_zone_name = var.route53_zone_name
  acme_email        = var.acme_email

  instance_type    = var.instance_type
  root_volume_size = var.root_volume_size
  data_volume_size = var.data_volume_size

  videos_bucket_name    = local.videos_bucket_name
  artifacts_bucket_name = local.artifacts_bucket_name

  ecr_backend_repository  = var.ecr_backend_repository
  ecr_frontend_repository = var.ecr_frontend_repository

  github_owner             = var.github_owner
  github_owner_id          = var.github_owner_id
  github_repo              = var.github_repo
  github_repo_id           = var.github_repo_id
  github_oidc_provider_arn = var.github_oidc_provider_arn

  email_delivery    = var.email_delivery
  smtp_host         = var.smtp_host
  smtp_from_email   = var.smtp_from_email
  manage_ses_domain = var.manage_ses_domain

  sns_email          = var.sns_email
  ssh_cidr           = var.ssh_cidr
  log_retention_days = var.log_retention_days
  tags               = var.tags
}
