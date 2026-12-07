#!/usr/bin/env bash
# Create the SecureString parameters that render-env.sh reads on the EC2 instance.
#
# Usage: AWS_REGION=eu-central-1 scripts/set-aws-secrets.sh <staging|production>
#
# Existing values are kept by default so re-running the script cannot rotate the
# database password under a running PostgreSQL volume. Use FORCE=1 to rotate.
#
# SMTP credentials can be supplied through SMTP_USERNAME/SMTP_PASSWORD (useful for
# automation) or entered interactively. Leave them blank for console-only staging.
set -euo pipefail

ENV_NAME="${1:?environment is required}"
: "${AWS_REGION:=eu-central-1}"

parameter_exists() {
  aws ssm get-parameter --region "$AWS_REGION" --name "$1" >/dev/null 2>&1
}

put_secret() {
  local name="$1"
  local value="$2"
  local full_name="/rehab/${ENV_NAME}/${name}"

  if [ -z "$value" ]; then
    echo "Skipping ${name} (empty)"
    return
  fi
  if parameter_exists "$full_name" && [ "${FORCE:-0}" != "1" ]; then
    echo "Keeping existing ${full_name} (set FORCE=1 to rotate)"
    return
  fi
  aws ssm put-parameter \
    --region "$AWS_REGION" \
    --name "$full_name" \
    --type SecureString \
    --value "$value" \
    --overwrite >/dev/null
  echo "Stored ${full_name}"
}

SECRET_KEY="${SECRET_KEY:-$(openssl rand -hex 32)}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-$(openssl rand -hex 32)}"

if [ -z "${SMTP_USERNAME:-}" ] && [ -t 0 ]; then
  read -r -p "SMTP username (blank to skip): " SMTP_USERNAME
fi
if [ -z "${SMTP_PASSWORD:-}" ] && [ -t 0 ]; then
  read -r -s -p "SMTP password (blank to skip): " SMTP_PASSWORD
  echo
fi

put_secret SECRET_KEY "$SECRET_KEY"
put_secret POSTGRES_PASSWORD "$POSTGRES_PASSWORD"
put_secret SMTP_USERNAME "${SMTP_USERNAME:-}"
put_secret SMTP_PASSWORD "${SMTP_PASSWORD:-}"

echo "Secrets ready under /rehab/${ENV_NAME}/"
