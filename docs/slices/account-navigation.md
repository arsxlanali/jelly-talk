# Account-aware navigation

Approved by “do that” after the header slice proposal, 21 December 2026.

Goal: the landing and shared page headers show verified account state and provide Google sign-in, saved practice and logout.

- Guests see Sign in; Talk to Pip remains available without registration.
- Permanent accounts see Your practice and an initial button with a disclosure showing their first name and Sign out.
- Loading does not flash a false signed-out state; status failures offer retry.
- Logout clears this browser's Supabase session, updates shared state, aborts stale status requests, and returns home; failures preserve the current account UI.
- Menu supports keyboard, Escape and outside click; fits 375px and desktop layouts using existing character tokens.

Files: features/auth shared schema/provider/control; server/services/account-status.ts; GET /api/account; same-origin POST /api/account/signout; shared app/auth/actions.ts; root layout, landing navigation and HomePill. Practice reuses the shared Google action and header instead of a separate logout button.

Data: server-verified identity only; endpoint returns guest or permanent account with bounded first-name display label. No email, avatar URL, report, token or database queries. Local sign-out is same-origin protected and leaves saved reports intact.

Cost: no AI requests, no new dependency or migration. One shared auth check on entry/navigation/return to the tab; no background polling. Status is never cached publicly.

Verification: account-status and signout-boundary unit tests; browser cases for guest, saved account, failed check/retry, successful logout, reload after logout, failed logout, shared navigation and mobile width. Existing journey tests remain unchanged except deterministic account fixtures.
