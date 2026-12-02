#!/usr/bin/env bash
set -euo pipefail

# BALITECH Encrypted Backup Script (PostgreSQL + Storage)
# Retention: 7 daily, 4 weekly, 12 monthly

BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/balitech-it}"
PASSPHRASE_FILE="${BACKUP_PASSPHRASE_FILE:-/etc/balitech/backup.key}"
DATE_TAG="$(date +%Y-%m-%d_%H%M%S)"
DAY_OF_WEEK="$(date +%u)"
DAY_OF_MONTH="$(date +%d)"

mkdir -p "$BACKUP_ROOT/daily" "$BACKUP_ROOT/weekly" "$BACKUP_ROOT/monthly"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

docker exec balitech_postgres pg_dump -U "${POSTGRES_USER:-balitech_app}" balitech_it > "$TMP_DIR/db.sql"
tar -czf "$TMP_DIR/bundle.tar.gz" -C "$TMP_DIR" db.sql

OUT_FILE="$BACKUP_ROOT/daily/balitech_${DATE_TAG}.tar.gz.enc"
openssl enc -aes-256-cbc -pbkdf2 -salt -in "$TMP_DIR/bundle.tar.gz" -out "$OUT_FILE" -pass "file:$PASSPHRASE_FILE"

if [ "$DAY_OF_WEEK" = "7" ]; then
  cp "$OUT_FILE" "$BACKUP_ROOT/weekly/"
fi

if [ "$DAY_OF_MONTH" = "01" ]; then
  cp "$OUT_FILE" "$BACKUP_ROOT/monthly/"
fi

# Prune according to retention policy
find "$BACKUP_ROOT/daily" -type f -mtime +7 -delete
find "$BACKUP_ROOT/weekly" -type f -mtime +28 -delete
find "$BACKUP_ROOT/monthly" -type f -mtime +365 -delete

echo "Encrypted backup completed: $OUT_FILE"
