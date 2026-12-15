#!/usr/bin/env bash
# Apply every ledger migration to a throwaway local D1, then verify the ledger.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}/.."

D1_STATE="$(mktemp -d)"
trap 'rm -r -- "${D1_STATE}"' EXIT
export WRANGLER_SEND_METRICS="${WRANGLER_SEND_METRICS:-false}"

run() { node scripts/migrations.mjs "$@" --database DB --local --persist-to "${D1_STATE}" --config wrangler.toml; }
run apply --candidate local-rehearsal
run verify
