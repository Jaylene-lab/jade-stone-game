// Photoreal-ish rough-stone skin, rendered once per stone/face into a
// cached image — the same approach as the jade interior (jadeTexture).
// The old skin was layered SVG ellipses, dots and stroked lines: it
// read as clip-art no matter how many shapes were stacked. Here the
// skin is mineral texture shaded per pixel:
//   - a height field (bumps, hollows, pits, the raised 莽带 ridge)
//     lit from the top-left, so relief has real light and shade
//   - domain-warped tonal pooling in the field's own skin colours
//   - sand grain as crystal cells + speckle, sized by the sand sign:
//     coarse and angular when poor, fine and tight when good, melting
//     smooth where the skin is 脱沙 worn
//   - 莽带/松花/癣/皮裂/雾层 exactly where skinLayoutFor puts them —
//     the layout the appraisal bench scores marks against — with
//     noise-broken edges, green cores, stressed pale crack lips
//   - four faces of one stone: back mirrors the front layout (the
//     band wraps round), sides compress it toward the turning edge
//     and show fresh flank crust
//   - wet vs dry: wet darkens and saturates, droplets sit in the
//     hollows; dry leaves pale dust in them
// The result is a plain image the compositor moves for free, so
// flipping, zooming and dragging stay at finger speed.

import type { SkinType, StoneField } from "./game/catalog";
import { skinLayoutFor, type SkinLayout } from "./game/skinLayout";
import type { SkinSigns } from "./game/appraisalCatalog";

export type StoneFace = 0 | 1 | 2 | 3;
export const STONE_FACE_LABELS = ["正面", "右侧", "背面", "左侧"] as const;

export function stoneFacePoint(
  face: StoneFace,
  x: number,
  y: number,
): { x: number; y: number } {
  switch (face) {
    case 1:
      return { x: 43 + (x - 50) * 0.58, y };
    case 2:
      return { x: 100 - x, y };
    case 3:
      return { x: 57 + (x - 50) * 0.58, y };
    default:
      return { x, y };
  }
}

export function stoneFaceInverse(
  face: StoneFace,
  x: number,
  y: number,
): { x: number; y: number } {
  switch (face) {
    case 1:
      return { x: 50 + (x - 43) / 0.58, y };
    case 2:
      return { x: 100 - x, y };
    case 3:
      return { x: 50 + (x - 57) / 0.58, y };
    default:
      return { x, y };
  }
}

/** CSS transform that maps a front-space overlay (torch washes, a
 *  window patch) onto the face being shown. Origin: centre. */
export function stoneFaceCss(face: StoneFace): string {
  switch (face) {
    case 1:
      return "translateX(-7%) scaleX(0.58)";
    case 2:
      return "scaleX(-1)";
    case 3:
      return "translateX(7%) scaleX(0.58)";
    default:
      return "none";
  }
}

/** Skin palettes per field type: mottling and grain tones. */
export const SKIN_PALETTE: Record<
  SkinType,
  { mottle: string[]; grainLight: string; grainDark: string; grainCount: number }
> = {
  "yellow-sand": { mottle: ["#d9bc8a", "#b28c58", "#8a6b42", "#e6d2a8"], grainLight: "#f2e2bc", grainDark: "#5e4726", grainCount: 1 },
  salt: { mottle: ["#efe6d4", "#d8cbb2", "#b8a888", "#f7f1e2"], grainLight: "#f7efdc", grainDark: "#8a7c62", grainCount: 1.15 },
  "black-wax": { mottle: ["#5a4f40", "#3a3228", "#241e16", "#6e5f4a"], grainLight: "#a89478", grainDark: "#120e0a", grainCount: 0.55 },
  cement: { mottle: ["#a09a8e", "#7c766a", "#5c574e", "#b5b0a4"], grainLight: "#d8d4ca", grainDark: "#3c3830", grainCount: 1.25 },
  "grey-sand": { mottle: ["#b0aa98", "#8a8470", "#655f4e", "#c4bfae"], grainLight: "#e2ddcc", grainDark: "#423d30", grainCount: 1 },
  rust: { mottle: ["#c49a68", "#9a6a42", "#74482a", "#d9b183"], grainLight: "#eecfa4", grainDark: "#4e2e18", grainCount: 0.95 },
};

export interface SkinSignsLike {
  mangDai: number;
  songHua: number;
  xian: number;
  piLie: number;
  sand: number;
  skinTight: number;
  mist?: number;
  mistKind?: number;
}

type RGB = [number, number, number];

function hexRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(a: number, b: number, v: number): number {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

const EXP_TABLE = new Float32Array(512);
for (let i = 0; i < EXP_TABLE.length; i++) EXP_TABLE[i] = Math.exp(-i / 100);
function expNeg(x: number): number {
  const idx = (x * 100) | 0;
  return idx >= EXP_TABLE.length ? 0 : (EXP_TABLE[idx] ?? 0);
}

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

const MIST_COLOURS = ["#f2ecdc", "#b4552f", "#d9a84e", "#2c2620"];

export function renderSkinPixels(
  seed: number,
  field: StoneField,
  signsIn: SkinSignsLike,
  face: StoneFace,
  wet: boolean,
  size: number,
): Uint8ClampedArray<ArrayBuffer> {
  const signs: SkinSigns = {
    mangDai: signsIn.mangDai,
    songHua: signsIn.songHua,
    xian: signsIn.xian,
    piLie: signsIn.piLie,
    sand: signsIn.sand,
    skinTight: signsIn.skinTight,
    mist: signsIn.mist ?? 1,
    mistKind: signsIn.mistKind ?? 0,
  };
  const layout: SkinLayout = skinLayoutFor(seed, signs, field.skinType);
  const palette = SKIN_PALETTE[field.skinType];
  const { hash, noise, fbm } = makeNoise(seed ^ (face * 0x85ebca6b));
  const fp = (x: number, y: number) => stoneFacePoint(face, x, y);
  const faceScaleX = face === 1 || face === 3 ? 0.58 : 1;

  const skinLight = hexRgb(field.skin[0]);
  const skinDark = hexRgb(field.skin[1]);
  const mottles = palette.mottle.map(hexRgb);
  const grainLight = hexRgb(palette.grainLight);
  const grainDark = hexRgb(palette.grainDark);
  const mistColour = hexRgb(MIST_COLOURS[signs.mistKind] ?? MIST_COLOURS[0]!);

  const S = size;
  const H = Math.max(64, S >> 1);
  const hpx = 100 / H;
  const px = 100 / S;

  /* ---- half-res fields: height, mist, sand zones, 癣, 松花, pits ---- */
  const heightF = new Float32Array(H * H);
  const mistF = new Float32Array(H * H);
  const fineF = new Float32Array(H * H);
  const coarseF = new Float32Array(H * H);
  const xianF = new Float32Array(H * H);
  const xianGreenF = new Float32Array(H * H);
  const songF = new Float32Array(H * H);
  const songCoreF = new Float32Array(H * H);
  const pitF = new Float32Array(H * H);

  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) * hpx;
    for (let x = 0; x < H; x++) {
      const u = (x + 0.5) * hpx;
      // relief: broad swells + medium lumps; black-wax is smoother,
      // cement/grey sand rougher
      const rough =
        field.skinType === "black-wax"
          ? 0.55
          : field.skinType === "cement"
            ? 1.15
            : 1;
      heightF[y * H + x] =
        (fbm(u * 0.042 + 3.7, v * 0.042 + 9.1, 2) * 0.62 +
          noise(u * 0.15 + 21.4, v * 0.15 + 6.8) * 0.38) *
        rough;
    }
  }

  const splat = (
    fieldArr: Float32Array,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rotDeg: number,
    strength: number,
  ) => {
    const rad = (rotDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const reachX = Math.sqrt((rx * cos) ** 2 + (ry * sin) ** 2) * 1.7 + 2;
    const reachY = Math.sqrt((rx * sin) ** 2 + (ry * cos) ** 2) * 1.7 + 2;
    const x0 = Math.max(0, Math.floor((cx - reachX) / hpx));
    const x1 = Math.min(H - 1, Math.ceil((cx + reachX) / hpx));
    const y0 = Math.max(0, Math.floor((cy - reachY) / hpx));
    const y1 = Math.min(H - 1, Math.ceil((cy + reachY) / hpx));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const u = (x + 0.5) * hpx;
        const v = (y + 0.5) * hpx;
        const dx = u - cx;
        const dy = v - cy;
        const lx = (dx * cos + dy * sin) / rx;
        const ly = (-dx * sin + dy * cos) / ry;
        const d2 = lx * lx + ly * ly;
        if (d2 > 2.9) continue;
        const i = y * H + x;
        fieldArr[i] = (fieldArr[i] ?? 0) + strength * expNeg(d2 * 1.7);
      }
    }
  };

  for (const m of layout.mist) {
    const c = fp(m.cx, m.cy);
    splat(mistF, c.x, c.y, m.rx * faceScaleX + 1, m.ry, m.rot, m.o * 2.4);
  }
  for (const m of layout.fineSand) {
    const c = fp(m.cx, m.cy);
    splat(fineF, c.x, c.y, m.rx * faceScaleX + 1, m.ry, m.rot, 1);
  }
  for (const m of layout.coarseSand) {
    const c = fp(m.cx, m.cy);
    splat(coarseF, c.x, c.y, m.rx * faceScaleX + 1, m.ry, m.rot, 1);
  }
  for (const m of layout.xian) {
    const c = fp(m.cx, m.cy);
    if (m.greenEdge) {
      splat(xianGreenF, c.x, c.y, m.rx * 1.5 * faceScaleX + 1, m.ry * 1.5, m.rot, 0.9);
    }
    splat(xianF, c.x, c.y, m.rx * faceScaleX + 0.8, m.ry, m.rot, m.o * 2.2);
    splat(
      xianF,
      c.x + m.rx * 0.4 * faceScaleX,
      c.y + m.ry * 0.3,
      m.rx * 0.55 * faceScaleX + 0.5,
      m.ry * 0.5,
      m.rot + 30,
      m.o * 1.6,
    );
  }
  for (const f of layout.songHuaFlecks) {
    const c = fp(f.cx, f.cy);
    splat(songF, c.x, c.y, f.r * faceScaleX + 0.35, f.r, 0, f.o * 1.5);
    if (f.r > 0.85) {
      splat(songCoreF, c.x, c.y, f.r * 0.45, f.r * 0.45, 0, f.o * 1.2);
    }
  }
  for (const p of layout.pits) {
    const c = fp(p.cx, p.cy);
    splat(pitF, c.x, c.y, p.rx * faceScaleX + 0.4, p.ry, p.rot, p.o * 2.4);
    // pits are dents in the height field too
    splat(heightF, c.x, c.y, p.rx * faceScaleX + 0.4, p.ry, p.rot, -p.o * 0.55);
  }
  // flank weathering on side/back faces: extra pits where the front
  // layout does not reach — generic crust, no invented clues
  if (face !== 0) {
    const zone =
      face === 1 ? [62, 88] : face === 3 ? [12, 38] : [10, 90];
    for (let i = 0; i < 26; i++) {
      const cx = zone[0]! + hash(i * 3 + 1, face * 7) * (zone[1]! - zone[0]!);
      const cy = 12 + hash(i * 5 + 2, face * 11) * 76;
      const r = 0.7 + hash(i * 7 + 3, face * 13) * 1.8;
      splat(pitF, cx, cy, r, r * 0.7, hash(i, face) * 180, 0.35);
      splat(heightF, cx, cy, r, r * 0.7, 0, -0.12);
    }
  }

  const bands = layout.bands.map((b) => ({
    points: b.points.map((p) => fp(p.x, p.y)),
    width: b.width * (face === 1 || face === 3 ? 0.8 : 1),
    green: b.green,
  }));
  const veins = layout.veins.map((v) => ({
    points: v.points.map((p) => fp(p.x, p.y)),
    o: v.o,
  }));
  const jitter = (
    points: { x: number; y: number }[],
    amt: number,
    seedOff: number,
  ) => {
    let a = (seed * 1103515245 + seedOff) >>> 0;
    const rnd = () => {
      a = (Math.imul(a, 1103515245) + 12345) >>> 0;
      return a / 4294967296;
    };
    const out: { x: number; y: number }[] = [];
    for (let si = 0; si + 1 < points.length; si++) {
      const p0 = points[si]!;
      const q = points[si + 1]!;
      const len = Math.hypot(q.x - p0.x, q.y - p0.y);
      const steps = Math.max(2, Math.round(len / 2.6));
      const nx = len > 0 ? -(q.y - p0.y) / len : 0;
      const ny = len > 0 ? (q.x - p0.x) / len : 0;
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const off = i === 0 ? 0 : (rnd() - 0.5) * 2 * amt;
        out.push({
          x: p0.x + (q.x - p0.x) * t + nx * off,
          y: p0.y + (q.y - p0.y) * t + ny * off,
        });
      }
    }
    const last = points[points.length - 1];
    if (last) out.push(last);
    return out;
  };
  const cracks = layout.cracks.map((c, ci) => ({
    points: jitter(c.points.map((p) => fp(p.x, p.y)), 0.85, 31 + ci * 17),
    width: c.width,
    depth: c.depth,
  }));

  const gradXF = new Float32Array(H * H);
  const gradYF = new Float32Array(H * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < H; x++) {
      const i = y * H + x;
      const xm = y * H + Math.max(0, x - 2);
      const xp = y * H + Math.min(H - 1, x + 2);
      const ym = Math.max(0, y - 2) * H + x;
      const yp = Math.min(H - 1, y + 2) * H + x;
      gradXF[i] = (heightF[xp] ?? 0) - (heightF[xm] ?? 0);
      gradYF[i] = (heightF[yp] ?? 0) - (heightF[ym] ?? 0);
    }
  }

  /* ---- line fields at half res: band ridge, veins, cracks ---- */
  const bandBodyF = new Float32Array(H * H);
  const bandGreenF = new Float32Array(H * H);
  const ridgeF = new Float32Array(H * H);
  const veinF = new Float32Array(H * H);
  const crackCoreF = new Float32Array(H * H);
  const crackLipF = new Float32Array(H * H);

  const splatLine = (
    points: { x: number; y: number }[],
    reach: number,
    paint: (i: number, d: number, side: number) => void,
  ) => {
    for (let si = 0; si + 1 < points.length; si++) {
      const a = points[si]!;
      const b = points[si + 1]!;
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
          const cx = a.x + t * dx;
          const cy = a.y + t * dy;
          const d = Math.hypot(u - cx, v - cy);
          if (d > reach) continue;
          const side = dx * (v - a.y) - dy * (u - a.x) >= 0 ? 1 : -1;
          paint(y * H + x, d, side);
        }
      }
    }
  };

  for (const band of bands) {
    const w = band.width;
    splatLine(band.points, w * 3.2, (i, d, side) => {
      const body = expNeg(((d / (w * 1.35)) ** 2) * 1.4);
      if (body > (bandBodyF[i] ?? 0)) {
        bandBodyF[i] = body;
        ridgeF[i] =
          Math.tanh((side * d) / (w * 0.9)) * body * 0.16 +
          expNeg(((d / (w * 0.55)) ** 2) * 1.6) * 0.1;
      }
      const green =
        expNeg(((d / (w * 0.38)) ** 2) * 1.6) * (0.16 + band.green * 0.4);
      if (green > (bandGreenF[i] ?? 0)) bandGreenF[i] = green;
    });
  }
  for (const vein of veins) {
    splatLine(vein.points, 3, (i, d) => {
      const k = expNeg((d / 0.55) ** 2) * vein.o;
      if (k > (veinF[i] ?? 0)) veinF[i] = k;
    });
  }
  for (const crack of cracks) {
    splatLine(crack.points, 4, (i, d) => {
      const lip =
        expNeg((((d - crack.width * 1.1) / (crack.width * 0.9)) ** 2) * 1.4) * 0.1;
      if (lip > (crackLipF[i] ?? 0)) crackLipF[i] = lip;
      const core =
        expNeg(((d / (crack.width * 0.34)) ** 2) * 1.7) *
        (0.4 + crack.depth * 0.5);
      if (core > (crackCoreF[i] ?? 0)) crackCoreF[i] = core;
    });
  }

  /* ---- half-res base colour: warped tonal pooling + mottling ---- */
  const baseR = new Float32Array(H * H);
  const baseG = new Float32Array(H * H);
  const baseB = new Float32Array(H * H);
  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) * hpx;
    for (let x = 0; x < H; x++) {
      const u = (x + 0.5) * hpx;
      const i = y * H + x;
      const warpX = u + (noise(u * 0.03 + 13.7, v * 0.03 + 7.1) - 0.5) * 15;
      const warpY = v + (noise(u * 0.03 + 41.3, v * 0.03 + 19.9) - 0.5) * 15;
      const pool = fbm(warpX * 0.024 + 3.1, warpY * 0.024 + 8.4, 2);
      const detail = fbm(warpX * 0.09 + 9.2, warpY * 0.09 + 3.6, 2);
      const t = clamp01(pool * 0.85 + (detail - 0.5) * 0.45 + 0.08);
      let r = skinLight[0] + (skinDark[0] - skinLight[0]) * t;
      let g = skinLight[1] + (skinDark[1] - skinLight[1]) * t;
      let b = skinLight[2] + (skinDark[2] - skinLight[2]) * t;
      const mottlePick = noise(u * 0.018 + 51.2, v * 0.018 + 23.8);
      const mottle =
        mottles[Math.min(mottles.length - 1, Math.floor(mottlePick * mottles.length))]!;
      const mottleK = smoothstep(0.5, 0.85, detail) * 0.55;
      r += (mottle[0] - r) * mottleK;
      g += (mottle[1] - g) * mottleK;
      b += (mottle[2] - b) * mottleK;
      /* feature composite at half-res: mist, sand zones, 癣, band,
         veins, 松花, crack lip — soft layers that upsample cleanly.
         Crack core, pits, grain and relief stay full-res. */
      const mistA = clamp01(mistF[i] ?? 0);
      if (mistA > 0.02) {
        const k = mistA * 0.55;
        r += (mistColour[0] - r) * k;
        g += (mistColour[1] - g) * k;
        b += (mistColour[2] - b) * k;
      }
      const fineA = clamp01(fineF[i] ?? 0);
      if (fineA > 0.02) {
        const tr = signs.songHua >= 2 ? 141 : grainLight[0];
        const tg = signs.songHua >= 2 ? 168 : grainLight[1];
        const tb = signs.songHua >= 2 ? 120 : grainLight[2];
        const k = fineA * 0.34;
        r += (tr - r) * k;
        g += (tg - g) * k;
        b += (tb - b) * k;
      }
      const coarseA = clamp01(coarseF[i] ?? 0);
      if (coarseA > 0.02) {
        const k = coarseA * 0.22;
        r += (grainDark[0] - r) * k;
        g += (grainDark[1] - g) * k;
        b += (grainDark[2] - b) * k;
      }
      const xianGreenA = clamp01(xianGreenF[i] ?? 0);
      if (xianGreenA > 0.02) {
        const k = xianGreenA * 0.42;
        r += (64 - r) * k;
        g += (112 - g) * k;
        b += (66 - b) * k;
      }
      const xianRaw = xianF[i] ?? 0;
      if (xianRaw > 0.03) {
        const broken =
          xianRaw + (noise(u * 0.35 + 71.3, v * 0.35 + 37.9) - 0.5) * 0.55;
        const k = smoothstep(0.12, 0.85, broken) * 0.88;
        r += (34 - r) * k;
        g += (26 - g) * k;
        b += (17 - b) * k;
      }
      const bandBody = clamp01(bandBodyF[i] ?? 0);
      if (bandBody > 0.02) {
        const bk = bandBody * 0.4;
        r += (skinLight[0] * 1.04 - r) * bk;
        g += (skinLight[1] * 1.04 - g) * bk;
        b += (skinLight[2] * 1.02 - b) * bk;
      }
      const bandGreen = Math.min(
        1,
        clamp01(bandGreenF[i] ?? 0) *
          (wet ? 1.18 : 1) *
          (0.45 + noise(u * 0.45 + 17.1, v * 0.45 + 29.3) * 0.85),
      );
      if (bandGreen > 0.02) {
        r += (58 - r) * bandGreen;
        g += (102 - g) * bandGreen;
        b += (60 - b) * bandGreen;
      }
      const veinA = Math.min(1, clamp01(veinF[i] ?? 0) * (wet ? 1.3 : 1.05));
      if (veinA > 0.02) {
        r += (66 - r) * veinA;
        g += (106 - g) * veinA;
        b += (66 - b) * veinA;
      }
      const songA = clamp01(songF[i] ?? 0);
      if (songA > 0.02) {
        const tone = noise(u * 0.6 + 5.5, v * 0.6 + 9.9);
        const tr = tone > 0.55 ? 66 : tone > 0.25 ? 88 : 116;
        const tg = tone > 0.55 ? 104 : tone > 0.25 ? 120 : 140;
        const tb = tone > 0.55 ? 64 : tone > 0.25 ? 74 : 90;
        const k = Math.min(1, songA * 0.62 * (wet ? 1.12 : 1));
        r += (tr - r) * k;
        g += (tg - g) * k;
        b += (tb - b) * k;
      }
      const songCoreA = clamp01(songCoreF[i] ?? 0);
      if (songCoreA > 0.02) {
        const k = songCoreA * 0.7;
        r += (34 - r) * k;
        g += (60 - g) * k;
        b += (40 - b) * k;
      }
      const crackLip = clamp01(crackLipF[i] ?? 0);
      if (crackLip > 0.02) {
        r += (238 - r) * crackLip;
        g += (224 - g) * crackLip;
        b += (192 - b) * crackLip;
      }
      baseR[i] = r;
      baseG[i] = g;
      baseB[i] = b;
    }
  }

  const sample = (arr: Float32Array, fx: number, fy: number): number => {
    const x0 = Math.max(0, Math.min(H - 1, Math.floor(fx)));
    const y0 = Math.max(0, Math.min(H - 1, Math.floor(fy)));
    const x1 = Math.min(H - 1, x0 + 1);
    const y1 = Math.min(H - 1, y0 + 1);
    const tx = clamp01(fx - x0);
    const ty = clamp01(fy - y0);
    const a = arr[y0 * H + x0] ?? 0;
    const b = arr[y0 * H + x1] ?? 0;
    const c = arr[y1 * H + x0] ?? 0;
    const d = arr[y1 * H + x1] ?? 0;
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };

  const out = new Uint8ClampedArray(S * S * 4);
  const scaleH = H / S;
  const cellSize = 1.38 - signs.sand * 0.26; // good sand = finer cells
  const grainAmpBase =
    (0.16 + (3 - signs.sand) * 0.05) * palette.grainCount;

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

      /* 皮裂 core stays full-res so the fracture reads sharp */
      const crackCore = clamp01(sample(crackCoreF, fx, fy));
      if (crackCore > 0.02) {
        r += (16 - r) * crackCore;
        g += (11 - g) * crackCore;
        b += (6 - b) * crackCore;
      }

      /* pits: dark dent, lit rim on the light side */
      const pitA = clamp01(sample(pitF, fx, fy));
      const pitRim = clamp01(sample(pitF, fx + 1.1, fy + 0.9));
      if (pitA > 0.02 || pitRim > 0.02) {
        const dk = pitA * 0.62;
        r *= 1 - dk;
        g *= 1 - dk;
        b *= 1 - dk;
        const lk = Math.max(0, pitRim - pitA) * 0.4;
        r += (245 - r) * lk;
        g += (232 - g) * lk;
        b += (200 - b) * lk;
      }

      /* sand grain: crystal cells + speckle; 脱沙 melts it smooth,
         coarse zones roughen it, wet quiets the pale dust */
      const fineA = clamp01(sample(fineF, fx, fy));
      const coarseA = clamp01(sample(coarseF, fx, fy));
      const grainAmp =
        grainAmpBase *
        (1 - fineA * 0.72) *
        (1 + coarseA * 0.55) *
        (wet ? 0.82 : 1);
      if (grainAmp > 0.01) {
        const gu = (u * 0.866 + v * 0.5) / cellSize + Math.sin(u * 0.31 + v * 0.23) * 1.15;
        const gv = (-u * 0.5 + v * 0.866) / cellSize + Math.sin(u * 0.27 - v * 0.35 + 2.1) * 1.15;
        const cellTone = hash(Math.floor(gu), Math.floor(gv)) - 0.5;
        const fu = Math.min(gu - Math.floor(gu), Math.ceil(gu) - gu);
        const fv = Math.min(gv - Math.floor(gv), Math.ceil(gv) - gv);
        const edge = 1 - smoothstep(0, 0.22, Math.min(fu, fv));
        const speckleHash = hash(Math.floor(u * 2.1) + 700, Math.floor(v * 2.1) + 700);
        const speckle = speckleHash - 0.5;
        const mult =
          1 +
          cellTone * grainAmp * 1.15 -
          edge * grainAmp * 0.45 +
          speckle * grainAmp * 1.25;
        r *= mult;
        g *= mult;
        b *= mult;
        // a few grains are pale quartz-like, a few dark mineral
        const mineral = hash(Math.floor(u / cellSize) + 400, Math.floor(v / cellSize) + 400);
        if (mineral > 0.94) {
          const k = (mineral - 0.94) * 6 * grainAmp;
          r += (grainLight[0] - r) * k;
          g += (grainLight[1] - g) * k;
          b += (grainLight[2] - b) * k;
        } else if (mineral < 0.05) {
          const k = (0.05 - mineral) * 6 * grainAmp;
          r += (grainDark[0] - r) * k;
          g += (grainDark[1] - g) * k;
          b += (grainDark[2] - b) * k;
        }
      }
      // salt-skin / 水翻沙 sparkle: tight fine sand glints, warm-tinted
      if (
        (field.skinType === "salt" ||
          (signs.sand >= 2 && signs.skinTight >= 2)) &&
        grainAmp > 0.01
      ) {
        const sp = hash(Math.floor(u * 1.6) + 900, Math.floor(v * 1.6) + 900);
        if (sp > 0.9965) {
          const k = (sp - 0.9965) * 90;
          r += (247 - r) * k;
          g += (239 - g) * k;
          b += (220 - b) * k;
        }
      }

      const ridgeLight = sample(ridgeF, fx, fy);
      /* relief lighting from the height field + band ridge */
      const hC = sample(heightF, fx, fy);
      const hX = sample(gradXF, fx, fy);
      const hY = sample(gradYF, fx, fy);
      const relief =
        1 + (-hX * 1.9 - hY * 2.3) * (wet ? 0.8 : 1) + ridgeLight;
      r *= relief;
      g *= relief;
      b *= relief;

      /* dry dust in the hollows / wet droplets + saturation */
      if (wet) {
        const dropCell = 3.1;
        const dcx = Math.floor(u / dropCell);
        const dcy = Math.floor(v / dropCell);
        const dh = hash(dcx + 1400, dcy + 1400);
        if (dh > 0.955) {
          const cx = (dcx + 0.25 + (dh * 7) % 0.5) * dropCell;
          const cy = (dcy + 0.25 + (dh * 13) % 0.5) * dropCell;
          const d = Math.hypot(u - cx, (v - cy) * 1.25);
          const k = (1 - smoothstep(0.25, 0.95, d)) * 0.26;
          if (k > 0.01) {
            r += (206 - r) * k;
            g += (220 - g) * k;
            b += (196 - b) * k;
          }
        }
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = (lum + (r - lum) * 1.22) * 0.93;
        g = (lum + (g - lum) * 1.22) * 0.94;
        b = (lum + (b - lum) * 1.22) * 0.93;
      } else {
        const dust = smoothstep(0.62, 0.9, 1 - hC) * 0.1;
        r += (233 - r) * dust;
        g += (226 - g) * dust;
        b += (204 - b) * dust;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = lum + (r - lum) * 0.95;
        g = lum + (g - lum) * 0.95;
        b = lum + (b - lum) * 0.95;
      }

      /* form: directional light + rim falloff (silhouette is clipped
         by the caller; this shades the mass inside it) */
      const dxn = (u - 50) / 50;
      const dyn = (v - 50) / 50;
      const radial = Math.hypot(dxn, dyn);
      const form =
        1.06 -
        smoothstep(0.45, 1.05, radial) * 0.34 -
        (dxn * 0.5 + dyn * 0.62) * 0.07;
      r *= form;
      g *= form;
      b *= form;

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
const CACHE_MAX = 192;

export function skinTextureUrl(
  seed: number,
  field: StoneField,
  signs: SkinSignsLike,
  face: StoneFace,
  wet: boolean,
  size: number,
): string {
  const key = `${seed}|${field.key}|${signs.mangDai}${signs.songHua}${signs.xian}${signs.piLie}${signs.sand}${signs.skinTight}${signs.mist ?? 1}${signs.mistKind ?? 0}|${face}|${wet ? 1 : 0}|${size}`;
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const pixels = renderSkinPixels(seed, field, signs, face, wet, size);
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
