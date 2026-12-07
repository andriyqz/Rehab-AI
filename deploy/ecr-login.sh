#!/usr/bin/env bash
# Authenticate Docker against ECR using the instance role.
set -euo pipefail

# shellcheck disable=SC1090
set -a
. /opt/rehab/instance.env
set +a

: "${AWS_REGION:?AWS_REGION is missing}"

ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
REGISTRY="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

aws ecr get-login-password --region "$AWS_REGION" |
  docker login --username AWS --password-stdin "$REGISTRY" >/dev/null

echo "Logged in to $REGISTRY"
