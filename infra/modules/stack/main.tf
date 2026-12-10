data "aws_caller_identity" "current" {}

# By default the account's default VPC is used. Pass vpc_id/subnet_id for a custom
# VPC; the subnet must be public because the host is reached through an Elastic IP.
data "aws_vpc" "default" {
  count   = var.vpc_id == "" ? 1 : 0
  default = true
}

data "aws_vpc" "selected" {
  count = var.vpc_id == "" ? 0 : 1
  id    = var.vpc_id
}

locals {
  vpc_id = var.vpc_id == "" ? data.aws_vpc.default[0].id : data.aws_vpc.selected[0].id
}

data "aws_subnets" "default" {
  count = var.subnet_id == "" ? 1 : 0

  filter {
    name   = "vpc-id"
    values = [local.vpc_id]
  }
  filter {
    name   = "map-public-ip-on-launch"
    values = ["true"]
  }
}

data "aws_subnet" "selected" {
  id = var.subnet_id != "" ? var.subnet_id : sort(data.aws_subnets.default[0].ids)[0]
}

data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"]
  }
  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
  filter {
    name   = "architecture"
    values = ["x86_64"]
  }
  filter {
    name   = "root-device-type"
    values = ["ebs"]
  }
}

data "aws_route53_zone" "main" {
  count = var.route53_zone_name != "" ? 1 : 0

  name         = var.route53_zone_name
  private_zone = false
}

locals {
  name                 = "${var.project}-${var.environment}"
  compose_project_name = "${var.project}-${var.environment}"
  account_id           = data.aws_caller_identity.current.account_id
  ecr_registry         = "${local.account_id}.dkr.ecr.${var.aws_region}.amazonaws.com"
  site_url             = "https://${var.domain}"

  tags = merge(var.tags, {
    Project     = var.project
    Environment = var.environment
    ManagedBy   = "terraform"
  })
}

resource "aws_cloudwatch_log_group" "app" {
  name              = "/rehab/${var.environment}/app"
  retention_in_days = var.log_retention_days
  tags              = local.tags
}

# Fails the plan early instead of booting an API that cannot send sign-up emails.
resource "terraform_data" "email_config_guard" {
  input = var.environment

  lifecycle {
    precondition {
      condition     = var.email_delivery != "smtp" || (var.smtp_host != "" && var.smtp_from_email != "")
      error_message = "email_delivery = \"smtp\" requires both smtp_host and smtp_from_email."
    }
  }
}

module "videos" {
  source = "../storage"

  bucket_name   = var.videos_bucket_name
  cors_origins  = [local.site_url]
  force_destroy = var.environment == "staging"
  tags          = local.tags
}

resource "aws_s3_bucket" "artifacts" {
  bucket        = var.artifacts_bucket_name
  force_destroy = var.environment == "staging"
  tags          = merge(local.tags, { Name = var.artifacts_bucket_name })
}

resource "aws_s3_bucket_public_access_block" "artifacts" {
  bucket = aws_s3_bucket.artifacts.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "artifacts" {
  bucket = aws_s3_bucket.artifacts.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
    bucket_key_enabled = true
  }
}

resource "aws_s3_bucket_versioning" "artifacts" {
  bucket = aws_s3_bucket.artifacts.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "artifacts" {
  bucket = aws_s3_bucket.artifacts.id

  rule {
    id     = "expire-deploy-bundles"
    status = "Enabled"

    filter {
      prefix = "deploy/"
    }

    expiration {
      days = 30
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }
  }

  rule {
    id     = "expire-database-backups"
    status = "Enabled"

    filter {
      prefix = "backups/"
    }

    expiration {
      days = 30
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }
  }

  rule {
    id     = "expire-old-versions"
    status = "Enabled"

    filter {}

    noncurrent_version_expiration {
      noncurrent_days = 30
    }
  }
}

resource "aws_s3_bucket_policy" "artifacts" {
  bucket = aws_s3_bucket.artifacts.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "DenyInsecureTransport"
        Effect    = "Deny"
        Principal = "*"
        Action    = "s3:*"
        Resource = [
          aws_s3_bucket.artifacts.arn,
          "${aws_s3_bucket.artifacts.arn}/*",
        ]
        Condition = {
          Bool = {
            "aws:SecureTransport" = "false"
          }
        }
      },
    ]
  })
}

module "host" {
  source = "../app-host"

  name                 = local.name
  environment          = var.environment
  aws_region           = var.aws_region
  availability_zone    = data.aws_subnet.selected.availability_zone
  subnet_id            = data.aws_subnet.selected.id
  ami_id               = data.aws_ami.ubuntu.id
  instance_type        = var.instance_type
  root_volume_size     = var.root_volume_size
  data_volume_size     = var.data_volume_size
  videos_bucket_arn    = module.videos.bucket_arn
  artifacts_bucket_arn = aws_s3_bucket.artifacts.arn
  ssm_parameter_path   = "/rehab/${var.environment}"
  log_group_arn        = aws_cloudwatch_log_group.app.arn
  ssh_cidr             = var.ssh_cidr
  user_data_template   = file("${path.module}/templates/user_data.sh")
  compose_project_name = local.compose_project_name
  site_domain          = var.domain
  frontend_port        = 3000
  backend_port         = 8001
  tags                 = local.tags
}

module "observability" {
  source = "../observability"

  name           = local.name
  environment    = var.environment
  instance_id    = module.host.instance_id
  data_volume_id = module.host.data_volume_id
  sns_email      = var.sns_email
  tags           = local.tags
}

module "dns" {
  source = "../dns"
  count  = var.route53_zone_name != "" ? 1 : 0

  zone_id     = data.aws_route53_zone.main[0].zone_id
  record_name = var.domain
  target_ip   = module.host.public_ip
}

module "cicd" {
  source = "../cicd"

  environment          = var.environment
  github_owner         = var.github_owner
  github_owner_id      = var.github_owner_id
  github_repo          = var.github_repo
  github_repo_id       = var.github_repo_id
  oidc_provider_arn    = var.github_oidc_provider_arn
  instance_id          = module.host.instance_id
  artifacts_bucket_arn = aws_s3_bucket.artifacts.arn
  aws_region           = var.aws_region
  tags                 = local.tags
}

# ---------------------------------------------------------------------------
# SES domain verification and DKIM. Request production access in the SES
# console before sending to arbitrary addresses.
# ---------------------------------------------------------------------------
resource "aws_ses_domain_identity" "domain" {
  count = var.manage_ses_domain ? 1 : 0

  domain = var.route53_zone_name

  lifecycle {
    precondition {
      condition     = var.route53_zone_name != ""
      error_message = "manage_ses_domain requires route53_zone_name, because SES verification needs Route 53 DNS records. Leave manage_ses_domain = false for hosts without a Route 53 zone."
    }
  }
}

resource "aws_ses_domain_dkim" "domain" {
  count = var.manage_ses_domain ? 1 : 0

  domain = aws_ses_domain_identity.domain[0].domain
}

resource "aws_route53_record" "ses_verification" {
  count = var.manage_ses_domain ? 1 : 0

  zone_id = one(data.aws_route53_zone.main[*].zone_id)
  name    = "_amazonses.${aws_ses_domain_identity.domain[0].domain}"
  type    = "TXT"
  ttl     = 600
  records = [aws_ses_domain_identity.domain[0].verification_token]
}

resource "aws_route53_record" "ses_dkim" {
  count = var.manage_ses_domain ? 3 : 0

  zone_id = one(data.aws_route53_zone.main[*].zone_id)
  name    = "${aws_ses_domain_dkim.domain[0].dkim_tokens[count.index]}._domainkey"
  type    = "CNAME"
  ttl     = 600
  records = ["${aws_ses_domain_dkim.domain[0].dkim_tokens[count.index]}.dkim.amazonses.com"]
}

# ---------------------------------------------------------------------------
# Non-secret configuration. Secrets live in SecureString parameters created by
# scripts/set-aws-secrets.sh and are never written by Terraform.
# ---------------------------------------------------------------------------
locals {
  app_parameters = {
    APP_NAME                = "Rehab AI API"
    ENVIRONMENT             = var.environment
    COMPOSE_PROJECT_NAME    = local.compose_project_name
    HOST_BIND_ADDRESS       = "127.0.0.1"
    FRONTEND_PORT           = "3000"
    BACKEND_PORT            = "8001"
    POSTGRES_DB             = "rehab_ai"
    POSTGRES_USER           = "rehab"
    REDIS_URL               = "redis://redis:6379/0"
    CORS_ORIGINS            = local.site_url
    COOKIE_SECURE           = "true"
    FRONTEND_URL            = local.site_url
    VITE_API_BASE_URL       = local.site_url
    SITE_DOMAIN             = var.domain
    ACME_EMAIL              = var.acme_email
    S3_BUCKET               = module.videos.bucket_name
    S3_REGION               = var.aws_region
    S3_ADDRESSING_STYLE     = "virtual"
    S3_ENDPOINT_URL         = ""
    S3_PUBLIC_ENDPOINT_URL  = ""
    S3_ACCESS_KEY           = ""
    S3_SECRET_KEY           = ""
    EMAIL_DELIVERY          = var.email_delivery
    SMTP_HOST               = var.smtp_host
    SMTP_PORT               = "587"
    SMTP_FROM_EMAIL         = var.smtp_from_email
    SMTP_USE_TLS            = "true"
    ECR_REGISTRY            = local.ecr_registry
    ECR_BACKEND_REPOSITORY  = var.ecr_backend_repository
    ECR_FRONTEND_REPOSITORY = var.ecr_frontend_repository
    ARTIFACTS_BUCKET        = aws_s3_bucket.artifacts.bucket
    LOG_GROUP               = aws_cloudwatch_log_group.app.name
    AWS_REGION              = var.aws_region
    CADDY_IMAGE             = "caddy:2.10-alpine"
    POSTGRES_IMAGE          = "postgres:16.16-alpine"
    REDIS_IMAGE             = "redis:7.4.12-alpine"
  }

  non_empty_parameters = {
    for key, value in local.app_parameters : key => value if value != ""
  }
}

resource "aws_ssm_parameter" "app" {
  for_each = local.non_empty_parameters

  name  = "/rehab/${var.environment}/${each.key}"
  type  = "String"
  value = each.value
  tags  = local.tags
}
