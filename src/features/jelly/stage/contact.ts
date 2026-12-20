type Point = { x: number; y: number };

/** A box on the stage (the page's text, in world units at the bodies' plane), y up. */
export type StageRect = { left: number; bottom: number; right: number; top: number };

/** How a box presses into a round body: which box, how deep, the way it pushes and where it touches. */
export type Contact = { index: number; depth: number; push: Point; at: Point };

/**
 * The deepest press of any box into a body of this radius. The push points from the nearest point of the box to the
 * body's centre; a centre inside a box is pushed out through the box's nearest side.
 */
export function deepestContact(
  centre: Point,
  radius: number,
  rects: readonly StageRect[],
): Contact | undefined {
  let best: Contact | undefined;
  for (const [index, rect] of rects.entries()) {
    const contact = contactWith(centre, radius, rect, index);
    if (contact && contact.depth > (best?.depth ?? 0)) best = contact;
  }
  return best;
}

function contactWith(centre: Point, radius: number, rect: StageRect, index: number): Contact | undefined {
  const at = {
    x: Math.min(Math.max(centre.x, rect.left), rect.right),
    y: Math.min(Math.max(centre.y, rect.bottom), rect.top),
  };
  const dx = centre.x - at.x;
  const dy = centre.y - at.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= radius) return undefined;
  if (distance > 1e-6)
    return { index, depth: radius - distance, push: { x: dx / distance, y: dy / distance }, at };
  // The centre is inside the box: out through the nearest side.
  const sides = [
    { gap: centre.x - rect.left, push: { x: -1, y: 0 } },
    { gap: rect.right - centre.x, push: { x: 1, y: 0 } },
    { gap: centre.y - rect.bottom, push: { x: 0, y: -1 } },
    { gap: rect.top - centre.y, push: { x: 0, y: 1 } },
  ].sort((a, b) => a.gap - b.gap);
  const nearest = sides[0] ?? { gap: 0, push: { x: 0, y: -1 } };
  return { index, depth: radius + nearest.gap, push: nearest.push, at: centre };
}
