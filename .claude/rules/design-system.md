---
paths:
  - "src/app/**"
  - "src/features/**/components/**"
  - "src/components/**"
  - "**/*.css"
---

# Design system

`DESIGN.md` is the source of truth; tokens live in `src/app/globals.css` (`@theme`).

- Use token utilities only (`bg-paper`, `text-ink`, `p-4`, `rounded-md`). **No arbitrary values** (`p-[13px]`,
  `#hex` in a class, inline `style` colours) except per-frame jelly transforms.
- One accent per screen: the active character's colour. Chrome stays neutral.
- Two elevations only (`shadow-raised`, `shadow-overlay`). No glassmorphism, no gradients, no glows.
- Motion: durations `--duration-fast|base|slow`, easings `--ease-standard|emphasised`. Every animation has a
  `motion-reduce:` fallback. Animate `transform` and `opacity` only.
- If a token is missing, add it to `globals.css` and `DESIGN.md` in the same change; never inline a one-off.
