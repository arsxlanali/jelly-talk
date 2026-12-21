# Slice: Miso, travel scenes where something goes wrong

Status: **proposed**, 21 December 2026. Not approved to build. AGENTS.md "Scope agreed" lists playable Miso as v2, so
approving this plan also means changing that line.

## Goal

A Plus learner rehearses a travel moment that goes wrong, gets what they came for or doesn't, and leaves with the
sentence that would have worked.

**Why pay when ChatGPT talks for free:** a chat about a hotel is free anywhere. Miso gives you a booking that is wrong,
holds facts you don't have, and shows afterwards which sentence would have fixed it.

## What the learner does

1. **Picks a scene** with one tap: café or hotel. A card shows the goal, the facts to use and three useful phrases. The
   facts are invented, so nobody reads out a real booking or passport number.
2. **Talks for up to 5 minutes:**

   | Time | What happens                                                      |
   | ---- | ----------------------------------------------------------------- |
   | 0:00 | Miso sets the scene in one line, then becomes the server or clerk |
   | 0:20 | The learner goes for the goal; Miso asks for what is missing      |
   | 1:30 | The surprise, once                                                |
   | 3:00 | It is solved (any workable way counts). Miso: "And… scene."       |
   | 3:15 | The hard moment again, with one detail changed                    |
   | 4:35 | Goodbye, on the wrap-up note the app already sends near the end   |

3. **Sees the result:** "You got the room." or "Nearly", the words that proved it, the sentence that would have worked
   at the desk, one thing to try in the replay, and at most two ordinary fixes.

## Scenes

| Scene | Miso plays   | Goal                      | Surprise                    | Phrases on the card                                                                   |
| ----- | ------------ | ------------------------- | --------------------------- | ------------------------------------------------------------------------------------- |
| Café  | server       | Order a lunch, no meat    | Your dish has sold out      | "Does it have meat in it?" · "What do you recommend instead?" · "Could I have…?"      |
| Hotel | receptionist | Get your room key tonight | The booking is for tomorrow | "I have a booking under…" · "Could you check again?" · "What can you do for tonight?" |

Next, only if these work: station (direct train cancelled), lost bag (you change hotels tomorrow), passport control
(your dates don't match the form). Each scene needs a second surprise before launch, or a replay is a repeat.

Left out on purpose: doctor and pharmacy, police and visa interviews (safety), and scenes typed by the learner.

## Build order

Files, pass marks, commits and stop rules: [miso-bloop-build.md](miso-bloop-build.md).

**Step 1 decides whether steps 2 to 4 happen.**

1. **Instructions and a trial, no screens.** Write the persona and the two scenes, then make about 10 real calls (free on Google's free tier, which includes `gemini-live-1`; see "Free tiers" below) and run the feedback prompt on about 15 hand-written transcripts
   (success, failure, silence, off topic, rude). Passes when, in at least 8 of 10 calls:
   - the surprise comes once, and is not given away early;
   - Miso does not solve it for the learner;
   - the scene ends by 3:30, leaving time for the replay.
2. **The call.** Scene picker and card, a 5-minute length for Miso, the goal on the call screen, a travel room.
3. **The result.** The scene result, and the migration.
4. **Switch Miso on:** `characterIdSchema`. The landing, `/plus` and the talk screen follow from the cast.

## Where it goes

| Part                          | Follows                                                                     | Size |
| ----------------------------- | --------------------------------------------------------------------------- | ---- |
| Scene list, fixed ids         | `src/features/characters/pip-topics.ts` (an enum, never free text)          | S    |
| Persona, scenes, voice        | `src/server/services/character-prompts.ts`                                  | M    |
| Request shape                 | `bodySchema` in `src/app/api/voice/session/route.ts`                        | S    |
| Length per character          | `planLimits` in `src/server/services/voice-call.ts`, `plans.ts`             | S    |
| Picker and card               | `interview-setup.tsx`; `talk-stage.tsx` has Sterling-only branches          | M    |
| Travel room                   | `src/features/jelly/stage/furniture.ts` (Miso has none)                     | M    |
| Touch lines and clips         | `reactions.ts`, `scripts/generate-reaction-clips.mjs`                       | S    |
| Store the scene               | a migration like `20261220190000_session_interview.sql`                     | M    |
| Feedback and result           | `feedback-model.ts`, `feedback/schema.ts`, `result-panels.tsx`              | M    |
| Promise, filter, privacy text | `offer.ts` (the build asks for it), `practice-view.tsx`, `privacy/page.tsx` | S    |

**Data.** `sessions` already accepts `miso`. The scene is stored when the call starts and read back for the feedback, so
the browser can't change it. The feedback gains an optional `scene`:

- `outcome`: `got_it | partly | not_yet`, and `evidence`: the learner's exact words
- `surprise`: `handled | helped | missed`
- `counterLine`: `{ heard, said | null, better }`, the moment that mattered
- `tryNext`: one change for the replay

Code checks that every quote is really in the transcript and drops the ones that aren't. When unsure, the outcome is
`partly`.

**Miso must** hold one role, keep turns short and a little slow, ask for missing facts, accept any workable answer, and
when the learner is stuck: rephrase, then offer two choices, then step out of the role for one line.
**Miso must never** reveal the surprise, say the learner's lines, correct mid-scene, mock an accent, ask for real
documents, or give medical, immigration or legal advice.

## Cost and limits

- About $0.38 a call, $0.50 reserved. The Plus check, the daily and monthly minutes, the per-IP limit and the daily
  spend ceiling apply unchanged.
- 5 minutes means up to 24 calls a month and 3 a day, against 12 and 1 full call at 10 minutes.
- Starting a call still uses its full length. The card says "Uses 5 minutes" before the button.

**Free tiers** (official pages, 21 December 2026). Good for our own trials, not for learners:

- [Gemini free tier](https://ai.google.dev/gemini-api/docs/pricing): the same model, no charge, at most 5 calls at once.
  Google may use the audio to improve its products and people may review it, and
  [its terms](https://ai.google.dev/gemini-api/terms) require a paid plan for users in the EU, UK and Switzerland.
- [Deepgram](https://deepgram.com/pricing): $200 of credit, no card, no expiry: about 2,600 minutes of its voice agent at
  $0.075. The best back-up if Google fails us; it needs a second `VoiceProvider`, and other voices for the cast.

## Tests

Unit: the scene schema, the length per character, instructions per scene, quotes checked against the transcript, free
visitors refused. Browser: pick a scene → call (mocked) → each outcome; too short; month used up; 375 and 1280 px.

## Launch

"Just arrived" on Miso's card on `/plus`; funnel events already carry the character. Look at Miso calls per member and
at second calls of the same scene. New voice minutes per member tell us what it costs.

## Risks

- **Miso gives in too easily.** The main risk, and why step 1 comes first.
- **A mishearing marks a success as a failure.** Hence `partly`, and quotes shown so the learner can judge.
- **Trips are occasional,** so someone may cancel after theirs. Sell Miso as part of Plus, never alone.
- Evidence is thin on which moments learners fear most: the scenes are our judgement, to be checked with learners.
- Free rivals exist (Google Translate's practice mode). The surprise and the result must be clearly better.
