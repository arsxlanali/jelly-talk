# Google-first authentication

Approved 21 December 2026: Google is the primary registration/login method. The earlier email-code implementation is replaced. Guests can still try Pip without signing in. Permanent accounts see saved practice directly, without another email prompt.

## Application flow

- `/practice` offers Continue with Google for guests or visitors without a session.
- A same-origin server action chooses `linkIdentity` for the verified guest, `signInWithOAuth` for a visitor without a session, or returns an already permanent account directly to practice.
- Supabase SSR uses PKCE. `/auth/callback` exchanges the code, verifies the account and only commits pending session cookies when the owner check succeeds. Guest linking must preserve UUID, so reports, Stripe mapping and usage remain unchanged.
- Cancellation, expired callbacks and existing-account linking conflicts preserve the original guest cookies. The page explains the issue. No email matching or automatic account merging is performed. Existing Google accounts can be opened in another browser; a verified transactional merge is a later slice.
- Permanent accounts can sign out on the practice page. Local sign-out removes this browser's session; it does not delete reports.
- No email-code forms, extra Google scopes, provider tokens in logs or service-role account creation.

## Required provider configuration

1. Create a Google OAuth web client in the intended Google Cloud project. Configure consent branding, authorized domains and test users if the consent screen remains in testing. Never commit its secret.
2. Add the Supabase callback `https://<project-ref>.supabase.co/auth/v1/callback` to the Google client's authorized redirect URIs. Google returns to Supabase first, not directly to the Next route.
3. Enable Google under Supabase Authentication providers; enter the Google client ID/secret in Supabase. Enable manual identity linking so anonymous accounts can call `linkIdentity`. Keep anonymous sign-ins enabled for the guest journey.
4. Add the exact app callback URLs to Supabase's redirect allowlist: `http://localhost:3000/auth/callback` for local development, and `https://<app-domain>/auth/callback` for the deployment. Avoid broad production wildcards.
5. Set server environment `APP_URL` to the canonical application origin, e.g. `http://localhost:3000` or the HTTPS deployment origin. Existing Supabase URL/key environment variables remain required. Authentication fails closed if APP_URL is missing; it never trusts a submitted Host header for redirects.
6. Verify on the configured environment: guest call → Google → same UUID and report; fresh browser → same Google account → restored report; cancellation; account already linked; expired code; sign out and return. Preview deployments need an explicitly allowed callback and matching APP_URL.

No dashboard or Google Cloud settings were changed by this implementation. Live provider success cannot be claimed until that checklist is run. Automated tests cover local logic and mock browser states, not Google's consent screen.

Sources checked: [Supabase Google](https://supabase.com/docs/guides/auth/social-login/auth-google), [identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking), [anonymous identities](https://supabase.com/docs/guides/auth/auth-anonymous), and the installed Supabase SSR/auth-js SDK implementation.
