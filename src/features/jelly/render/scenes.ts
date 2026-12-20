import { castIdSchema, type CastId } from "@/features/characters/cast";

/**
 * A character's corner: a room drawn as raised clay on its wall during a call, so the screen feels like visiting
 * someone instead of a blank colour (DESIGN.md §4, the call screen). It travels through the wall's word slot as a
 * "word" with this prefix, so it floods in and out like a word does.
 */
const PREFIX = "scene:";

/** Width to height of a giant word's drawing. */
export const WORD_ASPECT = 4;
/** Width to height of a scene's drawing. It covers the wall: a phone sees the middle, a desktop nearly all of it. */
export const SCENE_ASPECT = 2;
const WIDTH = 2048;
const HEIGHT = WIDTH / SCENE_ASPECT;

export const sceneWord = (id: CastId) => `${PREFIX}${id}`;
export const isScene = (word: string) => word.startsWith(PREFIX);

/**
 * A scene is drawn once into three channels the shader reads: red is how far each piece stands out from the wall
 * (blurred, so edges bevel like clay), green paints it lighter and blue darker, all in the wall's own colour.
 * "lighten" keeps the most of each channel where pieces overlap.
 */
type Channel = "height" | "light" | "dark";

function stamp(context: CanvasRenderingContext2D, path: Path2D, channel: Channel, amount: number, blur = 0) {
  const value = Math.round(Math.min(1, Math.max(0, amount)) * 255);
  const colour = { height: `rgb(${value},0,0)`, light: `rgb(0,${value},0)`, dark: `rgb(0,0,${value})` };
  context.fillStyle = colour[channel];
  context.filter = blur > 0 ? `blur(${blur}px)` : "none";
  context.fill(path);
}

/** A clay piece: raised with a soft bevel, and optionally painted lighter or darker. */
function piece(
  context: CanvasRenderingContext2D,
  path: Path2D,
  look: { height: number; light?: number; dark?: number; bevel?: number },
) {
  stamp(context, path, "height", look.height, look.bevel ?? 9);
  if (look.light) stamp(context, path, "light", look.light);
  if (look.dark) stamp(context, path, "dark", look.dark);
}

const box = (x: number, y: number, w: number, h: number, r: number) => {
  const path = new Path2D();
  path.roundRect(x, y, w, h, r);
  return path;
};

const oval = (x: number, y: number, rx: number, ry: number, turn = 0) => {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  return path;
};

const ring = (x: number, y: number, outer: number, inner: number) => {
  const path = new Path2D();
  path.arc(x, y, outer, 0, Math.PI * 2);
  path.arc(x, y, inner, 0, Math.PI * 2, true);
  return path;
};

const heart = (x: number, y: number, size: number) => {
  const path = new Path2D();
  path.moveTo(x, y + size * 0.35);
  path.bezierCurveTo(x - size, y - size * 0.35, x - size * 0.35, y - size, x, y - size * 0.45);
  path.bezierCurveTo(x + size * 0.35, y - size, x + size, y - size * 0.35, x, y + size * 0.35);
  return path;
};

/** A round window right behind the character: a bright sky that frames its head, with two clouds. */
function roundWindow(context: CanvasRenderingContext2D) {
  const [x, y] = [1024, 400];
  piece(context, oval(x, y, 262, 262), { height: 0.2, light: 0.85, bevel: 4 });
  piece(context, oval(x - 90, y - 70, 70, 34), { height: 0.35, light: 1 });
  piece(context, oval(x + 110, y + 40, 56, 26), { height: 0.35, light: 1 });
  piece(context, box(x - 13, y - 262, 26, 524, 13), { height: 0.65, light: 0.35 });
  piece(context, box(x - 262, y - 13, 524, 26, 13), { height: 0.65, light: 0.35 });
  piece(context, ring(x, y, 312, 258), { height: 0.95, light: 0.3, bevel: 10 });
  piece(context, box(x - 330, y + 290, 660, 44, 22), { height: 1, light: 0.2 });
}

/** A shelf on the left with three jars and a little ball of a jar, its lids darker. */
function shelf(context: CanvasRenderingContext2D) {
  piece(context, box(250, 440, 470, 34, 17), { height: 1, dark: 0.3 });
  piece(context, box(300, 474, 22, 46, 10), { height: 0.8, dark: 0.3 });
  piece(context, box(650, 474, 22, 46, 10), { height: 0.8, dark: 0.3 });
  const jars: [number, number, number, number][] = [
    [290, 310, 92, 130],
    [405, 262, 104, 178],
  ];
  for (const [x, y, w, h] of jars) {
    piece(context, box(x, y, w, h, 30), { height: 0.8, light: 0.4 });
    piece(context, box(x + 8, y - 18, w - 16, 26, 10), { height: 0.95, dark: 0.4 });
    stamp(context, box(x + 18, y + h * 0.4, w - 36, h * 0.28, 8), "light", 0.9);
  }
  piece(context, oval(590, 388, 58, 52), { height: 0.8, light: 0.15 });
  piece(context, box(566, 326, 48, 20, 8), { height: 0.95, dark: 0.4 });
}

/** A framed heart under the shelf. */
function frame(context: CanvasRenderingContext2D) {
  piece(context, box(320, 600, 230, 180, 26), { height: 0.85, dark: 0.15 });
  piece(context, box(346, 626, 178, 128, 14), { height: 0.3, light: 0.7, bevel: 4 });
  piece(context, heart(435, 700, 60), { height: 0.55, dark: 0.55 });
}

/** A plant hanging from the ceiling on the right, its leaves trailing down. */
function plant(context: CanvasRenderingContext2D) {
  piece(context, box(1636, 0, 10, 240, 5), { height: 0.5, dark: 0.3, bevel: 3 });
  const leaves: [number, number, number][] = [
    [1560, 340, 0.6],
    [1720, 340, -0.6],
    [1585, 410, 0.9],
    [1700, 420, -0.9],
    [1625, 470, 0.2],
    [1560, 480, 1.1],
  ];
  for (const [x, y, turn] of leaves) piece(context, oval(x, y, 30, 62, turn), { height: 0.7, dark: 0.22 });
  piece(context, box(1570, 230, 142, 112, 44), { height: 1, dark: 0.32 });
  stamp(context, box(1590, 262, 102, 16, 8), "light", 0.6);
}

/** A round clock on the right: a nod to the call's own clock. */
function clock(context: CanvasRenderingContext2D) {
  const [x, y] = [1500, 640];
  piece(context, oval(x, y, 92, 92), { height: 0.35, light: 0.75, bevel: 4 });
  piece(context, ring(x, y, 104, 86), { height: 0.95, light: 0.25 });
  piece(context, box(x - 6, y - 62, 12, 68, 6), { height: 0.6, dark: 0.6, bevel: 3 });
  piece(context, box(x - 4, y - 4, 50, 10, 5), { height: 0.6, dark: 0.6, bevel: 3 });
}

/** Bunting across the top, flags alternating light and dark. */
function bunting(context: CanvasRenderingContext2D) {
  for (let i = 0; i < 14; i++) {
    const x = 290 + i * 112;
    const sag = 40 * Math.sin((i / 13) * Math.PI);
    const flag = new Path2D();
    flag.moveTo(x - 40, 100 + sag);
    flag.lineTo(x + 40, 100 + sag);
    flag.lineTo(x, 170 + sag);
    flag.closePath();
    piece(context, flag, i % 2 === 0 ? { height: 0.6, light: 0.6 } : { height: 0.6, dark: 0.3 });
  }
}

/** Only Pip can be called today, so only Pip has a corner; the others get theirs when they can be called. */
const scenes: Partial<Record<CastId, ((context: CanvasRenderingContext2D) => void)[]>> = {
  pip: [bunting, roundWindow, shelf, frame, plant, clock],
};

/** Draws a scene word ("scene:pip") into a canvas the renderer turns into a texture. */
export function drawScene(word: string): HTMLCanvasElement | undefined {
  const id = castIdSchema.safeParse(word.slice(PREFIX.length));
  const parts = id.success ? scenes[id.data] : undefined;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!parts || !context) return undefined;
  context.fillStyle = "#000";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.globalCompositeOperation = "lighten";
  for (const draw of parts) draw(context);
  return canvas;
}
