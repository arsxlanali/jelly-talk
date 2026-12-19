/**
 * The jelly body: a ray-marched signed distance field (ADR 0007). One full-screen triangle; every pixel marches a ray
 * into the scene, finds the body, and shades it as glossy jelly with a face painted on in the body's own deformed
 * space. Distance functions follow Inigo Quilez's published formulas (iquilezles.org/articles/distfunctions).
 */

/** Half the view height at the body's plane, in body units. Shared with the pointer maths in the frame loop. */
export const VIEW_HALF = 1.2;
const CAMERA_Z = 4;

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
uniform vec3 uLight, uBase, uDeep, uInk, uBlush, uMouth;
uniform vec4 uFace;                  // eye spacing, eye y, eye half-width, eye half-height
uniform vec2 uMouthAt;               // mouth y, mouth half-width
uniform vec4 uSquash;                // squash x, squash y, tilt, lean
uniform vec4 uMotion;                // bounce, wobble amount, wobble phase, -
uniform vec4 uDent;                  // x, y, radius, depth
uniform vec4 uEyes;                  // open, look x, look y, happy
uniform vec4 uExpression;            // mouth open, smile, blush, -

const float VIEW = ${VIEW_HALF.toFixed(3)};
const float CAMERA = ${CAMERA_Z.toFixed(1)};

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

float sdPart(int i, vec3 p) {
  vec3 q = p - uPartAt[i].xyz;
  vec4 s = uPartSize[i];
  if (uPartShape[i] == 0) return length(q) - s.x;
  if (uPartShape[i] == 1) return sdRoundCone(q, s.x, s.y, s.z);
  return sdRoundBox(q, s.xyz, s.w);
}

// A world point in the body's own space: undo the hop, then tilt, lean and squash about the floor, then the wobble
// and the poke. Everything (shape and face) is evaluated here, so the face squashes with the jelly.
vec3 toBody(vec3 p) {
  p.y -= uMotion.x + uFloor;
  float c = cos(uSquash.z), s = sin(uSquash.z);
  p.xy = mat2(c, s, -s, c) * p.xy;
  c = cos(uSquash.w); s = sin(uSquash.w);
  p.yz = mat2(c, s, -s, c) * p.yz;
  p.xz /= uSquash.x;
  p.y /= uSquash.y;
  p.y += uFloor;
  p.x += sin(p.y * 5.0 + uMotion.z) * uMotion.y;
  p.z += cos(p.y * 4.0 + uMotion.z * 1.3) * uMotion.y * 0.6;
  vec2 fromDent = p.xy - uDent.xy;
  p.z += uDent.w * exp(-dot(fromDent, fromDent) / (uDent.z * uDent.z)) * smoothstep(-0.1, 0.35, p.z);
  return p;
}

float sdBody(vec3 q) {
  float d = sdPart(0, q);
  for (int i = 1; i < 4; i++) {
    if (i >= uPartCount) break;
    d = smin(d, sdPart(i, q), uPartAt[i].w);
  }
  return d;
}

// Squash and the warps stretch space, so the distance is scaled down to keep the march from overstepping.
float map(vec3 p) {
  return sdBody(toBody(p)) * min(min(uSquash.x, uSquash.y), 1.0) * 0.8;
}

vec3 normalAt(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.0015;
  return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) +
                   k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
}

// Approximate distance to an ellipse; good enough for painting a face.
float sdEllipse(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = max(length(p / (r * r)), 1e-5);
  return k0 * (k0 - 1.0) / k1;
}

float coverage(float d, float aa) { return 1.0 - smoothstep(-aa, aa, d); }

// Eyes: ellipses that close for blinks and become crescents when happy (a second ellipse cuts them from below).
vec3 paintEyes(vec3 col, vec2 uv, float aa) {
  float open = max(uEyes.x, 0.06);
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    vec2 c = vec2(side * uFace.x, uFace.y) + uEyes.yz * vec2(0.05, 0.035);
    float eye = sdEllipse(uv - c, vec2(uFace.z, uFace.w * open));
    vec2 cutAt = c - vec2(0.0, uFace.w * mix(2.6, 0.45, uEyes.w));
    eye = max(eye, -sdEllipse(uv - cutAt, vec2(uFace.z * 1.35, uFace.w * 1.05)));
    col = mix(col, uInk, coverage(eye, aa));
    float shineSize = uFace.z * 0.3 * smoothstep(0.35, 0.7, open) * (1.0 - uEyes.w);
    vec2 shineAt = c + vec2(-0.3 * uFace.z, 0.32 * uFace.w * open);
    col = mix(col, vec3(1.0), coverage(length(uv - shineAt) - shineSize, aa));
  }
  return col;
}

// Mouth: a smile arc that opens into an oval when talking or giggling. Cheeks: soft blush under the eyes.
vec3 paintMouthAndCheeks(vec3 col, vec2 uv, float aa) {
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    vec2 cheek = vec2(side * (uFace.x + uFace.z * 1.7), uFace.y - uFace.w * 1.4);
    float blush = 1.0 - smoothstep(0.0, uFace.z * 1.4, length((uv - cheek) / vec2(1.3, 1.0)));
    col = mix(col, uBlush, blush * uExpression.z * 0.6);
  }
  vec2 m = uv - vec2(0.0, uMouthAt.x);
  float w = uMouthAt.y, open = uExpression.x, smile = uExpression.y;
  float radius = w / max(abs(smile), 0.08);
  vec2 arcCentre = vec2(0.0, radius * sign(smile + 1e-4));
  float arc = max(abs(length(m - arcCentre) - radius) - w * 0.13, abs(m.x) - w * 0.6);
  arc = max(arc, (m.y - arcCentre.y) * sign(smile + 1e-4)); // only the half of the circle at the mouth
  float oval = sdEllipse(m + vec2(0.0, w * 0.2 * open), vec2(w * (0.45 + 0.3 * open), w * 0.95 * open + 0.004));
  float laugh = max(oval, m.y + w * 0.2 * open);
  oval = mix(oval, laugh, smoothstep(0.6, 0.95, smile));
  float openness = smoothstep(0.04, 0.18, open);
  float mouth = mix(arc, oval, openness);
  return mix(col, mix(uInk, uMouth, openness), coverage(mouth, aa));
}

vec4 shade(vec3 p, vec3 rd, float pixel) {
  vec3 n = normalAt(p);
  vec3 v = -rd;
  vec3 q = toBody(p);
  vec3 key = normalize(vec3(-0.4, 0.9, 0.55));

  float wrap = clamp((dot(n, key) + 0.6) / 1.6, 0.0, 1.0);
  vec3 col = mix(uDeep, uBase, smoothstep(0.0, 0.7, wrap));
  col = mix(col, uLight, smoothstep(0.55, 1.0, wrap) * 0.7);
  // Light passing through: thin places glow. Measured by how far the body extends behind the surface.
  float thickness = clamp(-map(p - n * 0.25) / 0.2, 0.0, 1.0);
  col = mix(col, uLight * 1.1, (1.0 - thickness) * 0.5);
  // Light that went in at the top comes out low on the front: the warm glow at the bottom of a jelly.
  float facingView = clamp(dot(n, v), 0.0, 1.0);
  col += uLight * smoothstep(0.2, -0.7, n.y) * facingView * facingView * 0.28;
  float fresnel = pow(1.0 - facingView, 3.0);
  col = mix(col, uLight, fresnel * 0.4);
  col *= mix(0.8, 1.0, smoothstep(uFloor, uFloor + 0.55, q.y));

  float facing = smoothstep(0.05, 0.35, n.z);
  vec3 face = paintMouthAndCheeks(paintEyes(col, q.xy, pixel), q.xy, pixel);
  col = mix(col, face, facing);

  // Gloss sits on top of everything, face included: that is what makes it read as wet jelly.
  vec3 h = normalize(key + v);
  float ndh = max(dot(n, h), 0.0);
  col += pow(ndh, 260.0) * 0.9 + pow(ndh, 24.0) * 0.08;
  vec3 streakNormal = normalize(n * vec3(0.4, 1.0, 1.0));
  col += smoothstep(0.985, 0.996, dot(streakNormal, h)) * 0.75;
  vec3 h2 = normalize(normalize(vec3(0.75, 0.3, 0.6)) + v);
  col += pow(max(dot(n, h2), 0.0), 90.0) * 0.22;
  // Jelly is a little see-through at the edges, so the page's tint shows through the rim.
  return vec4(col, mix(0.82, 1.0, smoothstep(0.0, 0.45, facingView)));
}

// A soft contact shadow on the floor that shrinks as the body hops.
float shadowAt(vec2 world) {
  vec2 r = vec2(0.58 * uSquash.x, 0.075);
  float d = length((world - vec2(0.0, uFloor)) / r);
  return (1.0 - smoothstep(0.25, 1.0, d)) * 0.24 * clamp(1.0 - uMotion.x * 2.5, 0.25, 1.0);
}

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  vec3 ro = vec3(0.0, 0.0, CAMERA);
  vec3 rd = normalize(vec3(uv * VIEW / CAMERA, -1.0));
  float pixelAngle = 2.0 * VIEW / (CAMERA * uResolution.y);

  float shadow = shadowAt(uv * VIEW);
  vec3 shadowColor = uDeep * 0.55;
  vec4 body = vec4(0.0);

  vec3 oc = ro - uBound.xyz;
  float b = dot(oc, rd);
  float h = b * b - dot(oc, oc) + uBound.w * uBound.w;
  if (h > 0.0) {
    float t = max(-b - sqrt(h), 0.0), tEnd = -b + sqrt(h);
    float closest = 1e9, closestT = t;
    for (int i = 0; i < 90; i++) {
      float d = map(ro + rd * t);
      if (d < closest) { closest = d; closestT = t; }
      if (d < 0.0005 * t || t > tEnd) break;
      t += d;
    }
    float pixel = pixelAngle * closestT;
    float alpha = 1.0 - smoothstep(0.0, pixel * 1.5, closest);
    if (alpha > 0.0) {
      vec4 jelly = shade(ro + rd * closestT, rd, pixel);
      body = vec4(jelly.rgb, alpha * jelly.a);
    }
  }

  float a = body.a + shadow * (1.0 - body.a);
  vec3 premultiplied = body.rgb * body.a + shadowColor * shadow * (1.0 - body.a);
  outColor = vec4(premultiplied, a);
}
`;
