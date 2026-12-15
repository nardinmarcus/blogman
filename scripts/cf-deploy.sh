#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
CONFIG_PATH="$(bash "${SCRIPT_DIR}/cf-config.sh")"

cd "${REPO_ROOT}"

echo "==> using wrangler config: ${CONFIG_PATH}"
bash "${SCRIPT_DIR}/cf-validate-config.sh" "${CONFIG_PATH}"

# The build inlines NEXT_PUBLIC_SITE_URL from .env.local; the Worker reads the
# config's value at runtime. A mismatch points RSS, sitemap and canonical URLs
# at the wrong host.
site_url_of() { sed -nE 's/^[[:space:]]*NEXT_PUBLIC_SITE_URL[[:space:]]*=[[:space:]]*"?([^"[:space:]]*)"?.*/\1/p' "$1" | tail -n 1; }
if [[ -f .env.local ]]; then
  BUILD_SITE_URL="$(site_url_of .env.local)"
  RUNTIME_SITE_URL="$(site_url_of "${CONFIG_PATH}")"
  if [[ -n "${BUILD_SITE_URL}" && "${BUILD_SITE_URL%/}" != "${RUNTIME_SITE_URL%/}" ]]; then
    echo "❌ NEXT_PUBLIC_SITE_URL differs: .env.local has ${BUILD_SITE_URL}, ${CONFIG_PATH} has ${RUNTIME_SITE_URL}" >&2
    exit 1
  fi
fi

rm -rf .next .open-next
npx opennextjs-cloudflare build

CANDIDATE_ID="${MIGRATION_CANDIDATE_ID:-$(git rev-parse HEAD)}"
echo "==> applying ledgered D1 migrations for candidate ${CANDIDATE_ID}"
node "${REPO_ROOT}/scripts/migrations.mjs" apply \
  --database DB \
  --remote \
  --config "${CONFIG_PATH}" \
  --candidate "${CANDIDATE_ID}"

DEPLOY_MODE="$(node "${REPO_ROOT}/scripts/open-next-deploy-mode.mjs")"
if [[ "${DEPLOY_MODE}" == "wrangler" ]]; then
  echo "==> uploading with Wrangler (no OpenNext cache population or skew protection configured)"
  OPEN_NEXT_DEPLOY=true npx wrangler deploy -c "${CONFIG_PATH}"
else
  npx opennextjs-cloudflare deploy -c "${CONFIG_PATH}"
fi
