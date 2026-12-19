# 0001: Browser talks to Gemini Live directly, using an ephemeral token

- **Status:** accepted (to be confirmed by the voice spike, slice 1)
- **Date:** 2026-12-19

## Context

The core moment is a live voice call. Audio has to stream both ways with low latency. We host on Vercel (serverless
functions, no long-lived WebSockets) and must not expose the Gemini API key or let free users run up the bill.

## Options

1. **Browser ⇄ Gemini Live, with an ephemeral token minted by our server.** Audio never touches our infrastructure.
2. **Browser ⇄ our WebSocket relay ⇄ Gemini.** Full control and server-side transcript, but it needs a long-running
   server (not Vercel functions), adds a hop of latency, and is one more service to run.
3. **Speech-to-text → model → text-to-speech pipeline.** Cheaper per minute and works with any provider, but higher
   latency and much more code to make turn-taking feel natural.

## Decision

Option 1. The token is minted only after the cap, per-IP and spend checks pass, with a short expiry and locked to
the model and system prompt. The client sits behind a `VoiceProvider` interface so option 2 or 3 can replace it
without touching the UI.

## Consequences

- The client reports the transcript at the end; we do not trust its timing (seconds are computed on the server).
- Token expiry is the server-side backstop for the call cap.
- Things to check in the spike, not guess: the current Live model id, whether ephemeral tokens need `v1alpha` or
  `v1beta` (the docs disagree), the audio formats (16 kHz PCM in, 24 kHz out), and how transcription is configured.
