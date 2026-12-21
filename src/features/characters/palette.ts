import { BLACK, contrast, mix, untilContrast, WHITE } from "@/lib/colour";

/**
 * A character's colours, from as few hand-picked values as possible (DESIGN.md §2): their body and their wall.
 * `ink` (the world's text colour) is derived from the body unless a character needs its own. Everything else, on the
 * page and on the 3D body, is computed here, and contrast is enforced as it is computed.
 */
export type PaletteSeed = { body: string; wall: string; ink?: string };

/** The world's tokens: what `[data-world]` sets as `--world-*` and Tailwind exposes as `*-world-*`. */
export type WorldColours = {
  wall: string;
  tint: string;
  card: string;
  soft: string;
  ink: string;
  muted: string;
  fillLight: string;
  fill: string;
  fillDeep: string;
  rim: string;
  onFill: string;
};

/** Raise `colour` until it reads on every background in turn (each step only darkens, so earlier ones still pass). */
const readableOn = (colour: string, backgrounds: readonly string[], ratio: number) =>
  backgrounds.reduce((current, background) => untilContrast(current, background, ratio), colour);

/** The button fill: the body colour, deepened or lightened just enough for its label (white or ink) to read. */
function fillFor(body: string, ink: string): { fill: string; onFill: string } {
  if (contrast(WHITE, body) >= contrast(ink, body))
    return { fill: untilContrast(body, WHITE, 4.5), onFill: WHITE };
  return { fill: untilContrast(body, ink, 4.5, WHITE), onFill: ink };
}

export function worldColours({ body, wall, ink: seedInk }: PaletteSeed): WorldColours {
  const tint = mix(body, WHITE, 0.86);
  const card = mix(body, WHITE, 0.95);
  const soft = mix(body, WHITE, 0.7);
  const surfaces = [tint, card, soft, wall];
  const ink = readableOn(seedInk ?? mix(body, BLACK, 0.78), surfaces, 7);
  const muted = readableOn(mix(ink, body, 0.35), surfaces, 4.5);
  const { fill, onFill } = fillFor(body, ink);
  return {
    wall,
    tint,
    card,
    soft,
    ink,
    muted,
    fillLight: mix(fill, WHITE, 0.3),
    fill,
    fillDeep: mix(fill, BLACK, 0.1),
    rim: untilContrast(mix(fill, BLACK, 0.3), tint, 3),
    onFill,
  };
}

/** The 3D body's colours (CharacterLook["colors"]): lit, base and shadow, with a face that belongs to the body. */
export function bodyColours(seed: PaletteSeed) {
  const { body } = seed;
  const { ink } = worldColours(seed);
  return {
    light: mix(body, WHITE, 0.35),
    base: body,
    deep: mix(body, BLACK, 0.3),
    ink,
    blush: mix(body, "#ff4f6d", 0.8),
    mouth: mix(ink, "#7a2020", 0.4),
  };
}

/** Every token, in the order the CSS lists them. */
const worldKeys = [
  "wall",
  "tint",
  "card",
  "soft",
  "ink",
  "muted",
  "fillLight",
  "fill",
  "fillDeep",
  "rim",
  "onFill",
] as const satisfies readonly (keyof WorldColours)[];

/** fillLight → fill-light, the name the CSS variable uses. */
const kebab = (key: string) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** One `[data-world]` rule per character; the first is also the page default (`:root`). */
export function worldCss(seeds: Readonly<Record<string, PaletteSeed>>): string {
  return Object.entries(seeds)
    .map(([id, seed], index) => {
      const selector = index === 0 ? `:root,[data-world="${id}"]` : `[data-world="${id}"]`;
      const colours = worldColours(seed);
      const declarations = worldKeys.map((key) => `--world-${kebab(key)}:${colours[key]};`).join("");
      return `${selector}{${declarations}}`;
    })
    .join("\n");
}
