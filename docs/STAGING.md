# OYUN staging preview

The [current staging preview](https://oyun-4ov3ort6v-nishams-projects-12e66ec9.vercel.app/) is a Vercel-protected deployment of `main` at `73c0e4e`. Sign in with a Vercel account that has access to the OYUN project if prompted. The preview uses the app’s built-in fixtures and temporary, per-instance storage. Use it for UI checks. Shared bookings, realtime updates, and production sign-in are outside its coverage.

## Redeploy from main

Run the block below from the repository root in Bash. Sign in to the Vercel CLI and make sure the checkout is linked to the existing `nishams-projects-12e66ec9/oyun` project (`vercel link` writes `.vercel/project.json` locally).

The command deploys a clean snapshot of the latest fetched `main`. It disables cron in that snapshot and overrides external service credentials at build time and runtime for this deployment. It requires no changes to either active Supabase project or to the Vercel project’s saved environment variables.

```bash
(
  set -euo pipefail
  test -f .vercel/project.json
  git fetch origin refs/heads/main
  staging_dir=$(mktemp -d "${TMPDIR:-/tmp}/oyun-preview.XXXXXX")
  trap 'rm -rf -- "$staging_dir"' EXIT

  git archive FETCH_HEAD | tar -x -C "$staging_dir"
  mkdir "$staging_dir/.vercel"
  cp .vercel/project.json "$staging_dir/.vercel/project.json"
  cd "$staging_dir"

  node <<'NODE'
const fs = require('node:fs');
const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
delete config.crons;
fs.writeFileSync('vercel.json', JSON.stringify(config, null, 2) + '\n');
NODE

  staging_env=()
  for key in \
    NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY SUPABASE_SECRET_KEY \
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY CLERK_SECRET_KEY \
    SESSION_SECRET ADMIN_EMAIL ADMIN_PASSWORD \
    NEXT_PUBLIC_GA_ID GOOGLE_SITE_VERIFICATION \
    RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET RAZORPAY_WEBHOOK_SECRET \
    ERROR_WEBHOOK_URL CRON_SECRET; do
    staging_env+=(--env "$key=" --build-env "$key=")
  done

  vercel deploy --environment preview --yes "${staging_env[@]}"
)
```

## Verify and update the link

Set `preview_url` to the Preview URL printed by Vercel. From the linked checkout, use the authenticated CLI to check each endpoint behind Deployment Protection.

```bash
preview_url='https://your-preview.vercel.app'

for route in / /arenas; do
  vercel curl "$preview_url$route" -- --silent --show-error \
    --output /dev/null --write-out "$route %{http_code}\n"
done

for route in /api/health /api/monitoring/double-bookings; do
  vercel curl "$preview_url$route" -- --silent --show-error \
    --write-out "\n$route %{http_code}\n"
done
```

- `/` and `/arenas` return HTTP 200.
- `/api/health` returns HTTP 503 with `storage: "local-file"`, `database: "ok"`, and `bookingsSharedBetweenPlayers: false`. The 503 reflects production-readiness checks that the fixture preview intentionally leaves unmet.
- `/api/monitoring/double-bookings` returns HTTP 200 with `status: "ok"` and `doubleBookings: 0` for the fixture store.

After verification, replace the link at the top of this runbook and update [OYUN-363](https://gaphatch.atlassian.net/browse/OYUN-363) and the staging tab in Oyun Main. Each redeploy produces a new URL.
