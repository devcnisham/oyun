# OYUN: remaining work

Date: 2026-12-03. Follows the code review in `CODE_REVIEW_REPORT.md`.

## Where things stand

Fixes are in local commit `ce70ee2` on `codex/live-audit-fixes`. It is **not pushed and not deployed**, so the live site has none of them yet.

The commit was tested on its own in a clean copy: typecheck, lint, 665 unit tests, build and end-to-end tests (145 passed, 15 skipped). SQL tests passed on local Postgres 15; CI uses 17.

## Done in the commit

- Logout ends the session on every server instance.
- Automatic refunds are claimed once and recorded; the webhook amount is converted to rupees.
- Without Razorpay keys, production no longer reports a refund as processed.
- The test webhook secret works only in development and tests.
- Admin activity log at `/admin/activity`.
- Temporary passwords must be changed at first sign-in.
- Next.js 16.4.2 to 16.5.0; `npm audit` shows 0 vulnerabilities.
- Realtime health result is cached for 60 seconds instead of 5 minutes.

## Remaining, in order

| # | Task | Who | If skipped |
|---|---|---|---|
| 1 | In Supabase SQL Editor run `supabase/setup/check-applied.sql` (read only) | Owner, or Claude on approval | Unknown which steps the live database has |
| 2 | Run `8-rate-limits.sql` if missing | Owner, or Claude on approval | Logout revocation works only per server instance |
| 3 | Run `24-record-refund.sql` (needs step 9) | Owner, or Claude on approval | Refunds are not recorded; an error is logged |
| 4 | Push and open a draft PR | Claude on approval | Nothing reaches production |
| 5 | CI passes on the PR (Postgres 17) | Automatic | |
| 6 | Merge; ships at the scheduled deploy | Owner | |
| 7 | After deploy: sign in and out, open `/admin/activity`, reset one test login | Owner | |
| 8 | Reset temporary passwords issued earlier; tell each person first | Owner | Old temporary passwords stay valid |

Note for step 4: pull request #437 from this branch is already merged. A fresh branch from the latest `main` with only `ce70ee2` is likely to give a cleaner PR. Pushing may start a Vercel build.

## Your uncommitted files

Not part of the commit; decide whether to keep, commit or drop them:

- `.github/workflows/post-deploy-check.yml`
- `docs/STAGING.md`
- `docs/workflow/next-task.md`
- `src/app/(main)/tournaments/page.tsx`
- `.claude/`, `CODE_REVIEW_REPORT.md`, this report

## Decision to confirm

Next.js 16.5 added a block to `AGENTS.md` telling coding agents to follow upgrade reminders printed by `next dev` and `next build`. To opt out, remove the block and `agentUpgrade` from `next.config.ts`.

## Known limits

- `proxy.ts` checks only the session signature; pages and actions check revocation.
- If the database cannot be reached, revocation falls back to per-instance memory.
- "Revoke all admin sessions" has no caller and is memory only.
- Rate limits use fixed windows, so a short burst of up to twice the limit is possible at a boundary.
- A temporary password is still shown once to the person creating the login; there is no email invite.
- The activity log keeps the newest 1000 admin entries.

## Not built: online payments

Nothing creates `oyun.payments` rows, so online payment is not live. Needed before planning:

- Full payment or advance?
- Refund rules for cancellation and lost slots?
- How and when are venue owners paid?

## Review findings left unchanged

| ID | Reason |
|---|---|
| H2 | Rate limits are already shared through Postgres |
| H3 | Local file fallback runs only in development |
| M1 | Login lockout already exists |
| M3 | Sync runs only for a missing venue |
| M4 | A signed token could be copied the same way as the current cookie |
| M5 | The app depends on inline styles |
| L1 | No current need |
| L2, L3, L8 | Described problem does not occur with current code |

## Local tooling

The Playwright browser version this repo needs was missing from the local cache. If `npm run test:e2e` reports it, run `npx playwright install chromium`.
