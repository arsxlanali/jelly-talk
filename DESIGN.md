# Design

The single source of truth for how the product looks, moves and speaks. The tokens below are implemented in
`src/app/globals.css` (`@theme`); a change to a value here must change there in the same commit.

> **Status:** the palette, spacing, radius, elevation and motion are set. **The typefaces and layout references are
> pending the engineer's picks** (3–5 references from Mobbin/Godly for a playful learning or voice product). Until then
> the font tokens point to the system stack.

## 1. Personality

**Warm, playful, quietly confident.** The characters are the colour and the joy; the interface around them is calm,
so a nervous learner feels safe speaking out loud. The page is a stage: one character, one action, one next step.

- The **characters carry the colour**; the chrome stays neutral. **One accent per screen**: the active character's colour.
- Speak like a kind tutor: short sentences, second person, no jargon, never shaming ("Try 'I went', not 'I goed'").
- Show, don't explain: the first screen shows Pip and one button, not a feature list.

**We avoid** the common AI-generated defaults: cream backgrounds with a terracotta accent (`#F4F1EA`/`#D97757`
territory, which our peach Pip could slide into, so the paper is a cool neutral on purpose), purple gradients,
glassmorphism, rows of identical rounded cards with soft grey shadows, all-caps eyebrow labels, emoji as icons,
"→" on every button, centred walls of text, and fade-up animations on every section.

## 2. Colour

| Token       | Hex       | Use                                                                |
| ----------- | --------- | ------------------------------------------------------------------ |
| `paper`     | `#F6F7F9` | page background (cool off-white, deliberately not cream)           |
| `surface`   | `#FFFFFF` | sheets, dialogs, the result card                                   |
| `ink`       | `#1D1C33` | primary text (deep plum-navy, related to Sterling, not grey-black) |
| `ink-muted` | `#5B5A73` | secondary text (AA on paper)                                       |
| `line`      | `#E3E4EA` | hairlines, input borders                                           |
| `pip`       | `#FF9F7A` | Pip, free tier: everyday conversation                              |
| `sterling`  | `#4B4A8F` | Sterling, Plus: job interview                                      |
| `bloop`     | `#B8E05A` | Bloop, Plus: pronunciation (v2)                                    |
| `miso`      | `#3CC2B4` | Miso, Plus: travel (v2)                                            |
| `success`   | `#1A7A50` | "nice!" states, corrected-sentence highlight                       |
| `danger`    | `#C2412D` | errors (text and icons only, never big fills)                      |
| `focus`     | `#2F6FEB` | focus ring, 2 px plus a 2 px offset                                |

Rules: character colours are **fills** (bodies, chips, the primary button on that character's screen) with `ink`
text on light characters (Pip, Bloop, Miso) and white text on Sterling. All text pairs meet WCAG AA. Light theme only in v1.

## 3. Typography

- **Two families at most**: a characterful rounded display face for headings and character names, and a highly
  legible sans for body and UI. _Pending the engineer's pick._ Not Inter, Geist or Arial by default; both are loaded with `next/font`.
- Scale (major third, rem): `xs 0.75` · `sm 0.875` · `base 1` · `lg 1.25` · `xl 1.563` · `2xl 1.953` · `3xl 2.441` · `4xl 3.052`.
- Line height 1.5 for body, 1.1–1.2 for display. Measure ≤ 70ch. `text-wrap: balance` on headings, `pretty` on paragraphs.
- **Sentence case everywhere**, buttons included. (The vendored web-design-guidelines suggest Title Case; we
  override it for a warmer, conversational voice.) Use real typographic characters: `…`, curly quotes, `tabular-nums` for timers.

## 4. Space, layout, shape

- Spacing: a 4 px base. Use `1 2 3 4 6 8 12 16 24` (×4 px). Vertical rhythm between sections is `16` or `24`.
- Layout: mobile first (375), content column ≤ 640 px for reading screens; the talk screen is full-bleed with the
  character centred and the controls in the thumb zone. Desktop: centre column + generous margins, not a dashboard.
- Radius: `sm 8px` (inputs, chips) · `md 16px` (buttons, sheets) · `full` (avatars, the mic button). Characters have their own organic shapes.
- Elevation: two levels only. `raised` = `0 1px 2px rgb(29 28 51 / .06), 0 4px 12px rgb(29 28 51 / .06)` for
  sheets; `overlay` = `0 12px 40px rgb(29 28 51 / .18)` for dialogs. No other shadows.
- Icons: one outline set (Lucide), 1.5 px stroke, 20/24 px; decorative icons `aria-hidden`.

## 5. Motion

Motion explains state: who is talking, what changed, what to do next. **The jelly is the one place we spend boldness.**

| Token             | Value                          | Use                                   |
| ----------------- | ------------------------------ | ------------------------------------- |
| `duration-fast`   | 120 ms                         | hover, press, toggles                 |
| `duration-base`   | 200 ms                         | chips, small reveals, focus           |
| `duration-slow`   | 320 ms                         | sheets, dialogs, page-level changes   |
| `ease-standard`   | `cubic-bezier(0.2, 0, 0, 1)`   | most UI                               |
| `ease-emphasised` | `cubic-bezier(0.3, 0, 0, 1.3)` | a confirming bounce (unlock, "nice!") |

- **UI** uses CSS transitions on `transform` and `opacity` only, never `transition: all`. Press = scale 0.97.
- **Jelly** uses a small hand-written spring (rAF, ~60 lines) driven by state and audio loudness: _idle_ (slow
  breathing), _listening_ (leans in, eyes track), _thinking_ (squish), _speaking_ (mouth follows RMS), _happy_
  (bounce). Per-frame values may be inline transforms (the only exception to "tokens only"). See ADR 0003.
- **Page changes:** the View Transitions API between talk and result where supported, otherwise an instant swap.
- **Loading:** skeletons shaped like the content, with a gentle shimmer; Pip "thinking" while feedback generates.
- **`prefers-reduced-motion`:** the jelly holds still poses with opacity crossfades; no bounce, shimmer or view transitions.

## 6. States (every screen)

| State       | Pattern                                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| Loading     | Skeleton in the final layout; the character "thinking" when it is the character's work                          |
| Empty       | One line saying why it's empty + the action that fills it ("No calls yet. Pip's free today.")                   |
| Error       | What happened + what to do, in plain words; a retry button; never a stack trace or "Something went wrong" alone |
| Mic denied  | Browser-specific steps to allow the mic, with an illustration of where the icon is                              |
| Cap reached | Pip waves goodbye for today + when minutes reset + the Plus offer (a paywall entry point)                       |

## 7. Accessibility

AA contrast · visible `:focus-visible` ring (`focus` token) · real buttons and links · labels on all controls ·
`aria-live="polite"` for call status and timers · keyboard: Space toggles the mic on the talk screen, Esc ends the call
after a confirmation · hit targets ≥ 44 px · captions: the live transcript is always available on screen.
