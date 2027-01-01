# Operations: backup, release, rollback

Placeholders: `$DB` is the database name, `$PGC` the PostgreSQL container, `$APP` the production checkout.

## Backup and restore

```bash
umask 077
docker exec "$PGC" sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$0"' "$DB" > "invera-$(date +%F-%H%M).dump"
```

Use the `pg_dump` of the container, not the one of the host. A dump made by a newer `pg_dump` cannot be read by the older `pg_restore` in the container: `unsupported version (1.15) in file header`. If you only have such a dump, turn it into SQL with the newer tool:
`pg_restore --no-owner --no-privileges -f - FILE | docker exec -i CONTAINER psql -U postgres -d drill`.

Test a dump in a throwaway container without a network, never in the production database:

```bash
docker run -d --rm --network none --name invera-restore-drill -e POSTGRES_HOST_AUTH_METHOD=trust pgvector/pgvector:pg15
docker exec invera-restore-drill createdb -U postgres drill      # wait a few seconds for the first start
docker exec -i invera-restore-drill pg_restore -U postgres -d drill --no-owner --no-privileges --exit-on-error < FILE.dump
docker exec invera-restore-drill psql -U postgres -d drill -c "SELECT count(*) FROM schema_migrations"
docker stop invera-restore-drill                                 # deletes the copy
```

The dump holds personal data. Recordings that are still waiting live outside the database, in `private_uploads/interview-jobs/`.

### Daily backup

A systemd user timer, `invera-backup.timer`, runs `scripts/backup_db.sh` every night. Like the other machine scripts it is not in this repository. It writes to `~/backups/invera`, checks that the dump can be read before it keeps it, and deletes dumps older than 14 days. The privacy page names these 14 days, so change both together.

```bash
systemctl --user list-timers invera-backup.timer   # next and last run
systemctl --user start invera-backup.service       # a backup now
journalctl --user -u invera-backup.service -n 20   # result
```

Not covered: avatars and resume files in `uploads/` and `private_uploads/`, and a copy on another disk or machine. Nothing sends an alert when a run fails.

**Drill, 2027-01-01:** a dump was restored in 5 s. All 35 tables came back, and every table had the same number of rows as production except `schema_migrations`, because the dump was older than two migrations.

## Release

1. Take a backup, and test it as above.
2. Note the commit that is running: `git -C "$APP" rev-parse HEAD`. Keep a copy of `FE/dist`.
3. Move the checkout to the release commit, install changed backend packages, and run `npm ci` in `FE`: the frontend is built again at every boot.
   Build that commit in another folder, then copy the new `dist` over the old one without deleting, `index.html` last. The site stays up, and tabs that are already open still find their files.
4. Restart the backend only. Migrations run when it starts.
5. Check `GET /healthz`, sign in, record one answer and see its score arrive.

## Rollback

1. Wait until no answer job is `queued` or `running`. An older backend does not know the jobs table, so those answers would stay unscored.
2. Check out the commit from step 2, put its `FE/dist` back, restart the backend.
3. Leave the newer migrations in place. Migrations 027 and 028 only add tables and columns, and the older code ignores them.

Not rehearsed yet. Release `c6624d4` (2027-01-01) kept the previous `dist` in `~/backups/invera/release-7bec841-dist`.
