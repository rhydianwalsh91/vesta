# Vesta

Vesta is the Roman goddess of the hearth, home, family, and domestic order.

A home app that tracks what's in the pantry with NFC tags, builds the shopping list, and (later) imports recipes and helps fill a supermarket basket.

![Vesta Icon](misc/vesta_icon.png)

## Environments

| | Where | Reached at | Deploys on |
|---|---|---|---|
| local | your machine (`compose.yml` runs Mongo) | http://localhost:5173 | - |
| dev | hockey VM, `~/vesta-dev` | http://192.168.68.161:8090 (LAN only) | a push to `main` |
| prod | hockey VM, `~/vesta` | https://vesta.rwalsh.uk (Cloudflare Access) | a `v*.*.*` tag on `main` |

## Deploying

Merging to `main` deploys dev. A release is a version tag:

    git tag -a v0.2.0 -m "what changed" && git push origin v0.2.0

`.github/workflows/deploy.yml` runs on the VM's own runner. For prod it backs up the database first, then rebuilds and waits for the API's healthcheck. GitHub emails you if it fails.

- **Roll back:** Actions → Deploy → Run workflow → pick an older tag. If that release changed the data, restore `~/backups/vesta/vesta-*-pre-<tag>.archive.gz` too.

## Backups

`scripts/backup.sh` runs nightly from cron on the VM. It keeps a week of copies on the VM, uploads an `age`-encrypted copy to R2 (deleted after 30 days by a bucket rule) and pings healthchecks.io, which emails you if the pings stop. The private key that decrypts them lives in your password manager, never on the VM.

To back up somewhere else: add an rclone remote (`rclone config`), then change `BACKUP_REMOTE` in the VM's `.env`.

## Copying data between environments

`scripts/restore.sh` replaces this clone's database with prod's newest backup, after asking:

- your machine: `scripts/restore.sh` (needs Mongo running and the `minipc` ssh alias)
- dev: `cd ~/vesta-dev && scripts/restore.sh`
- prod, from a backup: `cd ~/vesta && scripts/restore.sh <file>`

Data only flows down from prod. Nothing is copied up to prod except a restore you run by hand.

## Setting up the VM (once, or on a new box)

1. `sudo apt install age rclone`, then `rclone config` a remote `r2` (S3, provider Cloudflare, a token scoped to the bucket, `no_check_bucket = true`, and `no_head = true`: R2 can't answer rclone's after-upload check).
2. **Prod:** clone to `~/vesta`, write `.env` from `.env.example` (prod `COMPOSE_FILE`, the backup lines), `docker compose up -d --build`, then add the cron line from `scripts/backup.sh` with `crontab -e`.
3. **Dev:** clone to `~/vesta-dev`, write its `.env` (its own Mongo password, prod's `HOUSEHOLD_ID`/`USER_ID`, the dev `COMPOSE_*` lines), `docker compose up -d --build`, then `scripts/restore.sh`.
4. **Runner:** in `~/actions-runner-vesta`, follow Settings → Actions → Runners → New self-hosted runner, adding `--labels vesta` to `config.sh`. Then `sudo ./svc.sh install $USER && sudo ./svc.sh start`.
5. **Keep fork PRs off the runner** (the repo is public):
   `gh api -X PUT repos/rhydianwalsh91/vesta/actions/permissions/fork-pr-contributor-approval -f approval_policy=all_external_contributors`
