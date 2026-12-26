// 皮壳特征布局： where the 莽带 wanders, where 松花 clusters, where
// 癣 patches sit, how 皮裂 runs, where the 雾层 shows through worn
// skin. Pure and deterministic from (seed, signs, skinType), shared by
// the client (StoneArt draws exactly this) and the server (scoring the
// marks the player drops while inspecting). The signs themselves are
// already honestly-but-noisily correlated with the interior, so the
// layout the player studies is a clue, never a spoiler.

import type { SkinSigns } from "./appraisalCatalog";

export type SkinMarkKind =
  | "mangDai"
  | "songHua"
  | "xian"
  | "piLie"
  | "sand"
  | "mist";

export const SKIN_MARK_LABELS: Record<SkinMarkKind, string> = {
  mangDai: "莽带",
  songHua: "松花",
  xian: "癣",
  piLie: "皮裂",
  sand: "细沙脱沙",
  mist: "雾层",
};

export interface SkinBand {
  points: { x: number; y: number }[];
  width: number;
  /** 0..1 how green the band itself looks */
  green: number;
}
export interface SkinCluster {
  cx: number;
  cy: number;
  r: number;
}
export interface SkinPatch {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot: number;
  o: number;
  /** 癣边泛绿 — the "good 癣" tell */
  greenEdge?: boolean;
}
export interface SkinCrackLine {
  points: { x: number; y: number }[];
  width: number;
  /** 0..1 how deep/open it looks */
  depth: number;
}
export interface SkinLayout {
  bands: SkinBand[];
  songHuaClusters: SkinCluster[];
  songHuaFlecks: { cx: number; cy: number; r: number; o: number; tone: number }[];
  /** thin green veins （水路） running off the band */
  veins: { points: { x: number; y: number }[]; o: number }[];
  xian: SkinPatch[];
  cracks: SkinCrackLine[];
  mist: SkinPatch[];
  /** fine, tight sand / 脱沙 worn-smooth zones */
  fineSand: SkinPatch[];
  /** coarse loose zones, drawn rough when sand is poor */
  coarseSand: SkinPatch[];
  pits: SkinPatch[];
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const r1 = (v: number) => Math.round(v * 10) / 10;

export function skinLayoutFor(
  seed: number,
  signs: SkinSigns,
  skinType: string,
): SkinLayout {
  const rand = mulberry32(
    (seed * 2654435761) ^ 0x9e3779b9 ^ (signs.mangDai * 131 + signs.songHua * 17),
  );
  const inStone = (margin = 0) => {
    // random point in the stone's rough ellipse
    const angle = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * (34 - margin);
    return {
      x: 50 + Math.cos(angle) * rad * 1.02,
      y: 50 + Math.sin(angle) * rad * 0.96,
    };
  };

  /* 莽带： one (rarely two) raised bands wandering across the skin.
     Stronger sign = wider, greener, more continuous. */
  const bands: SkinBand[] = [];
  const bandCount =
    signs.mangDai === 0 ? 0 : signs.mangDai >= 3 && rand() > 0.45 ? 2 : 1;
  for (let b = 0; b < bandCount; b++) {
    const theta = rand() * Math.PI;
    const dir = { x: Math.cos(theta), y: Math.sin(theta) };
    const perp = { x: -dir.y, y: dir.x };
    const offset = (rand() - 0.5) * 26 + b * 16;
    const phase = rand() * Math.PI * 2;
    const points = Array.from({ length: 8 }, (_, i) => {
      const t = -46 + (i / 7) * 92;
      const wander = Math.sin(i * 1.05 + phase) * (3.5 + rand() * 3);
      return {
        x: r1(50 + dir.x * t + perp.x * (offset + wander)),
        y: r1(50 + dir.y * t + perp.y * (offset + wander)),
      };
    });
    bands.push({
      points,
      width: r1(2 + signs.mangDai * 1.6 + rand()),
      green: clamp(0.12 + signs.mangDai * 0.17 + signs.songHua * 0.09, 0, 0.92),
    });
  }

  /* 松花： clusters of olive flecks, mostly riding the 莽带 when there
     is one — that co-location is itself a clue players can learn. */
  const clusterCount = [0, 2, 4, 6][signs.songHua] ?? 0;
  const songHuaClusters: SkinCluster[] = [];
  const songHuaFlecks: SkinLayout["songHuaFlecks"] = [];
  for (let c = 0; c < clusterCount; c++) {
    let centre: { x: number; y: number };
    if (bands.length > 0 && rand() > 0.32) {
      const band = bands[Math.floor(rand() * bands.length)]!;
      const p = band.points[1 + Math.floor(rand() * 6)]!;
      centre = {
        x: clamp(p.x + (rand() - 0.5) * 10, 16, 84),
        y: clamp(p.y + (rand() - 0.5) * 10, 16, 84),
      };
    } else {
      centre = inStone(6);
    }
    const r = 4.5 + rand() * 4 + signs.songHua * 1.1;
    songHuaClusters.push({ cx: r1(centre.x), cy: r1(centre.y), r: r1(r) });
    const flecks = 12 + signs.songHua * 7 + Math.floor(rand() * 6);
    for (let i = 0; i < flecks; i++) {
      const angle = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * r;
      songHuaFlecks.push({
        cx: r1(centre.x + Math.cos(angle) * rad),
        cy: r1(centre.y + Math.sin(angle) * rad * 0.82),
        r: r1(0.45 + rand() * (0.9 + signs.songHua * 0.35)),
        o: r1(0.22 + rand() * 0.5),
        tone: rand(),
      });
    }
  }

  /* 水路： thin green veins bleeding off band / 松花 */
  const veins: SkinLayout["veins"] = [];
  const veinCount = signs.songHua >= 2 ? signs.songHua : signs.mangDai >= 2 ? 1 : 0;
  for (let v = 0; v < veinCount; v++) {
    const start =
      songHuaClusters.length > 0
        ? songHuaClusters[Math.floor(rand() * songHuaClusters.length)]!
        : { cx: 50, cy: 50, r: 6 };
    let x = start.cx;
    let y = start.cy;
    let heading = rand() * Math.PI * 2;
    const points = [{ x: r1(x), y: r1(y) }];
    for (let i = 0; i < 5; i++) {
      heading += (rand() - 0.5) * 0.9;
      x += Math.cos(heading) * (4 + rand() * 4);
      y += Math.sin(heading) * (4 + rand() * 4);
      points.push({ x: r1(clamp(x, 10, 90)), y: r1(clamp(y, 10, 90)) });
    }
    veins.push({ points, o: r1(0.18 + rand() * 0.3) });
  }

  /* 癣： dark rough patches; a green rim when colour is likely near */
  const xianCount = [0, 1, 3, 5][signs.xian] ?? 0;
  const xian: SkinPatch[] = Array.from({ length: xianCount }, () => {
    const c = inStone(4);
    return {
      cx: r1(c.x),
      cy: r1(c.y),
      rx: r1(3.5 + rand() * 6 + signs.xian),
      ry: r1(2.8 + rand() * 4.5 + signs.xian * 0.7),
      rot: Math.round(rand() * 180),
      o: r1(0.4 + rand() * 0.35),
      greenEdge: rand() < 0.18 + signs.songHua * 0.16 + signs.mangDai * 0.08,
    };
  });

  /* 皮裂： jagged lines with a branch or two; deeper sign = longer,
     wider, more open */
  const cracks: SkinCrackLine[] = [];
  for (let i = 0; i < signs.piLie; i++) {
    let { x, y } = inStone(14);
    let heading = rand() * Math.PI * 2;
    const steps = 4 + signs.piLie + Math.floor(rand() * 2);
    const points = [{ x: r1(x), y: r1(y) }];
    for (let s = 0; s < steps; s++) {
      heading += (rand() - 0.5) * 0.75;
      const len = 4.5 + rand() * 4.5;
      x = clamp(x + Math.cos(heading) * len, 8, 92);
      y = clamp(y + Math.sin(heading) * len, 8, 92);
      points.push({ x: r1(x), y: r1(y) });
    }
    cracks.push({
      points,
      width: r1(0.45 + signs.piLie * 0.28),
      depth: clamp(0.3 + signs.piLie * 0.22 + rand() * 0.15, 0, 1),
    });
    if (signs.piLie >= 2 && rand() > 0.35) {
      const from = points[1 + Math.floor(rand() * (points.length - 2))]!;
      let bx = from.x;
      let by = from.y;
      let bh = heading + (rand() > 0.5 ? 0.9 : -0.9);
      const branch = [{ x: bx, y: by }];
      for (let s = 0; s < 3; s++) {
        bh += (rand() - 0.5) * 0.6;
        bx = clamp(bx + Math.cos(bh) * 4, 8, 92);
        by = clamp(by + Math.sin(bh) * 4, 8, 92);
        branch.push({ x: r1(bx), y: r1(by) });
      }
      cracks.push({ points: branch, width: r1(0.35 + signs.piLie * 0.18), depth: 0.45 });
    }
  }

  /* 雾层： shows where the skin is worn thin, mostly toward the rim */
  const mistCount = signs.mist * 2;
  const mist: SkinPatch[] = Array.from({ length: mistCount }, () => {
    const angle = rand() * Math.PI * 2;
    const rad = 16 + rand() * 17;
    return {
      cx: r1(50 + Math.cos(angle) * rad),
      cy: r1(50 + Math.sin(angle) * rad * 0.94),
      rx: r1(5 + rand() * 7),
      ry: r1(3.5 + rand() * 5),
      rot: Math.round(rand() * 180),
      o: r1(0.06 + signs.mist * 0.05 + rand() * 0.07),
    };
  });

  /* 沙： fine/tight zones （脱沙） vs coarse loose zones */
  const fineCount = [0, 1, 2, 3][signs.sand] ?? 0;
  const fineSand: SkinPatch[] = Array.from({ length: fineCount }, () => {
    const c = inStone(8);
    return {
      cx: r1(c.x),
      cy: r1(c.y),
      rx: r1(6 + rand() * 7),
      ry: r1(4 + rand() * 5),
      rot: Math.round(rand() * 180),
      o: r1(0.16 + rand() * 0.16),
    };
  });
  const coarseCount = signs.sand <= 1 ? 3 - signs.sand : 0;
  const coarseSand: SkinPatch[] = Array.from({ length: coarseCount }, () => {
    const c = inStone(8);
    return {
      cx: r1(c.x),
      cy: r1(c.y),
      rx: r1(6 + rand() * 8),
      ry: r1(4 + rand() * 6),
      rot: Math.round(rand() * 180),
      o: r1(0.14 + rand() * 0.14),
    };
  });

  const pits: SkinPatch[] = Array.from(
    { length: skinType === "black-wax" ? 12 : 20 },
    () => {
      const c = inStone(2);
      return {
        cx: r1(c.x),
        cy: r1(c.y),
        rx: r1(0.7 + rand() * 1.7),
        ry: r1(0.5 + rand() * 1.1),
        rot: Math.round(rand() * 180),
        o: r1(0.08 + rand() * 0.14),
      };
    },
  );

  return {
    bands,
    songHuaClusters,
    songHuaFlecks,
    veins,
    xian,
    cracks,
    mist,
    fineSand,
    coarseSand,
    pits,
  };
}

function distToSegment(
  px: number,
  py: number,
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - a.x) * dx + (py - a.y) * dy) / len2, 0, 1);
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

function distToPolyline(
  px: number,
  py: number,
  points: { x: number; y: number }[],
): number {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    best = Math.min(best, distToSegment(px, py, points[i]!, points[i + 1]!));
  }
  return best;
}

/** Is a player's mark actually on a feature of that kind? Generous
 *  radius: fingers on a phone are not scalpels. */
export function markHitsFeature(
  layout: SkinLayout,
  kind: SkinMarkKind,
  x: number,
  y: number,
): boolean {
  switch (kind) {
    case "mangDai":
      return layout.bands.some(
        (b) => distToPolyline(x, y, b.points) <= b.width + 4.5,
      );
    case "songHua":
      return layout.songHuaClusters.some(
        (c) => Math.hypot(x - c.cx, y - c.cy) <= c.r + 3.5,
      );
    case "xian":
      return layout.xian.some(
        (p) => Math.hypot(x - p.cx, y - p.cy) <= Math.max(p.rx, p.ry) + 3,
      );
    case "piLie":
      return layout.cracks.some(
        (c) => distToPolyline(x, y, c.points) <= 4.5,
      );
    case "sand":
      return layout.fineSand.some(
        (p) => Math.hypot(x - p.cx, y - p.cy) <= Math.max(p.rx, p.ry) + 3,
      );
    case "mist":
      return layout.mist.some(
        (p) => Math.hypot(x - p.cx, y - p.cy) <= Math.max(p.rx, p.ry) + 2.5,
      );
  }
}
