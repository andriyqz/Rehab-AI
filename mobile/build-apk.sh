#!/usr/bin/env bash
# Builds mobile/out/airehab.apk in Docker.
#   ./mobile/build-apk.sh           the real app, signed with the key from mobile/signing/
#   ./mobile/build-apk.sh --debug   a test app that needs no key; shows the address bar
# SITE_URL=https://... opens another site than the one in gradle.properties.
set -euo pipefail
cd "$(dirname "$0")"

variant=release
case "${1:-}" in
  "") ;;
  --debug) variant=debug ;;
  *) echo "Usage: $0 [--debug]" >&2; exit 2 ;;
esac

secrets=()
if [ "$variant" = release ]; then
  if [ ! -s signing/airehab.p12 ] || [ ! -s signing/password ]; then
    echo "No signing key in mobile/signing/. Get it from a teammate, or try --debug." >&2
    echo "The very first time: ./mobile/create-key.sh" >&2
    exit 1
  fi
  secrets=(--secret id=keystore,src=signing/airehab.p12 --secret id=password,src=signing/password)
fi

rm -rf out
DOCKER_BUILDKIT=1 docker build --platform linux/amd64 \
  --build-arg VARIANT="$variant" --build-arg SITE_URL="${SITE_URL:-}" \
  ${secrets[@]+"${secrets[@]}"} --output type=local,dest=out .

if [ "$variant" = release ]; then
  # Signed with another key, the app would show the address bar and refuse to update.
  built=$(sed -n 's/^.*certificate SHA-256 digest: *//p' out/certificate.txt | head -1)
  expected=$(grep -oE '([0-9A-F]{2}:){31}[0-9A-F]{2}' \
    ../frontend/public/.well-known/assetlinks.json | tr -d ':' | tr 'A-F' 'a-f')
  if [ -z "$built" ] || [ "$built" != "$expected" ]; then
    rm -f out/airehab.apk
    echo "This key is not the one in frontend/public/.well-known/assetlinks.json." >&2
    exit 1
  fi
fi

echo "Ready: mobile/out/airehab.apk"
