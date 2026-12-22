# Slice: the paywall speaks to the friend you came for

Status: the paywall half was pulled into the Bloop Ear round PR (feat/bloop-sounds) on 21 Dec 2026, at the engineer's
call: one section per friend (the visitor's first), each led by its example, with a one-line lead; Bloop's has a
playable ship/sheep pair. Then the report as a Plus section naming only the callers, and a friends roster that does
not pitch anyone twice. A text audit against ELSA, Speak and RevenueCat's paywall guidance cut Bloop's page from 525
words in 8 sections to 374 in 6. Every in-page link scrolls smoothly. The welcome after
checkout followed in its own PR (feat/welcome-friend): it greets the friend you came for, and closing Stripe without
paying brings you back to them too. Miso's section and hello came with
his screens (feat/miso-travel).

**Why.** `/plus?from=locked&friend=bloop` puts Bloop on the wall and in the title, but everything under the plans is
Sterling's: the interview sample, "he picks up where you left off", and a report "after every call with Pip or
Sterling". A visitor who tapped "Unlock Bloop" is sold a friend they did not ask about. After checkout,
`/plus/welcome` says "Sterling's in." whoever they came for.

**Goal.** Whoever's "Unlock" brought the visitor, the page sells that friend first, with a real taste of what they do,
then the rest of Plus. No `friend` (or Pip) keeps today's order, Sterling first.

## Acceptance

- `/plus?friend=bloop` opens with Bloop's section first: what the Ear round is, and a **playable** pair (ship, sheep)
  from the real clips, so the game can be heard before paying. Sterling's sections follow, then the report.
- `friend=sterling`, or none, renders today's page unchanged.
- Miso's section (the café's sold-out moment as a sample chat) is written once and shows only when `isReady("miso")`;
  merging his branch moves it in with no copy edits.
- The report section names only friends who write a report (the callers), never Bloop.
- `/plus/welcome` welcomes the friend they came for (`friend` carried through checkout's success URL), with that
  friend's button (`goLabel`).
- 375 and 1280, zero console errors; the playable pair says so when a clip will not play.

## Files

- `src/app/plus/plus-benefits.tsx`: one section list per friend (`Record<PlusFriend, …>`), ordered by
  `friendsFirst(friend)`; report lead built from the callers.
- `src/features/ear/components/hear-pair.tsx`: two soft buttons playing one pair in one voice (client leaf).
- `src/app/plus/actions.ts` + `src/app/plus/welcome/*`: carry `friend` to the welcome page and greet them.
- `src/features/billing/offer.ts`: Miso's promise when he is ready (on his branch, if it merges first).

**Data:** none (`friend` is already parsed with `castIdSchema`). **Cost:** none, static clips. **Analytics:** none new;
`paywall_viewed.source` already says the door.

**Tests:** unit for the section order per friend and the report's names; e2e: `/plus?friend=bloop` shows Bloop's section
before Sterling's and its pair plays (clip stubbed); checkout's success URL keeps `friend`.

**Commits:** `feat(billing): sell the friend the visitor came for first` · `feat(billing): let the paywall play
bloop's ship and sheep` · `feat(billing): welcome the friend you unlocked` · `test(e2e): open the paywall from bloop`
