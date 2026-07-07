// ============================================================================
//  SEAMLESS BODY SHADER  —  the core tech-art trick
// ----------------------------------------------------------------------------
//  A character's body is described as a handful of *round cones* (tapered
//  capsules) strung between skeleton joints. Instead of drawing them as
//  separate meshes (which would show ugly seams), we raymarch the SMOOTH UNION
//  of all cones inside one bounding box. The smooth-min operator fuses the
//  primitives into a single, seamless, claylike surface — then we toon-shade it
//  in the same pass (banded light, belly two-tone, inked contour, rim, spec).
//
//  Mobile-performance strategy:
//   * Fragment work is bounded to the character's screen footprint — we render
//     a proxy box, not a fullscreen quad, so empty screen costs nothing.
//   * A ray/AABB slab test trims the march to the box interval only.
//   * Sphere-tracing an analytic SDF needs no textures and no geometry rebuild;
//     the CPU only uploads ~a few dozen floats per frame.
//   * QUALITY is a compile-time #define chosen from device capability.
// ============================================================================

export const MAX_CAPS = 32;

export const vertexShader = /* glsl */ `
precision highp float;
in vec3 position;
uniform mat4 modelMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
out vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export function makeFragmentShader(quality = 'high') {
  const STEPS = quality === 'low' ? 44 : quality === 'medium' ? 64 : 92;
  return /* glsl */ `
precision highp float;

#define MAX_CAPS ${MAX_CAPS}
#define MAX_STEPS ${STEPS}

in vec3 vWorldPos;
out vec4 fragColor;

// uViewProj is supplied explicitly (projection * view) so we don't depend on
// three auto-providing viewMatrix to a RawShaderMaterial. cameraPosition IS
// reliably provided (RawShaderMaterial reports isShaderMaterial === true).
uniform mat4 uViewProj;
uniform vec3 cameraPosition;

// Skeleton -> body. capsA.xyz = joint A, capsA.w = radius at A.
//                    capsB.xyz = joint B, capsB.w = radius at B.
uniform vec4 uCapsA[MAX_CAPS];
uniform vec4 uCapsB[MAX_CAPS];
uniform int  uCapCount;
uniform float uK;        // smooth-union blend radius (how gooey the joints are)
uniform vec3 uBoxMin;    // world-space AABB of the character (march bounds)
uniform vec3 uBoxMax;

// Toon palette ramps.
uniform vec3 uShadow;
uniform vec3 uMid;
uniform vec3 uLight;
uniform vec3 uAccShadow;
uniform vec3 uAccMid;
uniform vec3 uAccLight;
uniform vec3 uRim;
uniform vec3 uOutlineColor;

uniform vec3 uLightDir;
uniform float uEps;
uniform float uOutline;
uniform float uTime;

// ---- SDF primitives ---------------------------------------------------------
float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a;
  float l2 = dot(ba, ba);
  float rr = r1 - r2;
  // Degenerate cone: if one end-sphere engulfs the other (|r1-r2| >= length),
  // the tapered-cone formula would take sqrt of a negative number and return
  // NaN. On many GPUs that NaN floods the whole field and renders a giant
  // garbage blob. Fall back to the union of the two end spheres instead.
  if (rr * rr >= l2) {
    return min(length(p - a) - r1, length(p - b) - r2);
  }
  float a2 = l2 - rr * rr;
  float il2 = 1.0 / max(l2, 1e-6);
  vec3 pa = p - a;
  float y = dot(pa, ba);
  float z = y - l2;
  vec3 x0 = pa * l2 - ba * y;
  float x2 = dot(x0, x0);
  float y2 = y * y * l2;
  float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

// Polynomial smooth-min: fuses primitives AND returns a blend factor we could
// use for material mixing. This single operator is what removes the seams.
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float map(vec3 p) {
  float d = 1e5;
  for (int i = 0; i < MAX_CAPS; i++) {
    if (i >= uCapCount) break;
    vec4 A = uCapsA[i];
    vec4 B = uCapsB[i];
    float di = sdRoundCone(p, A.xyz, B.xyz, A.w, B.w);
    d = smin(d, di, uK);
  }
  return d;
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(1.0, -1.0) * uEps;
  vec3 g =
    e.xyy * map(p + e.xyy) +
    e.yyx * map(p + e.yyx) +
    e.yxy * map(p + e.yxy) +
    e.xxx * map(p + e.xxx);
  // Guard against a zero/degenerate gradient normalizing to NaN.
  float len = length(g);
  return len > 1e-8 ? g / len : vec3(0.0, 1.0, 0.0);
}

// Cheap ambient occlusion — deepens the crevices where limbs meet the torso,
// which is exactly what makes the fused primitives read as one grown body.
float calcAO(vec3 p, vec3 n) {
  float occ = 0.0, sca = 1.0;
  for (int i = 0; i < 4; i++) {
    float h = 0.02 + 0.14 * float(i) / 3.0;
    float d = map(p + n * h);
    occ += (h - d) * sca;
    sca *= 0.72;
  }
  return clamp(1.0 - 2.2 * occ, 0.0, 1.0);
}

// Ray/AABB slab test — restrict marching to the box interval.
vec2 boxInterval(vec3 ro, vec3 rd) {
  vec3 inv = 1.0 / rd;
  vec3 t0 = (uBoxMin - ro) * inv;
  vec3 t1 = (uBoxMax - ro) * inv;
  vec3 tmin = min(t0, t1);
  vec3 tmax = max(t0, t1);
  float tN = max(max(tmin.x, tmin.y), tmin.z);
  float tF = min(min(tmax.x, tmax.y), tmax.z);
  return vec2(tN, tF);
}

void writeDepth(vec3 wp) {
  vec4 clip = uViewProj * vec4(wp, 1.0);
  gl_FragDepth = 0.5 + 0.5 * (clip.z / clip.w);
}

void main() {
  vec3 ro = cameraPosition;
  vec3 rd = normalize(vWorldPos - cameraPosition);

  vec2 iv = boxInterval(ro, rd);
  float tNear = max(iv.x, 0.0);
  float tFar = iv.y;
  if (tFar < tNear) discard;

  float t = tNear;
  float dmin = 1e9;
  float tAtMin = tNear;
  bool hit = false;
  vec3 pos = ro;

  for (int i = 0; i < MAX_STEPS; i++) {
    pos = ro + rd * t;
    float d = map(pos);
    if (d != d) break;          // NaN guard: never let a bad sample count as a hit
    if (d < dmin) { dmin = d; tAtMin = t; }
    if (d < uEps) { hit = true; break; }
    t += d * 0.9;               // slight under-relaxation keeps the smin field safe
    if (t > tFar) break;
  }

  if (!hit) {
    // Silhouette / inked outline: rays that skim the surface become contour.
    // Alpha 0 -> the outline is never a bloom source.
    if (dmin < uOutline) {
      vec3 op = ro + rd * tAtMin;
      writeDepth(op);
      fragColor = vec4(uOutlineColor, 0.0);
      return;
    }
    discard;
    return;
  }

  vec3 n = calcNormal(pos);
  vec3 L = normalize(uLightDir);
  float ndl = dot(n, L);
  float ao = calcAO(pos, n);

  // --- Toon banding: three deliberate steps (shadow / mid / light) ----------
  float lit = ndl * 0.5 + 0.5;
  float b1 = smoothstep(0.34, 0.40, lit);
  float b2 = smoothstep(0.64, 0.70, lit);
  vec3 col = mix(uShadow, uMid, b1);
  col = mix(col, uLight, b2);

  // --- Belly two-tone: downward-facing surfaces take the accent ramp --------
  vec3 acc = mix(uAccShadow, uAccMid, b1);
  acc = mix(acc, uAccLight, b2);
  float belly = smoothstep(0.05, 0.65, -n.y);
  col = mix(col, acc, belly * 0.8);

  // --- Ambient occlusion into the crevices ----------------------------------
  col *= mix(0.45, 1.0, ao);

  // --- Rim light hugging the silhouette (kept below the bloom threshold so a
  //     broad grazing flank can't bloom into a haze) --------------------------
  float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
  col += uRim * fres * (0.2 + 0.32 * smoothstep(-0.2, 0.6, ndl));

  // --- Tight toon specular glint --------------------------------------------
  vec3 h = normalize(L - rd);
  float spec = pow(max(dot(n, h), 0.0), 200.0);
  float glint = smoothstep(0.5, 0.7, spec) * ao;
  col += vec3(0.9) * glint; // bright sheen, not pure white, so broad glints don't blow out

  // --- Inked contour on grazing angles (interior + silhouette edges) --------
  col = mix(col, uOutlineColor, smoothstep(0.86, 1.0, fres) * 0.7);

  col = min(col, vec3(1.7));

  // Alpha carries the *bloom key*, and the body writes ZERO: a Blinn glint can
  // cover a whole flat/cylindrical strip (n·h≈1 there regardless of exponent),
  // and blooming that produces the dreaded dome on some GPUs/poses. The body
  // still shows its glossy glint in its own color; only the tiny white eye
  // sparkles (alpha 1, always small) actually bloom. This makes bloom dome-proof.
  writeDepth(pos);
  fragColor = vec4(col, 0.0);
}
`;
}
