import { logger } from "@/lib/logger";
import { MAX_PARTS, type CharacterLook, type JellyPart } from "../look";
import type { Pose } from "../pose";
import { fragmentShader, vertexShader } from "./shader";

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

/** Uploads everything that belongs to the character, not the frame: parts, colours, face layout. */
function uploadLook(
  gl: WebGL2RenderingContext,
  at: (name: string) => WebGLUniformLocation | null,
  look: CharacterLook,
) {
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
  // Generous: the hop, squash and wobble all reach outside the resting shape.
  gl.uniform4f(at("uBound"), 0, (top + bottom) / 2, 0, (top - bottom) / 2 + 0.45);
  gl.uniform1f(at("uFloor"), look.floorY);

  const { colors, face } = look;
  for (const [name, hex] of Object.entries({
    uLight: colors.light,
    uBase: colors.base,
    uDeep: colors.deep,
    uInk: colors.ink,
    uBlush: colors.blush,
    uMouth: colors.mouth,
  })) {
    gl.uniform3f(at(name), ...hexToRgb(hex));
  }
  gl.uniform4f(at("uFace"), face.eyeSpacing, face.eyeY, face.eyeWidth, face.eyeHeight);
  gl.uniform2f(at("uMouthAt"), face.mouthY, face.mouthWidth);
}

/** Returns undefined when WebGL2 or the shader is unavailable; the caller keeps showing the poster. */
export function createJellyRenderer(
  canvas: HTMLCanvasElement,
  look: CharacterLook,
): JellyRenderer | undefined {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return undefined;
  const program = link(gl);
  if (!program) return undefined;

  const locations = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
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
  uploadLook(gl, at, look);

  return {
    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(at("uResolution"), width, height);
    },
    draw(pose) {
      gl.uniform4f(at("uSquash"), pose.squashX, pose.squashY, pose.tilt, pose.lean);
      gl.uniform4f(at("uMotion"), pose.bounce, pose.wobbleAmount, pose.wobblePhase, 0);
      gl.uniform4f(at("uDent"), pose.dentX, pose.dentY, pose.dentRadius, pose.dentDepth);
      gl.uniform4f(at("uEyes"), pose.eyeOpen, pose.lookX, pose.lookY, pose.happy);
      gl.uniform4f(at("uExpression"), pose.mouthOpen, pose.smile, pose.blush, 0);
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
