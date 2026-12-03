#!/usr/bin/env bash
# Export the exact locally built, model-free lab images. Does not pull or build.
set -euo pipefail
if [[ $# -ne 1 ]]; then
  printf 'Usage: %s <new output directory>\n' "$0" >&2
  exit 2
fi
abs_dir="$(cd "$(dirname "$0")" && pwd)"
destination="$1"
# Refuse overwrite; build outside this tool and use separate storage for the bundle.
mkdir -- "$destination"
compose=(docker compose -f "$abs_dir/compose.yml")
images=()
for service in db api dashboard; do
  image="$("${compose[@]}" config --images "$service")"
  [[ "$image" != *$'\n'* && -n "$image" ]] || exit 1
  docker image inspect "$image" >/dev/null
  images+=("$image")
done
# Remove the two build contexts; the offline host need not have the repo.
awk '
  /^    build:$/ { dropping = 1; blocks++; next }
  dropping && /^      / { next }
  { dropping = 0; print }
  END { if (blocks != 2) exit 1 }
' "$abs_dir/compose.yml" > "$destination/compose.yml"
cp -- "$abs_dir/compose-init.sh" "$abs_dir/postgres-schema.sql" "$abs_dir/offline.md" "$destination/"
docker image save "${images[@]}" | gzip -1 > "$destination/images.tar.gz"
(
  cd "$destination"
  sha256sum compose.yml compose-init.sh postgres-schema.sql offline.md images.tar.gz > SHA256SUMS
)
printf 'Exported and checksummed the model-free lab images. Do not commit this bundle.\n'
