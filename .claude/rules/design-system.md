---
paths:
  - "src/app/**"
  - "src/features/**/components/**"
  - "src/components/**"
  - "**/*.css"
---

# Design system

`DESIGN.md` is the source of truth; tokens live in `src/app/globals.css` (`@theme`).

- Use token utilities only (`bg-world-wall`, `text-world-ink`, `p-4`, `rounded-md`). **No arbitrary values** (`p-[13px]`,
  `#hex` in a class, inline `style` colours) except per-frame jelly transforms.
- One world per screen: the active character's colours, set with `data-world`. Never mix two characters' colours in one
  block. `data-world` goes on a parent of a `jelly-card`, not on the card itself, where it undoes the card's pale colours.
- Gloss and gradients come only from the jelly material (`jelly-surface`, with `jelly-card`, `jelly-ink` or
  `jelly-panel`). Never write a gradient, glow, blur or shadow by hand. Two elevations: `shadow-raised`, `shadow-overlay`.
- Semibold for headings, buttons and a word of emphasis; body, small print and `text-world-muted` stay regular.
- Icons come from `src/components/ui/icons.tsx`; add new ones there.
- Motion: durations `--duration-fast|base|slow`, easings `--ease-standard|emphasised|spring`. Every animation has a
  `motion-reduce:` fallback. Animate `transform` and `opacity` only.
- If a token is missing, add it to `globals.css` and `DESIGN.md` in the same change; never inline a one-off.
