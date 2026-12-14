#!/usr/bin/env bash
# Refresh every module's BRD page tree (roots in traceability/<module>.map.yaml) via Confluence REST
# (headless CI), then re-extract requirements. Needs CONFLUENCE_BASE_URL, CONFLUENCE_EMAIL, CONFLUENCE_API_TOKEN.
set -euo pipefail
for map in traceability/*.map.yaml; do
  [ "$(basename "$map")" = "_template.map.yaml" ] && continue
  npm run brd:fetch-rest -- "$(basename "$map" .map.yaml)"
done
npm run brd:ingest || true
