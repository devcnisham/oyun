# Admin audit log and forced change of temporary passwords

Date: 2026-12-03. Steps 01 to 05 of [FEATURE-WORKFLOW.md](../FEATURE-WORKFLOW.md).

## Admin audit log

- Requirement: know which admin changed what (wallets, bans, partners, refunds, settings).
- Flow: no new user path. Every successful admin action writes one entry.
- Screens: `/admin/activity`, newest first, 50 a page, with an empty state.
- Data: the existing `activity` collection with `partnerId: 'admin'`, so no migration. Saved in the same write as the change. Newest 1000 kept. Partner screens filter by their own id and never show these.
- API: `adminMutate()` in `src/modules/admin/backend/admin-actions.ts`. Only record ids and a few plain fields are copied, never passwords or result messages.

## Temporary passwords

- Requirement: a password that was shown on another person's screen must not stay in use.
- Flow: admin or owner creates or resets a login and passes the temporary password on (there is no email invite). On first sign-in the person lands on `/partner/change-password` and can do nothing else until they set their own.
- Screens: one form (current, new, repeat), errors from the existing action, log out button.
- Data: `mustChangePassword` on `Partner` and `StaffMember`.
- API: `requirePartner` redirects, `requirePartnerAction` and the upload route refuse; `changePassword` clears the flag. The operations login that uses `PARTNER_PASSWORD` is exempt.
- Not covered: logins issued before this change are not flagged.
