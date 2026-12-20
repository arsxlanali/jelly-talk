import { logger } from "@/lib/logger";
import { MAX_PARTS, type CharacterLook, type JellyPart } from "../look";
import type { Pose } from "../pose";
import { MAX_BUBBLES, fragmentShader, vertexShader } from "./shader";

/** Draws a character. One implementation today (WebGL2 SDF); the interface lets another replace it (ADR 0007). */
export interface JellyRenderer {
  /** Size of the drawing buffer in device pixels. */
  resize(width: number, height: number): void;
  draw(pose: Pose): void;
  dispose(): void;
}

const SHAPE_CODE: Record<JellyPart["shape"], number> = { sphere: 0, roundCone: 1, roundBox: 2 };

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

/** Each part's size uniform, and a rough bounding sphere (centre y, radius) for skipping empty pixels. */
function partGeometry(part: JellyPart): {
  size: [number, number, number, number];
  centreY: number;
  reach: number;
} {
  const [, y] = part.at;
  if (part.shape === "sphere") return { size: [part.radius, 0, 0, 0], centreY: y, reach: part.radius };
  if (part.shape === "roundCone") {
    const half = part.height / 2;
    const reach = half + Math.max(part.bottomRadius, part.topRadius);
    return { size: [part.bottomRadius, part.topRadius, part.height, 0], centreY: y + half, reach };
  }
  return { size: [...part.halfSize, part.rounding], centreY: y, reach: Math.hypot(...part.halfSize) };
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | undefined {
  const shader = gl.createShader(type);
  if (!shader) return undefined;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS) === true) return shader;
  logger.error("jelly_shader_compile_failed", { detail: gl.getShaderInfoLog(shader) ?? "" });
  return undefined;
}

function link(gl: WebGL2RenderingContext): WebGLProgram | undefined {
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexShader);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentShader);
  const program = gl.createProgram();
  if (!vertex || !fragment) return undefined;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS) === true) return program;
  logger.error("jelly_shader_link_failed", { detail: gl.getProgramInfoLog(program) ?? "" });
  return undefined;
}

type Uniform = (name: string) => WebGLUniformLocation | null;

/** The body's shape: parts and a bounding sphere that skips pixels the body cannot reach. */
function uploadShape(gl: WebGL2RenderingContext, at: Uniform, look: CharacterLook) {
  const parts = look.parts.slice(0, MAX_PARTS);
  const shapes = new Int32Array(MAX_PARTS);
  const positions = new Float32Array(MAX_PARTS * 4);
  const sizes = new Float32Array(MAX_PARTS * 4);
  let top = -Infinity;
  let bottom = Infinity;
  parts.forEach((part, i) => {
    const { size, centreY, reach } = partGeometry(part);
    shapes[i] = SHAPE_CODE[part.shape];
    positions.set([...part.at, part.blend], i * 4);
    sizes.set(size, i * 4);
    top = Math.max(top, centreY + reach);
    bottom = Math.min(bottom, centreY - reach);
  });
  gl.uniform1i(at("uPartCount"), parts.length);
  gl.uniform1iv(at("uPartShape"), shapes);
  gl.uniform4fv(at("uPartAt"), positions);
  gl.uniform4fv(at("uPartSize"), sizes);
  // Generous: hops, squash, stretching and a torn-off piece all reach outside the resting shape.
  gl.uniform4f(at("uBound"), 0, (top + bottom) / 2, 0, (top - bottom) / 2 + 0.75);
  gl.uniform1f(at("uFloor"), look.floorY);
  gl.uniform2f(at("uCentre"), look.hitArea.x, look.hitArea.y);
  gl.uniform4fv(at("uBubbles"), bubblesInside(look));
  const ears = look.ears;
  gl.uniform4f(at("uEarShape"), ears?.root[0] ?? 0, ears?.root[1] ?? 0, ears?.length ?? 0, ears?.radius ?? 0);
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

/** Colours, how deep the jelly is, the face layout, and the page colour seen through it. */
function uploadAppearance(gl: WebGL2RenderingContext, at: Uniform, look: CharacterLook, backdrop: string) {
  const { colors, face } = look;
  const colours = {
    uBase: colors.base,
    uInk: colors.ink,
    uBlush: colors.blush,
    uMouth: colors.mouth,
    uBackdrop: backdrop,
  };
  for (const [name, hex] of Object.entries(colours)) gl.uniform3f(at(name), ...hexToRgb(hex));
  gl.uniform1f(at("uDensity"), look.density);
  gl.uniform4f(at("uFace"), face.eyeSpacing, face.eyeY, face.eyeWidth, face.eyeHeight);
  gl.uniform3f(at("uFaceExtra"), face.eyeDepth, face.mouthY, face.mouthWidth);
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

/**
 * Returns undefined when WebGL2 or the shader is unavailable; the caller keeps showing the poster. `backdrop` is the
 * page colour behind the canvas (hex), seen through the jelly.
 */
export function createJellyRenderer(
  canvas: HTMLCanvasElement,
  look: CharacterLook,
  backdrop: string,
): JellyRenderer | undefined {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return undefined;
  const program = link(gl);
  if (!program) return undefined;

  const locations = new Map<string, WebGLUniformLocation | null>();
  const at: Uniform = (name) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  };

  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  // One triangle that covers the whole canvas.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  uploadShape(gl, at, look);
  uploadAppearance(gl, at, look, backdrop);

  return {
    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(at("uResolution"), width, height);
    },
    draw(pose) {
      gl.uniformMatrix3fv(at("uToBody"), true, toBodyMatrix(pose.tilt, pose.lean, pose.yaw));
      gl.uniform2f(at("uShift"), pose.shiftX, Math.max(0, pose.shiftY) + Math.min(0, pose.shiftY) * 0.3);
      gl.uniform4f(at("uSquash"), pose.squashX, pose.squashY, pose.bounce, 0);
      gl.uniform4f(at("uMotion"), pose.wobbleAmount, pose.wobblePhase, 0, 0);
      gl.uniform4f(at("uDent"), pose.dentX, pose.dentY, pose.dentRadius, pose.dentDepth);
      gl.uniform4f(at("uPull"), pose.grabX, pose.grabY, pose.pullX, pose.pullY);
      gl.uniform4f(at("uDroplet"), pose.dropletX, pose.dropletY, pose.dropletZ, pose.dropletRadius);
      gl.uniform4f(at("uEyes"), pose.eyeOpen, pose.lookX, pose.lookY, pose.happy);
      gl.uniform4f(at("uExpression"), pose.mouthOpen, pose.smile, pose.blush, 0);
      gl.uniform3f(at("uBrow"), pose.browRaise, pose.browSlant, pose.browSly);
      gl.uniform4f(at("uEars"), pose.earLeft, pose.earRight, pose.earTipLeft, pose.earTipRight);
      const { inverse, bend, depth, tight } = pose.deform;
      gl.uniform4f(at("uDeform"), ...inverse);
      gl.uniform3f(at("uBendX"), bend[0], bend[1], bend[2]);
      gl.uniform3f(at("uBendY"), bend[3], bend[4], bend[5]);
      gl.uniform2f(at("uDeformScale"), depth, tight);
      gl.uniform4f(at("uRipple"), pose.rippleX, pose.rippleY, pose.rippleAge, pose.rippleAmount);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
