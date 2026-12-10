#!/usr/bin/env bash
# Upload the Compose/scripts bundle and run it on the environment's EC2 instance
# through SSM. Intended to run on a GitHub Actions runner (or locally with AWS creds).
#
# Usage: AWS_REGION=... INSTANCE_ID=... ARTIFACTS_BUCKET=... \
#          scripts/aws-deploy.sh <staging|production> <backend-tag> <frontend-tag>
set -euo pipefail

ENV_NAME="${1:?environment is required}"
BACKEND_TAG="${2:?backend image tag is required}"
FRONTEND_TAG="${3:?frontend image tag is required}"

: "${AWS_REGION:?AWS_REGION is required}"
: "${INSTANCE_ID:?INSTANCE_ID is required}"
: "${ARTIFACTS_BUCKET:?ARTIFACTS_BUCKET is required}"

ROOT=$(cd "$(dirname "$0")/.." && pwd)
BUNDLE_KEY="deploy/${ENV_NAME}/${BACKEND_TAG}.tgz"
BUNDLE=$(mktemp)
COMMANDS=$(mktemp)
trap 'rm -f "$BUNDLE" "$COMMANDS"' EXIT

tar -czf "$BUNDLE" -C "$ROOT" compose.yaml compose.aws.yaml deploy
aws s3 cp "$BUNDLE" "s3://${ARTIFACTS_BUCKET}/${BUNDLE_KEY}" --only-show-errors

cat >"$COMMANDS" <<EOF
{
  "commands": [
    "set -euo pipefail",
    "aws s3 cp s3://${ARTIFACTS_BUCKET}/${BUNDLE_KEY} /tmp/rehab-deploy.tgz --only-show-errors",
    "rm -rf /opt/rehab/deploy /opt/rehab/compose.yaml /opt/rehab/compose.aws.yaml",
    "tar -xzf /tmp/rehab-deploy.tgz -C /opt/rehab",
    "chmod +x /opt/rehab/deploy/*.sh",
    "/opt/rehab/deploy/deploy.sh ${BACKEND_TAG} ${FRONTEND_TAG}"
  ]
}
EOF

COMMAND_ID=$(aws ssm send-command \
  --region "$AWS_REGION" \
  --instance-ids "$INSTANCE_ID" \
  --document-name "AWS-RunShellScript" \
  --comment "Deploy ${ENV_NAME} backend=${BACKEND_TAG} frontend=${FRONTEND_TAG}" \
  --timeout-seconds 1800 \
  --parameters "file://${COMMANDS}" \
  --query 'Command.CommandId' \
  --output text)

echo "SSM command ${COMMAND_ID} started on ${INSTANCE_ID}"

STATUS=Pending
for _ in $(seq 1 360); do
  STATUS=$(aws ssm get-command-invocation \
    --region "$AWS_REGION" \
    --command-id "$COMMAND_ID" \
    --instance-id "$INSTANCE_ID" \
    --query Status \
    --output text 2>/dev/null || echo Pending)
  case "$STATUS" in
    Success | Failed | Cancelled | TimedOut) break ;;
  esac
  sleep 5
done

echo "SSM command ${COMMAND_ID} finished with status ${STATUS}"
aws ssm get-command-invocation \
  --region "$AWS_REGION" \
  --command-id "$COMMAND_ID" \
  --instance-id "$INSTANCE_ID" \
  --query StandardOutputContent \
  --output text 2>/dev/null || true
aws ssm get-command-invocation \
  --region "$AWS_REGION" \
  --command-id "$COMMAND_ID" \
  --instance-id "$INSTANCE_ID" \
  --query StandardErrorContent \
  --output text >&2 2>/dev/null || true

if [ "$STATUS" != "Success" ]; then
  echo "Remote deployment failed (status ${STATUS})" >&2
  exit 1
fi
