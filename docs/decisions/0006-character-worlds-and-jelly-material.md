# 0006: Character worlds, a jelly material and chunky type replace the neutral chrome

- **Status:** accepted (supersedes the colour, type and "no gloss" rules of DESIGN.md v1)
- **Date:** 2026-12-19

## Context

DESIGN.md v1 kept the interface neutral (cool grey paper, system fonts) so the characters would carry all the colour,
and banned gloss and glow as AI defaults. The first screen built on it, the voice test page, was judged blank by the
engineer, who set https://jellico.vercel.app as the taste bar. Its feel comes from four things: the whole page is
tinted in the character's hue, a fat display face, UI made of the same glossy jelly as the character, and the
character as the hero you can touch.

## Options

1. **Keep v1 and add more colour accents.** Cheap, but the structure (neutral chrome) is what reads as generic.
2. **Character worlds:** each character owns a full palette (tint, ink, fill, rim…), primary buttons share the
   jelly material, and the type is chunky. Copying the reference's assets (its fonts Bagel Fat One and Figtree,
   palette, characters, shaders) is ruled out: CLAUDE.md says feel only, and the brief says make it your own.

## Decision

Option 2, with our own choices: a peach world for Pip and a plum world for Sterling, Titan One + Nunito (picked by the
engineer from a board of three pairings, `docs/design/type-board-*.jpg`), and a CSS jelly material.

## Consequences

- Paying shows: unlocking Sterling changes the whole page, not a badge.
- Gradients are allowed only inside the jelly material; a contrast test guards every world's text pairs.
- A new character needs a world (10 colours) and a body spec; both are data.
