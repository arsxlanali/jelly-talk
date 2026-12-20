/**
 * The jelly body: a ray-marched signed distance field (ADR 0007). One full-screen triangle; every pixel marches a ray
 * into the scene. Where it meets the body, the ray is refracted through the jelly, coloured by how much jelly it
 * crossed (Beer–Lambert absorption), and mixed by angle (Fresnel) with a reflection of a small studio: that mix is
 * what reads as real jelly rather than painted plastic. Distance functions follow Inigo Quilez's published formulas
 * (iquilezles.org/articles/distfunctions).
 */

/**
 * How far the canvas reaches past the character's box on each side, as a share of the box. Stretches, flung ears
 * and torn-off pieces leave the box, and a canvas the size of the box cut them off at its edge.
 */
export const STAGE_BLEED = 0.25;
/** Half the view height at the body's plane, in body units: 1.2 fills the box, widened to cover the bleed. */
export const VIEW_HALF = 1.2 * (1 + 2 * STAGE_BLEED);
const CAMERA_Z = 4;
export const MAX_BUBBLES = 5;

export const vertexShader = `#version 300 es
layout(location = 0) in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

export const fragmentShader = `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2 uResolution;
uniform vec4 uBound;                 // bounding sphere: centre, radius
uniform float uFloor;
uniform int uPartCount;
uniform int uPartShape[4];           // 0 sphere, 1 round cone, 2 round box
uniform vec4 uPartAt[4];             // centre (round cone: bottom sphere), w: blend radius
uniform vec4 uPartSize[4];
uniform vec4 uBubbles[${MAX_BUBBLES}];             // body-space centre, radius
uniform vec3 uBase, uInk, uBlush, uMouth, uBackdrop;
uniform float uDensity;              // how strongly the jelly absorbs light
uniform vec4 uFace;                  // eye spacing, eye y, eye half-width, eye half-height
uniform vec3 uFaceExtra;             // eye depth (z), mouth y, mouth half-width
uniform mat3 uToBody;                // undoes tilt, lean and turn
uniform vec2 uShift;                 // the whole body slid sideways or up (drag, knock)
uniform vec4 uSquash;                // squash x, squash y, bounce, -
uniform vec4 uMotion;                // wobble amount, wobble phase, -, -
uniform vec4 uDent;                  // x, y, radius, depth
uniform vec4 uPull;                  // grab x, grab y, pull x, pull y
uniform vec4 uDroplet;               // a piece pulled off: world centre, radius (0 = none)
uniform vec2 uCentre;                // the body's middle, which it bends about
uniform vec4 uDeform;                // inverse of the body's stretch and shear: rows (x, y)
uniform vec3 uBendX, uBendY;         // bend: how x and y move with x², y² and xy
uniform vec2 uDeformScale;           // depth scale that keeps the volume; how much distances may shrink
uniform vec4 uRipple;                // a ripple from a touch: x, y, age (s), height
uniform vec4 uEyes;                  // open, look x, look y, happy
uniform vec4 uExpression;            // mouth open, smile, blush, -
uniform vec3 uBrow;                  // raise, slant (+ worried, - cross), sly
uniform vec4 uEars;                  // left base, right base, left tip, right tip: radians out from straight up
uniform vec4 uEarShape;              // right ear's root x, y; length (0 = no ears); widest radius

const float VIEW = ${VIEW_HALF.toFixed(3)};
const float CAMERA = ${CAMERA_Z.toFixed(1)};
const float IOR = 1.36;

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

// A world point in the body's own space: undo the hop, turn and squash about the floor, then the wobble, the poke
// dent and the pull of a drag. Shape and face both live here, so the face squashes, turns and stretches with the jelly.
vec3 toBody(vec3 p) {
  p.xy -= uShift;
  p.y -= uSquash.z + uFloor;
  p = uToBody * p;
  p.xz /= uSquash.x;
  p.y /= uSquash.y;
  p.y += uFloor;
  // The whole body's stretch (ringing after a knock, dragged after a finger, squeezed by two), anchored at its feet
  // so it never sinks through the floor; then its bend, about its middle. Points far out bend as if they were at
  // the rim, so the ear tips do not whip about.
  vec2 base = vec2(uCentre.x, uFloor);
  vec2 c = p.xy - base;
  p.xy = vec2(dot(uDeform.xy, c), dot(uDeform.zw, c)) + base;
  vec2 n = (p.xy - uCentre) / max(1.0, length(p.xy - uCentre) / 0.9);
  vec3 basis = vec3(n.x * n.x, n.y * n.y, n.x * n.y);
  p.xy -= vec2(dot(uBendX, basis), dot(uBendY, basis));
  p.z /= uDeformScale.x;
  p.x += sin(p.y * 5.0 + uMotion.y) * uMotion.x;
  p.z += cos(p.y * 4.0 + uMotion.y * 1.3) * uMotion.x * 0.6;
  vec2 fromDent = p.xy - uDent.xy;
  p.z += uDent.w * exp(-dot(fromDent, fromDent) / (uDent.z * uDent.z)) * smoothstep(-0.1, 0.35, p.z);
  vec2 fromGrab = p.xy - uPull.xy;
  p.xy -= uPull.zw * exp(-dot(fromGrab, fromGrab) / 0.16) * 0.8;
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
float sdEar(vec3 q, float side, float base, float tip) {
  const float FLAT = 1.8;
  vec3 p = q - vec3(side * uEarShape.x, uEarShape.y, 0.0);
  p.z *= FLAT;
  float piece = uEarShape.z * 0.5, r = uEarShape.w;
  vec3 d1 = vec3(side * sin(base), cos(base), 0.0);
  vec3 d2 = vec3(side * sin(tip), cos(tip), 0.0);
  // A leaf, not a horn: narrow at the root, widest at the bend, ending in a round lobe instead of a point.
  float lower = sdSegment(p, vec3(0.0), d1, piece, r * 0.6, r);
  float upper = sdSegment(p, d1 * piece, d2, piece, r, r * 0.9);
  return smin(lower, upper, 0.05) / FLAT;
}

float sdShape(vec3 q) {
  float d = sdPart(0, q);
  for (int i = 1; i < 4; i++) {
    if (i >= uPartCount) break;
    d = smin(d, sdPart(i, q), uPartAt[i].w);
  }
  if (uEarShape.z <= 0.0) return d;
  // Blended in, not stuck on: the ears are the same jelly, grown out of the head.
  d = smin(d, sdEar(q, -1.0, uEars.x, uEars.z), 0.1);
  return smin(d, sdEar(q, 1.0, uEars.y, uEars.w), 0.1);
}

// The jelly alone (no eyes), in world units. Squash and warps stretch space, so the distance is scaled down to keep
// the march from overstepping. A piece pulled off melts back in through the smooth minimum.
float sdJelly(vec3 p) {
  vec3 q = toBody(p);
  float body = sdShape(q) * min(min(uSquash.x, uSquash.y), 1.0) * uDeformScale.y * 0.75;
  // A ring running out over the front from where it was touched, dying as it spreads.
  if (uRipple.w > 0.0) {
    float r = length(q.xy - uRipple.xy), t = uRipple.z;
    body += uRipple.w * exp(-4.0 * t - r * 1.3) * sin(15.0 * r - 19.0 * t) * smoothstep(-0.1, 0.3, q.z);
  }
  if (uDroplet.w <= 0.0) return body;
  return smin(body, length(p - uDroplet.xyz) - uDroplet.w, 0.22);
}

float sdEyes(vec3 p) {
  vec3 q = toBody(p);
  float open = max(uEyes.x, 0.08);
  vec3 radius = vec3(uFace.z, uFace.w * open * (1.0 - 0.6 * uEyes.w), uFace.z * 0.55);
  float d = 1e3;
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    float y = uFace.y + uEyes.z * 0.035 + uFace.w * 0.3 * uEyes.w;
    vec3 centre = vec3(side * uFace.x + uEyes.y * 0.05, y, uFaceExtra.x);
    vec3 e = q - centre;
    // The upper lid follows the brow: a frown lowers it into a glare, a worried brow droops its outer corner.
    float raise = uBrow.x + uBrow.z * side * 0.5;
    float lid = radius.y * (1.0 - clamp(-raise, 0.0, 1.0) * 0.85) - uBrow.y * side * e.x * 0.9;
    d = min(d, max(sdEllipsoid(e, radius), e.y - lid));
  }
  return d * 0.75;
}

// x: distance, y: material (0 jelly, 1 eye).
vec2 map(vec3 p) {
  float jelly = sdJelly(p), eyes = sdEyes(p);
  return eyes < jelly ? vec2(eyes, 1.0) : vec2(jelly, 0.0);
}

vec3 jellyNormal(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.0015;
  return normalize(k.xyy * sdJelly(p + k.xyy * e) + k.yyx * sdJelly(p + k.yyx * e) +
                   k.yxy * sdJelly(p + k.yxy * e) + k.xxx * sdJelly(p + k.xxx * e));
}

vec3 eyeNormal(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.0015;
  return normalize(k.xyy * sdEyes(p + k.xyy * e) + k.yyx * sdEyes(p + k.yyx * e) +
                   k.yxy * sdEyes(p + k.yxy * e) + k.xxx * sdEyes(p + k.xxx * e));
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

// One painted brow: a short arched stroke with tapered ends, raised, slanted and made sly by uBrow.
float brow(vec2 uv, float side, float pixel) {
  float raise = uBrow.x + uBrow.z * side * 0.5;
  vec2 centre = vec2(side * (uFace.x + uFace.z * 0.15), uFace.y + uFace.w * (1.9 + 0.75 * raise));
  vec2 dir = normalize(vec2(1.0, -uBrow.y * side * 0.55));
  vec2 rel = uv - centre;
  float len = uFace.z * 1.15;
  float t = clamp(dot(rel, dir), -len, len);
  float along = t / len;
  vec2 near = dir * t + vec2(0.0, (1.0 - along * along) * uFace.z * 0.25);
  float d = length(rel - near) - uFace.z * 0.2 * (1.0 - 0.45 * along * along);
  return 1.0 - smoothstep(-pixel, pixel, d);
}

// Paint on the jelly's skin: cheeks and the mouth (a smile arc that opens into an oval, or a D when laughing).
vec4 paint(vec3 q, vec3 bodyNormal, float pixel) {
  float facing = smoothstep(0.1, 0.4, bodyNormal.z);
  vec2 uv = q.xy;
  vec4 ink = vec4(0.0);
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    vec2 cheek = vec2(side * (uFace.x + uFace.z * 1.6), uFace.y - uFace.w * 1.3);
    float blush = 1.0 - smoothstep(0.0, uFace.z * 1.5, length((uv - cheek) / vec2(1.3, 1.0)));
    ink = mix(ink, vec4(uBlush, 1.0), blush * uExpression.z * 0.55);
  }
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    ink = mix(ink, vec4(uInk, 1.0), brow(uv, side, pixel));
  }
  vec2 m = uv - vec2(0.0, uFaceExtra.y);
  float w = uFaceExtra.z, open = uExpression.x, smile = uExpression.y;
  float radius = w / max(abs(smile), 0.08);
  vec2 arcCentre = vec2(0.0, radius * sign(smile + 1e-4));
  float arc = max(abs(length(m - arcCentre) - radius) - w * 0.13, abs(m.x) - w * 0.6);
  arc = max(arc, (m.y - arcCentre.y) * sign(smile + 1e-4));
  vec3 ovalSize = vec3(w * (0.45 + 0.3 * open), w * 0.95 * open + 0.004, 1.0);
  float oval = sdEllipsoid(vec3(m + vec2(0.0, w * 0.2 * open), 0.0), ovalSize);
  oval = mix(oval, max(oval, m.y + w * 0.2 * open), smoothstep(0.6, 0.95, smile));
  float openness = smoothstep(0.04, 0.18, open);
  float mouth = mix(arc, oval, openness);
  float cover = 1.0 - smoothstep(-pixel, pixel, mouth);
  ink = mix(ink, vec4(mix(uInk, uMouth, openness), 1.0), cover);
  return vec4(ink.rgb, ink.a * facing);
}

// March through the jelly along a refracted ray: how far it travels inside (for absorption), where it leaves, and
// whether it grazes a bubble on the way.
vec2 throughJelly(vec3 p, vec3 dir, out vec3 exitPoint) {
  float t = 0.02, bubble = 0.0;
  for (int i = 0; i < 32; i++) {
    vec3 at = p + dir * t;
    float d = sdJelly(at);
    if (d > 0.0) break;
    vec3 q = toBody(at);
    // Solid little spheres of air, bright in the middle (hollow rings read as circles drawn on the jelly).
    for (int b = 0; b < ${MAX_BUBBLES}; b++) {
      float s = length(q - uBubbles[b].xyz) / uBubbles[b].w;
      bubble = max(bubble, 1.0 - smoothstep(0.3, 1.0, s));
    }
    t += max(-d, 0.02);
  }
  exitPoint = p + dir * t;
  return vec2(t, bubble);
}

vec3 shadeJelly(vec3 p, vec3 rd, float pixel) {
  vec3 n = jellyNormal(p);
  float cosine = clamp(dot(n, -rd), 0.0, 1.0);
  float fresnel = mix(0.04, 1.0, pow(1.0 - cosine, 4.0));

  vec3 inward = refract(rd, n, 1.0 / IOR);
  vec3 exitPoint;
  vec2 inside = throughJelly(p, inward, exitPoint);
  vec3 exitNormal = jellyNormal(exitPoint);
  vec3 outward = refract(inward, -exitNormal, IOR);
  if (dot(outward, outward) < 0.01) outward = reflect(inward, -exitNormal);

  // Beer–Lambert: each colour fades by how much jelly it crossed; thick middles go deep, thin edges stay light.
  vec3 absorption = -log(max(uBase, vec3(0.02))) * uDensity;
  // Thin parts (ears, feet, edges) would let almost all light through and go pale; real jelly keeps its colour
  // there, so every path counts as at least a little thick.
  vec3 transmitted = studio(outward) * exp(-absorption * max(inside.x, 0.4));
  // A little milkiness: light scattered inside, lit from above, so the body keeps its colour from every angle.
  float lit = clamp(dot(n, normalize(vec3(-0.4, 0.9, 0.5))) * 0.5 + 0.5, 0.0, 1.0);
  vec3 jelly = mix(transmitted, uBase * (0.55 + 0.6 * lit), 0.12);
  // Light gathers in the bottom of a jelly and glows there, brighter and more saturated than the top.
  float pool = 1.0 - smoothstep(0.0, 0.6, toBody(p).y - uFloor);
  jelly = mix(jelly, uBase * 1.25, pool * 0.35);
  jelly += vec3(1.0) * inside.y * 0.3;

  vec4 skin = paint(toBody(p), uToBody * n, pixel);
  jelly = mix(jelly, skin.rgb, skin.a);
  jelly = mix(jelly, studio(reflect(rd, n)), fresnel);
  // Hard white glints from the key light, even where the jelly faces you: wet things have them, plastic doesn't.
  vec3 glint = reflect(rd, n);
  float key = pow(max(dot(glint, normalize(vec3(-0.5, 0.62, 0.6))), 0.0), 160.0);
  float fill = pow(max(dot(glint, normalize(vec3(0.75, 0.3, 0.55))), 0.0), 90.0);
  return jelly + vec3(1.0) * (key * 2.2 + fill * 0.8);
}

vec3 shadeEye(vec3 p, vec3 rd) {
  vec3 n = eyeNormal(p);
  float fresnel = mix(0.08, 1.0, pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 4.0));
  vec3 eye = mix(uInk * 0.4, studio(reflect(rd, n)), clamp(fresnel + 0.08, 0.0, 1.0));
  // Catchlights: a big soft one up and to the side, a small one opposite. They make the eyes look wet and alive.
  vec3 local = uToBody * n;
  float big = smoothstep(0.9, 0.94, dot(local, normalize(vec3(-0.45, 0.55, 0.7))));
  float small = smoothstep(0.965, 0.975, dot(local, normalize(vec3(0.5, -0.45, 0.75))));
  return mix(eye, vec3(1.0), max(big, small * 0.85));
}

// Under the body: a soft shadow, with light focused through the jelly into a warm spot near its front (a caustic).
vec4 floorUnder(vec2 world) {
  float lift = clamp(1.0 - uSquash.z * 2.5, 0.25, 1.0);
  world.x -= uShift.x;
  float d = length((world - vec2(0.0, uFloor)) / vec2(0.6 * uSquash.x, 0.08));
  float shadow = (1.0 - smoothstep(0.2, 1.0, d)) * 0.26 * lift;
  vec2 fromSpot = (world - vec2(0.05, uFloor - 0.015)) / vec2(0.28, 0.045);
  float caustic = (1.0 - smoothstep(0.0, 0.45, length(fromSpot))) * lift;
  vec3 col = mix(uBackdrop * 0.6 * uBase, mix(uBase, vec3(1.0), 0.5), caustic);
  return vec4(col, max(shadow, caustic * 0.55));
}

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  vec3 ro = vec3(0.0, 0.0, CAMERA);
  vec3 rd = normalize(vec3(uv * VIEW / CAMERA, -1.0));
  float pixelAngle = 2.0 * VIEW / (CAMERA * uResolution.y);

  vec4 under = floorUnder(uv * VIEW);
  vec4 body = vec4(0.0);
  float glow = 0.0;

  vec3 oc = ro - uBound.xyz;
  float b = dot(oc, rd);
  float h = b * b - dot(oc, oc) + uBound.w * uBound.w;
  if (h > 0.0) {
    float t = max(-b - sqrt(h), 0.0), tEnd = -b + sqrt(h);
    float closest = 1e9, closestT = t, material = 0.0;
    for (int i = 0; i < 100; i++) {
      vec2 hit = map(ro + rd * t);
      if (hit.x < closest) { closest = hit.x; closestT = t; material = hit.y; }
      if (hit.x < 0.0005 * t || t > tEnd) break;
      t += hit.x;
    }
    // Settle every hit on the surface, then measure what is left. Edge alpha reads that distance, and the march's
    // own leftover (up to 0.0005 t, different from pixel to pixel with the number of steps taken) made the body
    // partly transparent in rings around the spot facing the camera. Near misses at the outline keep their own
    // distance, so the edge stays antialiased.
    if (closest < 0.01) {
      for (int i = 0; i < 4; i++) closestT += map(ro + rd * closestT).x;
      closest = min(closest, abs(map(ro + rd * closestT).x));
    }
    float pixel = pixelAngle * closestT;
    float alpha = 1.0 - smoothstep(0.0, pixel * 1.5, closest);
    // A soft halo of the jelly's colour, as if light glows out of it onto the page.
    glow = exp(-max(closest, 0.0) * 9.0) * 0.22;
    if (alpha > 0.0) {
      vec3 at = ro + rd * closestT;
      body = vec4(material > 0.5 ? shadeEye(at, rd) : shadeJelly(at, rd, pixel), alpha);
    }
  }

  vec3 halo = mix(uBase, vec3(1.0), 0.3);
  float ground = under.a * (1.0 - glow);
  vec3 back = under.rgb * ground + halo * glow;
  float backAlpha = ground + glow;
  outColor = vec4(body.rgb * body.a + back * (1.0 - body.a), body.a + backAlpha * (1.0 - body.a));
}
`;
