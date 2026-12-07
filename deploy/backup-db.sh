#!/usr/bin/env bash
# Daily logical PostgreSQL backup to the artifacts bucket. EBS snapshots cover the
# whole disk; this makes a single corrupt database easy to restore.
set -euo pipefail

cd /opt/rehab

# shellcheck disable=SC1090
set -a
. /opt/rehab/instance.env
. /opt/rehab/.current.env
set +a

param() {
  sed -n "s/^$1=//p" /opt/rehab/.env | head -n 1
}

POSTGRES_USER=$(param POSTGRES_USER)
POSTGRES_DB=$(param POSTGRES_DB)
ARTIFACTS_BUCKET=$(param ARTIFACTS_BUCKET)
: "${POSTGRES_USER:?POSTGRES_USER is missing}"
: "${POSTGRES_DB:?POSTGRES_DB is missing}"
: "${ARTIFACTS_BUCKET:?ARTIFACTS_BUCKET is missing}"
: "${ENVIRONMENT:?ENVIRONMENT is missing}"

STAMP=$(date -u +%Y%m%dT%H%M%SZ)
DUMP="/tmp/rehab-${ENVIRONMENT}-${STAMP}.dump.gz"

docker compose --env-file /opt/rehab/.env \
  -f /opt/rehab/compose.yaml -f /opt/rehab/compose.aws.yaml \
  exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom |
  gzip >"$DUMP"

aws s3 cp "$DUMP" "s3://${ARTIFACTS_BUCKET}/backups/${ENVIRONMENT}/$(basename "$DUMP")" --only-show-errors
rm -f "$DUMP"
echo "Uploaded s3://${ARTIFACTS_BUCKET}/backups/${ENVIRONMENT}/$(basename "$DUMP")"
