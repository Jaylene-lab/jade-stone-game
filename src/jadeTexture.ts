// Photoreal-ish jadeite interior, rendered once per stone into a cached
// image. The old rendering was layered SVG ellipses under blur/turbulence
// filters: it looked like clip-art and, worse, the filters repainted on
// every drag frame, which is what made template dragging stutter.
//
// This renderer paints the same deterministic interior the game logic
// uses (jadeFeatures: drifts, white flesh, cotton, crack, spots — so
// what the player sees is exactly what buyer bids and placement scoring
// think is there), but as mineral texture:
//   - domain-warped fractal pooling, so colour zones flow and feather
//     instead of ending in ellipse edges
//   - crystal grain （晶体颗粒） sized by 种水： visible granular sparkle in
//     豆种， melting away through 糯种 to nothing in 玻璃种
//   - milky fog in low-clarity flesh, deep saturated glow in high
//     clarity — depth from translucency, NOT from a white gloss blob
//     (the player asked for the highlight gone: it hid the jade)
//   - 种水 traits a learner can actually tell apart: 豆种 coarse dry
//     crystal facets （翠性）, 糯化/起胶 soft glue-like internal pooling,
//     油性 warm oily lustre, 冰种 clear saturated depth, 玻璃起荧 a
//     tinted fluorescent rim, 起刚 crisp rigid contrast, 金丝种
//     directional colour silk. Every glow is tinted by the jade's own
//     colour — never a white highlight, never saw-mark stripes.
//   - cotton as flossy speckle, snowflake cotton as soft flakes,
//     癣 as dark mineral spots with brown halos, 石纹 as faint healed
//     hairlines, cracks as a dark jagged core in a pale stress halo
//
// Soft layers are shaded at half resolution and upsampled; the crack
// core, crystal grain and mineral speckle stay full resolution. The
// result is a plain <img> the compositor can move for free.

import { colorByKey, textureByKey } from "./game/catalog";
import { jadeFeatures } from "./game/features";

type RGB = [number, number, number];

function hexRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// exp(-x) lookup for splat falloffs; x beyond the table is ~0 anyway
const EXP_TABLE = new Float32Array(512);
for (let i = 0; i < EXP_TABLE.length; i++) EXP_TABLE[i] = Math.exp(-i / 100);
function expNeg(x: number): number {
  const idx = (x * 100) | 0;
  return idx >= EXP_TABLE.length ? 0 : (EXP_TABLE[idx] ?? 0);
}

function smoothstep(a: number, b: number, v: number): number {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Seeded value noise + fbm. Coordinates are slab space (0..100). */
function makeNoise(seed: number) {
  const s = (seed * 2654435761) >>> 0;
  const hash = (ix: number, iy: number): number => {
    let h = (ix * 374761393 + iy * 668265263 + s) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const grid = new Float32Array(256 * 256);
  for (let iy = 0; iy < 256; iy++) {
    for (let ix = 0; ix < 256; ix++) grid[iy * 256 + ix] = hash(ix, iy);
  }
  const noise = (x: number, y: number): number => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const gx = ix & 255;
    const gy = (iy & 255) * 256;
    const gx1 = (ix + 1) & 255;
    const gy1 = ((iy + 1) & 255) * 256;
    const a = grid[gy + gx] ?? 0;
    const b = grid[gy + gx1] ?? 0;
    const c = grid[gy1 + gx] ?? 0;
    const d = grid[gy1 + gx1] ?? 0;
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  const fbm = (x: number, y: number, octaves: number): number => {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let fx = x;
    let fy = y;
    for (let i = 0; i < octaves; i++) {
      sum += amp * noise(fx, fy);
      norm += amp;
      fx = fx * 2.03 + 11.7;
      fy = fy * 2.03 + 5.3;
      amp *= 0.5;
    }
    return sum / norm;
  };
  return { hash, noise, fbm };
}

/** Subdivide a polyline and jitter it sideways, so a crack wanders and
 *  kinks like a real fracture instead of a bent wire. Endpoints and the
 *  overall path stay put — the game logic's crack is still this crack. */
function jitterLine(
  points: { x: number; y: number }[],
  seed: number,
  amount: number,
): { x: number; y: number }[] {
  let a = (seed * 1103515245 + 12345) >>> 0;
  const rand = () => {
    a = (Math.imul(a, 1103515245) + 12345) >>> 0;
    return a / 4294967296;
  };
  const out: { x: number; y: number }[] = [];
  for (let s = 0; s + 1 < points.length; s++) {
    const p = points[s];
    const q = points[s + 1];
    if (!p || !q) continue;
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const steps = Math.max(2, Math.round(len / 3.2));
    const nx = len > 0 ? -(q.y - p.y) / len : 0;
    const ny = len > 0 ? (q.x - p.x) / len : 0;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const off = i === 0 ? 0 : (rand() - 0.5) * 2 * amount;
      out.push({
        x: p.x + (q.x - p.x) * t + nx * off,
        y: p.y + (q.y - p.y) * t + ny * off,
      });
    }
  }
  const last = points[points.length - 1];
  if (last) out.push(last);
  return out;
}

export interface JadeTextureOpts {
  /** 0 = just under the skin, 1 = ground deep into the stone. Colour
   *  roots and drifts strengthen or fade with depth (seed decides
   *  which — that uncertainty is the gamble), and buried features
   *  parallax a hair, the way a deeper layer sits offset. */
  depth?: number;
  /** wet / freshly polished: saturated, darker, fog and cotton
   *  quieter. Dry: powdery, paler, cotton chalkier. */
  wet?: boolean;
}

/** -1..1: does this stone's colour deepen (+) or fade (-) as you
 *  grind deeper? Deterministic from the seed, magnitude 0.35..1. */
export function depthDirection(seed: number): number {
  let h = (seed * 2654435761) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  const v = ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  return (v < 0.5 ? -1 : 1) * (0.35 + Math.abs(v - 0.5) * 1.3);
}

/**
 * Render the interior of one stone to RGBA pixels (square, slab space
 * 0..100 across). Pure math — no DOM — so it can be benchmarked and
 * eyeballed outside the browser.
 */
export function renderJadePixels(
  seed: number,
  colorKey: string,
  textureKey: string,
  flawKey: string,
  size: number,
  opts: JadeTextureOpts = {},
): Uint8ClampedArray<ArrayBuffer> {
  const depth = clamp01(opts.depth ?? 0.45);
  const wet = opts.wet ?? false;
  const depthDir = depthDirection(seed);
  // buried features sit offset from their skin projection; grinding
  // deeper walks them a little way across the face
  const parX = ((seed * 7919) % 200) / 100 - 1;
  const parY = ((seed * 104729) % 200) / 100 - 1;
  const shiftX = parX * depth * 1.5;
  const shiftY = parY * depth * 1.5;
  const rootK = 0.82 + depth * (depthDir > 0 ? 0.6 : -0.38) * Math.abs(depthDir);
  const driftK = 0.85 + depth * (depthDir > 0 ? 0.45 : -0.3) * Math.abs(depthDir);
  const color = colorByKey(colorKey);
  const texture = textureByKey(textureKey);
  const f = jadeFeatures(seed, colorKey, textureKey, flawKey);
  const { hash, noise, fbm } = makeNoise(seed);
  const pattern = color.pattern;
  const clarity = texture.clarity;
  const grain = texture.grain;
  /* 种水 traits, keyed so look-alike clarity values still render
     differently — this is what makes the atlas teachable:
     起胶 (glue) vs 油性 (oily) vs 蛋清 (egg-white) vs 起荧
     (fluorescent rim) vs 起刚 (rigid contrast) vs 金丝 (silk). */
  const tKey = texture.key;
  const glueAmt =
    tKey === "qi-jiao"
      ? 1
      : tKey === "gao-nuo-hua"
        ? 0.75
        : tKey === "nuo-hua"
          ? 0.5
          : tKey === "bing-nuo" || tKey === "nuo-ice"
            ? 0.3
            : 0;
  const oilyAmt = tKey === "you-xing" ? 1 : tKey === "you-dou" ? 0.45 : 0;
  const eggAmt = tKey === "dan-qing" ? 1 : tKey === "fen-nuo" ? 0.4 : 0;
  const fluorAmt =
    tKey === "qi-ying"
      ? 1
      : tKey === "glass" || tKey === "long-shi"
        ? 0.65
        : tKey === "bing-bo" || tKey === "zhun-bo-li"
          ? 0.5
          : tKey === "high-ice"
            ? 0.3
            : 0;
  const rigidAmt =
    tKey === "qi-gang"
      ? 1
      : tKey === "lao-keng"
        ? 0.65
        : tKey === "bing-bo" || tKey === "lao-zhong"
          ? 0.45
          : 0;
  const silkAmt = tKey === "jin-si-zhong" ? 1 : 0;
  const dryAmt = Math.max(0, 0.35 - clarity) / 0.35; // 干豆系 matte dryness
  const paleGround =
    pattern === "white-base" ||
    pattern === "drift" ||
    pattern === "patch" ||
    pattern === "ink" ||
    pattern === "gilded";

  const stops = color.stops.map(hexRgb) as [RGB, RGB, RGB];
  const accents = color.accents.map(hexRgb);
  const accentAt = (i: number): RGB =>
    accents[((i % accents.length) + accents.length) % accents.length] ?? stops[2];
  const driftColor: RGB = pattern === "drift" ? accentAt(0) : stops[2];

  const S = size;
  const H = Math.max(48, S >> 1); // soft-layer resolution
  const hpx = 100 / H;
  const px = 100 / S;

  /* ---- half-res pass 1: domain warp, so feature edges wobble ---- */
  const warpAmt =
    pattern === "drift"
      ? 17
      : pattern === "banded" || pattern === "veined"
        ? 5
        : pattern === "speckled"
          ? 6
          : pattern === "patch" || pattern === "ink" || pattern === "gilded"
            ? 9
            : 13;
  const warpX = new Float32Array(H * H);
  const warpY = new Float32Array(H * H);
  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) * hpx;
    for (let x = 0; x < H; x++) {
      const u = (x + 0.5) * hpx;
      const i = y * H + x;
      warpX[i] = u + (fbm(u * 0.032 + 13.7, v * 0.032 + 7.1, 2) - 0.5) * warpAmt;
      warpY[i] = v + (fbm(u * 0.032 + 41.3, v * 0.032 + 19.9, 2) - 0.5) * warpAmt;
    }
  }

  /* ---- half-res pass 2: splat the game's features into soft fields ---- */
  const whiteF = new Float32Array(H * H);
  const fogF = new Float32Array(H * H);
  const cottonF = new Float32Array(H * H);
  const darkF = new Float32Array(H * H);
  const accR = new Float32Array(H * H);
  const accG = new Float32Array(H * H);
  const accB = new Float32Array(H * H);
  const accA = new Float32Array(H * H);
  const crackHalo = new Float32Array(H * H);

  const splatBlob = (
    field: Float32Array,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rotDeg: number,
    strength: number,
    hard = false,
  ) => {
    const rad = (rotDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const fReach = hard ? 1.3 : 1.55;
    const reachX =
      Math.sqrt((rx * cos) ** 2 + (ry * sin) ** 2) * fReach + warpAmt * 0.55;
    const reachY =
      Math.sqrt((rx * sin) ** 2 + (ry * cos) ** 2) * fReach + warpAmt * 0.55;
    const x0 = Math.max(0, Math.floor((cx - reachX) / hpx));
    const x1 = Math.min(H - 1, Math.ceil((cx + reachX) / hpx));
    const y0 = Math.max(0, Math.floor((cy - reachY) / hpx));
    const y1 = Math.min(H - 1, Math.ceil((cy + reachY) / hpx));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * H + x;
        const dx = (warpX[i] ?? 0) - cx;
        const dy = (warpY[i] ?? 0) - cy;
        const lx = (dx * cos + dy * sin) / rx;
        const ly = (-dx * sin + dy * cos) / ry;
        const d2 = lx * lx + ly * ly;
        if (d2 > 2.4) continue;
        const w = hard
          ? strength * smoothstep(1.14, 0.66, Math.sqrt(d2))
          : strength * expNeg(d2 * 1.9);
        field[i] = (field[i] ?? 0) + w;
      }
    }
  };

  const splatAccentBlob = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rotDeg: number,
    strength: number,
    rgb: RGB,
    hard = false,
  ) => {
    const rad = (rotDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const fReach = hard ? 1.3 : 1.55;
    const reachX =
      Math.sqrt((rx * cos) ** 2 + (ry * sin) ** 2) * fReach + warpAmt * 0.55;
    const reachY =
      Math.sqrt((rx * sin) ** 2 + (ry * cos) ** 2) * fReach + warpAmt * 0.55;
    const x0 = Math.max(0, Math.floor((cx - reachX) / hpx));
    const x1 = Math.min(H - 1, Math.ceil((cx + reachX) / hpx));
    const y0 = Math.max(0, Math.floor((cy - reachY) / hpx));
    const y1 = Math.min(H - 1, Math.ceil((cy + reachY) / hpx));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * H + x;
        const dx = (warpX[i] ?? 0) - cx;
        const dy = (warpY[i] ?? 0) - cy;
        const lx = (dx * cos + dy * sin) / rx;
        const ly = (-dx * sin + dy * cos) / ry;
        const d2 = lx * lx + ly * ly;
        if (d2 > 2.4) continue;
        const w = hard
          ? strength * smoothstep(1.14, 0.66, Math.sqrt(d2))
          : strength * expNeg(d2 * 1.9);
        if (w <= 0.001) continue;
        accR[i] = (accR[i] ?? 0) + rgb[0] * w;
        accG[i] = (accG[i] ?? 0) + rgb[1] * w;
        accB[i] = (accB[i] ?? 0) + rgb[2] * w;
        accA[i] = (accA[i] ?? 0) + w;
      }
    }
  };

  /** Splat a polyline with gaussian falloff into a half-res field
   *  (or the accent accumulation when rgb is given). Unwarped: a crack
   *  must sit exactly where the game says it sits. */
  const splatLineH = (
    field: Float32Array,
    points: { x: number; y: number }[],
    width: number,
    strength: number,
    rgb?: RGB,
  ) => {
    const reach = width * 3;
    for (let s = 0; s + 1 < points.length; s++) {
      const a = points[s];
      const b = points[s + 1];
      if (!a || !b) continue;
      const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - reach) / hpx));
      const x1 = Math.min(H - 1, Math.ceil((Math.max(a.x, b.x) + reach) / hpx));
      const y0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - reach) / hpx));
      const y1 = Math.min(H - 1, Math.ceil((Math.max(a.y, b.y) + reach) / hpx));
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy || 1;
      for (let y = y0; y <= y1; y++) {
        const v = (y + 0.5) * hpx;
        for (let x = x0; x <= x1; x++) {
          const u = (x + 0.5) * hpx;
          const t = Math.max(0, Math.min(1, ((u - a.x) * dx + (v - a.y) * dy) / len2));
          const dist = Math.hypot(u - (a.x + t * dx), v - (a.y + t * dy));
          if (dist > reach) continue;
          const w = strength * expNeg(((dist / width) ** 2) * 1.5);
          const i = y * H + x;
          if (rgb) {
            accR[i] = (accR[i] ?? 0) + rgb[0] * w;
            accG[i] = (accG[i] ?? 0) + rgb[1] * w;
            accB[i] = (accB[i] ?? 0) + rgb[2] * w;
            accA[i] = (accA[i] ?? 0) + w;
          } else if (w > (field[i] ?? 0)) {
            field[i] = w;
          }
        }
      }
    }
  };

  for (const b of f.fog) splatBlob(fogF, b.cx, b.cy, Math.min(b.rx, 22), Math.min(b.ry, 22), b.rot, b.o);
  for (const b of f.whitePatches) {
    splatBlob(whiteF, b.cx, b.cy, Math.min(b.rx, 24), Math.min(b.ry, 24), b.rot, b.o * 1.15);
  }
  for (const b of f.accentPatches) {
    splatAccentBlob(
      b.cx + shiftX, b.cy + shiftY, b.rx, b.ry, b.rot,
      b.o * (pattern === "multi" ? 1.5 : pattern === "ink" ? 1.4 : 1.15),
      accentAt(b.accent),
      b.hard,
    );
  }
  for (const b of f.drifts) {
    // 飘花向内延伸： the drift is a ribbon diving into the stone —
    // a fading tail walks toward the centre and shrinks with depth,
    // so grinding deeper follows the colour in instead of ending it
    splatAccentBlob(b.cx + shiftX, b.cy + shiftY, b.rx, b.ry, b.rot, b.o * 0.95 * driftK, driftColor);
    for (let tStep = 1; tStep <= 2; tStep++) {
      const pull = tStep * (0.16 + depth * 0.1);
      splatAccentBlob(
        b.cx + shiftX + (50 - b.cx) * pull,
        b.cy + shiftY + (50 - b.cy) * pull,
        b.rx * (1 - tStep * 0.24),
        b.ry * (1 - tStep * 0.24),
        b.rot,
        b.o * 0.42 * driftK * (1 - tStep * 0.3),
        driftColor,
      );
    }
  }
  const bandBaseColor: RGB = [
    (stops[1][0] + stops[2][0]) / 2,
    (stops[1][1] + stops[2][1]) / 2,
    (stops[1][2] + stops[2][2]) / 2,
  ];
  for (const band of f.bands) {
    const rgb = band.accent >= 0 ? accentAt(band.accent) : bandBaseColor;
    splatLineH(accA, band.points, band.width * 0.9, band.o * 0.62, rgb);
  }
  for (const root of f.roots) {
    const deep: RGB = [stops[2][0] * 0.82, stops[2][1] * 0.82, stops[2][2] * 0.82];
    // 色根： wide saturated halo, dense core, feathered rim — colour
    // with somewhere to come from, not a painted dot
    splatAccentBlob(root.cx + shiftX, root.cy + shiftY, root.r * 2.5, root.r * 1.9, 0, root.o * 0.34 * rootK, stops[1]);
    splatAccentBlob(root.cx + shiftX, root.cy + shiftY, root.r * 1.6, root.r * 1.2, 0, root.o * 0.8 * rootK, stops[2]);
    splatAccentBlob(root.cx + shiftX, root.cy + shiftY, root.r, root.r * 0.78, 0, root.o * rootK, deep);
    for (const t of root.tendrils) {
      splatLineH(accA, t, 1.5, root.o * 0.3, stops[2]);
    }
  }
  for (const b of f.floss) {
    splatBlob(fogF, b.cx, b.cy, b.rx, b.ry, b.rot, b.o * 0.9);
    splatBlob(cottonF, b.cx, b.cy, b.rx * 0.8, b.ry * 0.8, b.rot, b.o * 0.55);
  }
  for (const c of f.cotton) {
    splatBlob(cottonF, c.cx + shiftX, c.cy + shiftY, c.r * 1.7, c.r * 1.35, 0, c.o * 0.85);
  }
  for (const s of f.snow) {
    // snowflake cotton: distinct round flakes suspended in clear
    // flesh — a soft halo plus a denser core, so each flake reads as
    // a separate snowflake, not as general cotton fog
    splatBlob(cottonF, s.cx + shiftX, s.cy + shiftY, s.r * 1.6, s.r * 1.6, 0, s.o * 0.45);
    splatBlob(cottonF, s.cx + shiftX, s.cy + shiftY, s.r * 0.66, s.r * 0.66, 0, s.o * 1.25);
  }
  for (const s of f.darkSpots) {
    splatBlob(darkF, s.cx + shiftX, s.cy + shiftY, s.r * 2.3, s.r * 2.3, 0, s.o * 0.3);
    splatBlob(darkF, s.cx + shiftX, s.cy + shiftY, s.r, s.r, 0, s.o * 1.15);
  }
  for (const line of f.stoneLines) {
    // 石纹 healed lines: a faint pale hairline only — no dark core.
    // That absence is exactly how a learner tells 石纹 from 裂.
    splatLineH(crackHalo, jitterLine(line, seed + 17, 0.5), 0.45, 0.5);
  }
  const crackPts = f.crack ? jitterLine(f.crack, seed + 31, 0.85) : null;
  const branchPts = f.crackBranch ? jitterLine(f.crackBranch, seed + 47, 0.7) : null;
  if (crackPts) splatLineH(crackHalo, crackPts, 2.1, 1);
  if (branchPts) splatLineH(crackHalo, branchPts, 1.8, 0.85);

  /* ---- half-res pass 3: base flesh shading ---- */
  const baseR = new Float32Array(H * H);
  const baseG = new Float32Array(H * H);
  const baseB = new Float32Array(H * H);
  const whiteFlesh: RGB = [246, 248, 240];
  const fogColor: RGB = [247, 244, 234];
  const poolRange: Record<string, [number, number]> = {
    full: [0.18, 0.95],
    "white-base": [0.0, 0.45],
    drift: [0.0, 0.38],
    patch: [0.0, 0.3],
    mottled: [0.25, 1.05],
    ink: [0.0, 0.38],
    dark: [0.62, 1.0],
    multi: [0.05, 0.55],
    gilded: [0.0, 0.32],
    banded: [0.3, 0.9],
    speckled: [0.1, 0.55],
    gradient: [0.05, 0.9],
    veined: [0.05, 0.5],
  };
  const [poolLo, poolHi] = poolRange[pattern] ?? [0.1, 0.8];
  // dry 豆/干白 flesh is powdery and matte; egg-white 糯 keeps a
  // milky translucency even though it is fairly clear
  const milk =
    ((1 - clarity) * (paleGround ? 0.07 : 0.16) + dryAmt * 0.05 + eggAmt * 0.05) *
    (wet ? 0.62 : 1.12);
  const fogScale =
    ((paleGround ? 0.5 : 0.85) * (0.55 + (1 - clarity) * 0.75) +
      dryAmt * 0.18) *
    (wet ? 0.7 : 1.08);
  // clear material pools with crisp, deep colour zones; dry material
  // stays flat and washed — contrast itself is a 种水 signal
  const poolContrast = 0.78 + clarity * 0.5 + rigidAmt * 0.12;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < H; x++) {
      const i = y * H + x;
      const pu = warpX[i] ?? 0;
      const pv = warpY[i] ?? 0;
      const pool = fbm(pu * 0.026 + 3.1, pv * 0.026 + 8.4, 3);
      const detail = fbm(pu * 0.105 + 9.2, pv * 0.105 + 3.6, 3);
      let t =
        poolLo +
        (poolHi - poolLo) * pool +
        (detail - 0.5) * (paleGround ? 0.24 : 0.38);
      if (pattern === "gradient") {
        // 糖玉/翠青： colour deepens steadily across the stone, with
        // the pooling noise only feathering the boundary
        t = 0.04 + (pu / 100) * 0.88 + (pool - 0.5) * 0.34 + (detail - 0.5) * 0.16;
      }
      if (!paleGround) t = 0.5 + (t - 0.5) * poolContrast;
      // grinding deeper: this stone's colour浓 or淡 — the same
      // direction the roots and drifts follow
      t += depthDir * (depth - 0.45) * 0.09;
      t = clamp01(t);

      let r: number;
      let g: number;
      let b: number;
      if (t < 0.5) {
        const k = t * 2;
        r = stops[0][0] + (stops[1][0] - stops[0][0]) * k;
        g = stops[0][1] + (stops[1][1] - stops[0][1]) * k;
        b = stops[0][2] + (stops[1][2] - stops[0][2]) * k;
      } else {
        const k = (t - 0.5) * 2;
        r = stops[1][0] + (stops[2][0] - stops[1][0]) * k;
        g = stops[1][1] + (stops[2][1] - stops[1][1]) * k;
        b = stops[1][2] + (stops[2][2] - stops[1][2]) * k;
      }

      const whiteA = clamp01((whiteF[i] ?? 0) * 0.95);
      if (whiteA > 0.01) {
        const k = whiteA * (pattern === "patch" ? 0.9 : 0.72);
        r += (whiteFlesh[0] - r) * k;
        g += (whiteFlesh[1] - g) * k;
        b += (whiteFlesh[2] - b) * k;
      }

      const aSum = accA[i] ?? 0;
      if (aSum > 0.004) {
        const alpha = 1 - Math.exp(-aSum * 1.65);
        const vary = 0.82 + detail * 0.38;
        const ar = ((accR[i] ?? 0) / aSum) * vary;
        const ag = ((accG[i] ?? 0) / aSum) * vary;
        const ab = ((accB[i] ?? 0) / aSum) * vary;
        r += (ar - r) * alpha;
        g += (ag - g) * alpha;
        b += (ab - b) * alpha;
        if (pattern === "patch" || pattern === "ink") {
          const rim = alpha * (1 - alpha) * 4;
          const darken = 1 - rim * 0.1;
          r *= darken;
          g *= darken;
          b *= darken;
        }
      }

      if (pattern === "dark") {
        const glow = clamp01(aSum) * clarity;
        r += stops[1][0] * glow * 0.35;
        g += stops[1][1] * glow * 0.5;
        b += stops[1][2] * glow * 0.35;
      }

      const fogA = clamp01((fogF[i] ?? 0) * fogScale + milk * 0.55);
      if (fogA > 0.01) {
        const k = fogA * 0.6;
        r += (fogColor[0] - r) * k;
        g += (fogColor[1] - g) * k;
        b += (fogColor[2] - b) * k;
      }

      baseR[i] = r;
      baseG[i] = g;
      baseB[i] = b;
    }
  }

  /* ---- full-res crack core (thin, must stay crisp) ---- */
  const crackCore = new Float32Array(S * S);
  const splatCore = (
    points: { x: number; y: number }[],
    width: number,
    strength: number,
  ) => {
    const reach = width * 3;
    for (let s = 0; s + 1 < points.length; s++) {
      const a = points[s];
      const b = points[s + 1];
      if (!a || !b) continue;
      const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - reach) / px));
      const x1 = Math.min(S - 1, Math.ceil((Math.max(a.x, b.x) + reach) / px));
      const y0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - reach) / px));
      const y1 = Math.min(S - 1, Math.ceil((Math.max(a.y, b.y) + reach) / px));
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy || 1;
      for (let y = y0; y <= y1; y++) {
        const v = (y + 0.5) * px;
        for (let x = x0; x <= x1; x++) {
          const u = (x + 0.5) * px;
          const t = Math.max(0, Math.min(1, ((u - a.x) * dx + (v - a.y) * dy) / len2));
          const dist = Math.hypot(u - (a.x + t * dx), v - (a.y + t * dy));
          if (dist > reach) continue;
          const w = strength * expNeg(((dist / width) ** 2) * 1.6);
          const i = y * S + x;
          if (w > (crackCore[i] ?? 0)) crackCore[i] = w;
        }
      }
    }
  };
  if (crackPts) splatCore(crackPts, 0.38, 0.92);
  if (branchPts) splatCore(branchPts, 0.32, 0.85);
  for (const line of f.microCracks) {
    splatCore(jitterLine(line, seed + 61, 0.5), 0.32, 0.55);
  }

  /* ---- full-res finish: upsample + fine detail ---- */
  const out = new Uint8ClampedArray(S * S * 4);
  const cottonColor: RGB = [238, 243, 234];
  const darkColor: RGB = [32, 26, 18];
  const darkHaloColor: RGB = [96, 72, 44]; // 癣点 brown mineral halo
  const crackColor: RGB = [26, 22, 18];
  // coarse 豆种 crystals are big enough to read as 苍蝇翅 facets;
  // glassy material has effectively no cells at all
  const cellSize = 0.5 + grain * 1.9;
  const cellAmp = Math.pow(grain, 1.25) * 0.09;
  const satScale =
    (paleGround ? 0.95 + clarity * 0.3 : 0.8 + clarity * 0.48) *
    (1 - dryAmt * 0.16) *
    (wet ? 1.08 : 0.92);
  const scaleH = H / S;

  const sample = (field: Float32Array, fx: number, fy: number): number => {
    const x0 = Math.max(0, Math.min(H - 1, Math.floor(fx)));
    const y0 = Math.max(0, Math.min(H - 1, Math.floor(fy)));
    const x1 = Math.min(H - 1, x0 + 1);
    const y1 = Math.min(H - 1, y0 + 1);
    const tx = clamp01(fx - x0);
    const ty = clamp01(fy - y0);
    const a = field[y0 * H + x0] ?? 0;
    const b = field[y0 * H + x1] ?? 0;
    const c = field[y1 * H + x0] ?? 0;
    const d = field[y1 * H + x1] ?? 0;
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };

  for (let y = 0; y < S; y++) {
    const v = (y + 0.5) * px;
    const fy = (y + 0.5) * scaleH - 0.5;
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) * px;
      const fx = (x + 0.5) * scaleH - 0.5;
      const i = y * S + x;

      let r = sample(baseR, fx, fy);
      let g = sample(baseG, fx, fy);
      let b = sample(baseB, fx, fy);

      // cotton: flossy speckle, broken up by fine noise. In clear
      // flesh cotton stands out sharply; in dry flesh it merges
      // into the general powderiness.
      const cottonBase = sample(cottonF, fx, fy);
      if (cottonBase > 0.02) {
        const floss = noise(u * 0.5 + 21.5, v * 0.5 + 4.9);
        const k =
          clamp01(cottonBase * (0.3 + floss * 1.35)) *
          (0.6 + clarity * 0.24) *
          (wet ? 0.78 : 1.06);
        r += (cottonColor[0] - r) * k;
        g += (cottonColor[1] - g) * k;
        b += (cottonColor[2] - b) * k;
      }

      const darkA = clamp01(sample(darkF, fx, fy));
      if (darkA > 0.01) {
        // 癣/黑点： near-black core, brown mineral halo at the fringe
        const core = smoothstep(0.18, 0.75, darkA);
        const tr = darkHaloColor[0] + (darkColor[0] - darkHaloColor[0]) * core;
        const tg = darkHaloColor[1] + (darkColor[1] - darkHaloColor[1]) * core;
        const tb = darkHaloColor[2] + (darkColor[2] - darkHaloColor[2]) * core;
        const k = darkA * 0.92;
        r += (tr - r) * k;
        g += (tg - g) * k;
        b += (tb - b) * k;
      }

      const haloA = clamp01(sample(crackHalo, fx, fy));
      if (haloA > 0.01) {
        const k = haloA * 0.4;
        r += ((stops[0][0] * 0.55 + 105) - r) * k;
        g += ((stops[0][1] * 0.55 + 105) - g) * k;
        b += ((stops[0][2] * 0.55 + 100) - b) * k;
      }
      // 光在玉里走： cotton and crack planes block the light travelling
      // through the flesh, throwing a soft shadow just beside them.
      // Clearer material carries light further, so the shadow reads
      // stronger exactly where 种水 is good.
      const blockShadow =
        clamp01(sample(cottonF, fx - 1.4, fy - 1.1)) * 0.13 +
        clamp01(sample(crackHalo, fx - 1.1, fy - 0.9)) * 0.1;
      if (blockShadow > 0.01) {
        const mult = 1 - blockShadow * (0.45 + clarity * 0.75);
        r *= mult;
        g *= mult;
        b *= mult;
      }
      const coreA = clamp01(crackCore[i] ?? 0);
      if (coreA > 0.01) {
        const k = coreA * 0.93;
        r += (crackColor[0] - r) * k;
        g += (crackColor[1] - g) * k;
        b += (crackColor[2] - b) * k;
      }

      // crystal grain （翠性）: each crystal a slightly different tone,
      // faintly darker at boundaries. Coarse sparkle in 豆种， gone in
      // 玻璃种. Rotated + jittered so cells never form a tile grid.
      if (cellAmp > 0.004) {
        // elongated cells （苍蝇翅）: stretched along one axis, jittered
        // so they never form a tile grid or saw-mark stripes
        const gu =
          ((u * 0.866 + v * 0.5) / cellSize) * 0.62 +
          (noise(u * 0.3, v * 0.3) - 0.5) * 1.3;
        const gv =
          (-u * 0.5 + v * 0.866) / cellSize +
          (noise(u * 0.3 + 31, v * 0.3 + 17) - 0.5) * 1.3;
        const cellTone = hash(Math.floor(gu), Math.floor(gv)) - 0.5;
        const fu = Math.min(gu - Math.floor(gu), Math.ceil(gu) - gu);
        const fv = Math.min(gv - Math.floor(gv), Math.ceil(gv) - gv);
        const edge = 1 - smoothstep(0, 0.24, Math.min(fu, fv));
        // a few coarse crystals catch the light as tinted facets —
        // brightness from the crystal itself, never a white gloss
        const facet =
          grain > 0.5 && cellTone > 0.34 ? (cellTone - 0.34) * grain * 0.22 : 0;
        const mult =
          1 + cellTone * cellAmp * 2 - edge * grain * 0.09 + facet;
        r *= mult;
        g *= mult;
        b *= mult;
      }

      // 洒金： gold flecks suspended in the flesh, two sizes of flake
      if (pattern === "gilded") {
        for (const [scale, thresh, radius] of [
          [1.9, 0.87, 0.3],
          [0.85, 0.93, 0.52],
        ] as const) {
          const gx = Math.floor(u * scale);
          const gy = Math.floor(v * scale);
          const h = hash(gx * 3 + 11, gy * 3 + 7);
          if (h > thresh) {
            const cx = (gx + 0.2 + (h * 7) % 0.6) / scale;
            const cy = (gy + 0.2 + (h * 13) % 0.6) / scale;
            const d = Math.hypot(u - cx, v - cy);
            const k = (1 - smoothstep(radius * 0.35, radius, d)) * 0.85;
            if (k > 0.01) {
              const glint = 0.75 + ((h * 29) % 0.5);
              r += (232 * glint - r) * k;
              g += (178 * glint - g) * k;
              b += (44 * glint - b) * k;
            }
          }
        }
      }

      // fine mineral speckle: powdery in dry flesh, barely there
      // in glassy flesh
      const micro = noise(u * 1.35 + 7.7, v * 1.35 + 2.2) - 0.5;
      const microMult = 1 + micro * (0.03 + grain * 0.1 + dryAmt * 0.05);
      r *= microMult;
      g *= microMult;
      b *= microMult;

      /* 种水 trait light, all tinted by the jade's own colour:
         起胶 soft glue pooling, 油性 warm oily sheen, 蛋清 milky
         translucency, 金丝 directional colour silk. None of it is a
         white highlight — the interior stays fully visible. */
      if (glueAmt > 0 || oilyAmt > 0 || eggAmt > 0) {
        const poolGlow = smoothstep(
          0.42,
          0.88,
          noise(u * 0.045 + 51.2, v * 0.045 + 23.8),
        );
        const glueK = poolGlow * glueAmt * 0.2;
        if (glueK > 0.005) {
          r += (stops[0][0] - r) * glueK;
          g += (stops[0][1] - g) * glueK;
          b += (stops[0][2] - b) * glueK;
        }
        const oilyK = poolGlow * oilyAmt * 0.13;
        if (oilyK > 0.005) {
          // warm the light stop: oil, not glass
          r += (Math.min(255, stops[0][0] * 1.06 + 14) - r) * oilyK;
          g += (stops[0][1] - g) * oilyK * 0.8;
          b += (stops[0][2] * 0.82 - b) * oilyK;
        }
        const eggK = eggAmt * 0.09;
        if (eggK > 0.005) {
          r += (fogColor[0] - r) * eggK;
          g += (fogColor[1] - g) * eggK;
          b += (fogColor[2] - b) * eggK;
        }
      }
      if (silkAmt > 0) {
        // 金丝种： colour silk running one way, feathered by noise
        const silk =
          smoothstep(
            0.55,
            0.92,
            noise((u * 0.72 + v * 0.72) * 0.32, (-u + v) * 0.018 + 9.4),
          ) * 0.34;
        if (silk > 0.01) {
          const silkColor = accentAt(0);
          r += (silkColor[0] - r) * silk;
          g += (silkColor[1] - g) * silk;
          b += (silkColor[2] - b) * silk;
        }
      }

      // subsurface pooling: light that entered the flesh gathers in
      // slow bright pools tinted by the jade's own light colour;
      // how far it spreads is the 种水 talking
      if (clarity > 0.32) {
        const poolLight =
          smoothstep(0.44, 0.9, noise(u * 0.028 + 71.3, v * 0.028 + 37.9)) *
          (clarity - 0.32) *
          0.14;
        if (poolLight > 0.005) {
          r += (stops[0][0] - r) * poolLight;
          g += (stops[0][1] - g) * poolLight;
          b += (stops[0][2] - b) * poolLight;
        }
      }

      // clarity: saturated depth when glassy — no white highlight.
      // 起刚 adds rigid contrast on top: crisp, cold, knife-edged.
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const contrast = satScale * (1 + rigidAmt * 0.14);
      r = lum + (r - lum) * contrast;
      g = lum + (g - lum) * contrast;
      b = lum + (b - lum) * contrast;
      if (rigidAmt > 0) {
        const lift = 1 + rigidAmt * 0.05;
        r = 128 + (r - 128) * lift;
        g = 128 + (g - 128) * lift;
        b = 128 + (b - 128) * lift;
      }
      if (clarity > 0.5 && pattern !== "dark") {
        // translucent depth: deep colour glows from inside, tinted by
        // the jade itself rather than lit white from outside
        const depth =
          clamp01((155 - lum) / 155) * (clarity - 0.5) * (0.42 + fluorAmt * 0.2);
        r += (stops[1][0] - r) * depth * 0.4;
        g += (stops[1][1] - g) * depth * 0.55;
        b += (stops[1][2] - b) * depth * 0.4;
      }

      // slab edge: slight darkening toward the cut rim; on clear
      // material the thin edge transmits colour, and 起荧 material
      // carries a tinted fluorescent halo just inside the rim
      const edgeDist = Math.min(u, 100 - u, v, 100 - v);
      const vignette =
        1 - (1 - smoothstep(0, 13, edgeDist)) * (0.13 + rigidAmt * 0.06);
      r *= vignette;
      g *= vignette;
      b *= vignette;
      const rim =
        (1 - smoothstep(0, 3.2 + fluorAmt * 3.4, edgeDist)) *
        clarity *
        (0.13 + fluorAmt * 0.3);
      if (rim > 0.005) {
        // fluorescence is the jade's own light colour, saturated —
        // for green jade a green halo, never a white shine
        const fr = stops[0][0] * 0.72 + stops[1][0] * 0.42;
        const fg = stops[0][1] * 0.72 + stops[1][1] * 0.42;
        const fb = stops[0][2] * 0.72 + stops[1][2] * 0.42;
        r += (fr - r) * rim;
        g += (fg - g) * rim;
        b += (fb - b) * rim;
      }

      if (wet) {
        r *= 0.95;
        g *= 0.96;
        b *= 0.95;
      } else {
        // dry放： a breath of powder over everything
        r += (242 - r) * 0.045;
        g += (240 - g) * 0.045;
        b += (228 - b) * 0.045;
      }
      const o = i * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 255;
    }
  }
  return out;
}

/* ---------------- cached data-URL textures ---------------- */

const cache = new Map<string, string>();
const CACHE_MAX = 128;

/**
 * The stone's interior as an image URL, generated once and cached.
 * `size` is the pixel size of the square texture; callers pick a bucket
 * (slab 512, large piece 384, small piece 192) so a museum full of
 * exhibits stays cheap.
 */
export function jadeTextureUrl(
  seed: number,
  colorKey: string,
  textureKey: string,
  flawKey: string,
  size: number,
  opts: JadeTextureOpts = {},
): string {
  const depthBucket = Math.round(clamp01(opts.depth ?? 0.45) * 20) / 20;
  const key = `${seed}|${colorKey}|${textureKey}|${flawKey}|${size}|${depthBucket}|${opts.wet ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const pixels = renderJadePixels(seed, colorKey, textureKey, flawKey, size, {
    depth: depthBucket,
    wet: opts.wet ?? false,
  });
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.putImageData(new ImageData(pixels, size, size), 0, 0);
  const url = canvas.toDataURL("image/jpeg", 0.92);
  cache.set(key, url);
  while (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  return url;
}
