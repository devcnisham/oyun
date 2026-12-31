# Database backups (OYUN-378)

Production runs on the Supabase Free plan, which keeps no backups of its own. Supabase's
[backup guide](https://supabase.com/docs/guides/platform/backups) says Free projects should export
with `supabase db dump` and keep the copies elsewhere. That is what the nightly workflow does.

## What runs every night

`.github/workflows/database-backup.yml`, at 02:00 UTC (07:30 IST), and on demand from
**Actions → Database Backup & Restore Verification → Run workflow**:

1. **Dump** the production database with `supabase db dump` into `roles.sql`, `schema.sql` and
   `data.sql` (read only; the steps from Supabase's
   [restore guide](https://supabase.com/docs/guides/self-hosting/restore-from-platform)).
2. **Encrypt** the three files into one `oyun_backup_<UTC time>.tar.gz.age` with
   [age](https://github.com/FiloSottile/age). This repository is public, so anyone signed in to
   GitHub can download workflow artifacts; only the encrypted file is uploaded.
3. **Keep** it as the artifact `oyun-db-backup-<UTC time>` for 14 days.
4. **Prove it restores**: start a throwaway local Supabase database on the runner
   (`supabase db start`), restore the dump into it, and compare every table's row count with the
   dump (`scripts/backup/verify-restore.sh`). The run fails if a file is empty, venues are 0, the
   restore errors, or any count differs. Nothing is ever restored into a real project.

A red run means there is no trustworthy backup for that night. GitHub mails the failure.

## One-time setup (owner)

1. **Make the encryption key, on your own computer** (install age first):
   ```bash
   age-keygen -o oyun-backup-key.txt
   ```
   It prints `Public key: age1...`. Keep `oyun-backup-key.txt` offline (password manager or an
   encrypted drive). Without it no backup can be read; never put it in GitHub, Vercel or chat.
2. **GitHub → Settings → Secrets and variables → Actions → Variables**: add
   `BACKUP_AGE_RECIPIENT` = the `age1...` public key.
3. **Same page → Secrets**: add `SUPABASE_DB_URL` = the production project's
   **Session pooler** connection string (Supabase Dashboard → Connect), with the database password
   filled in. Use the session pooler, not the direct `db.<ref>.supabase.co` host: GitHub's
   runners have no IPv6. If the database moves (Tokyo → Mumbai, OYUN-338), update this secret.
4. Run the workflow once by hand and check it is green.

## Restore by hand

```bash
# 1. Download the artifact from the run page and unzip it, then decrypt
age -d -i oyun-backup-key.txt oyun_backup_<time>.tar.gz.age | tar -xzf -
# 2. Restore into a NEW scratch project (or local `supabase db start`), never over production
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql --file schema.sql \
  --command 'SET session_replication_role = replica' \
  --file data.sql --dbname "<scratch project connection string>"
```

Then check `select count(*) from oyun.venues; select count(*) from oyun.bookings;`.

## Not covered

- **Storage files** (the `student-ids` bucket): the dump holds only their metadata.
- **Clerk users**: they live in Clerk, not in this database.
- Anything newer than the last green run (up to a day of bookings).

After the Pro upgrade (OYUN-136), Supabase's own daily backups add a second copy; keep this
workflow as the off-site one.
