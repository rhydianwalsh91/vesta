#!/usr/bin/env bash
# Mongo backup for the prod stack. Nightly from cron on the VM, and before every deploy:
#   0 3 * * * $HOME/vesta/scripts/backup.sh >> $HOME/backups/vesta/backup.log 2>&1
#   scripts/backup.sh pre-v0.2.0   # deploy.yml: a local copy only, no upload, no ping
#
# Local copies in ~/backups/vesta are kept a week. Nightly ones are also encrypted with age and
# uploaded to BACKUP_REMOTE (an rclone remote; an R2 lifecycle rule deletes them after 30 days),
# then HC_PING_URL is pinged. If the pings stop, healthchecks.io emails you.
# To back up somewhere else: `rclone config` a new remote, then change BACKUP_REMOTE in .env.
#
# Restore: scripts/restore.sh <file>. Decrypt an off-site copy first, with the private key:
#   rclone cat r2:vesta-backups/<file>.age | age -d -i backup-key.txt > <file>
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

label=${1:-}
[[ $label =~ ^[A-Za-z0-9._-]*$ ]] || { echo "bad label: $label" >&2; exit 1; }

dir="$HOME/backups/vesta"
mkdir -p "$dir"
out="$dir/vesta-$(date +%F)${label:+-$label}.archive.gz"

# Credentials come from the mongo container's own env, so they're never in this script.
docker compose exec -T mongo sh -c \
	'mongodump --quiet --archive --gzip --db vesta -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin' \
	</dev/null >"$out.tmp" # exec reads stdin; give it nothing
mv "$out.tmp" "$out" # only replace a good backup with a finished one

find "$dir" -name 'vesta-*.archive.gz' -mtime +7 -delete
echo "$(date -Is) backed up $(du -h "$out" | cut -f1) to $out"

[[ -z $label ]] || exit 0 # pre-deploy copies stay on the VM

# One KEY=value from .env. Not `source`: .env isn't guaranteed to be valid shell.
dotenv() { sed -n "s/^$1=//p" .env; }
remote=$(dotenv BACKUP_REMOTE)
recipient=$(dotenv BACKUP_AGE_RECIPIENT)
ping=$(dotenv HC_PING_URL)
: "${remote:?BACKUP_REMOTE missing from .env}" "${recipient:?BACKUP_AGE_RECIPIENT missing from .env}" "${ping:?HC_PING_URL missing from .env}"

# Encrypt to a file, then upload it. A file of known size is one plain PUT; streaming it
# (rclone rcat) makes rclone check the upload with a request R2 doesn't support.
trap 'rm -f "$out.age"' EXIT
age -r "$recipient" -o "$out.age" "$out"
rclone copyto "$out.age" "$remote/$(basename "$out").age"
echo "$(date -Is) uploaded to $remote"

# Last, so a failure anywhere above means no ping.
curl -fsS -m 10 --retry 5 -o /dev/null "$ping"
