#!/usr/bin/env bash
# Nightly Mongo backup for the prod stack, keeping a week. Cron on the VM:
#   0 3 * * * $HOME/vesta/scripts/backup.sh >> $HOME/backups/vesta/backup.log 2>&1
#
# Restore (replaces the vesta database with the backup):
#   gunzip -c ~/backups/vesta/vesta-YYYY-MM-DD.archive.gz | docker compose -f compose.prod.yml exec -T mongo \
#     sh -c 'mongorestore --quiet --archive --drop -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin'
#
# ponytail: backups sit on the VM's own disk, so they cover mistakes, not a dead
# disk. Copy them off the machine once PLAN.md decides where backups go.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

dir="$HOME/backups/vesta"
mkdir -p "$dir"
out="$dir/vesta-$(date +%F).archive.gz"

# Credentials come from the mongo container's own env, so they're never in this script.
docker compose -f compose.prod.yml exec -T mongo sh -c \
	'mongodump --quiet --archive --gzip --db vesta -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin' \
	</dev/null >"$out.tmp" # exec reads stdin; give it nothing
mv "$out.tmp" "$out" # only replace a good backup with a finished one

find "$dir" -name 'vesta-*.archive.gz' -mtime +7 -delete
echo "$(date -Is) backed up $(du -h "$out" | cut -f1) to $out"
