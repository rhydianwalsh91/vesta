#!/usr/bin/env bash
# Replaces the vesta database in THIS clone's Mongo with a backup, prod's newest by default.
#   scripts/restore.sh                    # newest prod backup: read from disk on the VM, over ssh on the Mac
#   scripts/restore.sh <file.archive.gz>  # a specific one (prod disaster recovery: run it in ~/vesta)
#
# Mac: prod data into local (Mongo up via `docker compose up -d`). VM: cd ~/vesta-dev first.
# Local and dev .env must use prod's HOUSEHOLD_ID/USER_ID, or the restored data won't show.
set -euo pipefail
cd "$(dirname "$0")/.."

backups=backups/vesta # relative to $HOME on the VM
host=${MINIPC_HOST:-minipc}
file=${1:-}

if [[ -z $file && -d $HOME/$backups ]]; then # on the VM
	file=$(ls -1t "$HOME/$backups"/vesta-*.archive.gz | head -n1)
elif [[ -z $file ]]; then # elsewhere: download prod's newest
	newest=$(ssh "$host" "ls -1t $backups/vesta-*.archive.gz | head -n1")
	file=$(mktemp -d)/$(basename "$newest")
	trap 'rm -rf "$(dirname "$file")"' EXIT # it's real data: don't leave it lying around
	scp -q "$host:$newest" "$file"
fi
[[ -f $file ]] || { echo "no such file: $file" >&2; exit 1; }

project=$(docker compose config | sed -n 's/^name: //p')
read -rp "Replace the vesta db in '$project' on $(hostname -s) with $(basename "$file")? [y/N] " ok </dev/tty
[[ $ok == y ]] || exit 1

# --drop: each collection in the backup replaces the one already there.
gunzip -c "$file" | docker compose exec -T mongo sh -c \
	'mongorestore --quiet --archive --drop -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin'
echo "restored $(basename "$file") into '$project'"
