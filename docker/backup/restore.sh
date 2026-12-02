#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path-to-encrypted-backup.tar.gz.enc>"
  exit 1
fi

ENC_FILE="$1"
PASSPHRASE_FILE="${BACKUP_PASSPHRASE_FILE:-/etc/balitech/backup.key}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

openssl enc -d -aes-256-cbc -pbkdf2 -in "$ENC_FILE" -out "$TMP_DIR/bundle.tar.gz" -pass "file:$PASSPHRASE_FILE"
tar -xzf "$TMP_DIR/bundle.tar.gz" -C "$TMP_DIR"

docker exec -i balitech_postgres psql -U "${POSTGRES_USER:-balitech_app}" -d balitech_it < "$TMP_DIR/db.sql"
echo "Database restore completed successfully."
