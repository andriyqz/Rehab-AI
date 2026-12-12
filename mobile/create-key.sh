#!/usr/bin/env bash
# Creates the key that signs the app. Run it once for the whole project: phones accept an
# update only when it is signed with the same key as the installed app.
set -euo pipefail
cd "$(dirname "$0")"

# Only for the keytool program; the same image as in the Dockerfile.
IMAGE=gradle:9.9.4-jdk21-alpine@sha256:0fc337f6b63a01c3f3dc26b7b4cf8d540578e28d07b157d1aee7e0cfb9c8ac1f
KEY=signing/airehab.p12
PASSWORD=signing/password
if [ -e "$KEY" ] || [ -e "$PASSWORD" ]; then
  echo "The key is already there: mobile/signing/. Nothing was changed." >&2
  exit 1
fi
if grep -q '"sha256_cert_fingerprints"' ../frontend/public/.well-known/assetlinks.json 2>/dev/null &&
  [ "${1:-}" != "--replace" ]; then
  echo "The project already has a key; ask a teammate for mobile/signing/." >&2
  echo "Lost for good? Then run: $0 --replace" >&2
  echo "Everyone will have to delete the app and install it again." >&2
  exit 1
fi

umask 077
mkdir -p signing
new=$(mktemp -d signing/.new.XXXXXX)
trap 'rm -rf "$new"' EXIT
od -An -N24 -tx1 /dev/urandom | tr -d ' \n' >"$new/password"

# Prints the key (base64) on the first line and its public fingerprint on the second.
created=$(docker run --rm -i "$IMAGE" sh -euc '
  cat > /tmp/password
  store="-keystore /tmp/key -storetype PKCS12 -storepass:file /tmp/password -alias airehab"
  keytool -genkeypair $store -keyalg RSA -keysize 4096 -validity 10950 -dname "CN=AIRehab" >&2
  base64 /tmp/key | tr -d "\n"
  echo
  keytool -list -v $store | sed -n "s/^.*SHA256: *//p" | head -1' <"$new/password")
head -1 <<<"$created" | base64 -d >"$new/key"
fingerprint=$(tail -1 <<<"$created")
[[ "$fingerprint" =~ ^([0-9A-F]{2}:){31}[0-9A-F]{2}$ ]] || { echo "Could not read the new key" >&2; exit 1; }

mv "$new/key" "$KEY"
mv "$new/password" "$PASSWORD"

mkdir -p ../frontend/public/.well-known
(umask 022; cat >../frontend/public/.well-known/assetlinks.json <<JSON
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "com.airehab.app",
      "sha256_cert_fingerprints": [
        "$fingerprint"
      ]
    }
  }
]
JSON
)

echo "Created mobile/signing/ (secret: keep a copy outside this computer, never commit it)"
echo "and frontend/public/.well-known/assetlinks.json (public: commit it)."
