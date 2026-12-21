import { logger } from "@/lib/logger";
import { MAX_PARTS, type CharacterLook, type JellyPart } from "../look";
import type { Pose } from "../pose";
import type { PropFrame } from "../stage/furniture";
import {
  BODY_STRIDE,
  MAX_BODIES,
  MAX_BUBBLES,
  MAX_DROPS,
  MAX_LOOKS,
  MAX_PROPS,
  PROP_STRIDE,
  CAMERA_Z,
  fragmentShader,
  vertexShader,
  VIEW_HALF,
} from "./shader";

type Vec3 = readonly [number, number, number];

/** One body this frame: where and how big, which character it is (or is turning into), and its pose. */
export type BodyFrame = {
  at: Vec3;
  size: number;
  /** Indexes into the renderer's looks: the character it was, the one it becomes, and how far between (0–1). */
  from: number;
  to: number;
  morph: number;
  pose: Pose;
  /** How far its colours fade to a cool grey (0–1): a locked friend waiting in the character select. */
  grey?: number;
};

/**
 * A podium under a character in the select: the top centre (x, top, z) and radius, where its bottom is, how lit it
 * is (the pick's: a bright rim and a beam of light from above) and how much it shows.
 */
export type PodiumFrame = {
  x: number;
  top: number;
  z: number;
  radius: number;
  bottom: number;
  lit: number;
  shown: number;
};

/** At most one podium per body. */
const MAX_PODIUMS = 4;

export type WordPlace = { x: number; y: number; halfWidth: number };

/** The landing's wall: the colour on it, the colour flooding over it, and the giant word on each. */
export type WallFrame = {
  from: string;
  to: string;
  flood: { x: number; y: number; radius: number };
  words: { from: string; to: string };
  /** Where each word sits on the wall, and half its width (its height follows the texture's shape). */
  wordAt: { from: WordPlace; to: WordPlace };
  /**
   * Where the page's text sits, as [left, bottom, right, top] at the bodies' plane: the word fades there so it never
   * runs behind a line you are reading. At most MAX_QUIET; the rest are ignored.
   */
  quiet: readonly (readonly [number, number, number, number])[];
  /** The character select's podiums, one under each character (none outside a select). */
  podiums: readonly PodiumFrame[];
};

const MAX_QUIET = 4;

export type SceneFrame = {
  bodies: readonly BodyFrame[];
  /** How far apart bodies start to melt into each other. */
  goo: number;
  /** Loose drops floating about: world centre and radius. */
  drops: readonly (readonly [number, number, number, number])[];
  /** Jelly furniture in the room (a call): faceless jelly shapes, at most MAX_PROPS. */
  props: readonly PropFrame[];
  wall?: WallFrame;
  time: number;
};

/** Draws a jelly scene. One implementation today (WebGL2 SDF); the interface lets another replace it (ADR 0007). */
export interface JellyRenderer {
  /** Size of the drawing buffer in device pixels. */
  resize(width: number, height: number): void;
  /** Half the view height at the bodies' plane (world units), and how far the camera sits from it. */
  setLens(halfHeight: number, camera: number): void;
  /** Draws the frame; false while the shader is still compiling (or failed), so nothing was drawn. */
  draw(frame: SceneFrame): boolean;
  /** The shader failed to compile or link: this renderer will never draw. */
  failed(): boolean;
  dispose(): void;
}

/** Chrome's and Firefox's software rasterisers, as WebGL names them. */
const SOFTWARE_GL = /swiftshader|llvmpipe|software/i;

function isSoftware(gl: WebGL2RenderingContext): boolean {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  return typeof name === "string" && SOFTWARE_GL.test(name);
}

const SHAPE_CODE: Record<JellyPart["shape"], number> = { sphere: 0, roundCone: 1, roundBox: 2 };
/** The word texture is four times as wide as it is tall. */
const WORD_ASPECT = 4;

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRgb = (a: string, b: string, t: number) => {
  const [x, y] = [hexToRgb(a), hexToRgb(b)];
  return [mix(x[0], y[0], t), mix(x[1], y[1], t), mix(x[2], y[2], t)] as const;
};

/** A colour faded towards a slightly cool grey of the same lightness. */
const greyed = (rgb: readonly number[], amount: number): number[] => {
  const [r = 0, g = 0, b = 0] = rgb;
  const light = 0.3 * r + 0.59 * g + 0.11 * b;
  const grey = [light * 0.96 + 0.03, light * 0.98 + 0.03, light + 0.06];
  return rgb.map((channel, i) => mix(channel, Math.min(1, grey[i] ?? light), amount));
};

function partSize(part: JellyPart): [number, number, number, number] {
  if (part.shape === "sphere") return [part.radius, 0, 0, 0];
  if (part.shape === "roundCone") return [part.bottomRadius, part.topRadius, part.height, 0];
  return [...part.halfSize, part.rounding];
}

type Linking = { program: WebGLProgram; shaders: readonly WebGLShader[] };

/**
 * Starts compiling and linking without asking how it went: asking waits for the compile, which froze the page for
 * about 9 s on software GL. `linked` asks once `KHR_parallel_shader_compile` says it is done.
 */
function startLink(gl: WebGL2RenderingContext, wall: boolean): Linking {
  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, vertexShader],
    [gl.FRAGMENT_SHADER, fragmentShader(wall)],
  ] as const;
  const compiled = shaders.flatMap(([type, source]) => {
    const shader = gl.createShader(type);
    if (!shader) return [];
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return [shader];
  });
  gl.linkProgram(program);
  return { program, shaders: compiled };
}

/**
 * Waits for a link without blocking: `ready` asks `KHR_parallel_shader_compile` whether it is done, and only then
 * checks it and runs `onLinked`. Without the extension there is no asking, so the first `ready` waits, as before.
 */
function waitForLink(gl: WebGL2RenderingContext, linking: Linking, onLinked: () => void) {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  let state: "linking" | "ready" | "failed" = "linking";
  const ready = (): boolean => {
    if (state !== "linking") return state === "ready";
    const pending =
      parallel && gl.getProgramParameter(linking.program, parallel.COMPLETION_STATUS_KHR) !== true;
    if (pending) return false;
    state = linked(gl, linking) ? "ready" : "failed";
    if (state === "ready") onLinked();
    return state === "ready";
  };
  return { ready, done: () => state === "ready", failed: () => state === "failed" };
}

/** Whether the link worked, logging why not. Blocks until the compile is done, so call it once it is. */
function linked(gl: WebGL2RenderingContext, { program, shaders }: Linking): boolean {
  if (gl.getProgramParameter(program, gl.LINK_STATUS) === true) return true;
  const detail = [gl.getProgramInfoLog(program), ...shaders.map((shader) => gl.getShaderInfoLog(shader))]
    .filter(Boolean)
    .join("\n");
  logger.error("jelly_shader_link_failed", { detail });
  return false;
}

type Uniform = (name: string) => WebGLUniformLocation | null;

/** Every character's parts and bubbles, uploaded once; bodies pick theirs by index. */
function uploadLooks(gl: WebGL2RenderingContext, at: Uniform, looks: readonly CharacterLook[]) {
  const counts = new Int32Array(MAX_LOOKS);
  const shapes = new Int32Array(MAX_LOOKS * MAX_PARTS);
  const positions = new Float32Array(MAX_LOOKS * MAX_PARTS * 4);
  const sizes = new Float32Array(MAX_LOOKS * MAX_PARTS * 4);
  const bubbles = new Float32Array(MAX_LOOKS * MAX_BUBBLES * 4);
  looks.slice(0, MAX_LOOKS).forEach((look, l) => {
    const parts = look.parts.slice(0, MAX_PARTS);
    counts[l] = parts.length;
    parts.forEach((part, i) => {
      const slot = l * MAX_PARTS + i;
      shapes[slot] = SHAPE_CODE[part.shape];
      positions.set([...part.at, part.blend], slot * 4);
      sizes.set(partSize(part), slot * 4);
    });
    bubbles.set(bubblesInside(look), l * MAX_BUBBLES * 4);
  });
  gl.uniform1iv(at("uPartCount"), counts);
  gl.uniform1iv(at("uPartShape"), shapes);
  gl.uniform4fv(at("uPartAt"), positions);
  gl.uniform4fv(at("uPartSize"), sizes);
  gl.uniform4fv(at("uBubbles"), bubbles);
}

/** A few tiny air bubbles inside the jelly, always in the same places for a character (seeded, not random). */
function bubblesInside(look: CharacterLook): Float32Array {
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const { x, y, radiusX, radiusY } = look.hitArea;
  const bubbles = new Float32Array(MAX_BUBBLES * 4);
  for (let i = 0; i < MAX_BUBBLES; i++) {
    // Low and towards the back, so they read as bubbles caught in the jelly, never as marks on the face.
    const at = [
      x + (next() - 0.5) * radiusX * 0.9,
      y - radiusY * 0.75 + next() * radiusY * 0.45,
      -0.1 - next() * 0.3,
    ];
    bubbles.set([...at, 0.018 + next() * 0.03], i * 4);
  }
  return bubbles;
}

type Matrix = readonly [number, number, number, number, number, number, number, number, number];
const multiply = (a: Matrix, b: Matrix): Matrix => {
  const at = (row: number, col: number) =>
    (a[row * 3] ?? 0) * (b[col] ?? 0) +
    (a[row * 3 + 1] ?? 0) * (b[3 + col] ?? 0) +
    (a[row * 3 + 2] ?? 0) * (b[6 + col] ?? 0);
  return [at(0, 0), at(0, 1), at(0, 2), at(1, 0), at(1, 1), at(1, 2), at(2, 0), at(2, 1), at(2, 2)];
};

/**
 * World to body rotation (row-major): the inverse of turning (yaw), then leaning, then tilting. Computed once per
 * frame here rather than in every pixel.
 */
export function toBodyMatrix(tilt: number, lean: number, yaw: number): Matrix {
  const [ct, st, cl, sl, cy, sy] = [
    Math.cos(tilt),
    Math.sin(tilt),
    Math.cos(lean),
    Math.sin(lean),
    Math.cos(yaw),
    Math.sin(yaw),
  ];
  const unTilt: Matrix = [ct, st, 0, -st, ct, 0, 0, 0, 1];
  const unLean: Matrix = [1, 0, 0, 0, cl, sl, 0, -sl, cl];
  const unTurn: Matrix = [cy, 0, -sy, 0, 1, 0, sy, 0, cy];
  return multiply(multiply(unTilt, unLean), unTurn);
}

/** How milky a body is unless its look says otherwise: solid enough not to be a tinted window onto its own wall. */
const CLEAR_MILK = 0.3;

/**
 * What a body looks like part way from one character to another: face, colours, ears (a character without them
 * grows or melts them away), middle, floor, density and milk, all blended. Exported for tests.
 */
export function blendLooks(a: CharacterLook, b: CharacterLook, t: number) {
  const face = (key: keyof CharacterLook["face"]) => mix(a.face[key], b.face[key], t);
  const earsOf = (look: CharacterLook, other: CharacterLook) =>
    look.ears ??
    (other.ears ? { ...other.ears, length: 0 } : { root: [0, 0] as const, length: 0, radius: 0 });
  const [earsA, earsB] = [earsOf(a, b), earsOf(b, a)];
  return {
    face: [face("eyeSpacing"), face("eyeY"), face("eyeWidth"), face("eyeHeight")] as const,
    faceExtra: [face("eyeDepth"), face("mouthY"), face("mouthWidth")] as const,
    ears: [
      mix(earsA.root[0], earsB.root[0], t),
      mix(earsA.root[1], earsB.root[1], t),
      mix(earsA.length, earsB.length, t),
      mix(earsA.radius, earsB.radius, t),
    ] as const,
    middle: [mix(a.hitArea.x, b.hitArea.x, t), mix(a.hitArea.y, b.hitArea.y, t)] as const,
    floorY: mix(a.floorY, b.floorY, t),
    density: mix(a.density, b.density, t),
    milk: mix(a.milk ?? CLEAR_MILK, b.milk ?? CLEAR_MILK, t),
    colors: {
      base: mixRgb(a.colors.base, b.colors.base, t),
      ink: mixRgb(a.colors.ink, b.colors.ink, t),
      blush: mixRgb(a.colors.blush, b.colors.blush, t),
      mouth: mixRgb(a.colors.mouth, b.colors.mouth, t),
    },
  };
}

/** Writes one body's block of vec4s (the layout is listed at the top of the shader). */
function packBody(out: Float32Array, index: number, body: BodyFrame, looks: readonly CharacterLook[]) {
  const [a, b] = [looks[body.from], looks[body.to]];
  if (!a || !b) return;
  const look = blendLooks(a, b, body.morph);
  const { pose } = body;
  const turn = toBodyMatrix(pose.tilt, pose.lean, pose.yaw);
  const { inverse, bend, depth, tight } = pose.deform;
  const shiftY = Math.max(0, pose.shiftY) + Math.min(0, pose.shiftY) * 0.3;
  const rows: readonly (readonly number[])[] = [
    [...body.at, body.size],
    [turn[0], turn[1], turn[2], body.from],
    [turn[3], turn[4], turn[5], body.to],
    [turn[6], turn[7], turn[8], body.morph],
    [pose.squashX, pose.squashY, pose.bounce, look.floorY],
    [pose.shiftX, shiftY, pose.wobbleAmount, pose.wobblePhase],
    [pose.dentX, pose.dentY, pose.dentRadius, pose.dentDepth],
    [pose.grabX, pose.grabY, pose.pullX, pose.pullY],
    inverse,
    [bend[0], bend[1], bend[2], depth],
    [bend[3], bend[4], bend[5], tight],
    [pose.rippleX, pose.rippleY, pose.rippleAge, pose.rippleAmount],
    [pose.dropletX, pose.dropletY, pose.dropletZ, pose.dropletRadius],
    [pose.eyeOpen, pose.lookX, pose.lookY, pose.happy],
    [pose.mouthOpen, pose.smile, pose.blush, look.density],
    [pose.browRaise, pose.browSlant, pose.browSly, look.middle[0]],
    [pose.earLeft, pose.earRight, pose.earTipLeft, pose.earTipRight],
    look.ears,
    look.face,
    [...look.faceExtra, look.middle[1]],
    [...greyed(look.colors.base, body.grey ?? 0), look.milk],
    [...look.colors.ink, 0],
    [...greyed(look.colors.blush, body.grey ?? 0), 0],
    [...look.colors.mouth, pose.mouthShape],
  ];
  rows.forEach((row, k) => out.set(row, (index * BODY_STRIDE + k) * 4));
}

/** This frame's bodies, loose drops and furniture into their uniforms (each capped at the shader's limit). */
function uploadShapes(
  gl: WebGL2RenderingContext,
  at: Uniform,
  frame: SceneFrame,
  out: { bodies: Float32Array; drops: Float32Array; props: Float32Array; looks: readonly CharacterLook[] },
) {
  const shown = frame.bodies.slice(0, MAX_BODIES);
  shown.forEach((body, i) => packBody(out.bodies, i, body, out.looks));
  gl.uniform4fv(at("uBody"), out.bodies);
  gl.uniform1i(at("uBodyCount"), shown.length);
  gl.uniform1f(at("uGoo"), frame.goo);
  const loose = frame.drops.slice(0, MAX_DROPS);
  loose.forEach((drop, i) => out.drops.set(drop, i * 4));
  gl.uniform4fv(at("uDrops"), out.drops);
  gl.uniform1i(at("uDropCount"), loose.length);
  const furniture = frame.props.slice(0, MAX_PROPS);
  furniture.forEach((prop, i) => packProp(out.props, i, prop));
  gl.uniform4fv(at("uProp"), out.props);
  gl.uniform1i(at("uPropCount"), furniture.length);
}

/** One furniture shape into the uniform array (layout in shader.ts, next to uProp). */
function packProp(out: Float32Array, index: number, prop: PropFrame): void {
  const rows = [
    [...prop.at, prop.shape],
    prop.size,
    [...hexToRgb(prop.colour), prop.piece],
    [prop.density, prop.glow, prop.blend, 0],
  ];
  rows.forEach((row, k) => out.set(row, (index * PROP_STRIDE + k) * 4));
}

/** The giant words on the landing's wall, drawn once each in the display face and kept as textures. */
function createWords(gl: WebGL2RenderingContext) {
  const cache = new Map<string, WebGLTexture>();
  const family =
    getComputedStyle(document.documentElement).getPropertyValue("--font-fredoka").trim() || "sans-serif";
  const draw = (word: string, texture: WebGLTexture) => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 2048 / WORD_ASPECT;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.font = `700 400px ${family}`;
    const fit = Math.min(1, (canvas.width * 0.96) / Math.max(context.measureText(word).width, 1));
    context.font = `700 ${Math.round(400 * fit)}px ${family}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#fff";
    context.fillText(word, canvas.width / 2, canvas.height * 0.54);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  // The display face may still be loading: draw the words again once it is in.
  void document.fonts.ready.then(() => cache.forEach((texture, word) => draw(word, texture)));
  return {
    texture(word: string): WebGLTexture {
      const known = cache.get(word);
      if (known) return known;
      const texture = gl.createTexture();
      draw(word, texture);
      cache.set(word, texture);
      return texture;
    },
    dispose: () => cache.forEach((texture) => gl.deleteTexture(texture)),
  };
}

function uploadWall(
  gl: WebGL2RenderingContext,
  at: Uniform,
  wall: WallFrame,
  words: ReturnType<typeof createWords>,
) {
  gl.uniform3f(at("uWallFrom"), ...hexToRgb(wall.from));
  gl.uniform3f(at("uWallTo"), ...hexToRgb(wall.to));
  gl.uniform3f(at("uBackdrop"), ...hexToRgb(wall.to));
  gl.uniform4f(at("uFlood"), wall.flood.x, wall.flood.y, wall.flood.radius, 0);
  const { from, to } = wall.wordAt;
  gl.uniform4f(at("uWordFromRect"), from.x, from.y, from.halfWidth, from.halfWidth / WORD_ASPECT);
  gl.uniform4f(at("uWordToRect"), to.x, to.y, to.halfWidth, to.halfWidth / WORD_ASPECT);
  const quiet = wall.quiet.slice(0, MAX_QUIET);
  gl.uniform1i(at("uQuietCount"), quiet.length);
  if (quiet.length > 0) gl.uniform4fv(at("uQuiet"), quiet.flat());
  const podiums = wall.podiums.slice(0, MAX_PODIUMS);
  gl.uniform1i(at("uPodiumCount"), podiums.length);
  if (podiums.length > 0) {
    gl.uniform4fv(
      at("uPodium"),
      podiums.flatMap((p) => [p.x, p.top, p.z, p.radius]),
    );
    gl.uniform4fv(
      at("uPodiumLook"),
      podiums.flatMap((p) => [p.bottom, p.lit, p.shown, 0]),
    );
  }
  [wall.words.from, wall.words.to].forEach((word, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, words.texture(word));
  });
}

/**
 * Returns undefined when WebGL2 or the shader is unavailable; the caller keeps showing the poster. `looks` are the
 * characters bodies can be (by index). `backdrop` is the page colour behind a transparent canvas (hex), seen in the
 * jelly; with `wall`, the scene draws its own wall instead and the canvas is opaque.
 */
export function createJellyRenderer(
  canvas: HTMLCanvasElement,
  looks: readonly CharacterLook[],
  options: {
    backdrop: string;
    wall?: boolean;
    /**
     * No renderer when WebGL is drawn on the CPU (no GPU, or a blocklisted one). A small jelly still runs there; a
     * full-screen one takes seconds a frame, and compiling its shader alone stalls the page. Checked before compiling.
     */
    gpuOnly?: boolean;
  },
): JellyRenderer | undefined {
  const gl = canvas.getContext("webgl2", {
    alpha: !options.wall,
    premultipliedAlpha: true,
    antialias: false,
  });
  if (!gl || (options.gpuOnly && isSoftware(gl))) return undefined;
  const linking = startLink(gl, options.wall === true);
  const { program } = linking;
  // Kept until the program is ready to take them.
  let lens: readonly [number, number] = [VIEW_HALF, CAMERA_Z];
  let resolution: readonly [number, number] = [canvas.width, canvas.height];

  const locations = new Map<string, WebGLUniformLocation | null>();
  const at: Uniform = (name) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  };

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  // One triangle that covers the whole canvas.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const words = createWords(gl);

  /** Once the program is linked: everything that needs it, uploaded once. */
  const setUp = () => {
    gl.useProgram(program);
    uploadLooks(gl, at, looks);
    gl.uniform3f(at("uBackdrop"), ...hexToRgb(options.backdrop));
    gl.uniform1i(at("uWordFrom"), 0);
    gl.uniform1i(at("uWordTo"), 1);
    gl.uniform2f(at("uLens"), ...lens);
    gl.uniform2f(at("uResolution"), ...resolution);
  };
  const gate = waitForLink(gl, linking, setUp);
  // Reused every frame, so drawing allocates nothing.
  const bodies = new Float32Array(MAX_BODIES * BODY_STRIDE * 4);
  const drops = new Float32Array(MAX_DROPS * 4);
  const props = new Float32Array(MAX_PROPS * PROP_STRIDE * 4);

  return {
    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      resolution = [width, height];
      if (gate.done()) gl.uniform2f(at("uResolution"), width, height);
    },
    setLens(halfHeight, camera) {
      lens = [halfHeight, camera];
      if (gate.done()) gl.uniform2f(at("uLens"), halfHeight, camera);
    },
    failed: gate.failed,
    draw(frame) {
      if (!gate.ready()) return false;
      uploadShapes(gl, at, frame, { bodies, drops, props, looks });
      gl.uniform1f(at("uTime"), frame.time);
      if (frame.wall) uploadWall(gl, at, frame.wall, words);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
    dispose() {
      words.dispose();
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
