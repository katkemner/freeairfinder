#!/usr/bin/env bash
# Re-download the raw amenity data used by scripts/build_extras.py.
# Usage: bash scripts/download_amenity_data.sh [ATP run id]
set -euo pipefail
cd "$(dirname "$0")/.."
RUN="${1:-2026-10-17-13-32-31}"   # pick the latest run at https://www.alltheplaces.xyz/
mkdir -p data/ev data/prices
for s in tesla electrify_america_us evgo_us chargepoint blink ionna_us rivian_us shell_recharge flo_ca_us; do
  # A spider that failed in this run comes back as an empty file; keep last month's file then.
  tmp="data/ev/$s.geojson.new"
  if curl -fsS -o "$tmp" "https://alltheplaces-data.openaddresses.io/runs/$RUN/output/$s.geojson" && grep -q '"Feature"' "$tmp"; then
    mv "$tmp" "data/ev/$s.geojson"
  else
    rm -f "$tmp"; echo "skip $s (empty or missing in run $RUN; keeping the old file)"
  fi
done
# EIA weekly retail gasoline prices (published Mondays)
curl -fsS -o data/prices/pswrgvwall.xls https://www.eia.gov/petroleum/gasdiesel/xls/pswrgvwall.xls
echo "Now run: npm run data && npm run build"
