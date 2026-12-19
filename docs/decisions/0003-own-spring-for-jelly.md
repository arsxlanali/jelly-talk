# 0003: A small hand-written spring for the jelly characters; CSS for the rest of the UI

- **Status:** partly superseded by ADR 0007 (the springs remain as the jelly brain; SVG rendering is replaced)
- **Date:** 2026-12-19

## Context

The characters are the product's personality: they breathe, lean in to listen, squish while thinking, and move their
mouth with the voice. That needs per-frame values driven by live audio loudness, at 60 fps on phones. The rest of the
UI needs ordinary transitions.

## Options

1. **Motion (Framer Motion).** Great for UI and layout animation, ~30+ kB; springs are available, but driving them
   every frame from an audio level goes around its declarative model.
2. **GSAP.** Powerful timelines; overkill for a few springs, and another API to learn mid-sprint.
3. **A ~60-line spring integrator on `requestAnimationFrame`** writing SVG transforms, plus CSS transitions for UI.

## Decision

Option 3. A damped spring is a few lines of maths (and easy to unit-test); audio loudness feeds its target directly;
there is no dependency and nothing to fight. UI uses CSS transitions with the DESIGN.md tokens and the View Transitions
API where supported.

## Consequences

- We own the jelly code: test the spring maths, and profile on a real phone in slice 2.
- If layout or shared-element animations become important later, adding Motion for UI only is still open.
- Reduced motion is handled in one place: the engine switches to still poses.
