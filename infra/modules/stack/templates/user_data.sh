#!/usr/bin/env bash
# First-boot setup for the Rehab AI EC2 host. Deployment files are delivered later
# by the CD workflow through S3 + SSM, so this script only prepares the machine.
set -euxo pipefail
export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y ca-certificates curl unzip util-linux e2fsprogs gnupg lsb-release

# ---------------------------------------------------------------------------
# Dedicated data volume for Docker (PostgreSQL, Redis, images).
# ---------------------------------------------------------------------------
VOLUME_ID="@@VOLUME_ID@@"
if [ -n "$VOLUME_ID" ]; then
  DATA_DEVICE=""
  for _ in $(seq 1 60); do
    DATA_DEVICE=$(lsblk -dpno NAME,SERIAL | awk -v id="$VOLUME_ID" '$0 ~ id {print $1; exit}')
    [ -n "$DATA_DEVICE" ] && break
    sleep 2
  done
  if [ -z "$DATA_DEVICE" ]; then
    echo "Data volume $VOLUME_ID was not found" >&2
    exit 1
  fi
  if ! blkid "$DATA_DEVICE" >/dev/null 2>&1; then
    mkfs.ext4 -L rehab-data "$DATA_DEVICE"
  fi
  mkdir -p /var/lib/docker
  UUID=$(blkid -s UUID -o value "$DATA_DEVICE")
  if ! grep -q "$UUID" /etc/fstab; then
    echo "UUID=$UUID /var/lib/docker ext4 defaults,nofail 0 2" >>/etc/fstab
  fi
  mount -a
fi

# ---------------------------------------------------------------------------
# Docker Engine + Compose plugin.
# ---------------------------------------------------------------------------
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
. /etc/os-release
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
  >/etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker

cat >/etc/docker/daemon.json <<'JSON'
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  },
  "live-restore": true
}
JSON
systemctl restart docker

# ---------------------------------------------------------------------------
# AWS CLI v2 and the SSM agent (for keyless deploys and shell access).
# ---------------------------------------------------------------------------
case "$(uname -m)" in
  x86_64) AWS_ARCH=x86_64 ;;
  aarch64) AWS_ARCH=aarch64 ;;
  *)
    echo "Unsupported architecture: $(uname -m)" >&2
    exit 1
    ;;
esac
curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-${AWS_ARCH}.zip" -o /tmp/awscliv2.zip
unzip -q -o /tmp/awscliv2.zip -d /tmp
/tmp/aws/install --update

# Some Ubuntu AMIs already ship the SSM agent as a snap. Installing the .deb on top
# of it fails, so use the preinstalled agent when present.
if snap list amazon-ssm-agent >/dev/null 2>&1; then
  systemctl enable --now snap.amazon-ssm-agent.amazon-ssm-agent.service
else
  curl -fsSL "https://s3.amazonaws.com/ec2-downloads-windows/SSMAgent/latest/debian_amd64/amazon-ssm-agent.deb" \
    -o /tmp/amazon-ssm-agent.deb
  dpkg -i /tmp/amazon-ssm-agent.deb || apt-get -f install -y
  systemctl enable --now amazon-ssm-agent
fi

# ---------------------------------------------------------------------------
# Small, non-secret instance configuration. Secrets are fetched from SSM later.
# ---------------------------------------------------------------------------
install -d -m 0755 /opt/rehab
cat >/opt/rehab/instance.env <<'ENV'
AWS_REGION=@@AWS_REGION@@
ENVIRONMENT=@@ENVIRONMENT@@
COMPOSE_PROJECT_NAME=@@COMPOSE_PROJECT_NAME@@
SITE_DOMAIN=@@SITE_DOMAIN@@
FRONTEND_PORT=@@FRONTEND_PORT@@
BACKEND_PORT=@@BACKEND_PORT@@
ENV
chmod 0644 /opt/rehab/instance.env
