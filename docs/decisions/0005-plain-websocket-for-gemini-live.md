# 0005: A plain WebSocket client for Gemini Live in the browser, the SDK only on the server

- **Status:** accepted; the API version is still to be confirmed on the first real call (see Open checks)
- **Date:** 2026-12-19

## Context

ADR 0001 has the browser talk to Gemini Live directly with an ephemeral token. Something in the browser has to speak
the Live protocol. The official `@google/genai` SDK does, but its web bundle is about 173 kB gzipped, and our
frontend rule allows ~30 kB for a client library without asking. We use five message types of the protocol.

## Options

1. **`@google/genai` in the browser.** Least code, follows protocol changes for free. Costs ~173 kB on the talk
   page, which is the page a first-time user must reach within seconds.
2. **A plain WebSocket client (~150 lines), with the SDK on the server only** (minting tokens). We own the
   protocol code; any change to the wire format is ours to follow.

## Decision

Option 2. Message shapes are copied from the SDK's own client (`dist/web/index.mjs`), not guessed:

- URL `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.{apiVersion}.GenerativeService.BidiGenerateContentConstrained?access_token={token}`
  (ephemeral tokens use the _Constrained_ method).
- Client: `setup {model}` first, then `realtimeInput.audio {data, mimeType: "audio/pcm;rate=16000"}`, and one
  `clientContent` text turn so Pip opens the call.
- Server: `setupComplete`, `serverContent` (`modelTurn` audio parts at 24 kHz, `inputTranscription`,
  `outputTranscription`, `interrupted`, `turnComplete`), `usageMetadata`, `goAway`. Frames can be text or binary.

Every server frame is parsed with zod (`src/features/voice/gemini/protocol.ts`), and frames that don't match are
dropped. The generation config (audio out, transcription on both sides, Pip's system prompt) lives in the token's
`liveConnectConstraints`, so the browser's `setup` carries only the model and cannot change the prompt.

## Consequences

- The talk page ships no Gemini SDK. `VoiceProvider` (`src/features/voice/provider.ts`) is the only surface the UI
  sees, so switching back to the SDK, or to another provider, touches one file.
- Protocol drift becomes our problem: the parser tests pin the shapes we rely on.

## Who can mint a token before usage caps exist

The first version gated the route with a shared access code typed into the page. The engineer rejected it: no
voice product asks users for a shared password, and it contradicts "talk within 10 seconds, no sign-up". Apps that
mint ephemeral tokens put the endpoint behind their own auth and rate limits instead, which here is the caps slice.

Until then, the gate is at the deployment, not in the UI:

- `VOICE_ENABLED` (server only, unset means off) is `true` only locally and in Vercel's **Preview** environment.
  Production refuses with `503 voice_disabled`, and the page says voice is not switched on yet.
- Vercel Standard Protection, on by default on every plan, puts preview URLs behind Vercel Authentication. It
  "requires authentication for all requests", so it covers the token route too. It does **not** cover production
  domains, which is why Production stays off. Testers open a preview logged in to Vercel, or through a Shareable
  Link (Hobby allows one, and it can be revoked). Source: vercel.com/docs/deployment-protection, checked 2026-12-19.
- The real guards (anonymous session, per-user daily cap, per-IP limit, global spend ceiling) replace this before
  the production URL is shared. **Done in ADR 0009**: with its migration applied and its env set, Production can
  turn `VOICE_ENABLED` on; the switch stays as a kill switch.

## Open checks (first real call, then update this ADR)

- **API version.** The Live API docs mint tokens on `v1beta`; the SDK's JSDoc says ephemeral tokens need `v1alpha`
  and warns otherwise. `LIVE_API_VERSION` starts at `v1beta`; if the socket closes during setup, switch it to
  `v1alpha`.
- **Model id** `gemini-live-1`: listed as GA in the docs, not yet called by us.
- **Echo.** Whether the browser's `echoCancellation` removes Web Audio playback from the mic on every browser, or
  Pip ends up hearing herself (fallback: play through an `<audio>` element).
