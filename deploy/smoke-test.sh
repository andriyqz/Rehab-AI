#!/usr/bin/env bash
# Wait for a freshly deployed environment and check the public endpoints.
set -euo pipefail

BASE_URL="${1:?base URL is required}"

for attempt in $(seq 1 60); do
  if curl -fsS "${BASE_URL}/health" | grep -q '"status":"ok"'; then
    if curl -fsS -o /dev/null "${BASE_URL}/"; then
      echo "Smoke test passed for ${BASE_URL}"
      exit 0
    fi
  fi
  echo "Waiting for ${BASE_URL} (${attempt}/60)"
  sleep 2
done

echo "Smoke test failed for ${BASE_URL}" >&2
exit 1
