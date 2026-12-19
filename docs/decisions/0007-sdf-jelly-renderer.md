# 0007: Characters are real-time 3D jelly, drawn by our own WebGL2 SDF renderer

- **Status:** accepted (supersedes the SVG rendering in ADR 0003; its springs stay, as the "brain")
- **Date:** 2026-12-19

## Context

The engineer asked for characters that look 3D, react when clicked, show emotions, talk, and feel alive, like the
reference site, and for characters that are easy to change later. We studied how the reference does it (its shipped
bundle, and frames captured around a click, `docs/design/reference-poke-strip.jpg`): no 3D library at all, but a
hand-written WebGL2 fragment shader that ray-marches signed distance fields (SDFs), blends parts with a smooth
minimum, dents where you press, and morphs between shapes. The whole site is 152 kB gzipped.

## Options

1. **Our own WebGL2 SDF renderer.** Jelly behaviour is native to SDFs: soft blends, dents, wobble and morphing
   between characters are a few lines each. About 15–20 kB of our code, no dependency. Risks: shader work, and the
   per-pixel cost on phones.
2. **three.js meshes with a physical (glassy) material.** Faster to a first image, and a designer could supply models
   later. But three.js alone is 136 kB gzipped for one sphere (0.187, measured with esbuild), on the first page a
   learner sees; dents and morphs need vertex hacks, and the look is closer to glass than jelly.
3. **Rive or Spline.** Rive characters are authored in its visual editor (not by code) and are 2D; Spline's runtime is
   heavy.

## Decision

Option 1, built from scratch with standard SDF techniques (no code from the reference). Split in two so each half can
change alone:

- **Brain** (`src/features/jelly/brain/`, plain TypeScript, unit-tested): springs and an expression state machine
  that turn inputs (pointer, pokes, call state, voice level) into a `Pose` every frame.
- **Body** (`src/features/jelly/render/`): a `JellyRenderer` interface with the WebGL2 implementation; a still poster
  is the fallback before WebGL starts and wherever WebGL2 is missing.
- **A character is data** (`CharacterLook` in `cast.ts`): up to four parts from a small kit (sphere, round cone,
  round box) with blend radii, body colours, face placement and motion personality. A new character needs no shader
  changes.
- The face (eyes, mouth, cheeks) is painted onto the body surface in the shader, in the body's own deformed space, so
  it squashes with the jelly and can take any expression shape (crescent happy eyes, an open talking mouth).

## Consequences

- Speed is managed: the canvas covers only the character, pixel ratio is capped and lowered when frames run slow,
  and rendering pauses when hidden or off screen.
- Swapping renderers (three.js, or a designer-made model) is possible behind the same interface.
- We own a shader: it is kept small and commented, and checked on a real phone before anything depends on it.
