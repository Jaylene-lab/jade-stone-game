// 鉴石判定： skin signs, torch glow, window impressions and the
// plain-language teaching that goes with each appraisal.
//
// The clues are honestly correlated with what is inside — 莽带/松花
// really do lean green, tight sand really does lean old-textured, a
// torch really does spread further in clear flesh — but every
// technique only ever gives a probability. Predictions are stored and
// reviewed on the learning card once the stone is ground through,
// including the times the clue misled the player. Nothing here ever
// names the hidden colour / texture / flaw before the stone is open;
// the window only describes the corner that was actually opened.

import {
  colorByKey,
  flawByKey,
  textureByKey,
  type StoneField,
} from "./catalog";
import { jadeFeatures, type JadeFeatures } from "./features";
import { revealStats } from "./bidding";
import {
  appraisalAccuracy,
  type AppraisalTechnique,
  type SkinSigns,
} from "./appraisalCatalog";
import {
  SKIN_MARK_LABELS,
  markHitsFeature,
  skinLayoutFor,
  type SkinMarkKind,
} from "./skinLayout";

export interface StoneInterior {
  field: StoneField;
  colorKey: string;
  textureKey: string;
  flawKey: string;
  seed: number;
  grams: number;
  listPrice: number;
}

export interface AppraisalPrediction {
  grade?: string;
  colorTendency?: string;
  textureBand?: string;
  flawRisk?: string;
  suggestedMaxPrice?: number;
  valueLow?: number;
  valueHigh?: number;
  localGreenRatio?: number;
  localWhiteRatio?: number;
  localCottonRatio?: number;
  localCrack?: boolean;
  /** the player's own call, made before the analysis was shown */
  playerScore?: number;
  playerGrade?: string;
  playerRisk?: string;
}

/** What the player marked and judged with their own eyes before any
 *  analysis is revealed. Scored against the visible features and the
 *  (still hidden) interior categories; drives XP and the 复盘 lines. */
export interface PlayerJudgment {
  marks?: { kind: string; x: number; y: number }[];
  color?: string;
  texture?: string;
  risk?: string;
  glow?: string;
  shadow?: string;
  grade?: string;
}

export interface AppraisalDraft {
  prediction: AppraisalPrediction;
  observed: string[];
  judgment: string;
  expertWay: string;
  nextTip: string;
  confidence: number;
  visual: unknown;
  /** practice XP this appraisal earns — scaled by how well the
   *  player actually observed, when they made their own call */
  xp: number;
}

export const GRADES = ["差料", "普通料", "中上料", "好料", "高货"] as const;
export const TEXTURE_BANDS = ["干豆底", "糯化底", "冰感底", "玻璃感底"] as const;
export const FLAW_RISKS = ["低", "中", "高"] as const;
export const COLOR_TENDENCIES = [
  "偏绿",
  "偏晴水蓝",
  "偏紫",
  "偏红黄",
  "偏白",
  "偏暗墨",
  "多彩",
] as const;

function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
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

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function strength(score: number, rand: () => number): number {
  const value = score + (rand() - 0.5) * 1.15;
  if (value > 1.3) return 3;
  if (value > 0.55) return 2;
  if (value > -0.05) return 1;
  return 0;
}

export function actualColorTendency(colorKey: string): string {
  const color = colorByKey(colorKey);
  if (color.family === "多彩系" || color.pattern === "multi") return "多彩";
  if (color.pattern === "dark" || ["wu-ji", "hei-bing", "mo-yu", "shui-mo"].includes(colorKey)) {
    return "偏暗墨";
  }
  if (color.family === "翠绿系") return "偏绿";
  if (color.family === "晴水蓝系") return "偏晴水蓝";
  if (color.family === "紫罗兰系") return "偏紫";
  if (color.family === "红黄系") return "偏红黄";
  return "偏白";
}

export function actualTextureBand(textureKey: string): string {
  const texture = textureByKey(textureKey);
  if (texture.group === "干豆系") return "干豆底";
  if (texture.group === "糯化系") return "糯化底";
  if (texture.group === "冰种系") return "冰感底";
  return "玻璃感底";
}

export function actualFlawRisk(flawKey: string): string {
  if (["perfect", "snow-cotton", "light-cotton"].includes(flawKey)) return "低";
  if (["stone-line", "wu-ceng", "sha-yan", "hei-dian", "pi-lie"].includes(flawKey)) {
    return "中";
  }
  return "高";
}

/** Overall material grade from colour × texture × flaw. This is the
 *  category comprehensive / window predictions are reviewed against. */
export function actualGrade(stone: StoneInterior): string {
  const color = colorByKey(stone.colorKey);
  const texture = textureByKey(stone.textureKey);
  const flaw = flawByKey(stone.flawKey);
  const score =
    Math.log(Math.max(0.2, color.mult)) +
    Math.log(Math.max(0.15, texture.mult)) * 1.1 +
    Math.log(Math.max(0.3, flaw.mult)) * 1.4;
  if (score < -0.55) return "差料";
  if (score < 0.25) return "普通料";
  if (score < 1.05) return "中上料";
  if (score < 1.9) return "好料";
  return "高货";
}

/** Visible skin signs, honestly correlated with the interior but
 *  noisy: a stone with strong 松花 usually has colour, yet plenty of
 *  松花 stones turn out ordinary — that gap is the game. */
export function skinSignsFor(stone: StoneInterior): SkinSigns {
  const color = colorByKey(stone.colorKey);
  const texture = textureByKey(stone.textureKey);
  const rand = mulberry32(
    stone.seed * 2654435761 +
      hashString(`${stone.field.key}:${stone.colorKey}:${stone.textureKey}:${stone.flawKey}`),
  );
  const colorScore = clamp(Math.log2(color.mult + 0.4) / 3, -0.35, 1.2);
  const greenScore =
    color.family === "翠绿系" ? 1 : color.family === "晴水蓝系" ? 0.45 : 0;
  const darkScore = color.pattern === "dark" ? 1 : 0;
  const xianBase =
    stone.flawKey === "dark-spot"
      ? 1.25
      : stone.flawKey === "za-zhi"
        ? 0.9
        : stone.flawKey === "hei-dian"
          ? 0.55
          : -0.8;
  const crackBase =
    stone.flawKey === "big-crack"
      ? 1.3
      : stone.flawKey === "sui-lie"
        ? 1.05
        : stone.flawKey === "pi-lie"
          ? 0.95
          : stone.flawKey === "small-crack"
            ? 0.8
            : stone.flawKey === "stone-line"
              ? 0.1
              : -0.85;
  const skinTypeAdj =
    stone.field.skinType === "salt" || stone.field.skinType === "cement"
      ? 0.22
      : stone.field.skinType === "black-wax"
        ? -0.12
        : 0;
  const sandScore =
    texture.clarity * 2.1 - texture.grain * 0.85 + skinTypeAdj - 0.62;
  const tightScore =
    texture.clarity * 1.7 + (stone.field.quality - 1) * 0.35 + skinTypeAdj - 0.55;
  // 雾层： red/yellow fog leans toward warm colours underneath, white
  // fog toward pale/clear flesh, black-grey fog toward dark material.
  // Field skin type sets the base; interior only nudges it.
  const warmScore =
    color.family === "红黄系" ? 1 : stone.field.skinType === "rust" ? 0.55 : 0;
  const mistScore =
    -0.35 +
    warmScore * 0.7 +
    texture.clarity * 0.55 +
    (stone.field.skinType === "salt" ? 0.3 : 0);
  const mistKind =
    stone.field.skinType === "black-wax" && rand() > 0.35
      ? 3
      : warmScore > 0.6
        ? rand() > 0.45
          ? 1
          : 2
        : stone.field.skinType === "rust"
          ? 2
          : color.pattern === "dark"
            ? 3
            : 0;
  return {
    mangDai: strength(
      -0.58 + colorScore * 0.78 + greenScore * 0.38 + (stone.field.quality - 1) * 0.14,
      rand,
    ),
    songHua: strength(
      -0.78 +
        greenScore * 0.95 +
        (color.pattern === "patch" || color.pattern === "drift" ? 0.45 : 0) +
        colorScore * 0.35,
      rand,
    ),
    xian: strength(xianBase + darkScore * 0.4 + greenScore * 0.16, rand),
    piLie: strength(crackBase, rand),
    sand: strength(sandScore, rand),
    skinTight: strength(tightScore, rand),
    mist: strength(mistScore, rand),
    mistKind,
  };
}

export const MIST_NAMES = ["白雾", "红雾", "黄雾", "黑雾"] as const;

function shiftCategory<T extends readonly string[]>(
  categories: T,
  actual: string,
  direction: number,
): string {
  const index = categories.indexOf(actual as T[number]);
  if (index < 0) return actual;
  const next = clamp(index + direction, 0, categories.length - 1);
  // At the edge, step the other way so a miss is really a miss.
  return categories[next === index ? clamp(index - direction, 0, categories.length - 1) : next] ?? actual;
}

function strengthWord(value: number): string {
  return ["几乎没有", "有一点", "明显", "很强"][value] ?? "有一点";
}

function sandWord(value: number): string {
  return ["粗而松", "偏粗", "比较细", "细而紧"][value] ?? "偏粗";
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const channel = (x: number, y: number) =>
    Math.round(x + (y - x) * clamp(t, 0, 1))
      .toString(16)
      .padStart(2, "0");
  return `#${channel(ar, br)}${channel(ag, bg)}${channel(ab, bb)}`;
}

function blobInfluence(
  px: number,
  py: number,
  blobs: JadeFeatures["drifts"],
): number {
  let best = 0;
  for (const blob of blobs) {
    const d2 = (px - blob.cx) ** 2 + (py - blob.cy) ** 2;
    const value = blob.o * Math.exp(-d2 / (2 * (blob.rx * 0.8) ** 2));
    if (value > best) best = value;
  }
  return best;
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

export interface TorchCell {
  glow: number;
  radius: number;
  color: string;
  shadow: number;
  /** dominant shadow kind here: 0 none, 1 cotton, 2 crack, 3 dark */
  shadowKind: number;
}

export interface TorchField {
  size: number;
  cells: TorchCell[];
  /** cotton floss shadows （雾团） — jittered, opacity scaled by level */
  cotton: { cx: number; cy: number; r: number; o: number }[];
  /** dark mineral shadows （黑团） */
  dark: { cx: number; cy: number; r: number; o: number }[];
  /** crack / stone-line shadow lines （暗线） */
  lines: { points: { x: number; y: number }[]; o: number; crack: boolean }[];
  /** colour wash blobs that tint the glow where colour pools */
  washes: { cx: number; cy: number; r: number; color: string; o: number }[];
}

/** The light field the player explores by dragging the torch: a glow
 *  grid the client interpolates at finger speed (no per-move server
 *  calls) plus the shadow structures the light reveals — cotton fog,
 *  crack lines, dark patches, colour wash. Positions are jittered
 *  and faded by (1 - accuracy), so a beginner literally sees a
 *  blurrier truth than a master; it is a clue, never the interior. */
export function torchFieldFor(stone: StoneInterior, level: number): TorchField {
  const color = colorByKey(stone.colorKey);
  const texture = textureByKey(stone.textureKey);
  const features = jadeFeatures(stone.seed, stone.colorKey, stone.textureKey, stone.flawKey);
  const signs = skinSignsFor(stone);
  const accuracy = appraisalAccuracy("torch", level);
  const thickness =
    (stone.field.skinType === "black-wax" || stone.field.skinType === "cement"
      ? 0.16
      : 0.07) +
    clamp(stone.grams / 2400, 0, 0.22) +
    (3 - signs.skinTight) * 0.025;
  const noiseAmp = (1 - accuracy) * 0.42;
  const jitter = (1 - accuracy) * 7;
  const rand = mulberry32(stone.seed * 97 + level * 131 + 17);
  const size = 9;
  const cells: TorchCell[] = [];
  for (let gy = 0; gy < size; gy++) {
    for (let gx = 0; gx < size; gx++) {
      const x = 6 + gx * 11;
      const y = 6 + gy * 11;
      const colourHere = Math.max(
        blobInfluence(x, y, features.drifts),
        blobInfluence(x, y, features.clouds) * 0.75,
      );
      const whiteHere = blobInfluence(x, y, features.whitePatches);
      let cotton = 0;
      for (const c of features.cotton) {
        const d = Math.hypot(x - c.cx, y - c.cy);
        if (d < 13) cotton += (1 - d / 13) * c.o;
      }
      for (const c of features.floss) {
        const d = Math.hypot(x - c.cx, y - c.cy);
        if (d < 15) cotton += (1 - d / 15) * c.o * 0.7;
      }
      let dark = 0;
      for (const c of features.darkSpots) {
        const d = Math.hypot(x - c.cx, y - c.cy);
        if (d < 11) dark += (1 - d / 11) * c.o;
      }
      let crackShadow = 0;
      for (const line of [features.crack, features.crackBranch]) {
        if (!line) continue;
        for (let i = 0; i + 1 < line.length; i++) {
          const a = line[i];
          const b = line[i + 1];
          if (a && b && distToSegment(x, y, a, b) < 5) crackShadow = 1;
        }
      }
      const shadowParts = [cotton * 0.55, crackShadow * 0.75, dark * 0.5];
      const shadow = clamp(shadowParts[0]! + shadowParts[1]! + shadowParts[2]!, 0, 1);
      const shadowKind =
        shadow < 0.18
          ? 0
          : shadowParts.indexOf(Math.max(...shadowParts)) + 1;
      const glow = clamp(
        0.1 +
          texture.clarity * 0.58 +
          colourHere * 0.16 +
          whiteHere * 0.05 -
          shadow * 0.28 -
          thickness +
          (rand() - 0.5) * noiseAmp,
        0.03,
        0.98,
      );
      const baseColour =
        color.pattern === "dark" ? color.accents[1] ?? color.stops[1] : color.stops[1];
      cells.push({
        glow: Math.round(glow * 100) / 100,
        radius: Math.round(11 + glow * 27),
        color: mixHex(baseColour, "#ffe9b8", 0.24 + glow * 0.36),
        shadow: Math.round(shadow * 100) / 100,
        shadowKind,
      });
    }
  }
  const jx = () => (rand() - 0.5) * 2 * jitter;
  const fade = 0.45 + accuracy * 0.55;
  const cotton = [
    ...features.cotton.map((c) => ({ cx: c.cx, cy: c.cy, r: c.r, o: c.o })),
    ...features.floss.map((c) => ({ cx: c.cx, cy: c.cy, r: c.rx, o: c.o * 0.8 })),
    ...features.snow.map((c) => ({ cx: c.cx, cy: c.cy, r: c.r * 1.6, o: c.o * 0.7 })),
  ]
    .slice(0, 22)
    .map((c) => ({
      cx: Math.round((c.cx + jx()) * 10) / 10,
      cy: Math.round((c.cy + jx()) * 10) / 10,
      r: Math.round(c.r * 10) / 10,
      o: Math.round(clamp(c.o, 0, 1) * fade * 100) / 100,
    }));
  const dark = features.darkSpots.slice(0, 14).map((c) => ({
    cx: Math.round((c.cx + jx()) * 10) / 10,
    cy: Math.round((c.cy + jx()) * 10) / 10,
    r: Math.round(c.r * 10) / 10,
    o: Math.round(clamp(c.o, 0, 1) * fade * 100) / 100,
  }));
  const jitterLine = (points: { x: number; y: number }[]) =>
    points.map((p) => ({
      x: Math.round((p.x + jx() * 0.7) * 10) / 10,
      y: Math.round((p.y + jx() * 0.7) * 10) / 10,
    }));
  const lines: TorchField["lines"] = [];
  if (features.crack) {
    lines.push({ points: jitterLine(features.crack), o: Math.round(0.85 * fade * 100) / 100, crack: true });
  }
  if (features.crackBranch) {
    lines.push({ points: jitterLine(features.crackBranch), o: Math.round(0.7 * fade * 100) / 100, crack: true });
  }
  for (const line of features.microCracks.slice(0, 3)) {
    lines.push({ points: jitterLine(line), o: Math.round(0.5 * fade * 100) / 100, crack: true });
  }
  for (const line of features.stoneLines.slice(0, 3)) {
    lines.push({ points: jitterLine(line), o: Math.round(0.38 * fade * 100) / 100, crack: false });
  }
  const washColour =
    color.pattern === "dark" ? color.accents[0] ?? color.stops[1] : color.stops[1];
  const washes = [...features.drifts, ...features.clouds]
    .slice(0, 10)
    .map((b) => ({
      cx: Math.round((b.cx + jx()) * 10) / 10,
      cy: Math.round((b.cy + jx()) * 10) / 10,
      r: Math.round(b.rx * 10) / 10,
      color: washColour,
      o: Math.round(clamp(b.o, 0, 1) * fade * 100) / 100,
    }));
  return { size, cells, cotton, dark, lines, washes };
}

export function windowCells(x: number, y: number, radius: number): number[] {
  const cells: number[] = [];
  for (let gy = 0; gy < 20; gy++) {
    for (let gx = 0; gx < 20; gx++) {
      const cx = (gx + 0.5) * 5;
      const cy = (gy + 0.5) * 5;
      if (Math.hypot(cx - x, cy - y) <= radius) cells.push(gy * 20 + gx);
    }
  }
  return cells;
}

function gradePriceFactor(grade: string): number {
  switch (grade) {
    case "差料":
      return 0.45;
    case "普通料":
      return 0.78;
    case "中上料":
      return 1.08;
    case "好料":
      return 1.65;
    default:
      return 2.7;
  }
}


/* ---------- scoring the player's own observation ---------- */

export interface PlayerScore {
  /** 0..100 */
  score: number;
  review: string[];
}

const MARK_KINDS: SkinMarkKind[] = ["mangDai", "songHua", "xian", "piLie", "sand", "mist"];

function bandDistance(
  categories: readonly string[],
  picked: string | undefined,
  actual: string,
): number {
  if (!picked || picked === "说不准") return -1;
  const a = categories.indexOf(picked);
  const b = categories.indexOf(actual);
  if (a < 0 || b < 0) return -1;
  return Math.abs(a - b);
}

/** Score skin marks against the layout that was actually drawn, plus
 *  the player's colour / texture / risk calls against the interior
 *  categories. Marks are pure observation (fair to score hard);
 *  category calls keep a "说不准" escape that earns partial credit —
 *  knowing you don't know is a real appraisal skill. */
export function scoreSkinJudgment(
  stone: StoneInterior,
  judgment: PlayerJudgment,
): PlayerScore {
  const signs = skinSignsFor(stone);
  const layout = skinLayoutFor(stone.seed, signs, stone.field.skinType);
  const marks = (judgment.marks ?? []).filter((m) =>
    MARK_KINDS.includes(m.kind as SkinMarkKind),
  );
  const review: string[] = [];
  let points = 0;
  let total = 0;

  if (marks.length > 0) {
    const hits = marks.filter((m) =>
      markHitsFeature(layout, m.kind as SkinMarkKind, m.x, m.y),
    );
    const precision = hits.length / marks.length;
    // recall: strong signs (strength>=2) the player actually found
    const strongKinds = MARK_KINDS.filter((kind) => {
      const strength =
        kind === "sand" ? signs.sand : signs[kind as keyof SkinSigns];
      return typeof strength === "number" && strength >= 2;
    });
    const foundKinds = strongKinds.filter((kind) =>
      hits.some((m) => m.kind === kind),
    );
    const recall = strongKinds.length
      ? foundKinds.length / strongKinds.length
      : 1;
    points += precision * 22 + recall * 18;
    total += 40;
    const hitKinds = [...new Set(hits.map((m) => SKIN_MARK_LABELS[m.kind as SkinMarkKind]))];
    review.push(
      `你标了 ${marks.length} 处，标对 ${hits.length} 处${hitKinds.length ? `（${hitKinds.join("、")}）` : ""}。`,
    );
    const missed = strongKinds.filter((k) => !foundKinds.includes(k));
    if (missed.length > 0) {
      review.push(
        `漏看了明显的${missed.map((k) => SKIN_MARK_LABELS[k]).join("、")}——放大慢慢扫一圈，强特征别放过。`,
      );
    }
    const falseKinds = [
      ...new Set(
        marks
          .filter((m) => !markHitsFeature(layout, m.kind as SkinMarkKind, m.x, m.y))
          .map((m) => SKIN_MARK_LABELS[m.kind as SkinMarkKind]),
      ),
    ];
    if (falseKinds.length > 0) {
      review.push(
        `有几处标的${falseKinds.join("、")}其实不在那儿，多半是把普通皮纹看花了眼。`,
      );
    }
  }

  const colourDist =
    judgment.color === actualColorTendency(stone.colorKey)
      ? 0
      : judgment.color && judgment.color !== "说不准"
        ? 1
        : -1;
  points += colourDist === 0 ? 22 : colourDist === -1 ? 7 : 4;
  total += 22;
  review.push(
    colourDist === 0
      ? `颜色偏向你判对了：皮壳线索指向${actualColorTendency(stone.colorKey)}，里面确实如此（磨透前这仍只是概率）。`
      : colourDist === -1
        ? "颜色你没敢下判断——皮壳本来就只能给概率，不硬猜是对的，但莽带松花强时可以大胆一点。"
        : `颜色偏向判偏了：你判${judgment.color}，线索其实更指向${actualColorTendency(stone.colorKey)}。松花莽带偏绿、癣多偏暗、红黄雾偏暖色。`,
  );

  const textureDist = bandDistance(TEXTURE_BANDS, judgment.texture, actualTextureBand(stone.textureKey));
  points += textureDist === 0 ? 20 : textureDist === 1 ? 12 : textureDist === -1 ? 6 : 3;
  total += 20;
  review.push(
    textureDist === 0
      ? `种水档次判对了：沙粒${sandWord(signs.sand)}、皮壳${["偏松", "不算紧", "比较紧", "紧致老气"][signs.skinTight]}，正是${actualTextureBand(stone.textureKey)}的皮相。`
      : textureDist === 1
        ? `种水只差一档（你判${judgment.texture}，实际偏${actualTextureBand(stone.textureKey)}），看皮判种到这个程度已经不错。`
        : textureDist === -1
          ? "种水没下判断：沙粒细紧、皮壳老气偏向种好，粗松偏向种差，先记这个口诀。"
          : `种水判偏了：你判${judgment.texture}，实际偏${actualTextureBand(stone.textureKey)}。沙粒和皮壳紧致度是看皮判种的主要依据。`,
  );

  const riskDist = bandDistance(FLAW_RISKS, judgment.risk, actualFlawRisk(stone.flawKey));
  points += riskDist === 0 ? 18 : riskDist === 1 ? 10 : riskDist === -1 ? 5 : 2;
  total += 18;
  review.push(
    riskDist === 0
      ? `瑕疵风险判对了：癣${strengthWord(signs.xian)}、皮裂${strengthWord(signs.piLie)}，风险${actualFlawRisk(stone.flawKey)}。`
      : riskDist === -1
        ? "风险没下判断：癣和皮裂越明显，风险档次就往上提一档。"
        : `风险判偏了：你判${judgment.risk}，实际${actualFlawRisk(stone.flawKey)}。癣${strengthWord(signs.xian)}、皮裂${strengthWord(signs.piLie)}，这两样是风险的主要来源。`,
  );

  return { score: Math.round((points / total) * 100), review };
}

export const GLOW_BANDS = ["几乎透不进", "只透一小圈", "能扩开一圈", "扩得很开"] as const;
export const SHADOW_CALLS = ["没看到暗影", "有棉雾团", "有暗线像裂", "有黑团"] as const;

export function scoreTorchJudgment(
  stone: StoneInterior,
  level: number,
  judgment: PlayerJudgment,
): PlayerScore {
  const field = torchFieldFor(stone, level);
  const avgGlow =
    field.cells.reduce((sum, c) => sum + c.glow, 0) / field.cells.length;
  const actualGlow =
    avgGlow > 0.62
      ? "扩得很开"
      : avgGlow > 0.42
        ? "能扩开一圈"
        : avgGlow > 0.26
          ? "只透一小圈"
          : "几乎透不进";
  const review: string[] = [];
  let points = 0;
  let total = 0;

  const marks = (judgment.marks ?? []).filter((m) => m.kind === "shadow");
  if (marks.length > 0) {
    const nearShadow = (x: number, y: number) =>
      field.cotton.some((c) => Math.hypot(x - c.cx, y - c.cy) <= c.r + 6) ||
      field.dark.some((c) => Math.hypot(x - c.cx, y - c.cy) <= c.r + 6) ||
      field.lines.some(
        (l) =>
          l.crack &&
          l.points.some((p) => Math.hypot(x - p.x, y - p.y) <= 7),
      );
    const hits = marks.filter((m) => nearShadow(m.x, m.y)).length;
    points += (hits / marks.length) * 25;
    total += 25;
    review.push(
      `你标记了 ${marks.length} 处暗影，${hits} 处确实有棉、裂或黑团在挡光。`,
    );
  }

  const glowDist = bandDistance(GLOW_BANDS, judgment.glow, actualGlow);
  points += glowDist === 0 ? 25 : glowDist === 1 ? 15 : glowDist === -1 ? 7 : 4;
  total += 25;
  review.push(
    glowDist === 0
      ? `透光程度判对了：整块平均光晕${actualGlow}。`
      : glowDist === -1
        ? `透光没下判断：整块其实${actualGlow}，拖灯时别只看最亮的一点，四边都扫一遍再判。`
        : `透光判偏了：你判「${judgment.glow}」，整块平均其实${actualGlow}。最亮处会骗人，平均水平才算数。`,
  );

  const textureDist = bandDistance(TEXTURE_BANDS, judgment.texture, actualTextureBand(stone.textureKey));
  points += textureDist === 0 ? 28 : textureDist === 1 ? 17 : textureDist === -1 ? 8 : 4;
  total += 28;
  review.push(
    textureDist === 0
      ? `种水判对了：这种透光和光晕边缘，正是${actualTextureBand(stone.textureKey)}。`
      : textureDist === 1
        ? `种水只差一档（你判${judgment.texture}，实际偏${actualTextureBand(stone.textureKey)}）。`
        : textureDist === -1
          ? "种水没下判断：光晕扩得开、边缘化得像水，种水就往上判。"
          : `种水判偏了：你判${judgment.texture}，实际偏${actualTextureBand(stone.textureKey)}。厚皮、大块、墨色都会吃光，打灯暗不等于种差。`,
  );

  const hasCrackLine = field.lines.some((l) => l.crack && l.o > 0.3);
  const hasCotton = field.cotton.some((c) => c.o > 0.32);
  const hasDark = field.dark.some((c) => c.o > 0.32);
  const actualShadows: string[] = [];
  if (hasCrackLine) actualShadows.push("有暗线像裂");
  if (hasCotton) actualShadows.push("有棉雾团");
  if (hasDark) actualShadows.push("有黑团");
  if (actualShadows.length === 0) actualShadows.push("没看到暗影");
  const shadowRight = judgment.shadow
    ? actualShadows.includes(judgment.shadow)
    : false;
  points += shadowRight ? 22 : !judgment.shadow || judgment.shadow === "说不准" ? 7 : 5;
  total += 22;
  review.push(
    shadowRight
      ? `棉裂判断对了：灯下确实${actualShadows.join("、")}。暗线是裂、雾团是棉、黑团是癣，你分清了。`
      : !judgment.shadow || judgment.shadow === "说不准"
        ? `棉裂没下判断：灯下其实${actualShadows.join("、")}。记住形状：裂是细暗线，棉是发雾的团，癣是黑团。`
        : `棉裂判偏了：你判「${judgment.shadow}」，灯下其实${actualShadows.join("、")}。拖灯时在暗处停一停，看它到底是线还是团。`,
  );

  return { score: Math.round((points / total) * 100), review };
}

export function scoreGradeJudgment(
  stone: StoneInterior,
  judgment: PlayerJudgment,
): PlayerScore {
  const review: string[] = [];
  let points = 0;
  let total = 0;
  const gradeDist = bandDistance(GRADES, judgment.grade, actualGrade(stone));
  points += gradeDist === 0 ? 60 : gradeDist === 1 ? 38 : gradeDist === -1 ? 16 : 10;
  total += 60;
  review.push(
    gradeDist === 0
      ? `整块档次你判对了：${actualGrade(stone)}。`
      : gradeDist === 1
        ? `档次只差一档（你判${judgment.grade}，实际${actualGrade(stone)}），在赌石里算看得准。`
        : gradeDist === -1
          ? `档次没下判断：实际是${actualGrade(stone)}。`
          : `档次判偏了：你判${judgment.grade}，实际${actualGrade(stone)}。显眼线索最容易把人带跑，档次宁可往下调一档。`,
  );
  const riskDist = bandDistance(FLAW_RISKS, judgment.risk, actualFlawRisk(stone.flawKey));
  points += riskDist === 0 ? 40 : riskDist === 1 ? 24 : riskDist === -1 ? 10 : 6;
  total += 40;
  review.push(
    riskDist === 0
      ? `瑕疵风险判对了：${actualFlawRisk(stone.flawKey)}。`
      : riskDist === -1
        ? `风险没下判断：实际${actualFlawRisk(stone.flawKey)}。`
        : `风险判偏了：你判${judgment.risk}，实际${actualFlawRisk(stone.flawKey)}。`,
  );
  return { score: Math.round((points / total) * 100), review };
}

export function buildAppraisal(input: {
  stone: StoneInterior;
  technique: AppraisalTechnique;
  level: number;
  priorPredictions: AppraisalPrediction[];
  window?: { x: number; y: number; radius: number; cells: number[] };
  marketNote?: string;
  /** the player's own marks + call, made before seeing any analysis */
  playerJudgment?: PlayerJudgment;
}): AppraisalDraft {
  const { stone, technique, level } = input;
  const signs = skinSignsFor(stone);
  const accuracy = clamp(
    appraisalAccuracy(technique, level) +
      (technique === "comprehensive"
        ? Math.min(0.09, input.priorPredictions.length * 0.03)
        : 0) +
      (technique === "window" &&
      input.priorPredictions.some((p) => p.localGreenRatio !== undefined)
        ? 0.05
        : 0),
    0.5,
    0.96,
  );
  const lands = Math.random() < accuracy;
  const direction = Math.random() > 0.5 ? 1 : -1;
  const confidence = Math.round(clamp(accuracy * 100 - 4, 45, 94));
  const actualTendency = actualColorTendency(stone.colorKey);
  const actualBand = actualTextureBand(stone.textureKey);
  const actualRisk = actualFlawRisk(stone.flawKey);
  const grade = actualGrade(stone);

  if (technique === "skin") {
    const signTendency =
      signs.songHua >= 2 || signs.mangDai >= 2
        ? "偏绿"
        : signs.xian >= 2
          ? "偏暗墨"
          : actualTendency;
    const predictedTendency = lands
      ? actualTendency
      : signTendency !== actualTendency
        ? signTendency
        : shiftCategory(COLOR_TENDENCIES, actualTendency, direction);
    const predictedRisk = lands
      ? actualRisk
      : shiftCategory(FLAW_RISKS, actualRisk, signs.piLie >= 2 || signs.xian >= 2 ? 1 : direction);
    const player = input.playerJudgment
      ? scoreSkinJudgment(stone, input.playerJudgment)
      : null;
    const observed = [
      ...(player ? player.review : []),
      `皮壳是${stone.field.skinDesc}，沙粒${sandWord(signs.sand)}，皮壳${["偏松", "不算紧", "比较紧", "紧致老气"][signs.skinTight]}，${MIST_NAMES[signs.mistKind]}${strengthWord(signs.mist)}。`,
      `莽带${strengthWord(signs.mangDai)}，松花${strengthWord(signs.songHua)}——这两样偏向皮下有色，但色有没有吃进肉里，皮上看不出来。`,
      `癣${strengthWord(signs.xian)}，皮裂${strengthWord(signs.piLie)}——癣要看边上有没有绿，皮裂要看走向是不是往肉里扎。`,
    ];
    return {
      prediction: {
        colorTendency: predictedTendency,
        flawRisk: predictedRisk,
        playerScore: player?.score,
      },
      observed,
      judgment: `只看皮壳，我偏向它${predictedTendency}，瑕疵风险${predictedRisk}。这只是概率：${signs.songHua >= 2 ? "松花再漂亮，也可能只浮在皮下" : signs.sand >= 2 ? "沙粒细紧是好兆头，但不保证有色" : "皮壳表现一般，不代表里面一定没惊喜"}。`,
      expertWay:
        "行家看皮的顺序是：先摸沙粒紧不紧（种老不老），再看莽带松花连不连成片（色吃不吃得深），最后看癣和皮裂（风险有多大）。三样都好才敢下重注，只有一两样好就压价。",
      nextTip:
        signs.piLie >= 2
          ? "下次先盯皮裂走向：裂口越走越细、多半是浅裂；裂口发亮张开，就要小心进肉。"
          : signs.xian >= 2
            ? "下次看癣先看癣边：癣边泛绿叫「癣吃绿」，是好癣；癣干黑无绿，就要躲着取料。"
            : "下次把松花和莽带对照看：松花在莽带上连成片，色吃进去的概率更高。",
      confidence,
      visual: { signs },
      xp: player ? 2 + Math.round((player.score / 100) * 6) : 4,
    };
  }

  if (technique === "torch") {
    const grid = torchFieldFor(stone, level);
    const avgGlow = grid.cells.reduce((sum, c) => sum + c.glow, 0) / grid.cells.length;
    const maxShadow = Math.max(...grid.cells.map((c) => c.shadow));
    const shadowIndex = grid.cells.findIndex((c) => c.shadow === maxShadow);
    const shadowPlace =
      maxShadow < 0.35
        ? "没看到明显的暗线暗团"
        : `${["左上", "中上", "右上", "左中", "正中", "右中", "左下", "中下", "右下"][Math.floor(Math.floor(shadowIndex / 9) / 3) * 3 + Math.min(2, Math.floor((shadowIndex % 9) / 3))] ?? "中部"}有一片暗影`;
    const predictedBand = lands
      ? actualBand
      : shiftCategory(TEXTURE_BANDS, actualBand, avgGlow > 0.45 ? 1 : -1);
    const predictedRisk = lands
      ? actualRisk
      : shiftCategory(FLAW_RISKS, actualRisk, maxShadow > 0.55 ? 1 : direction);
    const player = input.playerJudgment
      ? scoreTorchJudgment(stone, level, input.playerJudgment)
      : null;
    return {
      prediction: {
        textureBand: predictedBand,
        flawRisk: predictedRisk,
        playerScore: player?.score,
      },
      observed: [
        ...(player ? player.review : []),
        `强光贴上去，光晕${avgGlow > 0.62 ? "扩得开、水头足" : avgGlow > 0.42 ? "能扩开一圈，不算闷" : avgGlow > 0.26 ? "只透一小圈，偏闷" : "几乎透不进去"}。`,
        `光晕颜色偏${actualTendency.replace("偏", "")}，${shadowPlace}——暗影可能是棉、癣，也可能是裂的影子。`,
        `这块 ${stone.grams} 克、${stone.field.skinDesc}，块头和皮厚都会吃光，不能只看亮不亮。`,
      ],
      judgment: `打灯看，我偏向它是${predictedBand}，瑕疵风险${predictedRisk}。透光说明水头，说明不了颜色吃得深不深；${stone.colorKey === "mo-cui" || stone.colorKey === "hei-bing" ? "墨色料本来就吃光，要看透出的绿意" : "暗的地方也可能只是皮厚"}。`,
      expertWay:
        "行家打灯先看光晕边缘：边缘化得开、像水一样散，种水不差；边缘硬邦邦一小圈，多半干。再沿着石头慢慢拖，找暗线——裂是细暗线，棉是雾团，癣是黑团，三样长得不一样。",
      nextTip:
        maxShadow > 0.55
          ? "下次拖灯时在暗影处停一停：暗线笔直多半是裂，暗团发雾多半是棉，判断完全不同。"
          : "下次打灯别只照最亮处，四边都拖一遍，种水均不均匀比最亮那一点更重要。",
      confidence,
      visual: grid,
      xp: player ? 2 + Math.round((player.score / 100) * 7) : 5,
    };
  }

  if (technique === "window") {
    const win = input.window ?? { x: 50, y: 50, radius: 9, cells: windowCells(50, 50, 9) };
    const stats = revealStats(
      stone.seed,
      stone.colorKey,
      stone.textureKey,
      stone.flawKey,
      new Set(win.cells),
    );
    const color = colorByKey(stone.colorKey);
    const texture = textureByKey(stone.textureKey);
    const localStops = color.stops.map((stop) =>
      mixHex(
        mixHex(stop, "#f4f7ec", stats.whiteRatio * 0.55),
        "#8a8f88",
        stats.greenRatio < 0.12 && actualTendency === "偏绿" ? 0.35 : 0,
      ),
    );
    const predictedGrade = lands
      ? grade
      : shiftCategory(GRADES, grade, stats.greenRatio > 0.35 ? 1 : -1);
    const localWord =
      stats.flags.crack
        ? "窗口里见裂了"
        : stats.greenRatio > 0.42
          ? "窗口见色很足"
          : stats.greenRatio > 0.2
            ? "窗口见色了"
            : stats.whiteRatio > 0.45
              ? "窗口多白肉"
              : "窗口颜色偏淡";
    return {
      prediction: {
        grade: predictedGrade,
        colorTendency: actualTendency,
        textureBand: actualBand,
        flawRisk: actualRisk,
        localGreenRatio: Math.round(stats.greenRatio * 100) / 100,
        localWhiteRatio: Math.round(stats.whiteRatio * 100) / 100,
        localCottonRatio: Math.round(stats.cottonRatio * 100) / 100,
        localCrack: stats.crackRevealed,
      },
      observed: [
        `${localWord}：这一角见色约 ${Math.round(stats.greenRatio * 100)}%，白肉约 ${Math.round(stats.whiteRatio * 100)}%${stats.cottonRatio > 0.25 ? "，棉也露出来了" : ""}${stats.crackRevealed ? "，裂线穿过窗口" : ""}。`,
        `窗口底子看着${texture.clarity >= 0.72 ? "清透起光" : texture.clarity >= 0.45 ? "细腻带水头" : texture.clarity >= 0.25 ? "糯糯的" : "干干的、颗粒感明显"}。`,
        input.marketNote ?? "买家也看见这个窗口了，出价会跟着这一角走。",
      ],
      judgment: `这一角是真的，但整块我只敢判${predictedGrade}。${stats.greenRatio > 0.42 ? "窗口开在色根上时，整块很容易被高估" : stats.whiteRatio > 0.45 ? "窗口开在白肉上时，整块也可能被低估，飘花就爱藏在别处" : "色吃得深不深，还得看窗口边上颜色往不往里走"}。`,
      expertWay:
        "行家开窗先挑莽带松花最集中的地方下手，开完不看窗口正中，看窗口边缘：颜色往皮下走得越深、越连片，整块越靠谱；只有正中一团色、边上立刻变白，就要打折。",
      nextTip:
        stats.flags.crack
          ? "下次开窗避开皮裂走向的正前方，裂往往顺着那个方向进肉；开在裂旁边更能看清它深不深。"
          : "下次开窗选皮壳表现和别处不一样的位置，信息量最大；开在最普通的地方，等于没开。",
      confidence,
      visual: {
        stops: localStops,
        clarity: texture.clarity,
        greenRatio: stats.greenRatio,
        whiteRatio: stats.whiteRatio,
        cottonRatio: stats.cottonRatio,
        crack: stats.crackRevealed,
      },
      xp: 4,
    };
  }

  const prior = input.priorPredictions;
  const predictedGrade = lands ? grade : shiftCategory(GRADES, grade, direction);
  const factor = gradePriceFactor(predictedGrade);
  const spread = level >= 8 ? 0.22 : level >= 6 ? 0.3 : 0.38;
  const valueLow = Math.max(30, Math.round(stone.listPrice * factor * (1 - spread)));
  const valueHigh = Math.max(valueLow + 10, Math.round(stone.listPrice * factor * (1 + spread)));
  const suggestedMaxPrice = Math.max(
    30,
    Math.round(stone.listPrice * factor * (0.82 + confidence / 500)),
  );
  const priorSummary =
    prior.length === 0
      ? "还没看皮、没打灯、没开窗，这次只能靠产地、皮壳和价格硬判，把握最低"
      : `已经有 ${prior.length} 条线索：${prior
          .map((p) => p.grade ?? p.colorTendency ?? p.textureBand ?? "一条判断")
          .join("、")}`;
  const player = input.playerJudgment
    ? scoreGradeJudgment(stone, input.playerJudgment)
    : null;
  return {
    prediction: {
      playerScore: player?.score,
      grade: predictedGrade,
      colorTendency: lands ? actualTendency : shiftCategory(COLOR_TENDENCIES, actualTendency, direction),
      textureBand: lands ? actualBand : shiftCategory(TEXTURE_BANDS, actualBand, direction),
      flawRisk: lands ? actualRisk : shiftCategory(FLAW_RISKS, actualRisk, direction),
      suggestedMaxPrice,
      valueLow,
      valueHigh,
    },
    observed: [
      ...(player ? player.review : []),
      `${stone.field.name}的${stone.field.skinDesc}，${stone.grams} 克，牌价 ${stone.listPrice} 金币。${stone.field.specialty}。`,
      `${priorSummary}。`,
      `皮壳上莽带${strengthWord(signs.mangDai)}、松花${strengthWord(signs.songHua)}、癣${strengthWord(signs.xian)}、皮裂${strengthWord(signs.piLie)}、沙粒${sandWord(signs.sand)}。`,
    ],
    judgment: `综合起来我判${predictedGrade}，心理价大约 ${valueLow}–${valueHigh} 金币，出价上限先定 ${suggestedMaxPrice}。超过上限就不是捡漏，是赌气——赌石最怕上头。`,
    expertWay:
      "行家综合判断分三步：先用皮壳和打灯定档次，再用窗口验证，最后按档次定上限。线索互相矛盾时，以更硬的证据为准：窗口比皮壳硬，打灯比猜测硬，价格再便宜也不能把差料判成好料。",
    nextTip:
      prior.length === 0
        ? "下次先看皮再打灯，最后才综合；没有线索的综合判断，和蒙没有区别。"
        : "下次综合前先问自己：哪条线索最硬？如果最硬的那条和结论矛盾，就把档次往下调一档。",
    confidence,
    visual: { signs },
    xp: player ? 2 + Math.round((player.score / 100) * 6) : 6,
  };
}

export interface AppraisalReview {
  correct: boolean;
  close: boolean;
  xp: number;
  text: string;
}

export function reviewAppraisal(input: {
  stone: StoneInterior;
  technique: AppraisalTechnique;
  prediction: AppraisalPrediction;
}): AppraisalReview {
  const { stone, technique, prediction } = input;
  const color = colorByKey(stone.colorKey);
  const texture = textureByKey(stone.textureKey);
  const flaw = flawByKey(stone.flawKey);
  const signs = skinSignsFor(stone);
  const actual = `实际是${texture.name}${color.name}，${flaw.name}，整体${actualGrade(stone)}`;
  let correct = false;
  let close = false;
  let why = "";

  if (technique === "skin") {
    const tendencyRight = prediction.colorTendency === actualColorTendency(stone.colorKey);
    const riskDiff = Math.abs(
      FLAW_RISKS.indexOf((prediction.flawRisk ?? "中") as (typeof FLAW_RISKS)[number]) -
        FLAW_RISKS.indexOf(actualFlawRisk(stone.flawKey) as (typeof FLAW_RISKS)[number]),
    );
    correct = tendencyRight && riskDiff === 0;
    close = tendencyRight || riskDiff <= 1;
    why = correct
      ? "皮壳这次没骗人：莽带松花、沙粒和癣裂的指向，和里面对上了。"
      : signs.songHua >= 2 && color.mult < 1.4
        ? "误判在松花上：松花只说明皮下有色根，色没吃进肉里，擦开就淡了。下次松花要连成片、带莽带，才敢判有色。"
        : signs.xian >= 2 && flaw.mult >= 0.85
          ? "癣这次是好癣：癣边有绿、癣下藏色，行话叫「癣吃绿」。下次看癣先看癣边泛不泛绿。"
          : signs.piLie >= 2 && actualFlawRisk(stone.flawKey) === "低"
            ? "皮裂只是皮上的浅裂，磨掉就没了。下次看裂口：越走越细的是浅裂，张开发亮的才进肉。"
            : signs.sand >= 2 && texture.mult < 1
              ? "沙粒细紧却种水一般：沙细说明皮紧，不保证里面化得开。下次沙粒要和打灯一起看。"
              : "皮壳线索和里面没对上——这正是赌石：皮上是概率，擦开才是答案。";
  } else if (technique === "torch") {
    const bandDiff = Math.abs(
      TEXTURE_BANDS.indexOf((prediction.textureBand ?? "糯化底") as (typeof TEXTURE_BANDS)[number]) -
        TEXTURE_BANDS.indexOf(actualTextureBand(stone.textureKey) as (typeof TEXTURE_BANDS)[number]),
    );
    correct = bandDiff === 0;
    close = bandDiff <= 1;
    why = correct
      ? "打灯判断对了：光晕扩散的范围，确实对应了它的种水。"
      : color.pattern === "dark"
        ? "误判在墨色上：墨翠、黑冰本来就吃光，打灯暗不等于种差，要看透出的那一点绿意。"
        : stone.grams > 700
          ? "块头太大、皮又厚，光被吃掉了，打灯显得比实际种水闷。下次大块料打灯要打折看。"
          : flaw.mult <= 0.72
            ? "暗影是棉和裂在挡光，把种水也拖暗了。下次先分清暗线暗团，再判水头。"
            : "透光范围和种水没完全对上：水头好不等于底子干净，打灯只能看一面。";
  } else if (technique === "window") {
    const gradeDiff = Math.abs(
      GRADES.indexOf((prediction.grade ?? "普通料") as (typeof GRADES)[number]) -
        GRADES.indexOf(actualGrade(stone) as (typeof GRADES)[number]),
    );
    correct = gradeDiff === 0;
    close = gradeDiff <= 1;
    const localGreen = prediction.localGreenRatio ?? 0;
    const localWhite = prediction.localWhiteRatio ?? 0;
    why = correct
      ? "窗口这一角，确实代表了整块的档次，开窗位置选得好。"
      : localGreen > 0.42
        ? "窗口刚好开在色根上，把整块高估了。下次看窗口边缘颜色往不往里走，别只看正中那团色。"
        : localWhite > 0.45
          ? "窗口开在白肉上，把整块低估了，色藏在别处。下次开窗挑皮壳表现不一样的地方。"
          : prediction.localCrack
            ? "窗口见裂不等于整块废了，裂躲得开照样出好货；反过来，窗口没裂也不保证别处没裂。"
            : "一角终究只是一角，整块的色和种水分布比窗口复杂。";
  } else {
    const gradeDiff = Math.abs(
      GRADES.indexOf((prediction.grade ?? "普通料") as (typeof GRADES)[number]) -
        GRADES.indexOf(actualGrade(stone) as (typeof GRADES)[number]),
    );
    correct = gradeDiff === 0;
    close = gradeDiff <= 1;
    why = correct
      ? "综合判断对了：线索叠起来的概率，这次落在了对的一边。"
      : gradeDiff >= 2
        ? "这次偏得有点多，多半是被一条显眼线索带跑了。下次线索矛盾时，以窗口、打灯这种硬证据为准，档次宁可往下调。"
        : "只差一档，在赌石里算看得准了——剩下的那一档，是石头本身的不确定。";
  }

  return {
    correct,
    close,
    xp: correct ? 10 : close ? 7 : 5,
    text: `${correct ? "判断对了" : close ? "判断接近" : "这次误判了"}。${actual}。${why}`,
  };
}
