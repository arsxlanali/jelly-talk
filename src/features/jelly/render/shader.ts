import { MAX_PARTS } from "../look";

/**
 * The jelly scene: a ray-marched signed distance field (ADR 0007). One full-screen triangle; every pixel marches a
 * ray into a scene of up to four jelly bodies, which melt into each other where they meet (goo), and loose drops.
 * Where a ray meets jelly it is refracted through it, coloured by how much jelly it crossed (Beer–Lambert
 * absorption), and mixed by angle (Fresnel) with a reflection of a small studio. Behind the jelly is either nothing
 * (the talk page: a transparent canvas over the page) or a wall (the landing: a colour that floods in, and a giant
 * word that the jelly bends). Distance functions follow Inigo Quilez's published formulas
 * (iquilezles.org/articles/distfunctions).
 *
 * Every body is a block of vec4s in `uBody` (packed by renderer.ts, in the order listed in the shader), so the same
 * code draws one character on the talk page and the whole cast on the landing.
 */

/**
 * How far the talk page's canvas reaches past the character's box on each side, as a share of the box. Stretches,
 * flung ears and torn-off pieces leave the box, and a canvas the size of the box cut them off at its edge.
 */
export const STAGE_BLEED = 0.25;
/** Half the view height at the body's plane on the talk page: 1.2 fills the box, widened to cover the bleed. */
export const VIEW_HALF = 1.2 * (1 + 2 * STAGE_BLEED);
/** Camera distance on the talk page. */
export const CAMERA_Z = 4;
export const MAX_BODIES = 4;
/** Characters whose shapes the scene knows at once (bodies pick theirs by index, and can morph between two). */
export const MAX_LOOKS = 4;
export const MAX_BUBBLES = 5;
export const MAX_DROPS = 6;
/** Jelly furniture shapes in a room, and vec4s per shape in uProp. */
export const MAX_PROPS = 12;
export const PROP_STRIDE = 4;
/** vec4s per body in uBody. */
export const BODY_STRIDE = 24;
/** How far the wall sits behind the bodies. */
export const WALL_Z = 3;
/**
 * The character select's floor rises towards the back by this much per unit of depth, as if seen from a little
 * above, so the friend at the back of the ring peeks over the pick's head instead of hiding behind it.
 */
export const RING_TILT = 0.58;

export const vertexShader = `#version 300 es
layout(location = 0) in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

/**
 * The fragment shader, in two builds: with the landing's wall (WALL 1) or the talk page's transparent studio (WALL 0).
 * A compile-time switch, not a uniform, so the talk page never compiles the wall: its word and fade loops are
 * inlined at every call site, and compiling them cost seconds on software GL.
 */
export const fragmentShader = (wall: boolean) => `#version 300 es
#define WALL ${wall ? 1 : 0}
${fragmentBody}`;

const fragmentBody = `precision highp float;
precision highp int;
out vec4 outColor;

#define STRIDE ${BODY_STRIDE}
#define B(i, k) uBody[(i) * STRIDE + (k)]
// Per body, in order:
//  0  centre in the world (xyz), size
//  1-3  rows of the turn (tilt, lean, yaw) to undo; .w: shape it was, shape it becomes, how far between
//  4  squash x, squash y, hop, floor height
//  5  slid x, y; wobble amount, phase
//  6  poke dent: x, y, radius, depth          7  drag: grab x, y, pull x, y
//  8  inverse of the body's stretch and shear (rows)
//  9  bend of x by x², y², xy; depth scale    10  bend of y by x², y², xy; how far distances may shrink
//  11 ripple: x, y, age, height               12 a piece pulled off: centre (body units), radius
//  13 eyes: open, look x, look y, happy       14 mouth open, smile, blush; jelly density
//  15 brows: raise, slant, sly; middle x      16 ears: left base, right base, left tip, right tip
//  17 ear shape: root x, y, length, radius    18 face: eye spacing, eye y, eye half-width, eye half-height
//  19 eye depth, mouth y, mouth half-width; middle y
//  20 jelly colour; .w how milky   21 ink   22 cheeks   23 inside of the mouth; .w the lips' shape (−1 round, +1 wide)

uniform vec2 uResolution;
uniform vec2 uLens;                    // half the view height at z = 0, camera distance
uniform int uBodyCount;
uniform vec4 uBody[${MAX_BODIES * BODY_STRIDE}];
uniform int uPartCount[${MAX_LOOKS}];
uniform int uPartShape[${MAX_LOOKS * MAX_PARTS}];    // 0 sphere, 1 round cone, 2 round box
uniform vec4 uPartAt[${MAX_LOOKS * MAX_PARTS}];      // centre (round cone: bottom sphere), w: blend radius
uniform vec4 uPartSize[${MAX_LOOKS * MAX_PARTS}];
uniform vec4 uBubbles[${MAX_LOOKS * MAX_BUBBLES}];   // per shape: body-space centre, radius
uniform float uGoo;                    // how far apart two bodies start to melt into each other
uniform int uDropCount;
uniform vec4 uDrops[${MAX_DROPS}];     // loose drops: world centre, radius
uniform int uPropCount;
// Jelly furniture, per shape: centre (round cone: bottom) and shape (0 sphere, 1 round cone, 2 round box); size;
// colour and piece (shapes of one piece melt together); density, glow, blend, -
uniform vec4 uProp[${MAX_PROPS * PROP_STRIDE}];
uniform vec3 uBackdrop;                // the colour around the jelly, seen in its reflections
uniform vec3 uWallFrom, uWallTo;       // the wall's colour, and the colour flooding in over it
uniform vec4 uFlood;                   // where the flood started (on the wall), how far it has spread, -
uniform sampler2D uWordFrom, uWordTo;  // the giant word on each colour (alpha)
uniform vec4 uWordFromRect, uWordToRect; // each word's centre on the wall, half width, half height
uniform vec4 uQuiet[4];                // the page's text boxes at the bodies' plane: left, bottom, right, top
uniform int uQuietCount;
uniform int uPodiumCount;
uniform vec4 uPodium[4];               // the select's podiums: top centre (x, y, z), radius
uniform vec4 uPodiumLook[4];           // bottom y, lit (0–1), shown (0–1), -
uniform float uTime;

const float IOR = 1.36;
// Body units the shape can reach from its centre, stretched and with its ears out: rays skip a body beyond it.
const float REACH = 2.4;

int gBody;          // the body nearest the last point measured
bool gDrop;         // and whether a loose drop was nearer still
int gProp;          // the furniture shape nearest, when furniture was nearer than any body (else -1)

float smin(float a, float b, float k) {
  if (k <= 0.0) return min(a, b);
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float sdRoundCone(vec3 p, float r1, float r2, float h) {
  float b = (r1 - r2) / h;
  float a = sqrt(1.0 - b * b);
  vec2 q = vec2(length(p.xz), p.y);
  float k = dot(q, vec2(-b, a));
  if (k < 0.0) return length(q) - r1;
  if (k > a * h) return length(q - vec2(0.0, h)) - r2;
  return dot(q, vec2(a, b)) - r1;
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float sdEllipsoid(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = max(length(p / (r * r)), 1e-5);
  return k0 * (k0 - 1.0) / k1;
}

float sdPart(int i, vec3 p) {
  vec3 q = p - uPartAt[i].xyz;
  vec4 s = uPartSize[i];
  if (uPartShape[i] == 0) return length(q) - s.x;
  if (uPartShape[i] == 1) return sdRoundCone(q, s.x, s.y, s.z);
  return sdRoundBox(q, s.xyz, s.w);
}

// One character's shape from its parts, blended in order.
float sdLook(int look, vec3 q) {
  int first = look * ${MAX_PARTS};
  float d = sdPart(first, q);
  for (int i = 1; i < ${MAX_PARTS}; i++) {
    if (i >= uPartCount[look]) break;
    d = smin(d, sdPart(first + i, q), uPartAt[first + i].w);
  }
  return d;
}

// A world point in body i's own space: undo its place and size, the hop, turn and squash about the floor, the whole
// body's stretch (anchored at its feet) and bend (about its middle), then the wobble, the poke dent and the pull of a
// drag. Shape and face both live here, so the face squashes, turns and stretches with the jelly.
vec3 toBody(int i, vec3 p) {
  vec4 place = B(i, 0), sq = B(i, 4), slide = B(i, 5);
  p = (p - place.xyz) / place.w;
  p.xy -= slide.xy;
  p.y -= sq.z + sq.w;
  p = vec3(dot(B(i, 1).xyz, p), dot(B(i, 2).xyz, p), dot(B(i, 3).xyz, p));
  p.xz /= sq.x;
  p.y /= sq.y;
  p.y += sq.w;
  vec2 middle = vec2(B(i, 15).w, B(i, 19).w);
  vec2 base = vec2(middle.x, sq.w);
  vec4 inv = B(i, 8);
  vec2 c = p.xy - base;
  p.xy = vec2(dot(inv.xy, c), dot(inv.zw, c)) + base;
  // Points far out bend as if they were at the rim, so the ear tips do not whip about.
  vec2 n = (p.xy - middle) / max(1.0, length(p.xy - middle) / 0.9);
  vec3 basis = vec3(n.x * n.x, n.y * n.y, n.x * n.y);
  p.xy -= vec2(dot(B(i, 9).xyz, basis), dot(B(i, 10).xyz, basis));
  p.z /= B(i, 9).w;
  p.x += sin(p.y * 5.0 + slide.w) * slide.z;
  p.z += cos(p.y * 4.0 + slide.w * 1.3) * slide.z * 0.6;
  vec4 dent = B(i, 6);
  vec2 fromDent = p.xy - dent.xy;
  p.z += dent.w * exp(-dot(fromDent, fromDent) / max(dent.z * dent.z, 1e-4)) * smoothstep(-0.1, 0.35, p.z);
  vec4 pull = B(i, 7);
  vec2 fromGrab = p.xy - pull.xy;
  p.xy -= pull.zw * exp(-dot(fromGrab, fromGrab) / 0.16) * 0.8;
  return p;
}

// One tapered segment from a point along a unit direction for a length, its radius going from r0 to r1.
float sdSegment(vec3 p, vec3 from, vec3 dir, float len, float r0, float r1) {
  vec3 rel = p - from;
  float h = clamp(dot(rel, dir) / len, 0.0, 1.0);
  return length(rel - dir * h * len) - mix(r0, r1, h);
}

// One floppy ear: a base half and a tip half, each at its own angle out from straight up, joined softly. Flattened
// front to back, so it reads as a soft leaf, not a tube; the distance is scaled back to stay safe to march.
float sdEar(vec3 q, vec4 shape, float side, float base, float tip) {
  const float FLAT = 1.8;
  vec3 p = q - vec3(side * shape.x, shape.y, 0.0);
  p.z *= FLAT;
  float piece = shape.z * 0.5, r = shape.w;
  vec3 d1 = vec3(side * sin(base), cos(base), 0.0);
  vec3 d2 = vec3(side * sin(tip), cos(tip), 0.0);
  // A leaf, not a horn: narrow at the root, widest at the bend, ending in a round lobe instead of a point.
  float lower = sdSegment(p, vec3(0.0), d1, piece, r * 0.6, r);
  float upper = sdSegment(p, d1 * piece, d2, piece, r, r * 0.9);
  return smin(lower, upper, 0.05) / FLAT;
}

// Body i's shape: one character's, or part way to another's while it changes, with its ears grown out of the head.
float sdShape(int i, vec3 q) {
  int from = int(B(i, 1).w + 0.5), to = int(B(i, 2).w + 0.5);
  float morph = B(i, 3).w;
  float d = sdLook(from, q);
  if (to != from && morph > 0.0) d = mix(d, sdLook(to, q), morph);
  vec4 ears = B(i, 17), pose = B(i, 16);
  if (ears.z <= 0.0) return d;
  // Blended in, not stuck on: the ears are the same jelly, grown out of the head.
  d = smin(d, sdEar(q, ears, -1.0, pose.x, pose.z), 0.1);
  return smin(d, sdEar(q, ears, 1.0, pose.y, pose.w), 0.1);
}

// Body i's jelly in world units (x), and its eyes (y). Squash and warps stretch space, so the distance is scaled
// down to keep the march from overstepping. A piece pulled off melts back in through the smooth minimum.
vec2 sdBody(int i, vec3 p) {
  vec3 q = toBody(i, p);
  vec4 place = B(i, 0), sq = B(i, 4);
  float shrink = min(min(sq.x, sq.y), 1.0) * B(i, 10).w * 0.75;
  float d = sdShape(i, q) * shrink;
  // A ring running out over the front from where it was touched, dying as it spreads.
  vec4 rip = B(i, 11);
  if (rip.w > 0.0) {
    float r = length(q.xy - rip.xy);
    d += rip.w * exp(-4.0 * rip.z - r * 1.3) * sin(15.0 * r - 19.0 * rip.z) * smoothstep(-0.1, 0.3, q.z);
  }
  d *= place.w;
  vec4 piece = B(i, 12);
  if (piece.w > 0.0) d = smin(d, length(p - place.xyz - piece.xyz * place.w) - piece.w * place.w, 0.22 * place.w);

  vec4 face = B(i, 18), extra = B(i, 19), eyes = B(i, 13), brow = B(i, 15);
  float open = max(eyes.x, 0.08);
  vec3 radius = vec3(face.z, face.w * open * (1.0 - 0.6 * eyes.w), face.z * 0.55);
  float e = 1e3;
  for (int k = 0; k < 2; k++) {
    float side = k == 0 ? -1.0 : 1.0;
    float y = face.y + eyes.z * 0.035 + face.w * 0.3 * eyes.w;
    vec3 rel = q - vec3(side * face.x + eyes.y * 0.05, y, extra.x);
    // The upper lid follows the brow: a frown lowers it into a glare, a worried brow droops its outer corner.
    float raise = brow.x + brow.z * side * 0.5;
    float lid = radius.y * (1.0 - clamp(-raise, 0.0, 1.0) * 0.85) - brow.y * side * rel.x * 0.9;
    e = min(e, max(sdEllipsoid(rel, radius), rel.y - lid));
  }
  return vec2(d, e * 0.75 * place.w);
}

// How far a world point is from body i's reach: a cheap bound that lets far bodies be skipped.
float bound(int i, vec3 p) {
  vec4 place = B(i, 0);
  return length(p - place.xyz) - REACH * place.w;
}

float sdProp(int k, vec3 p) {
  vec4 a = uProp[k * ${PROP_STRIDE}], s = uProp[k * ${PROP_STRIDE} + 1];
  vec3 q = p - a.xyz;
  if (a.w < 0.5) return length(q) - s.x;
  if (a.w < 1.5) return sdRoundCone(q, s.x, s.y, s.z);
  return sdRoundBox(q, s.xyz, s.w);
}

// All the furniture: the shapes of one piece melt together, the pieces stay apart (and apart from the characters).
float furniture(vec3 p, out int nearest) {
  float d = 1e3, piece = 1e3, closest = 1e3, current = -1.0;
  nearest = -1;
  for (int k = 0; k < ${MAX_PROPS}; k++) {
    if (k >= uPropCount) break;
    vec4 look = uProp[k * ${PROP_STRIDE} + 3];
    float group = uProp[k * ${PROP_STRIDE} + 2].w;
    float dk = sdProp(k, p);
    if (dk < closest) { closest = dk; nearest = k; }
    if (group != current) { d = min(d, piece); piece = dk; current = group; }
    else piece = smin(piece, dk, look.z);
  }
  return min(d, piece);
}

// All the jelly (x) and the nearest eyes (y), melted together; remembers the nearest body and whether a drop won.
vec2 scene(vec3 p) {
  float d = 1e3, eyes = 1e3, nearest = 1e3;
  gBody = 0;
  gDrop = false;
  for (int i = 0; i < ${MAX_BODIES}; i++) {
    if (i >= uBodyCount) break;
    // Beyond its reach a body cannot change the minimum (or melt into it), so skip the expensive part.
    if (bound(i, p) > min(d, eyes) + uGoo) continue;
    vec2 b = sdBody(i, p);
    if (b.x < nearest) { nearest = b.x; gBody = i; }
    d = smin(d, b.x, uGoo);
    eyes = min(eyes, b.y);
  }
  for (int k = 0; k < ${MAX_DROPS}; k++) {
    if (k >= uDropCount) break;
    float drop = length(p - uDrops[k].xyz) - uDrops[k].w;
    if (drop < nearest) gDrop = true;
    d = smin(d, drop, 0.12);
  }
  gProp = -1;
  if (uPropCount > 0) {
    int prop;
    float room = furniture(p, prop);
    if (room < d) gProp = prop;
    d = min(d, room);
  }
  return vec2(d, eyes);
}

float sdJelly(vec3 p) { return scene(p).x; }

// x: distance, y: material (0 jelly, 1 eye, 2 furniture), z: body (or furniture shape).
vec3 map(vec3 p) {
  vec2 s = scene(p);
  if (s.y < s.x) return vec3(s.y, 1.0, float(gBody));
  return gProp >= 0 ? vec3(s.x, 2.0, float(gProp)) : vec3(s.x, 0.0, float(gBody));
}

vec3 jellyNormal(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.0015;
  return normalize(k.xyy * sdJelly(p + k.xyy * e) + k.yyx * sdJelly(p + k.yyx * e) +
                   k.yxy * sdJelly(p + k.yxy * e) + k.xxx * sdJelly(p + k.xxx * e));
}

vec3 eyeNormal(int i, vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.0015;
  return normalize(k.xyy * sdBody(i, p + k.xyy * e).y + k.yyx * sdBody(i, p + k.yyx * e).y +
                   k.yxy * sdBody(i, p + k.yxy * e).y + k.xxx * sdBody(i, p + k.xxx * e).y);
}

// A soft rectangular light ("softbox") in direction c; reflections of these are what make the surface read as wet.
float softbox(vec3 d, vec3 c, vec2 size) {
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), c));
  vec3 up = cross(c, right);
  vec2 at = vec2(dot(d, right), dot(d, up));
  vec2 edge = 1.0 - smoothstep(size * 0.7, size, abs(at));
  return step(0.0, dot(d, c)) * edge.x * edge.y;
}

// The little studio around the character: the page colour, a bright sky, a darker floor and two softboxes.
vec3 studio(vec3 d) {
  vec3 col = mix(uBackdrop, vec3(1.0), smoothstep(0.05, 0.95, d.y) * 0.8);
  col = mix(col, uBackdrop * 0.72, smoothstep(0.0, -0.6, d.y));
  col += vec3(1.0) * softbox(d, normalize(vec3(-0.5, 0.62, 0.6)), vec2(0.28, 0.13)) * 2.2;
  col += vec3(1.0) * softbox(d, normalize(vec3(0.75, 0.3, 0.55)), vec2(0.1, 0.22)) * 0.9;
  return col;
}

#if WALL
// One colour of the wall, with its giant word printed in a paler tone of the same colour.
vec3 wallColour(vec3 base, sampler2D word, vec4 rect, vec2 q) {
  vec2 u = (q - rect.xy) / rect.zw;
  // Sample everywhere and mask after: sampling only inside the rect left pixel quads on its border with broken
  // derivatives, which picked the smallest mip level (the whole word averaged) and drew a faint line along the edge.
  float ink = texture(word, clamp(vec2(u.x * 0.5 + 0.5, 0.5 - u.y * 0.5), 0.0, 1.0)).a;
  ink *= step(abs(u.x), 1.0) * step(abs(u.y), 1.0);
  // Faded behind the page's text (boxes scaled out to the wall, which sits further back), with a soft edge.
  float toWall = (uLens.y + ${WALL_Z.toFixed(1)}) / uLens.y;
  for (int k = 0; k < 4; k++) {
    if (k >= uQuietCount) break;
    vec4 box = uQuiet[k] * toWall;
    vec2 outside = max(max(box.xy - q, q - box.zw), 0.0);
    ink *= mix(0.12, 1.0, smoothstep(0.0, 0.5, length(outside)));
  }
  return mix(base, mix(base, vec3(1.0), 0.72), ink);
}

// The character select's podiums. Each is tipped towards the camera by PODIUM_PITCH, as if seen from a little above,
// so its top reads as a disc instead of a line. A ray is turned into a podium's own frame (origin at its top centre)
// and hits its top or its side exactly. The top is pale with a bright rim and a soft shadow under the character; the
// side is shaded round the curve. The pick's podium (lit) glows at the rim.
const float PODIUM_PITCH = 0.36;

vec3 podiumTop(vec3 wallTint, vec2 at, float lit) {
  float r = length(at);
  vec3 col = mix(wallTint, vec3(1.0), 0.5 + 0.12 * lit);
  col = mix(col, vec3(1.0), smoothstep(0.8, 0.93, r) * (0.55 + 0.4 * lit));
  col *= 1.0 - 0.22 * exp(-5.0 * r * r);
  return col;
}

vec3 podiumSide(vec3 wallTint, vec3 at, float radius, float height, float lit) {
  float facing = dot(normalize(at.xz), normalize(vec2(-0.55, 0.84)));
  vec3 col = mix(wallTint, vec3(1.0), 0.3) * (0.68 + 0.3 * max(facing, 0.0));
  col *= 0.86 + 0.14 * clamp(1.0 + at.y / height, 0.0, 1.0);
  // A bright band where the side meets the top, like a polished lip.
  float lip = 1.0 - smoothstep(0.0, 0.05 * radius, -at.y);
  return mix(col, vec3(1.0), lip * (0.45 + 0.45 * lit));
}

vec3 podiums(vec3 col, vec3 ro, vec3 rd, float wallT) {
  float c = cos(PODIUM_PITCH), s = sin(PODIUM_PITCH);
  float nearest = wallT;
  vec3 hit = col;
  for (int k = 0; k < 4; k++) {
    if (k >= uPodiumCount) break;
    vec4 place = uPodium[k], look = uPodiumLook[k];
    vec3 o = ro - place.xyz;
    o = vec3(o.x, c * o.y + s * o.z, -s * o.y + c * o.z);
    vec3 d = vec3(rd.x, c * rd.y + s * rd.z, -s * rd.y + c * rd.z);
    float radius = place.w, height = max(place.y - look.x, 0.05);
    float tTop = abs(d.y) > 1e-5 ? -o.y / d.y : -1.0;
    vec3 top = o + d * tTop;
    if (tTop > 0.0 && tTop < nearest && dot(top.xz, top.xz) < radius * radius) {
      nearest = tTop;
      hit = mix(col, podiumTop(uWallTo, top.xz / radius, look.y), look.z);
      continue;
    }
    float a = dot(d.xz, d.xz), b = dot(o.xz, d.xz), cc = dot(o.xz, o.xz) - radius * radius;
    float disc = b * b - a * cc;
    if (disc <= 0.0 || a < 1e-6) continue;
    float tSide = (-b - sqrt(disc)) / a;
    vec3 side = o + d * tSide;
    if (tSide > 0.0 && tSide < nearest && side.y <= 0.0 && side.y >= -height) {
      nearest = tSide;
      hit = mix(col, podiumSide(uWallTo, side, radius, height, look.y), look.z);
    }
  }
  return hit;
}

// A soft beam of light falling from the top of the view onto the pick's podium, on the wall behind it.
vec3 beam(vec3 col, vec2 q) {
  float toWall = (uLens.y + ${WALL_Z.toFixed(1)}) / uLens.y;
  for (int k = 0; k < 4; k++) {
    if (k >= uPodiumCount) break;
    vec4 place = uPodium[k], look = uPodiumLook[k];
    float strength = look.y * look.z;
    if (strength < 0.01) continue;
    float top = uLens.x * toWall, floorY = place.y * toWall;
    float down = clamp((top - q.y) / max(top - floorY, 1e-3), 0.0, 1.0);
    float halfWidth = mix(0.45, 1.25, down) * place.w * toWall;
    float inside = 1.0 - smoothstep(halfWidth * 0.55, halfWidth, abs(q.x - place.x * toWall));
    col = mix(col, vec3(1.0), inside * step(floorY, q.y) * (0.1 + 0.16 * down) * strength);
  }
  return col;
}

// Where a ray lands on the wall: the old colour, the new one flooding over it from behind the character in a wobbling
// ring, and a glow of each body's colour on the wall behind it.
vec3 wall(vec3 ro, vec3 rd) {
  if (rd.z > -1e-4) return uWallTo;
  float t = (-${WALL_Z.toFixed(1)} - ro.z) / rd.z;
  vec2 q = (ro + rd * t).xy;
  float px = 2.0 * uLens.x / (uLens.y * uResolution.y) * t;
  vec2 d = q - uFlood.xy;
  float a = atan(d.y, d.x), l = length(d);
  float edge = uFlood.z * (1.0 + 0.04 * sin(3.0 * a + uTime * 1.3) + 0.025 * sin(5.0 * a - uTime) +
                           0.012 * sin(9.0 * a + uTime * 2.1));
  float inside = smoothstep(px * 1.5, -px * 1.5, l - edge);
  vec3 col = mix(wallColour(uWallFrom, uWordFrom, uWordFromRect, q), wallColour(uWallTo, uWordTo, uWordToRect, q), inside);
  col *= 1.0 + 0.06 * exp(-pow((l - edge) * 5.0, 2.0)) * step(1e-3, uFlood.z) * (1.0 - inside);
  col = podiums(beam(col, q), ro, rd, t);
  for (int i = 0; i < ${MAX_BODIES}; i++) {
    if (i >= uBodyCount) break;
    vec4 place = B(i, 0);
    vec2 behind = (place.xy * (uLens.y + ${WALL_Z.toFixed(1)}) / uLens.y - q) / (1.6 * place.w);
    col *= mix(vec3(1.0), 0.55 + 0.45 * B(i, 20).rgb, 0.35 * exp(-dot(behind, behind)));
  }
  // Furniture tints the wall behind it with its colour, and a bulb lights a warm pool around it.
  for (int k = 0; k < ${MAX_PROPS}; k++) {
    if (k >= uPropCount) break;
    vec4 a = uProp[k * ${PROP_STRIDE}];
    vec2 rel = q - a.xy * (uLens.y + ${WALL_Z.toFixed(1)}) / (uLens.y - a.z);
    float spread = 0.5 + uProp[k * ${PROP_STRIDE} + 1].x;
    col *= mix(vec3(1.0), 0.6 + 0.4 * uProp[k * ${PROP_STRIDE} + 2].rgb, 0.22 * exp(-dot(rel, rel) / (spread * spread)));
    col += uProp[k * ${PROP_STRIDE} + 3].y * 0.16 * exp(-dot(rel, rel) / 3.0) * vec3(1.0, 0.92, 0.75);
  }
  return col;
}

#endif

vec3 behind(vec3 ro, vec3 rd) {
#if WALL
  return wall(ro, rd);
#else
  return studio(rd);
#endif
}

// One painted brow: a short arched stroke with tapered ends, raised, slanted and made sly by the brow pose.
float brow(int i, vec2 uv, float side, float pixel) {
  vec4 face = B(i, 18), b = B(i, 15);
  float raise = b.x + b.z * side * 0.5;
  vec2 centre = vec2(side * (face.x + face.z * 0.15), face.y + face.w * (1.9 + 0.75 * raise));
  vec2 dir = normalize(vec2(1.0, -b.y * side * 0.55));
  vec2 rel = uv - centre;
  float len = face.z * 1.15;
  float t = clamp(dot(rel, dir), -len, len);
  float along = t / len;
  vec2 near = dir * t + vec2(0.0, (1.0 - along * along) * face.z * 0.25);
  float d = length(rel - near) - face.z * 0.2 * (1.0 - 0.45 * along * along);
  return 1.0 - smoothstep(-pixel, pixel, d);
}

// Paint on the jelly's skin: cheeks, brows and the mouth (a smile arc that opens into an oval, or a D when laughing).
// The colour comes back already multiplied by its alpha: laying it on with mix() counted alpha twice, which turned the
// soft cheeks into brown smudges.
vec4 paint(int i, vec3 q, vec3 bodyNormal, float pixel) {
  vec4 face = B(i, 18), extra = B(i, 19), expr = B(i, 14);
  vec3 ink = B(i, 21).rgb;
  float facing = smoothstep(0.1, 0.4, bodyNormal.z);
  vec2 uv = q.xy;
  vec4 col = vec4(0.0);
  for (int k = 0; k < 2; k++) {
    float side = k == 0 ? -1.0 : 1.0;
    vec2 cheek = vec2(side * (face.x + face.z * 1.6), face.y - face.w * 1.3);
    float blush = 1.0 - smoothstep(0.0, face.z * 1.5, length((uv - cheek) / vec2(1.3, 1.0)));
    col = mix(col, vec4(B(i, 22).rgb, 1.0), blush * expr.z * 0.8);
  }
  for (int k = 0; k < 2; k++) col = mix(col, vec4(ink, 1.0), brow(i, uv, k == 0 ? -1.0 : 1.0, pixel));
  vec2 m = uv - vec2(0.0, extra.y);
  float w = extra.z, open = expr.x, smile = expr.y;
  float radius = w / max(abs(smile), 0.08);
  vec2 arcCentre = vec2(0.0, radius * sign(smile + 1e-4));
  float arc = max(abs(length(m - arcCentre) - radius) - w * 0.13, abs(m.x) - w * 0.6);
  arc = max(arc, (m.y - arcCentre.y) * sign(smile + 1e-4));
  // Talking, the lips take the voice's shape: wider and flatter for "ee", narrower and rounder for "oo".
  float shape = B(i, 23).w, wide = max(shape, 0.0), round = max(-shape, 0.0);
  vec3 ovalSize = vec3(
    w * (0.42 + 0.28 * open) * (1.0 + 0.4 * wide - 0.22 * round),
    (w * 0.8 * open + 0.004) * (1.0 - 0.35 * wide - 0.2 * round),
    1.0);
  vec2 inMouth = m + vec2(0.0, w * 0.2 * open);
  float oval = sdEllipsoid(vec3(inMouth, 0.0), ovalSize);
  oval = mix(oval, max(oval, m.y + w * 0.2 * open), smoothstep(0.6, 0.95, smile));
  float openness = smoothstep(0.04, 0.18, open);
  float mouth = mix(arc, oval, openness);
  float cover = 1.0 - smoothstep(-pixel, pixel, mouth);
  // Inside: the top teeth as a band under the upper lip (deeper when wide), and the tongue low in an open mouth.
  vec3 inside = B(i, 23).rgb;
  float tongue = sdEllipsoid(vec3(inMouth - vec2(0.0, -ovalSize.y * 0.8), 0.0), vec3(ovalSize.x * 0.62, ovalSize.y * 0.5, 1.0));
  inside = mix(inside, mix(inside, B(i, 22).rgb, 0.75),
    (1.0 - smoothstep(-pixel, pixel, tongue)) * smoothstep(0.3, 0.6, open) * (1.0 - round));
  float teeth = smoothstep(-pixel, pixel, inMouth.y - ovalSize.y * (0.7 - 0.25 * wide));
  inside = mix(inside, vec3(1.0, 0.97, 0.93), teeth * smoothstep(0.12, 0.3, open) * (1.0 - 0.7 * round));
  col = mix(col, vec4(mix(ink, inside, openness), 1.0), cover);
  return col * facing;
}

// The jelly's colour at a point: each body's, weighted by nearness, so where two melt together the colours blend.
vec3 jellyColour(vec3 p, int nearest) {
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < ${MAX_BODIES}; i++) {
    if (i >= uBodyCount) break;
    if (bound(i, p) > 0.5) continue;
    float w = exp(-max(sdBody(i, p).x, 0.0) / 0.06);
    sum += w * B(i, 20).rgb;
    total += w;
  }
  return total > 0.0 ? sum / total : B(nearest, 20).rgb;
}

// March through the jelly along a refracted ray: how far it travels inside (for absorption), where it leaves, and
// whether it grazes a bubble on the way.
vec2 throughJelly(int i, vec3 p, vec3 dir, out vec3 exitPoint) {
  float t = 0.02, bubble = 0.0;
  int look = int(B(i, 1).w + 0.5);
  float size = B(i, 0).w;
  for (int s = 0; s < 32; s++) {
    vec3 at = p + dir * t;
    float d = sdJelly(at);
    if (d > 0.0) break;
    vec3 q = toBody(i, at);
    // Solid little spheres of air, bright in the middle (hollow rings read as circles drawn on the jelly).
    for (int b = 0; b < ${MAX_BUBBLES}; b++) {
      vec4 bub = uBubbles[look * ${MAX_BUBBLES} + b];
      float r = length(q - bub.xyz) / bub.w;
      bubble = max(bubble, 1.0 - smoothstep(0.3, 1.0, r));
    }
    t += max(-d, 0.02 * size);
  }
  exitPoint = p + dir * t;
  return vec2(t, bubble);
}

// Hard white glints from the key light, even where the jelly faces you: wet things have them, plastic doesn't.
vec3 glints(vec3 rd, vec3 n) {
  vec3 glint = reflect(rd, n);
  float key = pow(max(dot(glint, normalize(vec3(-0.5, 0.62, 0.6))), 0.0), 160.0);
  float fill = pow(max(dot(glint, normalize(vec3(0.75, 0.3, 0.55))), 0.0), 90.0);
  return vec3(1.0) * (key * 2.2 + fill * 0.8);
}

vec3 shadeJelly(int i, vec3 p, vec3 rd, float pixel, bool drop) {
  vec3 n = jellyNormal(p);
  float cosine = clamp(dot(n, -rd), 0.0, 1.0);
  float fresnel = mix(0.04, 1.0, pow(1.0 - cosine, 4.0));
  vec3 base = jellyColour(p, i);
  float size = B(i, 0).w;

  vec3 inward = refract(rd, n, 1.0 / IOR);
  vec3 exitPoint;
  vec2 inside = throughJelly(i, p, inward, exitPoint);
  vec3 exitNormal = jellyNormal(exitPoint);
  vec3 outward = refract(inward, -exitNormal, IOR);
  if (dot(outward, outward) < 0.01) outward = reflect(inward, -exitNormal);

  // Beer–Lambert: each colour fades by how much jelly it crossed; thick middles go deep, thin edges stay light.
  // Measured in body units, so a small body is as deep in colour as a big one.
  vec3 absorption = -log(max(base, vec3(0.02))) * B(i, 14).w / size;
  // Thin parts (ears, feet, edges) would let almost all light through and go pale; real jelly keeps its colour
  // there, so every path counts as at least a little thick.
  vec3 transmitted = behind(exitPoint, outward) * exp(-absorption * max(inside.x, 0.4 * size));
  // Milkiness (per character): light scattered inside, lit from above, so the body keeps its colour from every angle.
  // Enough of it, with the cast's densities, that a body reads as solid jelly, not as a tinted window onto its wall.
  float lit = clamp(dot(n, normalize(vec3(-0.4, 0.9, 0.5))) * 0.5 + 0.5, 0.0, 1.0);
  vec3 jelly = mix(transmitted, base * (0.55 + 0.6 * lit), B(i, 20).w);
  vec3 q = toBody(i, p);
  // Light gathers in the bottom of a jelly and glows there, brighter and more saturated than the top.
  float pool = 1.0 - smoothstep(0.0, 0.6, q.y - B(i, 4).w);
  jelly = mix(jelly, base * 1.25, pool * 0.35);
  jelly += vec3(1.0) * inside.y * 0.3;

  if (!drop) {
    vec3 bodyNormal = vec3(dot(B(i, 1).xyz, n), dot(B(i, 2).xyz, n), dot(B(i, 3).xyz, n));
    vec4 skin = paint(i, q, bodyNormal, pixel / size);
    jelly = jelly * (1.0 - skin.a) + skin.rgb;
  }
  jelly = mix(jelly, studio(reflect(rd, n)), fresnel);
  return jelly + glints(rd, n);
}

// A furniture shape's colour at a point, blended across the shapes of its piece (a pot into its leaves).
vec3 propColour(vec3 p, int nearest) {
  float piece = uProp[nearest * ${PROP_STRIDE} + 2].w;
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int k = 0; k < ${MAX_PROPS}; k++) {
    if (k >= uPropCount) break;
    vec4 colour = uProp[k * ${PROP_STRIDE} + 2];
    if (colour.w != piece) continue;
    float w = exp(-max(sdProp(k, p), 0.0) / 0.04);
    sum += w * colour.rgb;
    total += w;
  }
  return total > 0.0 ? sum / total : uProp[nearest * ${PROP_STRIDE} + 2].rgb;
}

// Furniture is the same jelly as the characters, without a face: it bends what is behind it, deepens in colour
// where it is thick, reflects the studio at grazing angles and catches the same glints. A bulb glows warm.
vec3 shadeProp(int k, vec3 p, vec3 rd) {
  vec3 n = jellyNormal(p);
  float fresnel = mix(0.04, 1.0, pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 4.0));
  vec3 base = propColour(p, k);
  vec4 look = uProp[k * ${PROP_STRIDE} + 3];
  vec3 inward = refract(rd, n, 1.0 / IOR);
  float t = 0.02;
  for (int s = 0; s < 24; s++) {
    float d = sdJelly(p + inward * t);
    if (d > 0.0) break;
    t += max(-d, 0.02);
  }
  vec3 exitPoint = p + inward * t;
  vec3 exitNormal = jellyNormal(exitPoint);
  vec3 outward = refract(inward, -exitNormal, IOR);
  if (dot(outward, outward) < 0.01) outward = reflect(inward, -exitNormal);
  vec3 absorption = -log(max(base, vec3(0.02))) * look.x;
  vec3 jelly = behind(exitPoint, outward) * exp(-absorption * max(t, 0.15));
  float lit = clamp(dot(n, normalize(vec3(-0.4, 0.9, 0.5))) * 0.5 + 0.5, 0.0, 1.0);
  jelly = mix(jelly, base * (0.55 + 0.6 * lit), 0.15);
  jelly = mix(jelly, vec3(1.0, 0.95, 0.8), look.y * 0.85);
  jelly = mix(jelly, studio(reflect(rd, n)), fresnel);
  return jelly + glints(rd, n);
}

vec3 shadeEye(int i, vec3 p, vec3 rd) {
  vec3 n = eyeNormal(i, p);
  float fresnel = mix(0.08, 1.0, pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 4.0));
  vec3 eye = mix(B(i, 21).rgb * 0.4, studio(reflect(rd, n)), clamp(fresnel + 0.08, 0.0, 1.0));
  // Catchlights: a big soft one up and to the side, a small one opposite. They make the eyes look wet and alive.
  vec3 local = vec3(dot(B(i, 1).xyz, n), dot(B(i, 2).xyz, n), dot(B(i, 3).xyz, n));
  float big = smoothstep(0.9, 0.94, dot(local, normalize(vec3(-0.45, 0.55, 0.7))));
  float small = smoothstep(0.965, 0.975, dot(local, normalize(vec3(0.5, -0.45, 0.75))));
  return mix(eye, vec3(1.0), max(big, small * 0.85));
}

// Under the first body on the talk page: a soft shadow, with light focused through the jelly into a warm spot near
// its front (a caustic).
vec4 floorUnder(vec2 world) {
  vec4 sq = B(0, 4);
  vec3 base = B(0, 20).rgb;
  float lift = clamp(1.0 - sq.z * 2.5, 0.25, 1.0);
  world.x -= B(0, 5).x;
  float d = length((world - vec2(0.0, sq.w)) / vec2(0.6 * sq.x, 0.08));
  float shadow = (1.0 - smoothstep(0.2, 1.0, d)) * 0.26 * lift;
  vec2 fromSpot = (world - vec2(0.05, sq.w - 0.015)) / vec2(0.28, 0.045);
  float caustic = (1.0 - smoothstep(0.0, 0.45, length(fromSpot))) * lift;
  vec3 col = mix(uBackdrop * 0.6 * base, mix(base, vec3(1.0), 0.5), caustic);
  return vec4(col, max(shadow, caustic * 0.55));
}

// The part of the ray that can meet jelly: from where it enters the nearest body's reach to where it leaves the last.
vec2 reachOfRay(vec3 ro, vec3 rd) {
  vec2 span = vec2(1e3, -1.0);
  for (int i = 0; i < ${MAX_BODIES}; i++) {
    if (i >= uBodyCount) break;
    vec4 place = B(i, 0);
    vec3 oc = ro - place.xyz;
    float b = dot(oc, rd), r = REACH * place.w;
    float h = b * b - dot(oc, oc) + r * r;
    if (h > 0.0) span = vec2(min(span.x, max(-b - sqrt(h), 0.0)), max(span.y, -b + sqrt(h)));
  }
  for (int k = 0; k < ${MAX_DROPS}; k++) {
    if (k >= uDropCount) break;
    vec3 oc = ro - uDrops[k].xyz;
    float b = dot(oc, rd), r = uDrops[k].w * 1.5;
    float h = b * b - dot(oc, oc) + r * r;
    if (h > 0.0) span = vec2(min(span.x, max(-b - sqrt(h), 0.0)), max(span.y, -b + sqrt(h)));
  }
  // Each furniture shape inside a sphere: its centre, or a round cone's middle.
  for (int k = 0; k < ${MAX_PROPS}; k++) {
    if (k >= uPropCount) break;
    vec4 a = uProp[k * ${PROP_STRIDE}], s = uProp[k * ${PROP_STRIDE} + 1];
    vec3 centre = a.xyz;
    float r = s.x;
    if (a.w > 0.5 && a.w < 1.5) { centre.y += s.z * 0.5; r = max(s.x, s.y) + s.z * 0.5; }
    if (a.w > 1.5) r = length(s.xyz);
    vec3 oc = ro - centre;
    float b = dot(oc, rd);
    r += 0.15;
    float h = b * b - dot(oc, oc) + r * r;
    if (h > 0.0) span = vec2(min(span.x, max(-b - sqrt(h), 0.0)), max(span.y, -b + sqrt(h)));
  }
  return span;
}

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  vec3 ro = vec3(0.0, 0.0, uLens.y);
  vec3 rd = normalize(vec3(uv * uLens.x / uLens.y, -1.0));
  float pixelAngle = 2.0 * uLens.x / (uLens.y * uResolution.y);

  vec4 body = vec4(0.0);
  float glow = 0.0;
  vec2 span = reachOfRay(ro, rd);
  if (span.y > span.x) {
    float t = span.x;
    float closest = 1e9, closestT = t;
    for (int s = 0; s < 110; s++) {
      float d = map(ro + rd * t).x;
      if (d < closest) { closest = d; closestT = t; }
      if (d < 0.0005 * t || t > span.y) break;
      t += d;
    }
    // Settle every hit on the surface, then measure what is left. Edge alpha reads that distance, and the march's
    // own leftover (up to 0.0005 t, different from pixel to pixel with the number of steps taken) made the body
    // partly transparent in rings around the spot facing the camera. Near misses at the outline keep their own
    // distance, so the edge stays antialiased.
    if (closest < 0.01) {
      for (int s = 0; s < 4; s++) closestT += map(ro + rd * closestT).x;
      closest = min(closest, abs(map(ro + rd * closestT).x));
    }
    float pixel = pixelAngle * closestT;
    float alpha = 1.0 - smoothstep(0.0, pixel * 1.5, closest);
    // A soft halo of the jelly's colour, as if light glows out of it onto the page.
    glow = exp(-max(closest, 0.0) * 9.0) * 0.22;
    if (alpha > 0.0) {
      vec3 at = ro + rd * closestT;
      vec3 hit = map(at);
      int i = int(hit.z + 0.5);
      bool drop = gDrop;
      vec3 shaded = hit.y > 1.5 ? shadeProp(i, at, rd) : hit.y > 0.5 ? shadeEye(i, at, rd) : shadeJelly(i, at, rd, pixel, drop);
      body = vec4(shaded, alpha);
    }
  }

#if WALL
  outColor = vec4(mix(wall(ro, rd), body.rgb, body.a), 1.0);
#else
  vec4 under = floorUnder(uv * uLens.x);
  vec3 halo = mix(B(0, 20).rgb, vec3(1.0), 0.3);
  float ground = under.a * (1.0 - glow);
  vec3 back = under.rgb * ground + halo * glow;
  float backAlpha = ground + glow;
  outColor = vec4(body.rgb * body.a + back * (1.0 - body.a), body.a + backAlpha * (1.0 - body.a));
#endif
}
`;
