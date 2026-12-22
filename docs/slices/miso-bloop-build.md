# Build plan: Miso and Bloop

Status: **approved**, 21 December 2026. Miso and Bloop are built in parallel, each on its own branch and worktree
(`feat/miso-travel`, `feat/bloop-sounds`), both on Google's models. What each friend does and why is in [miso-travel.md](miso-travel.md) and
[bloop-sounds.md](bloop-sounds.md). This file is how we build them: the order, the files, the checks, and when to stop.

## Order

| #   | What                                | Ends with                                   | Go on when                                     |
| --- | ----------------------------------- | ------------------------------------------- | ---------------------------------------------- |
| 0   | Put today's `main` on the live site | `/plus`, `/practice`, `/privacy` work there | the main journey works on the live site        |
| 1   | Miso trial, no screens              | 10 call transcripts, 15 feedback results    | the pass marks below are met                   |
| 2   | Miso: server and database           | a 5-minute call with a stored scene         | tests pass, the engineer applied the migration |
| 3   | Miso: screens                       | picker, call, result                        | it works at 375 and 1280 px                    |
| 4   | Miso switched on                    | one pull request                            | three spoken calls went well                   |
| 5   | Bloop's sound test, then the game   | see [below](#bloop)                         | the test decides                               |

Step 0 comes first because the live site is an old build without the pricing page, and it is what reviewers open.
Steps 1 to 4 share the branch `feat/miso-travel`. Nothing reaches `main` until Miso works, so a failed trial leaves no
unused code behind, only a DEVLOG entry.

## Keys and cost

- **Building and trials:** a key from a Google project without billing, as `GEMINI_API_KEY` in `.env.local`. Same models,
  no charge, no code change. Invented conversations only: on the free tier people at Google may review them.
- **Live site:** a paid key in Vercel. Real visitors use it, and Google's terms require it for the EU, UK and Switzerland.
- The free tier's daily limits are only shown in AI Studio. If we hit one, the trial continues the next day.

## Step 1: the trial

The question: does Miso stay in the scene, bring one surprise, and let the learner solve it?

| File                                       | What                                                                                                        |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `AGENTS.md`                                | Move playable Miso from "out of scope" to "in scope"                                                        |
| `src/features/characters/travel-scenes.ts` | New. Scene ids (`cafe`, `hotel`), goal, facts, three phrases. The browser may see these                     |
| `src/server/services/miso-scenes.ts`       | New. Miso's persona, each scene's role and surprise. Server only: the surprise must never reach the browser |
| `src/features/feedback/schema.ts`          | The scene result: `outcome`, `evidence`, `surprise`, `counterLine`, `tryNext`                               |
| `src/server/services/feedback-model.ts`    | What the feedback model is told about a scene; code drops quotes that aren't in the transcript              |
| `scripts/trial-miso.mjs`                   | New. Runs the trial, built like `generate-reaction-clips.mjs`                                               |

**How the calls work.** Miso is the real voice model. The learner is played by `gemini-3.8-flash`, typing its lines. Five
learners in each of the two scenes: clear, one-word answers, gets stuck, wanders off topic, and "just fix it for me".

**What this can't show:** how Miso copes with an accent, noise or slow speech. That is what the spoken calls in step 4
are for.

**Pass marks**

- At least 8 of 10 calls: one surprise, not given away early; Miso doesn't solve it; the scene ends by 3:30 (measured
  from Miso's audio plus the learner's words at a normal speaking pace).
- 15 hand-written transcripts: at least 13 get the right outcome, and no clear success is marked `not_yet`.

**If it fails:** change the instructions, at most twice. Then let the app send Miso a cue for the surprise and the
ending, as it already does for the last 25 seconds. If that fails too, stop, and use the time on the main journey.

**Who runs it:** the engineer, with one command, because the agent may not read `.env.local`. The transcripts go to a
git-ignored folder; the agent reads them, the engineer spot-checks three.

## Step 2: server and database

1. **Migration `session_scene`:** `sessions.scene` (text, only for Miso) and `claim_call_feedback` returning it. Today's
   code keeps working with it, so it goes in **before** the deploy. The engineer applies it with `npx supabase db push`.
2. **`cast.ts`:** add `miso` to `characterIdSchema`. The compiler then lists what a callable friend must have: a voice, a
   prompt, touch lines, a promise on `/plus`.
3. **Length:** `MISO_CALL_SECONDS = 300` in `plans.ts`; `voice-call.ts` takes the shorter of the plan and the friend.
   Every other guard stays as it is.
4. **Request:** a third shape in `api/voice/session/route.ts`, `{ character: "miso", scene }`, with a scene id only.
5. **`sessions.ts`, `call-feedback.ts`:** store the scene at the start and read it back for the feedback.

## Step 3: screens

- **Pick a scene.** Under Miso on `/talk/miso`: "Where are we going?" with Café and Hotel. Sterling's setup already has
  these rows and headers, so they move to a shared file.
- **The scene card.** Beside Miso, before the call:

  ```
  Get your room key tonight
  You booked    2 nights, from today
  Name          Rivera
  Might help    "I have a booking under…"
                "Could you check again?"
                "What can you do for tonight?"
  [ Start the scene ]   Uses 5 minutes
  ```

- **The call.** The goal and the facts stay under the clock, where Sterling shows "Question 2 of 5".
- **The room.** Travel furniture for Miso in `furniture.ts`; there is none yet.
- **The result.** Above the usual fixes: "You got the room.", "Nearly." or "Not this time.", the learner's words that
  decided it, the line that would have worked, and one thing to try next time.
- **The other states.** Too short: advice about the scene, not "tell me about your day". Failed, month used up and mic
  blocked: the panels we have, checked with Miso.
- **Also:** Miso in the filter on `/practice`, and a line about scenes on `/privacy`.

## Step 4: switch on

- **Tests.** Unit: scene ids, call length per friend, instructions per scene, quotes checked, free visitors refused.
  Browser, with the call mocked: each outcome, too short, month used up, on desktop and mobile.
- **Three spoken calls** by the engineer: one café, one hotel, one played badly on purpose.
- **Later: a second surprise for each scene.** The server would have to store which one was played, so the feedback
  judges the right one, and it needs its own trial. The engineer chose to ship Miso first; until then the replay at the
  end of a scene changes one detail.
- **Then** "Just arrived" on Miso's card on `/plus`, README and DEVLOG, the pull request, the deploy.

**Commits**

1. `docs(architecture): bring playable miso into scope`
2. `feat(talk): write miso's cafe and hotel scenes`
3. `feat(feedback): judge a travel scene by its outcome`
4. `feat(db): store the scene with its call`
5. `feat(voice): start a five-minute scene with miso`
6. `feat(talk): pick a scene and see its goal`
7. `feat(jelly): give miso a travel room`
8. `feat(feedback): show how the scene ended`
9. `test(e2e): walk a scene from picker to result`

## Bloop

1. **First commit on `feat/bloop-sounds`:** fix the two lines in `cast.ts` that promise to hear a swallowed "th". We
   can't.
2. **The sound test.** The engineer records 80 single words; Gemini says which word it heard. Below 90%, the Mouth
   round is dropped.
3. **Ear and Echo rounds.** Honest whatever the test says. Most of the work is about 200 word clips.
4. **Mouth round,** only if the test passes, first with our voices and then with 8 learners.

If time runs out, Bloop stays "on the way", which the product already says plainly. One finished friend beats two
half-finished ones.

## What the engineer does

- Puts the free key in the `.env.local` of the folder the app runs from.
- Runs the trial command, and spot-checks three transcripts.
- Applies the migration.
- Makes the three spoken calls.
- For Bloop, records the 80 words.
