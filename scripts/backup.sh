#!/bin/bash
# Copies the whole database into a compressed file and deletes copies older than N days.
#   scripts/backup.sh <folder> <days to keep>
# Connection settings come from the standard PG* environment variables (PGHOST, PGUSER, ...).
set -euo pipefail

folder="${1:?usage: backup.sh <folder> <days to keep>}"
keep_days="${2:-14}"

mkdir -p "$folder"
stamp="$(date +%Y%m%d-%H%M%S)"
target="$folder/bahamberim-$stamp.sql.gz"

# write to a temporary name first so a half-written file is never mistaken for a good backup
pg_dump --no-owner --clean --if-exists | gzip > "$target.partial"
mv "$target.partial" "$target"

find "$folder" -name 'bahamberim-*.sql.gz' -mtime "+$keep_days" -delete
echo "backup written: $target"
