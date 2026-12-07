#!/usr/bin/env bash
# Deploy one immutable pair of images on the EC2 instance.
#
# Usage: deploy.sh <backend-tag> <frontend-tag>
# The previous pair is kept in /opt/rehab/.previous.env for an automatic rollback.
set -euo pipefail

cd /opt/rehab

# shellcheck disable=SC1090
set -a
. /opt/rehab/instance.env
set +a

BACKEND_TAG="${1:?backend image tag is required}"
FRONTEND_TAG="${2:?frontend image tag is required}"
CURRENT_ENV=/opt/rehab/.current.env
PREVIOUS_ENV=/opt/rehab/.previous.env
COMPOSE=(docker compose --env-file /opt/rehab/.env -f /opt/rehab/compose.yaml -f /opt/rehab/compose.aws.yaml)

install_units() {
  install -m 0644 /opt/rehab/deploy/systemd/rehab-env.service /etc/systemd/system/rehab-env.service
  install -m 0644 /opt/rehab/deploy/systemd/rehab.service /etc/systemd/system/rehab.service
  install -m 0644 /opt/rehab/deploy/systemd/rehab-backup.service /etc/systemd/system/rehab-backup.service
  install -m 0644 /opt/rehab/deploy/systemd/rehab-backup.timer /etc/systemd/system/rehab-backup.timer
  systemctl daemon-reload
  systemctl enable rehab-env.service rehab.service rehab-backup.timer >/dev/null
  systemctl start rehab-env.service
  systemctl start rehab-backup.timer
}

/opt/rehab/deploy/render-env.sh
if [ -f "$CURRENT_ENV" ]; then
  cp "$CURRENT_ENV" "$PREVIOUS_ENV"
fi

export BACKEND_IMAGE_TAG="$BACKEND_TAG"
export FRONTEND_IMAGE_TAG="$FRONTEND_TAG"

/opt/rehab/deploy/ecr-login.sh
"${COMPOSE[@]}" config -q
"${COMPOSE[@]}" pull

if ! "${COMPOSE[@]}" up -d --remove-orphans --wait --wait-timeout 240; then
  echo "Deployment of backend=$BACKEND_TAG frontend=$FRONTEND_TAG failed" >&2
  if [ -f "$PREVIOUS_ENV" ]; then
    echo "Rolling back to the previous image pair" >&2
    # shellcheck disable=SC1090
    set -a
    . "$PREVIOUS_ENV"
    set +a
    # The previous images are normally already local; a failed pull must not stop the
    # rollback.
    "${COMPOSE[@]}" pull || true
    "${COMPOSE[@]}" up -d --remove-orphans --wait --wait-timeout 240 || true
  fi
  exit 1
fi

for attempt in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${BACKEND_PORT:-8001}/health" >/dev/null; then
    break
  fi
  if [ "$attempt" -eq 30 ]; then
    echo "API health check failed on 127.0.0.1:${BACKEND_PORT:-8001}" >&2
    exit 1
  fi
  sleep 2
done

curl -fsS "http://127.0.0.1:${FRONTEND_PORT:-3000}/" >/dev/null

cat >"$CURRENT_ENV" <<EOF
BACKEND_IMAGE_TAG=$BACKEND_TAG
FRONTEND_IMAGE_TAG=$FRONTEND_TAG
EOF
chmod 600 "$CURRENT_ENV"

install_units
echo "Deployed backend=$BACKEND_TAG frontend=$FRONTEND_TAG"
