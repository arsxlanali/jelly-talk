# Design

The single source of truth for how the product looks, moves and speaks. UI tokens are implemented in
`src/app/globals.css`; a change to a value here must change there in the same commit. Character bodies (shape,
colours, face, personality) are data in `src/features/characters/cast.ts`.

> **v2, 2026-12-19.** v1 kept the chrome neutral and banned gloss, which produced a calm but blank SaaS look. The
> engineer set https://jellico.vercel.app as the taste bar: we take its _feel_ (a tinted world per character, chunky
> type, UI made of the same jelly as the cast, the character as the hero) and none of its assets. ADR 0006 has the
> reasoning; the type board is in `docs/design/`.

## 1. Personality

**Warm, playful, alive.** Each character owns a world: the page takes on its colour, the buttons are made of its
jelly, and the character itself is the first thing you see and can touch. A nervous learner should want to poke Pip
before they are brave enough to talk to it.

- **One world per screen**: the active character's tint, ink and jelly. Paying for Plus is visible: Sterling's plum
  world replaces Pip's peach one.
- Speak like a kind tutor: short sentences, second person, no jargon, never shaming ("Try 'I went', not 'I goed'").
- Show, don't explain: the first screen shows Pip and one button, not a feature list. The landing tells the rest as a
  short story the cast acts out (§5, "The landing stage"), not as feature cards.

**We avoid** the common AI-generated defaults: cream with a terracotta accent, purple gradients, frosted-glass blur,
rows of identical cards with grey shadows, all-caps eyebrow labels, emoji as icons, "→" on every button, centred walls
of text, fade-up animations on every section. Gradients appear **only inside the jelly material** (below).

## 2. Colour: character worlds

A world is set with `data-world="pip|sterling|bloop|miso"` on a page's root, or on one block (the landing's cast
cards); utilities read it (`bg-world-tint`, `text-world-ink`).

**Each character is two colours**, set in `src/features/characters/cast.ts` (`palettes`) and nowhere else:

| Character | `body` (the jelly) | `wall` (full-screen background) |
| --------- | ------------------ | ------------------------------- |
| Pip       | `#FF9A70`          | `#FFD8C6`                       |
| Sterling  | `#7473C8`          | `#C4C6EB`                       |
| Bloop     | `#B8E05A`          | `#E2F4C3`                       |
| Miso      | `#3CC2B4`          | `#BCE7E0`                       |

`src/features/characters/palette.ts` derives everything else by mixing in OKLab (`src/lib/colour.ts`), and the root
layout writes the result as one `[data-world]` rule per character:

| Token                               | Derived as                                                                | Use                             |
| ----------------------------------- | ------------------------------------------------------------------------- | ------------------------------- |
| `tint` / `card` / `soft`            | body mixed 86% / 95% / 70% towards white                                  | page, bubbles and sheets, chips |
| `ink`                               | body 78% towards black, deepened until 7:1 on every surface               | text (never black)              |
| `muted`                             | ink mixed back 35% towards body, kept at 4.5:1                            | secondary text                  |
| `fill` / `on-fill`                  | body, deepened or lightened until its label (white or ink) reads at 4.5:1 | the jelly buttons               |
| `fill-light` / `fill-deep`          | fill 30% towards white / 10% towards black                                | the jelly gradient              |
| `rim`                               | fill 30% towards black, at least 3:1 on `tint`                            | jelly rims, chip borders        |
| body `light`/`deep`/`blush`/`mouth` | body towards white / black / rose; ink towards red                        | the 3D character                |

Contrast is enforced while deriving and checked again by `palette.test.ts` (every AA text pair, 3:1 for rims).
**Retuning a character means editing its two values.** Walls must stay light: page text sits directly on them, and
a wall too dark for dark ink fails the test. Each wall is the character's own hue, tone on tone: the body mixed about
60% towards white in OKLab. Contrasting walls were tried first (Pip on yellow, Bloop on sky blue, Sterling on a
cooler lilac); the jelly shows its wall through it, and a wall of another hue muddied the body (Bloop on pink turned
olive). The bodies are dense enough (`density` and `milk` per character in `cast.ts`) that they read as solid jelly in
front of their own colour. Density deepens a colour where the jelly is thick; milk shows the body's own colour and hides
what is behind it. Pip is the milkiest: clear orange jelly turned tomato red in the middle, and Pip is peach.
The page takes the wall of the chapter in view.

Shared, not per character: `success #1A7A50` (corrected sentences), `danger #C2412D` (errors, text and icons only),
`focus #2F6FEB` (2 px ring, 2 px offset).

## 3. Typography

- **Display: Fredoka** (variable weight 300–700 and width 75–125): headings, character names, jelly buttons. The
  width axis is there for type that squashes with the jelly, and is not used yet; never body text.
- **Text: Atkinson Hyperlegible Next** (variable weight 200–800): captions, corrected sentences, UI and body. Built so
  I/l/1, O/0 and rn/m cannot be confused, which matters most for learners reading their own fixes.
- Both load through `next/font`. v2 (2026-12-19) replaced Titan One + Nunito after the call-UX research
  (`docs/research/character-call-ux.md`): Titan One has one weight and fails at caption size, and the caption face
  must put letter accuracy first. The pairing stays playful through the display face, not the reading face.
- **Captions:** text face, 600 weight, `xl` on phone and `2xl` on desktop, at most two lines of about 42 characters.
  The current word sits in a pill of the world `soft` colour; words the character stresses in capitals keep them.
- **Weight says what to read first.** Semibold (600) is for headings, names, buttons, prices, the corrected sentence, text
  links that act, and a word or two inside a sentence. Everything else is regular: body, small print, sample chats, table
  cells and labels in `muted`. Muted text is never semibold: it steps back by colour, so it must not step forward by weight.
- Scale: Tailwind's own, `sm` to `7xl`. Small print is `sm`, body `base` or `lg`, headings inside a card `lg` to `2xl`,
  page titles `4xl` to `7xl`. Nothing is smaller than `sm`.
- Line height 1.5 for body, 1.0–1.1 for display. Measure ≤ 70ch. `text-wrap: balance` on headings, `pretty` on paragraphs.
- **Sentence case everywhere**, buttons included. Real typographic characters: `…`, curly quotes, `tabular-nums` for timers.

## 4. Space, layout, shape

- Spacing: a 4 px base. Use `1 2 3 4 5 6 8 12 16 24` (×4 px); `5` is the inside of a card. Vertical rhythm between sections is `16` or `24`.
- Layout: mobile first (375), content column ≤ 640 px for reading screens; the talk screen is a full-bleed character
  select on the landing's stage, with the name plate, the call button and the controls in the thumb zone. Desktop: centre column + generous margins, not a dashboard.
- Radius: `sm 8px` (inputs, chips) · `md 16px` (cards, sheets, bubbles) · `full` (every button, avatars, the nav). Characters have their own organic shapes.
- Elevation: two levels only, for sheets and dialogs (the jelly material has its own depth). `raised` = `0 1px 2px rgb(29 28 51 / .06), 0 4px 12px rgb(29 28 51 / .06)` for
  sheets; `overlay` = `0 12px 40px rgb(29 28 51 / .18)` for dialogs. No other shadows.
- **Stage setup** (`slide-in-left` in `globals.css`): a short task that belongs to one character happens on its stage,
  not over it. The character springs aside to the right (a beat), and a `card` jelly panel slides in from the left
  over `slow` with `emphasised` easing (a fade with reduced motion). One question per step; picking the last answer
  starts the call, and the character springs back to the centre. Sterling's interview and Miso's scenes use it
  (`setup-panel.tsx`). The button that starts the call keeps the world's full colour (`data-world` on it), though the
  card around it turns other buttons pale.
- Icons: one outline set, drawn in `src/components/ui/icons.tsx` in Lucide's style: a 24 px grid, 1.5 px stroke, round
  joins, `aria-hidden`. Shown at 24 px, 20 px beside a label, 16 px in a small pill. Never draw one inside a component.
- **The jelly material** (`.jelly` in `globals.css`): a top-to-bottom fill (`fill-light` → `fill` → `fill-deep`), a
  2 px `rim`, a white highlight streak with a dot near the top, an inner shade at the bottom and a soft drop in the
  rim colour. Used for primary buttons and the cards. Bubbles are `card` with a `soft` rim.
- **Buttons** are all one shape, a capsule. An icon-only button is the same capsule with equal sides, so it reads
  as a circle. Every button's shape, size (`sm` 44 px, `md` 48, `lg` 56, `icon`, `icon-lg` 64 and
  `icon-xl` 80 for the call's round buttons), kind (`jelly` for a screen's main action, `pale` for equal answers to a question, then `quiet`, `soft`, `danger`) and motion lives in `src/components/ui/button.css`;
  `button.tsx` (`<Button>`, `buttonClass()` for links) only picks among them. Change buttons there, nowhere else.
- **The nav** is one pale jelly pill on every page: the name, then the account (the landing adds its links and the sound).
- **Switch** (`src/components/ui/switch.tsx`): a setting that takes effect at once, on a jelly card with its name and a
  line saying what its state means. The whole card toggles it. Off is pale with the `rim` outline, on is `ink`.
- **Jelly cards** (`jelly-card jelly-panel`): the pale material at radius `md`, holding the landing's paragraphs so
  they read on any wall. `jelly-press` lets a card give way where a character presses into it (`--press`, 0–1).
- **The call screen is just the two of you.** When a call starts the friends, podiums and giant word leave and the
  caller stands alone in the middle, bigger. What it says hangs from it in a jelly speech bubble (tail up, the word
  being spoken in a `soft` pill). The bubble's rim is the world's pale `soft` tint (`jelly-soft`), not the strong
  rim, so it sits on the scene without a hard outline. While you speak or wait, what the app heard sits under it in
  a quieter `soft` bubble on the right.
- **Laid out like a phone call.** The nav leaves; the top says who you're talking to (the name in the display
  face) and the time left under it, which turns the world's rim colour in the last 30 s. At the bottom, no bar:
  three round jelly buttons with labels under them (Captions, a bigger red End in the middle, the mic) and a quiet
  "Show transcript" link. The mic shows whose turn it is: on your turn a ring in the rim colour swells out of it
  and its label reads "Your turn" (`turn-ring`, a still ring under reduced motion). Screen readers hear the full
  turn ("Pip is talking", "listening", "thinking", "Your turn") from a live region. The keys C, M, T and Escape
  still work. The transcript is a jelly card: a sheet above the buttons on a phone, a side panel on desktop. No
  ring around the character: it fought the character for attention.
- **The tab's icon is whoever's wall it is.** It follows the scroll on the landing, the pick on the talk screen, and the
  friend a result or `/plus` is about; everywhere else it is Pip. The icons are the real jelly, drawn by
  `scripts/draw-icons.mjs` with bigger eyes and mouth, no brows, and Pip without his ears: at 16 px they read as horns.
- **The caller's room.** In a call the giant word leaves and the caller's furniture pops in, made of the same
  see-through jelly as the characters (gloss, refraction, deeper colour where thick) but without a face. Pip has
  a shelf of jars, a glowing globe lamp swinging on its cord (it lights a warm pool on the wall) and a potted
  plant. Pale tints of the caller's colour, so the caller stays the strongest thing on screen; the leaves are the
  one green. Miso has a suitcase while a scene is being picked; then the room becomes the place: a front desk with a
  bell and two keys on the wall, or a café counter with a cup, a cake and a menu nobody can read. Small brass and china
  pieces glow a little, or the wall's colour turns them muddy. In a room the loose drops rise only about half their way,
  so they stay clear of the call's name and goal. Fewer, smaller pieces on a phone, at most 12 in
  any room (the shader's slots). Set out in `src/features/jelly/stage/furniture.ts`. A flat clay
  drawing was tried first and read as 2D wallpaper next to the 3D jelly.
- **The friend explains the setup.** While a call is being set up, Miso or Sterling says in one speech bubble who they
  will be and what to do ("I’m on the desk tonight. You just want your key."). No tutorial and no extra step. The lines
  are in `src/features/characters/setup-lines.ts`, at most two lines on a phone.

## 5. Motion

Motion explains state: who is talking, what changed, what to do next. **The jelly is the one place we spend boldness.**

| Token             | Value                          | Use                                   |
| ----------------- | ------------------------------ | ------------------------------------- |
| `duration-fast`   | 120 ms                         | hover, press, toggles                 |
| `duration-base`   | 200 ms                         | chips, small reveals, focus           |
| `duration-slow`   | 320 ms                         | sheets, dialogs, page-level changes   |
| `ease-standard`   | `cubic-bezier(0.2, 0, 0, 1)`   | most UI                               |
| `ease-emphasised` | `cubic-bezier(0.3, 0, 0, 1.3)` | a confirming bounce (unlock, "nice!") |
| `ease-spring`     | damped spring in `linear()`    | a button springing back after a press |
| `duration-spring` | 640 ms                         | with `ease-spring`                    |

- **UI** uses CSS transitions on `transform` and `opacity` only, never `transition: all`.
- **Every button moves like jelly** (`squish`): it swells a little under a mouse, sinks fast when pressed
  (`duration-fast`) and springs back past rest when let go (`ease-spring`). Touch screens skip the hover.
- **Primary jelly buttons** (`jelly-surface jelly`: the glossy material, then its motion) rise under a mouse with their highlight sliding along, squash wider and
  shorter when pressed, and wobble back with `ease-spring`.
- **The characters** are real-time 3D jelly (ADR 0007): a WebGL2 signed-distance-field renderer driven by a small
  "brain" of springs. They breathe, blink, follow the pointer with their eyes, dent and wobble when poked, and change
  expression (happy, listening, thinking, surprised, encouraging). While talking, the mouth follows the voice level.
  A still poster of the same character shows before WebGL starts and wherever it can't run (on software GL too: the
  poster still answers pokes).
- **A held face keeps its eyes open.** `happy` and `encouraging` stay on screen for a whole chapter, so they smile with
  open eyes. The squint (`happy` near 1 in `expressions.ts`) is for reactions that last a moment, like a giggle: held, it
  reads as half asleep.
- **Brows and ears carry the feeling** at phone size, where the mouth is a few pixels wide. Painted brows lift,
  frown, worry or go sly, and the upper lids follow them (a frown is a glare, a worried brow droops the outer
  corner). Pip is a squat gummy on stubby feet with two long floppy ears (same jelly, blended in). Each ear has a
  firm base that follows the mood (straight up to listen, pinned flat when cross, hanging when sad) and a loose tip
  that trails it and flops after every hop, hit and drag. Pip waves hello with an ear and twitches one on stressed
  words.
- **Alive in a call** (after Duolingo's Lily: 64 idle variations, leans in to listen, acts out the wait):
  the caller picks up and hangs up with a smile, a head tilt and an ear wave; talks with a lively face, tipping
  its head to the other side each phrase; nods at the end of your phrases (about 7 a minute) instead of every
  syllable; sways "hmm" while thinking; and can look skeptical. The mouth takes the voice's shape: round for
  dark vowels, wide with the top teeth for bright ones, the tongue in an open mouth, lips closed between words.
- **Sadness is part of the act.** After about 8 s with nobody talking in a call, Pip's ears droop, it looks at the
  floor and sighs, then perks up every few seconds to nudge you; it also mopes for a moment when the time runs out.
- **Touch has weight.** A tap pokes, a fast hit (or a quick slap on a phone) knocks the body away with an "ouch"
  and a glare, a drag slides the whole body after the finger, two fingers squash it. The body deforms as one piece
  and keeps its volume: a press sinks in, then turns into a pull that leans the whole body after the finger; a pinch
  squashes along the line between the fingers and bulges across it, standing on its feet; every touch sends a ripple
  over the skin, and letting go rings past rest. The canvas reaches a quarter of the box past each side, so none of
  this is cut off. Outside a call the character
  answers in a speech bubble (`pop-in`: `duration-slow`, `ease-emphasised`, a fade under reduced motion) and a short
  clip in its own call voice; in a call the live model answers out loud.
- **The landing stage** (ADR 0008): one full-screen jelly scene behind the page; the text scrolls over it in
  chapters, each a beat (who is on stage, where, the wall colour, a giant word). Between beats the lead travels on
  springs and lags behind like a carried jelly, morphs into the next character, pinches off pieces that grow into the
  cast (joined by goo while they move) and melts them back; the new wall colour floods in from behind it in a
  wobbling ring, and a pale word the width of the screen sits behind the cast, bent by the jelly in front of it.
  Loose drops orbit the lead. Text sits on the side opposite the character on wide screens and below it on a phone.
  **Chapters hold still**: each one pins (`chapter`, about two screens; `chapter-long`, one screen per friend plus
  one, for the cast) so the jelly can act before the next beat. On desktop the page snaps to chapters (`proximity`);
  on a phone it does not, because snapping pulled the Talk button away mid-swipe. The roll call has a stop per friend
  at every width (`roll-stop`, `scroll-snap-stop: always`), so a fast flick can't fly past one. **Text pushes the jelly**: headings and cards are
  obstacles (`data-jelly-obstacle`). A character they touch is shoved aside on a spring (capped below its radius),
  squashed along the push, looks at the text and wobbles back when it leaves. The card gives a little where it is
  pressed, and the giant word fades behind text. **The roll call is a character select**: scrolling the cast chapter
  walks through the friends, and a tap on a body or the arrows of the name plate under the podium picks one. No card:
  the picked friend pitches itself in a speech bubble over its head. The cast stands on a ring seen
  from a little above, each friend on its own podium: a pale top with a bright rim, a shaded side, and a soft shadow
  under the character. The pick is at the front, big, on a raised podium with a glowing lip, in a soft beam of light
  from above, with the drops orbiting it; the wall floods to its colour behind its word. Round the ring the others get
  smaller and rise, so the one at the back peeks over the pick's head. Picking another turns the ring the short way.
  **Locked friends wait to be freed**: greyish and a little sad while they wait, they wake up halfway when picked
  (half their colour back, a hopeful face); unlocking will bring full colour. They also wear a padlock badge (hidden
  while at the back). Over a friend you can pick, the pointer becomes a hand and the friend hops. The bottom bar
  offers the pick.
  **Members see their own landing**: with Plus the hello and the last chapter offer everyone who takes calls, each
  button in that friend's colour, and no prices.
- **`/plus` is the paywall and the pricing page.** The first screen is one promise (what changes for the learner), the
  prices and the button; its words answer the door the visitor came through (their report, more time, a friend). Below
  it, three benefits, each **shown** with a sample from the product and labelled "Example", never an icon with a blurb.
  Then who comes with Plus (from the cast: a card in their own colours once they take calls, a plain line until then),
  Free next to Plus in one table, and the questions people ask, folded. Everything states only what the code does
  today. Members see no benefits and no way to buy.
- **The talk screen is the same select** (`/talk`, or `/talk/<name>` to open on someone): arrows, the arrow keys or
  a tap turn the ring. Until the first pick the name plate says "Tap a friend to meet them". Pip has the call
  button. Under every friend the same layout (`Offer`): a jelly card with a line in its voice (from the cast's
  `invite`), one button, one line of small print. Pip asks for your ears, then "Talk to Pip" and the microphone
  note; a locked friend asks to be let out, then "Unlock _name_" with a padlock and the trial; one who can't take calls yet says so, on any plan, and
  sends you to Pip. The name plate
  never moves between friends. In a call the friends leave (§4, the call screen).
  A pale jelly nav pill (`jelly-card`) at the top and a dark jelly bar (`jelly-ink`) at the bottom ("Practise
  _topic_ with Pip", topics cycling) keep a call one tap away. Without a GPU the cast stands as still drawings.
- **A game answers back, and its character coaches** (Bloop's Ear round, after Duolingo's feedback): every answer
  gets colour, an icon, sound and movement at once, and Bloop has something to say about it. An answered button keeps
  its pale card material and takes the answer's colour on its rim, text and a light tint, with a tick or a cross
  (colour is never the only sign); a right one pops (`ease-emphasised`) with a two-note chime, a wrong one shakes its
  head with a soft low "bonk" and buzzes twice where the phone can (Android; iPhone Safari has no vibration). The status
  line becomes a strip tinted the same way. **Bloop talks** in his speech bubble, which hangs under him in the round
  (over his head it would cover his name and progress): he opens the round, gives the pair's mouth tip after every miss
  (sometimes after a jab at the words, never at the learner), cheers streaks and now and then a right answer, and sums
  the round up. His lines live in `ear-lines.ts`, and he says them out loud in his own voice (recorded once, as the
  pokes are), his mouth following the audio as in a call. A right answer still moves on after a short beat, his line
  staying up over the next word; a word waits until he has finished plus the usual pause, and a word you ask to hear
  (Again, Slower, a word after a miss) cuts him off so it is heard alone. The dots under his name
  fill green and red, and three right in a row earn a "_n_ in a row" badge on the strip. Each word waits for its cue
  ("Get ready…", then "Listen…"); "Again" and "Slower" (0.75×) replay it until it is answered. The round takes place
  in **Bloop's room**: his lamp, his plant and a jelly speaker pop in, in his lime tints. Reduced motion keeps colours
  and sounds and drops the shake and pop. The answer sounds are made in code (Web Audio), not files.
- **Page changes** are an instant swap.
- **Loading:** skeletons shaped like the content, with a gentle pulse; Pip "thinking" while feedback generates.
- **In-page links scroll, never jump:** `scroll-behavior: smooth` on `html` (with `data-scroll-behavior="smooth"`, so Next keeps route changes and Back instant). Any new button that moves down the page gets it for free.
- **`prefers-reduced-motion`:** the jelly keeps blinking and changing expression but drops breathing, wobble and bounce; no button squish or skeleton pulse. On the landing, characters, colours and words change in place (no travel, morph or flood) and the bar's topics hold still. In-page links jump.

- **Your practice has a tab per friend** (Pip, Sterling, Bloop, Miso, in the cast's order; Pip's opens first,
  `?with=` opens another). The page wears the open friend's world and the friend stands beside their reports, live,
  as on a result. A switch moves the tab, the wall (a `duration-slow` colour fade) and the friend (the same pop and
  morph as the landing's roll call) at once; the reports slide out toward where you came from and the next friend's
  slide in a beat later (`.tab-next` / `.tab-back`, React's `<ViewTransition>`), only the reports moving while the
  rest of the page stays live. Reduced motion keeps the fade and drops the slide. Four equal tabs in one row on a
  phone, the dot and padlock over the name. A friend without saved reports says so in their own words (Bloop doesn't
  keep score yet); a Plus friend on the free plan still shows past calls and leads to Plus.

## 6. States (every screen)

| State       | Pattern                                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| Loading     | Skeleton in the final layout; the character "thinking" when it is the character's work                          |
| Empty       | One line saying why it's empty + the action that fills it ("No calls yet. Pip's free today.")                   |
| Error       | What happened + what to do, in plain words; a retry button; never a stack trace or "Something went wrong" alone |
| Mic denied  | Browser-specific steps to allow the mic, with an illustration of where the icon is                              |
| Cap reached | Pip waves goodbye for today + when minutes reset + the Plus offer (a paywall entry point)                       |

**Nothing jumps after a tap.** A message that answers a tap (a clip that didn't play, a hidden phrase, how an answer
went) replaces something in a slot that keeps its height: `SameHeight` (`src/components/ui/same-height.tsx`) lays every
version in one grid cell and shows one, or the slot has a fixed `min-h` (the Ear round's status line). Never insert a
line that pushes what is under it down. Whole-state changes (loading → result, cap reached) may change the layout.

**Result screen.** Pip's world, Pip beside the text (above it on a phone) with a mood that follows the result:
thinking while writing, happy when ready, encouraging when the call was too short, sad on failure. The corrections
are the one bold element: what they said in muted strikethrough, the better version in Fredoka and `text-success`,
the reason in small body text. No numbered markers (the fixes aren't a sequence); filler words are a sentence, not a
chart. After a Miso scene the title says how it ended ("You got the room.", "Nearly.", "Not this time.") and a card
shows the moment that mattered as two chat bubbles, never struck through, with the line that works in `text-success`;
the fixes follow under their own heading. The order is fixes, report, practice, then one card with the best line, the
range and the fillers: the report is what Plus sells, so it stands next to the fixes, while they are fresh. Locked, it
shows its real headings two by two with empty bars and the unlock button, never blurred text. Practice asks for each
fix from memory and shows the better way only when asked, so it never repeats the list above it.

## 7. Accessibility

AA contrast · visible `:focus-visible` ring (`focus` token) · real buttons and links · labels on all controls ·
`aria-live="polite"` for call status and timers · keyboard in a call: M mutes, C toggles captions, T the transcript, Esc
ends the call · hit targets ≥ 44 px · captions: the live transcript is always available on screen.
