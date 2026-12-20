# 0008: The landing is a scroll story over one full-screen jelly stage

- **Status:** accepted
- **Date:** 2026-12-20

## Context

The engineer found the landing "blank": a hero with Pip, a three-step strip and a grid of locked cards, each card
with its own WebGL canvas. They sent a recording of the reference site and asked for that level of life: colour
flooding the whole page, a giant word behind the character, one jelly that splits into a team and melts back, and
morphing between characters. Separately, the four-canvas page had started timing out in e2e: four copies of the
scene shader in a software renderer never painted the h1.

## Options

1. **Keep the sections, add motion to each card.** Cheap, but it stays a page of boxes; nothing moves between
   chapters, and every card still costs a WebGL context.
2. **One full-screen stage behind the page, driven by the section in view.** The page's text scrolls over a single
   canvas; each section is a beat that says who stands where, which colour the wall floods to and which word it
   shows. One context, one shader, and the transitions (travel, morph, split, melt, flood) happen between beats.
3. **A scroll-scrubbed timeline** (every frame tied to scroll position). Precise, but it fights the jelly's own
   springs, and scrolling back and forth makes the cast stutter.

## Decision

Option 2. Beats are data (`src/app/landing-beats.ts`); `StageDirector` (`src/features/jelly/stage/director.ts`) is a
plain class that turns a beat into a scene frame, so the choreography is unit-tested without a DOM; `JellyStage`
mounts it with the existing renderer, extended to draw up to four bodies, goo between them, loose drops and a wall.
The sections stay server components; a small client shell reads which one crosses the middle of the screen.

## Consequences

- The stage is the single biggest cost on the page, so it guards itself: no renderer on software GL (checked before
  the shader compiles), a quick drop to low resolution on a slow GPU, and still drawings when frames stay hopeless.
  Visitors without a GPU, and CI, see the posters; the e2e smoke test therefore checks the story's text and links,
  not the canvas.
- Text sits directly on saturated walls. Each world's wall colour is a token, tested for AA against its ink and
  muted text.
- Touches go to whichever body is under the finger; only the text blocks take pointer events, so the cast can be
  poked anywhere else. Vertical drags on the wall still scroll.
- Text and jelly share the stage (added 2026-12-20). Elements marked `data-jelly-obstacle` are read every frame as
  boxes in world units. The director shoves and squashes the bodies they touch, and the box itself gives a little.
  It costs a few `getBoundingClientRect` calls a frame and keeps the physics in the tested director, not the DOM.
- The shader compiles in two variants (with and without the wall) and links without blocking where the GPU allows
  it, so neither page freezes on load.
- The talk page moved onto the same stage (added 2026-12-20) as a character select, so both pages share one look
  and one renderer. The stage gained a box that follows the star (time ring, bubble, a real Poke button) and the
  call's voice levels. Without a GPU it keeps stepping undrawn and moves the posters to where the bodies stand.
- Reduced motion keeps the faces alive but cuts travel, morph and flood to instant changes.
