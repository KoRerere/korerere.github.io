export type WavePalette = "colorful" | "green" | "ocean" | "sunset" | "mono";

export type WaveLightOptions = {
  palette?: WavePalette;
  ringMode?: boolean;
  interactive?: boolean;
  keyboardShortcuts?: boolean;
  loopPauseSec?: number;
};

type Rgb = [number, number, number];
type OklabPalette = {
  colors: Rgb[];
  ahead: Rgb;
  behind: Rgb;
};

const PALETTES_RGB: Record<WavePalette, { colors: Rgb[]; ahead: Rgb; behind: Rgb }> = {
  colorful: {
    colors: [
      [255, 201, 21],
      [126, 196, 255],
      [180, 40, 230],
      [235, 100, 160],
      [255, 176, 122],
      [154, 160, 255],
      [127, 217, 238],
    ],
    ahead: [255, 122, 182],
    behind: [90, 190, 255],
  },
  green: {
    colors: [
      [53, 186, 0],
      [140, 235, 90],
      [0, 196, 110],
      [190, 250, 130],
      [40, 160, 60],
      [110, 225, 160],
      [90, 210, 40],
    ],
    ahead: [196, 255, 120],
    behind: [0, 150, 70],
  },
  ocean: {
    colors: [
      [40, 120, 255],
      [90, 200, 255],
      [20, 80, 200],
      [120, 230, 240],
      [60, 150, 255],
      [150, 180, 255],
      [0, 180, 220],
    ],
    ahead: [150, 230, 255],
    behind: [30, 70, 220],
  },
  sunset: {
    colors: [
      [255, 140, 60],
      [255, 90, 120],
      [255, 200, 80],
      [240, 70, 90],
      [255, 170, 120],
      [220, 90, 200],
      [255, 120, 80],
    ],
    ahead: [255, 220, 120],
    behind: [200, 60, 160],
  },
  mono: {
    colors: [
      [240, 240, 245],
      [200, 205, 215],
      [255, 255, 255],
      [170, 175, 190],
      [225, 228, 235],
      [190, 195, 205],
      [245, 245, 250],
    ],
    ahead: [255, 255, 255],
    behind: [160, 165, 180],
  },
};

export const WAVE_PALETTES = Object.keys(PALETTES_RGB) as WavePalette[];

function srgbToLinear(c: number) {
  const n = c / 255;
  return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
}

function rgbToOklab([r8, g8, b8]: Rgb): Rgb {
  const r = srgbToLinear(r8);
  const g = srgbToLinear(g8);
  const b = srgbToLinear(b8);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const OKLAB_CACHE = new Map<WavePalette, OklabPalette>();

function paletteToOklab(name: WavePalette): OklabPalette {
  const cached = OKLAB_CACHE.get(name);
  if (cached) return cached;
  const p = PALETTES_RGB[name] ?? PALETTES_RGB.colorful;
  const converted: OklabPalette = {
    colors: p.colors.map(rgbToOklab),
    ahead: rgbToOklab(p.ahead),
    behind: rgbToOklab(p.behind),
  };
  OKLAB_CACHE.set(name, converted);
  return converted;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const derivX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const dx = sampleX(t) - x;
      const d = derivX(t);
      if (Math.abs(d) < 1e-6) break;
      t = clamp(t - dx / d, 0, 1);
    }
    return sampleY(t);
  };
}

const easeTravel = cubicBezier(0.22, 1, 0.36, 1);
const easeClear = cubicBezier(0.42, 0, 0.58, 1);

const CONFIG = {
  anticipation: 0.45,
  travel: 2.35,
  launchGap: 0,
  linger: -0.35,
  rimFade: 3.03,
  inhale: 56,
  gatherGlow: 0.38,
  gatherDots: 1,
  swell: 22,
  lead: 130,
  tail: 300,
  strength: 0.94,
  rimWidth: 16,
  rimUnevenness: 1.0,
  rimStrength: 0.85,
  rimSoftness: 343,
  cornerRadius: 32,
  rimPulse: 0.65,
  hairlineWidth: 1.5,
  hairlineOpacity: 0.9,
  hairlineWhite: 0.95,
  hairlineLinger: 0.47,
  hairlineFade: 0.47,
  particleCount: 72,
  particleSize: 1.9,
  particleFlight: 30,
  particleGap: 24,
  particleLife: 2.25,
  particleSpread: 1.0,
};

type WaveConfig = typeof CONFIG;

function totalDuration(s: WaveConfig) {
  return (
    s.anticipation +
    Math.max(
      s.travel * 0.6,
      s.linger + s.rimFade,
      s.linger + s.hairlineLinger + s.hairlineFade,
      s.particleLife,
    )
  );
}

function evaluateWave(
  progress: number,
  ox: number,
  oy: number,
  spine: number,
  ring: boolean,
  vw: number,
  vh: number,
  s: WaveConfig,
) {
  const total = totalDuration(s);
  const a = clamp(progress, 0, 1) * total;
  const h = a - s.anticipation;
  const u = smoothstep(0, Math.max(s.anticipation, 0.001), a);
  const c = clamp(h / s.travel, 0, 1);
  const d = easeTravel(c);
  const squash = ring ? 1.0 : 1.4;

  let maxDist = 0;
  const corners: [number, number][] = [
    [0, 0],
    [vw, 0],
    [0, vh],
    [vw, vh],
  ];
  for (const [cx, cy] of corners) {
    const dist = Math.hypot((cx - ox) * squash, cy - oy);
    if (dist > maxDist) maxDist = dist;
  }

  const clearTarget = maxDist + (s.swell + 60) * squash;
  const fadeTail = 1 - smoothstep(0.2, 0.55, c);
  const k = 24;
  const C = k + Math.max(s.launchGap, 0);
  const radius = h < 0 ? C + s.inhale * (1 - u) : C + (clearTarget + 100 - C) * d;

  const P = Math.min(0.5 * Math.max(s.gatherGlow, 0), 1);
  const glow = h < 0 ? P * u : (P + (1 - P) * smoothstep(0, 0.07, c)) * fadeTail;
  const rim = s.rimStrength * smoothstep(0, 0.1, c) * (1 - smoothstep(0.9, 1.0, a / total));

  const S = k - s.rimSoftness;
  const Z = maxDist + (s.rimSoftness + s.swell) * squash;
  const clearRadius =
    S + (Z - S) * easeClear(clamp((h - s.linger) / Math.max(s.rimFade, 0.01), 0, 1));
  const hairClearRadius =
    S +
    (Z - S) *
      easeClear(clamp((h - s.linger - s.hairlineLinger) / Math.max(s.hairlineFade, 0.01), 0, 1));

  return {
    ox,
    oy,
    spine,
    radius,
    squash,
    time: a,
    swell: s.swell,
    glow,
    clearRadius,
    rim,
    tilt: 0,
    ring: ring ? 1 : 0,
    launched: h >= 0 ? 1 : 0,
    hairClearRadius,
    flying: Math.max(0, h),
    gather: u,
  };
}

const LUMP_SEEDS = [
  { base: 0.04, vel: 0.045, sig: 0.09, amp: 0.62, freq: 1.7, ph: 0.2 },
  { base: 0.18, vel: -0.032, sig: 0.12, amp: 0.55, freq: 2.1, ph: 1.5 },
  { base: 0.33, vel: 0.052, sig: 0.075, amp: 0.72, freq: 1.4, ph: 2.8 },
  { base: 0.49, vel: -0.041, sig: 0.11, amp: 0.58, freq: 2.4, ph: 4.0 },
  { base: 0.64, vel: 0.038, sig: 0.085, amp: 0.66, freq: 1.9, ph: 5.1 },
  { base: 0.78, vel: -0.048, sig: 0.1, amp: 0.52, freq: 2.6, ph: 0.9 },
  { base: 0.91, vel: 0.035, sig: 0.08, amp: 0.68, freq: 1.6, ph: 3.3 },
];

function computeRimLumps(
  tSec: number,
  vw: number,
  vh: number,
  cornerRadius: number,
  rimPulse: number,
  out: Float32Array,
) {
  const hx = vw * 0.5;
  const hy = vh * 0.5;
  const r = Math.min(cornerRadius, hx, hy);
  const ex = Math.max(hx - r, 0);
  const ey = Math.max(hy - r, 0);
  const P = 4 * (ex + ey + 0.5 * Math.PI * r);
  for (let i = 0; i < 7; i++) {
    const L = LUMP_SEEDS[i];
    const pos = (((L.base + tSec * L.vel) % 1) + 1) % 1;
    const breath =
      1 - rimPulse * 0.35 + rimPulse * 0.35 * (0.5 + 0.5 * Math.sin(tSec * L.freq + L.ph));
    out[i * 3 + 0] = pos * P;
    out[i * 3 + 1] = L.sig * P;
    out[i * 3 + 2] = L.amp * breath;
  }
  return out;
}

type ParticleSeed = {
  angle: number;
  pace: number;
  drift: number;
  sway: number;
  swayRate: number;
  phase: number;
  twinkleRate: number;
  sizeMul: number;
  lifeMul: number;
};

function buildParticles(count: number): ParticleSeed[] {
  const pts: ParticleSeed[] = [];
  const phi = 0.61803398875;
  const g2 = 0.75487766625;
  const g3 = 0.56984029099;
  for (let i = 0; i < count; i++) {
    const r1 = (i * phi + 0.13) % 1;
    const r2 = (i * g2 + 0.37) % 1;
    const r3 = (i * g3 + 0.71) % 1;
    const r4 = ((i + 1) * 0.38196601125) % 1;
    pts.push({
      angle: r1 * Math.PI * 2,
      pace: 0.42 + r2 * 0.56,
      drift: (r3 - 0.35) * 45,
      sway: (r4 - 0.5) * 28,
      swayRate: 1.6 + r2 * 2.4,
      phase: r3 * Math.PI * 2,
      twinkleRate: 4.5 + r4 * 5.5,
      sizeMul: 0.65 + r1 * 0.7,
      lifeMul: 0.65 + r3 * 0.35,
    });
  }
  return pts;
}

function updateParticles(
  pts: ParticleSeed[],
  st: ReturnType<typeof evaluateWave>,
  s: WaveConfig,
  scale: number,
  vw: number,
  vh: number,
  out: Float32Array,
) {
  const baseSize = s.particleSize / Math.sqrt(scale);
  let count = 0;

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    let lx = 0;
    let ly = 0;
    let alpha = 0;
    const dirX = Math.cos(p.angle);
    const dirY = Math.sin(p.angle);

    if (!st.launched) {
      const dist = s.particleGap + s.particleFlight * (1 - st.gather);
      lx = (dirX * st.spine + dirX * dist) / st.squash;
      ly = dirY * dist;
      alpha =
        s.gatherDots *
        smoothstep(0, 0.25, st.gather) *
        (1 - smoothstep(0.85, 1.0, st.gather)) *
        0.85;
    } else {
      const life = s.particleLife * p.lifeMul;
      if (st.flying > life) continue;
      const rDist =
        s.particleGap +
        (st.radius - s.particleGap) * p.pace * s.particleSpread +
        p.drift * st.flying * s.particleSpread;
      if (rDist < 4) continue;
      const lat = p.sway * Math.sin(p.swayRate * st.flying + p.phase);
      lx = (dirX * st.spine + dirX * rDist - dirY * lat) / st.squash;
      ly = dirY * rDist + dirX * lat;
      const fadeIn = smoothstep(0, 0.12, st.flying);
      const fadeOut = 1 - smoothstep(life * 0.5, life, st.flying);
      const twinkle = 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(st.time * p.twinkleRate + p.phase));
      alpha = fadeIn * fadeOut * twinkle * 0.92;
    }

    if (alpha <= 0.01) continue;
    const wx = st.ox + lx;
    const wy = st.oy + ly;
    if (wx < -10 || wx > vw + 10 || wy < -10 || wy > vh + 10) continue;

    const sz = clamp(baseSize * p.sizeMul, 0.6, 4.5);
    out[count * 3 + 0] = wx;
    out[count * 3 + 1] = wy;
    out[count * 3 + 2] = Math.floor(sz * 10) + clamp(alpha, 0, 0.999);
    count++;
  }
  return { data: out, count };
}

const QUAD_VS = `#version 300 es
in vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const LIGHT_FS = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uPx;
uniform float uF[19];
uniform vec3 uPal[9];
uniform int uPalCount;
uniform vec3 uAhead, uBehind;
uniform float uLead, uTail, uStrength, uRimWidth, uRimSoftness, uCorner, uUneven, uPulse, uHairW, uHairO, uHairWhite;
uniform vec3 uLumps[7];
out vec4 outColor;

const float PI = 3.14159265;

struct Field { float d; vec2 q; float g; };

Field fieldAt(vec2 p) {
  vec2 raw = p - vec2(uF[0], uF[1]);
  float cs = cos(uF[14]), sn = sin(uF[14]);
  vec2 q = vec2(cs * raw.x + sn * raw.y, -sn * raw.x + cs * raw.y);
  float spine = uF[2], radius = uF[3], squash = uF[4], time = uF[5], swell = uF[7];
  float mx = q.x * squash;
  vec2 v = vec2(max(abs(mx) - spine, 0.0), q.y);
  float l = max(length(v), 1e-3);
  vec2 grad = vec2(v.x * sign(q.x) * squash, v.y) / l;
  float g = max(length(grad), 1e-3);
  float bend;
  if (uF[15] > 0.5) {
    float a = atan(q.y, q.x);
    bend = 0.62 * sin(2.0 * a + time * 1.1) + 0.38 * sin(3.0 * a - time * 1.5 + 1.7);
  } else {
    float s = mx * 0.0058;
    bend = 0.62 * sin(s + time * 1.1) + 0.38 * sin(s * 2.1 - time * 1.5 + 1.7);
  }
  Field o;
  o.d = (l - radius) / g + swell * bend;
  o.q = q;
  o.g = g;
  return o;
}

float continuousRectSDF(vec2 p, vec2 halfSize, float radius) {
  float a = min(radius * 1.528665, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - a);
  if (q.x <= 0.0 || q.y <= 0.0) return max(abs(p.x) - halfSize.x, abs(p.y) - halfSize.y);
  const float n = 3.26;
  vec2 u = q / a;
  float norm = pow(pow(u.x, n) + pow(u.y, n), 1.0 / n);
  vec2 gg = pow(u / max(norm, 1e-4), vec2(n - 1.0));
  return (norm - 1.0) * a / max(length(gg), 1e-3);
}

vec2 perimeterAt(vec2 p, vec2 halfSize, float r) {
  float ex = max(halfSize.x - r, 0.0), ey = max(halfSize.y - r, 0.0);
  float arc = 0.5 * PI * r, P = 4.0 * (ex + ey + arc);
  float ax = abs(p.x), ay = abs(p.y);
  if (ax > ex && ay > ey) {
    vec2 v = p - vec2(sign(p.x) * ex, sign(p.y) * ey);
    float a, base;
    if (p.x >= 0.0 && p.y < 0.0) { a = atan(v.x, -v.y); base = ex; }
    else if (p.x >= 0.0) { a = atan(v.y, v.x); base = ex + arc + 2.0 * ey; }
    else if (p.y >= 0.0) { a = atan(-v.x, v.y); base = 3.0 * ex + 2.0 * arc + 2.0 * ey; }
    else { a = atan(-v.y, -v.x); base = 3.0 * ex + 3.0 * arc + 4.0 * ey; }
    return vec2(base + r * clamp(a, 0.0, 0.5 * PI), P);
  }
  bool sideHit = ax > ex ? true : (ay > ey ? false : (halfSize.x - ax) < (halfSize.y - ay));
  if (sideHit) return vec2(p.x >= 0.0 ? ex + arc + (p.y + ey) : 3.0 * ex + 3.0 * arc + 2.0 * ey + (ey - p.y), P);
  return vec2(p.y < 0.0 ? (p.x >= 0.0 ? p.x : P + p.x) : ex + 2.0 * arc + 2.0 * ey + (ex - p.x), P);
}

float rimThickness(float s, float P) {
  float t = 0.08;
  for (int i = 0; i < 7; i++) {
    float ds = s - uLumps[i].x;
    ds -= P * floor(ds / P + 0.5);
    float k = ds / uLumps[i].y;
    t += uLumps[i].z * exp(-k * k);
  }
  return t / 1.0498;
}

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }

vec3 paletteAt(float u) {
  float x = fract(u) * float(uPalCount);
  int i = min(int(x), uPalCount - 1);
  int j = i + 1 == uPalCount ? 0 : i + 1;
  float m = fract(x);
  m = m * m * (3.0 - 2.0 * m);
  return mix(uPal[i], uPal[j], m);
}

vec3 oklabToSRGB(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 lin = clamp(vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  ), 0.0, 1.0);
  return mix(12.92 * lin, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uPx.y - gl_FragCoord.y) * (uSize.x / uPx.x);
  Field w = fieldAt(p);
  float d = w.d, time = uF[5], glow = uF[11], rim = uF[13];
  vec2 c = p - uSize * 0.5;
  float inset = max(-continuousRectSDF(c, uSize * 0.5, uCorner), 0.0);
  bool nearEdge = rim > 0.0 && inset < max(uRimWidth * 2.2 * (1.0 + 1.9 * uUneven), uHairW * 0.5 + 0.75);
  bool inBand = glow > 0.0 && d < uLead && d > -uTail * 1.35;

  if (!inBand && !nearEdge) {
    outColor = vec4(0.0);
    return;
  }

  bool ring = uF[15] > 0.5;
  float turn = ring ? atan(w.q.y, w.q.x) : 0.0;
  float along = w.q.x * 0.0068;

  float bandA = 0.0;
  if (inBand) {
    if (d >= 0.0) {
      float k = 1.0 - d / uLead;
      bandA = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    } else {
      float lobes = ring
        ? 0.5 + 0.5 * sin(2.0 * turn + time * 1.4) * cos(turn - time * 0.7 + 1.2)
        : 0.5 + 0.5 * sin(along * 1.3 + time * 1.4) * cos(along * 0.6 - time * 0.7 + 1.2);
      bandA = pow(1.0 - clamp(-d / (uTail * mix(0.6, 1.3, lobes)), 0.0, 1.0), 2.3);
    }
    bandA *= glow * uStrength * mix(0.6, 1.0, exp(-inset / 140.0));
  }

  float rimA = 0.0, hairA = 0.0, shimmer = 0.5;
  if (nearEdge) {
    vec2 edge = perimeterAt(c, uSize * 0.5, uCorner);
    float thickness = 1.0;
    if (uUneven > 0.0) thickness = max(1.0 + (rimThickness(edge.x, edge.y) - 1.0) * uUneven, 0.04);
    float hk = inset / (uRimWidth * thickness);
    float hug = exp(-hk * hk);
    float reached = 1.0 - smoothstep(-uLead * 0.7, uLead * 0.5, d);
    float kept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[12]) / w.g);
    shimmer = 0.5 + 0.5 * sin(time * 3.4 - edge.x / edge.y * 4.0 * PI);
    rimA = hug * reached * kept * rim * mix(1.0, 0.7 + 0.3 * shimmer, uPulse);
    if (uHairW > 0.0) {
      float line = 1.0 - smoothstep(uHairW * 0.5, uHairW * 0.5 + 0.75, inset);
      float hairKept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[18]) / w.g);
      hairA = line * reached * hairKept * rim * uHairO * mix(0.5, 1.0, smoothstep(0.1, 1.5, thickness)) * mix(1.0, 0.55 + 0.45 * shimmer, uPulse);
    }
  }

  float a = 1.0 - (1.0 - bandA) * (1.0 - rimA);
  float total = 1.0 - (1.0 - a) * (1.0 - hairA);
  if (total <= 0.0005) {
    outColor = vec4(0.0);
    return;
  }

  float flow = 0.62 + (ring ? turn / (2.0 * PI) : along * 0.2) + time * 0.13 + d * 0.0015 + (ring ? 0.0 : 0.05 * sin(w.q.y * 0.009 + time));
  vec3 lab = paletteAt(flow);
  float da = (d - 30.0) / 50.0;
  float db = (d + 84.0) / 72.0;
  float dc = (d + 8.0) / 26.0;
  lab = mix(lab, uAhead, 0.5 * exp(-da * da));
  lab = mix(lab, uBehind, 0.5 * exp(-db * db));
  lab.yz *= 1.22;
  lab = mix(lab, vec3(0.99, 0.0, 0.0), 0.7 * exp(-dc * dc));
  vec3 rimLab = lab;
  if (rimA > 0.0 || hairA > 0.0) {
    float aroundA = atan(c.y / uSize.y, c.x / uSize.x);
    rimLab = paletteAt(aroundA / (2.0 * PI) + time * (0.12 + 0.25 * uPulse) + inset * 0.0012);
    rimLab.yz *= 1.1;
    lab = mix(lab, rimLab, rimA / (rimA + bandA + 1e-4));
  }
  vec3 rgb = oklabToSRGB(lab);
  if (hairA > 0.0) {
    vec3 hair = mix(oklabToSRGB(rimLab), vec3(1.0), uHairWhite * (0.5 + 0.5 * shimmer));
    rgb = (rgb * a * (1.0 - hairA) + hair * hairA) / total;
  }

  float noise = dither(gl_FragCoord.xy) * 2.0 / 255.0;
  float over = clamp(total + noise, 0.0, 1.0);
  outColor = vec4(clamp(rgb + noise, 0.0, 1.0) * over, over);
}`;

const DOT_VS = `#version 300 es
in vec3 aDot;
uniform vec2 uSize;
uniform float uPoint;
out float vA;
void main() {
  vec2 clip = vec2(aDot.x / uSize.x * 2.0 - 1.0, 1.0 - aDot.y / uSize.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = uPoint;
  vA = aDot.z;
}`;

const DOT_FS = `#version 300 es
precision highp float;
in float vA;
uniform float uScale;
uniform float uPoint;
out vec4 outColor;
void main() {
  float a = fract(vA);
  float size = floor(vA) / 10.0;
  float r = length(gl_PointCoord - 0.5) * uPoint;
  float edge = size * uScale * 0.5;
  float cov = clamp(edge - r + 0.5, 0.0, 1.0);
  outColor = vec4(vec3(1.0) * a * cov, a * cov);
}`;

export function mountWaveLight(canvas: HTMLCanvasElement, options: WaveLightOptions = {}) {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
  });
  if (!gl) return () => {};

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) throw new Error("Failed to create WebGL2 shader");
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) ?? "Shader compile error";
      gl.deleteShader(sh);
      throw new Error(log);
    }
    return sh;
  };

  const createProgram = (vs: string, fs: string, attrName: string) => {
    const p = gl.createProgram();
    if (!p) throw new Error("Failed to create WebGL2 program");
    const vsh = compile(gl.VERTEX_SHADER, vs);
    const fsh = compile(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, vsh);
    gl.attachShader(p, fsh);
    gl.bindAttribLocation(p, 0, attrName);
    gl.linkProgram(p);
    gl.deleteShader(vsh);
    gl.deleteShader(fsh);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(p) ?? "Program link error";
      gl.deleteProgram(p);
      throw new Error(log);
    }
    return p;
  };

  const progLight = createProgram(QUAD_VS, LIGHT_FS, "aPos");
  const progDots = createProgram(DOT_VS, DOT_FS, "aDot");

  const quadVao = gl.createVertexArray();
  gl.bindVertexArray(quadVao);
  const qbuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, qbuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const dotVao = gl.createVertexArray();
  gl.bindVertexArray(dotVao);
  const dotBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf);
  gl.bufferData(gl.ARRAY_BUFFER, 256 * 3 * 4, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const uniformNames = [
    "uSize",
    "uPx",
    "uF",
    "uPal",
    "uPalCount",
    "uAhead",
    "uBehind",
    "uLead",
    "uTail",
    "uStrength",
    "uRimWidth",
    "uRimSoftness",
    "uCorner",
    "uUneven",
    "uPulse",
    "uHairW",
    "uHairO",
    "uHairWhite",
    "uLumps",
  ] as const;

  const uL = Object.fromEntries(
    uniformNames.map((n) => [n, gl.getUniformLocation(progLight, n)]),
  ) as Record<(typeof uniformNames)[number], WebGLUniformLocation | null>;

  const uD = {
    uSize: gl.getUniformLocation(progDots, "uSize"),
    uPoint: gl.getUniformLocation(progDots, "uPoint"),
    uScale: gl.getUniformLocation(progDots, "uScale"),
  };

  let cssW = canvas.clientWidth || 480;
  let cssH = canvas.clientHeight || 360;
  let dpr = 1;
  let pxW = 1;
  let pxH = 1;
  let scale = 1;
  let vw = 1;
  let vh = 1;

  let cornerVirtual = CONFIG.cornerRadius;

  const resize = (width?: number, height?: number) => {
    cssW = Math.max(1, width ?? canvas.clientWidth ?? 480);
    cssH = Math.max(1, height ?? canvas.clientHeight ?? 360);
    dpr = 1;
    pxW = Math.max(1, Math.round(cssW * dpr));
    pxH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }
    scale = clamp(Math.sqrt((cssW * cssH) / (393 * 852)), 0.6, 2.2);
    vw = cssW / scale;
    vh = cssH / scale;
    const host = canvas.closest<HTMLElement>(".component-modal-stage, .collection-stage") ?? canvas;
    const cssRadius = Number.parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
    cornerVirtual = cssRadius > 0 ? cssRadius / scale : CONFIG.cornerRadius;
  };
  resize();

  const initialPalette = options.palette ?? "colorful";
  let paletteIdx = Math.max(0, WAVE_PALETTES.indexOf(initialPalette));
  let ringMode = options.ringMode ?? false;
  const originNorm = { x: 0.5, y: ringMode ? 0.5 : 0.92 };
  let waveStart = performance.now();
  const particles = buildParticles(CONFIG.particleCount);
  const totalSec = totalDuration(CONFIG);
  const loopPauseSec = options.loopPauseSec ?? 0.6;
  const palFlat = new Float32Array(27);
  const fieldUniform = new Float32Array(19);
  const lumpsBuf = new Float32Array(21);
  const dotsBuf = new Float32Array(CONFIG.particleCount * 3);

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedMotionQuery.matches;

  const drawFrame = (elapsed: number) => {
    gl.viewport(0, 0, pxW, pxH);
    gl.clearColor(0.051, 0.051, 0.059, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (elapsed > totalSec) return;

    const progress = clamp(elapsed / totalSec, 0, 1);
    const ox = originNorm.x * vw;
    const oy = originNorm.y * vh;
    const spine = ringMode ? 0 : Math.min(vw * 0.24, 160);
    const st = evaluateWave(progress, ox, oy, spine, ringMode, vw, vh, CONFIG);
    const pal = paletteToOklab(WAVE_PALETTES[paletteIdx]);
    const lumps = computeRimLumps(st.time, vw, vh, cornerVirtual, CONFIG.rimPulse, lumpsBuf);
    const dotData = updateParticles(particles, st, CONFIG, scale, vw, vh, dotsBuf);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // biome-ignore lint/correctness/useHookAtTopLevel: WebGL2 gl.useProgram is not a React hook.
    gl.useProgram(progLight);
    gl.bindVertexArray(quadVao);

    gl.uniform2f(uL.uSize, vw, vh);
    gl.uniform2f(uL.uPx, pxW, pxH);
    fieldUniform.set([
      st.ox,
      st.oy,
      st.spine,
      st.radius,
      st.squash,
      st.time,
      0,
      st.swell,
      0,
      0,
      0,
      st.glow,
      st.clearRadius,
      st.rim,
      st.tilt,
      st.ring,
      0,
      st.launched,
      st.hairClearRadius,
    ]);
    gl.uniform1fv(uL.uF, fieldUniform);

    palFlat.fill(0);
    for (let i = 0; i < pal.colors.length && i < 9; i++) {
      palFlat[i * 3 + 0] = pal.colors[i][0];
      palFlat[i * 3 + 1] = pal.colors[i][1];
      palFlat[i * 3 + 2] = pal.colors[i][2];
    }
    gl.uniform3fv(uL.uPal, palFlat);
    gl.uniform1i(uL.uPalCount, pal.colors.length);
    gl.uniform3fv(uL.uAhead, pal.ahead);
    gl.uniform3fv(uL.uBehind, pal.behind);

    gl.uniform1f(uL.uLead, CONFIG.lead);
    gl.uniform1f(uL.uTail, CONFIG.tail);
    gl.uniform1f(uL.uStrength, CONFIG.strength);
    gl.uniform1f(uL.uRimWidth, CONFIG.rimWidth);
    gl.uniform1f(uL.uRimSoftness, CONFIG.rimSoftness);
    gl.uniform1f(uL.uCorner, cornerVirtual);
    gl.uniform1f(uL.uUneven, CONFIG.rimUnevenness);
    gl.uniform1f(uL.uPulse, CONFIG.rimPulse);
    gl.uniform1f(uL.uHairW, CONFIG.hairlineWidth / Math.sqrt(scale));
    gl.uniform1f(uL.uHairO, CONFIG.hairlineOpacity);
    gl.uniform1f(uL.uHairWhite, CONFIG.hairlineWhite);
    gl.uniform3fv(uL.uLumps, lumps);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (dotData.count > 0) {
      // biome-ignore lint/correctness/useHookAtTopLevel: WebGL2 gl.useProgram is not a React hook.
      gl.useProgram(progDots);
      gl.bindVertexArray(dotVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dotData.data.subarray(0, dotData.count * 3));
      const ptPx = Math.ceil(6 * dpr);
      gl.uniform2f(uD.uSize, vw, vh);
      gl.uniform1f(uD.uPoint, ptPx);
      gl.uniform1f(uD.uScale, pxW / vw);
      gl.drawArrays(gl.POINTS, 0, dotData.count);
    }
  };

  const triggerWave = (nx: number, ny: number, isRing: boolean) => {
    originNorm.x = clamp(nx, 0, 1);
    originNorm.y = clamp(ny, 0, 1);
    ringMode = isRing;
    waveStart = performance.now();
    if (reducedMotion) drawFrame(totalSec * 0.28);
  };

  const onPointerDown = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    triggerWave(nx, ny, ny < 0.78);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key >= "1" && e.key <= "5") {
      paletteIdx = Number(e.key) - 1;
      waveStart = performance.now();
      if (reducedMotion) drawFrame(totalSec * 0.28);
    } else if (e.code === "Space") {
      e.preventDefault();
      triggerWave(0.5, ringMode ? 0.5 : 0.92, ringMode);
    } else if (e.key === "m" || e.key === "M") {
      ringMode = !ringMode;
      triggerWave(0.5, ringMode ? 0.5 : 0.92, ringMode);
    }
  };

  const observer = new ResizeObserver(([entry]) => {
    resize(entry.contentRect.width, entry.contentRect.height);
    if (reducedMotion) drawFrame(totalSec * 0.28);
  });
  observer.observe(canvas);

  if (options.interactive !== false) {
    canvas.addEventListener("pointerdown", onPointerDown);
  }
  if (options.keyboardShortcuts) {
    window.addEventListener("keydown", onKeyDown);
  }

  let rafId = 0;
  let disposed = false;
  let inViewport = true;
  let pausedAt: number | null = null;
  const insideDialog = Boolean(canvas.closest('[role="dialog"]'));

  const isOccludedByDialog = () =>
    !insideDialog && Boolean(document.querySelector('[role="dialog"][data-state="open"]'));

  const shouldRun = () =>
    !disposed && !reducedMotion && inViewport && !document.hidden && !isOccludedByDialog();

  const render = (now: number) => {
    rafId = 0;
    if (!shouldRun()) {
      if (pausedAt === null) pausedAt = now;
      return;
    }
    if (pausedAt !== null) {
      waveStart += now - pausedAt;
      pausedAt = null;
    }
    const elapsed = (now - waveStart) / 1000;
    if (elapsed > totalSec + loopPauseSec) {
      waveStart = now;
    }
    drawFrame(elapsed);
    rafId = requestAnimationFrame(render);
  };

  const syncLoop = () => {
    if (disposed) return;
    if (reducedMotion) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      drawFrame(totalSec * 0.28);
      return;
    }
    if (shouldRun()) {
      if (!rafId) rafId = requestAnimationFrame(render);
    } else {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (pausedAt === null) pausedAt = performance.now();
    }
  };

  const intersectionObserver = new IntersectionObserver(([entry]) => {
    inViewport = entry.isIntersecting;
    syncLoop();
  });
  intersectionObserver.observe(canvas);

  const dialogObserver = insideDialog
    ? null
    : new MutationObserver(() => {
        syncLoop();
      });
  dialogObserver?.observe(document.body, {
    childList: true,
    attributes: true,
    attributeFilter: ["data-scroll-locked"],
  });

  const onVisibilityChange = () => syncLoop();
  document.addEventListener("visibilitychange", onVisibilityChange);

  const onMotionChange = (e: MediaQueryListEvent) => {
    reducedMotion = e.matches;
    pausedAt = null;
    if (!reducedMotion) waveStart = performance.now();
    syncLoop();
  };
  reducedMotionQuery.addEventListener("change", onMotionChange);

  syncLoop();

  return () => {
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    observer.disconnect();
    intersectionObserver.disconnect();
    dialogObserver?.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    canvas.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("keydown", onKeyDown);
    reducedMotionQuery.removeEventListener("change", onMotionChange);
    gl.deleteBuffer(qbuf);
    gl.deleteBuffer(dotBuf);
    gl.deleteVertexArray(quadVao);
    gl.deleteVertexArray(dotVao);
    gl.deleteProgram(progLight);
    gl.deleteProgram(progDots);
  };
}
