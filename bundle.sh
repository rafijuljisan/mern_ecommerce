#!/usr/bin/env bash
# Usage: ./bundle.sh files.txt [output.txt]
# Reads a list of paths (one per line, globs allowed, # for comments)
# and writes them into a single file with clear path headers.

set -u

list="${1:?Usage: ./bundle.sh files.txt [output.txt]}"
out="${2:-bundle.txt}"

if [[ ! -f "$list" ]]; then
  echo "List file not found: $list" >&2
  exit 1
fi

: > "$out"
count=0
missing=0

while IFS= read -r line || [[ -n "$line" ]]; do
  line="${line%%$'\r'}"
  [[ -z "$line" || "$line" == \#* ]] && continue

  shopt -s nullglob
  matches=( $line )
  shopt -u nullglob

  if (( ${#matches[@]} == 0 )); then
    printf '\n===== MISSING: %s =====\n' "$line" >> "$out"
    missing=$((missing + 1))
    continue
  fi

  for p in "${matches[@]}"; do
    [[ -f "$p" ]] || continue
    printf '\n===== FILE: %s =====\n' "$p" >> "$out"
    cat "$p" >> "$out"
    printf '\n' >> "$out"
    count=$((count + 1))
  done
done < "$list"

echo "Wrote $count files to $out ($missing missing)"
