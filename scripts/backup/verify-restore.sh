#!/usr/bin/env bash
# Restores a nightly backup (roles.sql, schema.sql, data.sql from `supabase db dump`) into a
# THROWAWAY local database and proves every table came back with the same number of rows.
# Usage: verify-restore.sh <backup-dir>
# Connection comes from the standard PG* variables. Never point this at a real project.
set -euo pipefail

DIR="${1:?usage: verify-restore.sh <backup-dir>}"

case "${PGHOST:-localhost}" in
  *supabase.co*|*supabase.com*) echo "Refusing to restore into a Supabase host: restores only go to a local scratch database" >&2; exit 1 ;;
esac

for f in roles.sql schema.sql data.sql; do
  [ -s "$DIR/$f" ] || { echo "Backup file $f is missing or empty" >&2; exit 1; }
done

# Tables the backup must hold rows for, or the backup is not worth keeping
REQUIRED_TABLES=(oyun.venues oyun.players oyun.bookings)

# Row counts written in the dump: one data line per row between `COPY "schema"."table" ... FROM stdin;` and `\.`
expected="$(mktemp)"
awk '
  /^COPY / {
    name = $2; gsub(/"/, "", name); n = 0; inside = 1; next
  }
  inside && $0 == "\\." { print name "\t" n; inside = 0; next }
  inside { n++ }
' "$DIR/data.sql" | sort > "$expected"

if [ ! -s "$expected" ]; then
  echo "data.sql has no table data (no COPY blocks)" >&2
  exit 1
fi

for t in "${REQUIRED_TABLES[@]}"; do
  rows="$(awk -F'\t' -v t="$t" '$1 == t { print $2 }' "$expected")"
  if [ -z "$rows" ]; then
    echo "Backup has no data block for $t" >&2; exit 1
  fi
  if [ "$t" = oyun.venues ] && [ "$rows" -eq 0 ]; then
    echo "Backup holds 0 venues: production data looks missing" >&2; exit 1
  fi
done

echo "== Restoring into the scratch database"
# As in Supabase's restore guide: one transaction, stop on the first error, triggers off for the data
psql -X -q \
  --single-transaction \
  --variable ON_ERROR_STOP=1 \
  --file "$DIR/roles.sql" \
  --file "$DIR/schema.sql" \
  --command 'SET session_replication_role = replica' \
  --file "$DIR/data.sql" > /dev/null

echo "== Comparing row counts, table by table"
failed=0
checked=0
while IFS=$'\t' read -r table rows; do
  schema="${table%%.*}"; name="${table#*.}"
  actual="$(psql -X -At -v ON_ERROR_STOP=1 -c "select count(*) from \"$schema\".\"$name\"")"
  checked=$((checked + 1))
  if [ "$actual" != "$rows" ]; then
    echo "   MISMATCH $table: backup has $rows rows, restore has $actual" >&2
    failed=1
  fi
done < "$expected"

for t in "${REQUIRED_TABLES[@]}"; do
  printf '   %-16s %s rows\n' "$t" "$(awk -F'\t' -v t="$t" '$1 == t { print $2 }' "$expected")"
done

if [ "$failed" -ne 0 ]; then
  echo "Restore check FAILED" >&2
  exit 1
fi
echo "Restore check passed: $checked tables restored with matching row counts"
