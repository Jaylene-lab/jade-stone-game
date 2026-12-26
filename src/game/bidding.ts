// Live buyer bidding while a rough stone is being ground open.
//
// Nobody knows what is inside before grinding. Buyers watch the window
// the player grinds and shout prices based on what they can see:
//   - green showing      -> price surges (they extrapolate the window
//                           to the whole stone and pay a gambling premium)
//   - crack / impurity   -> price plunges
//   - rare high quality  -> price explodes
//   - fully ground open  -> bid converges to the stone's true value
// So grinding a little and selling before a crack shows can beat both
// the purchase price and the finished-piece value — and one stroke too
// far can crash the price. Keeping it to carve is always an option.

import { colorByKey, flawByKey, textureByKey } from "./catalog";
import { jadeFeatures, type JadeFeatures } from "./features";

export const GRID = 20; // reveal mask is GRID x GRID cells

export interface RevealFlags {
  /** coloured jade visible in the ground window */
  green: boolean;
  /** a crack line has been ground into */
  crack: boolean;
  /** heavy cotton / impurity visible */
  cotton: boolean;
  /** mostly white flesh showing */
  white: boolean;
  /** buyers suspect a rare colour （珍品/传说） */
  rareHint: boolean;
  /** buyers can tell the texture （种水） is high */
  fineTexture: boolean;
  /** snowflake cotton showing — pretty, buyers pay up for it */
  snow: boolean;
}

export interface RevealStats {
  coverage: number;
  greenRatio: number;
  whiteRatio: number;
  cottonRatio: number;
  crackRevealed: boolean;
  flags: RevealFlags;
}

// Pale-ground colours: white flesh showing is expected, not a defect,
// so buyers don't mark the price down for it.
const WHITE_BASE = new Set([
  "white-ice", "piao-hua", "piao-lan-hua", "wu-ji", "qing-shui",
  "bai-di-qing", "lan-shui", "mi-tang", "pink-violet", "lan-zi",
  "dou-qing", "hu-shui", "bing-lan", "tian-kong-lan", "shen-hai-lan",
  "shui-cao", "dan-zi", "fen-chun", "mei-gui-zi", "ning-meng-huang",
  "tao-hong", "nai-bai", "wu-se", "sa-jin",
  "dan-lv", "cui-qing", "qing-hua", "piao-zi-hua", "yan-zi", "ou-fen",
  "yang-zhi", "qing-bai", "ci-bai", "yin-hui",
]);

function blobInfluence(
  px: number,
  py: number,
  blobs: JadeFeatures["drifts"],
): number {
  let best = 0;
  for (const b of blobs) {
    const d2 = (px - b.cx) ** 2 + (py - b.cy) ** 2;
    const v = b.o * Math.exp(-d2 / (2 * (b.rx * 0.8) ** 2));
    if (v > best) best = v;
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
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

export function parseMask(maskJson: string): Set<number> {
  try {
    const arr = JSON.parse(maskJson) as unknown;
    if (!Array.isArray(arr)) return new Set();
    return new Set(
      arr.filter(
        (n): n is number =>
          typeof n === "number" && Number.isInteger(n) && n >= 0 && n < GRID * GRID,
      ),
    );
  } catch {
    return new Set();
  }
}

export function revealStats(
  seed: number,
  colorKey: string,
  textureKey: string,
  flawKey: string,
  mask: Set<number>,
): RevealStats {
  const features = jadeFeatures(seed, colorKey, textureKey, flawKey);
  const coverage = mask.size / (GRID * GRID);
  let greenCells = 0;
  let whiteCells = 0;
  let cottonCells = 0;
  let crackRevealed = false;
  const lines = [features.crack, features.crackBranch].filter(
    (l): l is { x: number; y: number }[] => !!l,
  );
  for (const idx of mask) {
    const cx = ((idx % GRID) + 0.5) * (100 / GRID);
    const cy = (Math.floor(idx / GRID) + 0.5) * (100 / GRID);
    const drift = blobInfluence(cx, cy, features.drifts);
    const cloud = blobInfluence(cx, cy, features.clouds);
    const white = blobInfluence(cx, cy, features.whitePatches);
    if ((drift > 0.16 || cloud > 0.34) && drift + cloud * 0.5 > white * 0.85) {
      greenCells++;
    } else if (white > 0.22) {
      whiteCells++;
    }
    let cotton = 0;
    for (const c of features.cotton) {
      const d = Math.hypot(cx - c.cx, cy - c.cy);
      if (d < 7) cotton += (1 - d / 7) * c.o;
    }
    // Dark mineral spots （癣） read as impurity to buyers, just like cotton.
    if (flawKey === "dark-spot" || flawKey === "hei-dian" || flawKey === "za-zhi" || flawKey === "sha-yan") {
      for (const c of features.darkSpots) {
        const d = Math.hypot(cx - c.cx, cy - c.cy);
        if (d < 6) cotton += (1 - d / 6) * c.o * 0.8;
      }
    }
    if (cotton > 0.55) cottonCells++;
    if (!crackRevealed) {
      for (const line of lines) {
        for (let i = 0; i + 1 < line.length; i++) {
          const a = line[i];
          const b = line[i + 1];
          if (a && b && distToSegment(cx, cy, a, b) < 3.4) crackRevealed = true;
        }
      }
    }
  }
  const n = Math.max(1, mask.size);
  const greenRatio = greenCells / n;
  const whiteRatio = whiteCells / n;
  const cottonRatio = cottonCells / n;
  const color = colorByKey(colorKey);
  const texture = textureByKey(textureKey);
  const flags: RevealFlags = {
    green: mask.size >= 6 && greenRatio > 0.22,
    crack: crackRevealed,
    cotton: flawKey !== "snow-cotton" && mask.size >= 12 && cottonRatio > 0.3,
    snow: flawKey === "snow-cotton" && coverage >= 0.06 && cottonRatio > 0.18,
    white: mask.size >= 12 && whiteRatio > 0.45 && !WHITE_BASE.has(colorKey),
    rareHint:
      coverage >= 0.08 &&
      greenRatio > 0.2 &&
      (color.rarity === "珍品" || color.rarity === "传说"),
    fineTexture: coverage >= 0.1 && texture.clarity >= 0.78 && greenRatio > 0.15,
  };
  return { coverage, greenRatio, whiteRatio, cottonRatio, crackRevealed, flags };
}

export interface BidInput {
  /** market list price of the rough stone (bid anchor) */
  listPrice: number;
  /** 1 = pre-rebalance stone (legacy bid curve, unchanged);
   *  2 = new harder generation (buyers pay less for blind risk) */
  generation?: number;
  /** true value of the fully-revealed rough material */
  rawValue: number;
  colorKey: string;
  textureKey: string;
  flawKey: string;
  stats: RevealStats;
}

/** Bid before any grinding: buyers pay under list for a blind stone.
 *  New-generation stones carry real downside, so blind bids sit much
 *  lower — buying and immediately flipping back is no longer a
 *  near-free exit. Legacy stones keep their original curve. */
export function initialBid(listPrice: number, generation = 1): number {
  return Math.max(30, Math.round(listPrice * (generation >= 2 ? 0.62 : 0.9)));
}

export function computeBid(input: BidInput): number {
  const { stats } = input;
  const c = stats.coverage;
  const P = Math.max(50, input.listPrice);
  const gen2 = (input.generation ?? 1) >= 2;
  if (c < 0.015) return initialBid(P, input.generation);

  const color = colorByKey(input.colorKey);
  const texture = textureByKey(input.textureKey);
  const flaw = flawByKey(input.flawKey);
  const hasCrack =
    input.flawKey === "small-crack" ||
    input.flawKey === "big-crack" ||
    input.flawKey === "sui-lie" ||
    input.flawKey === "pi-lie";

  // What buyers currently believe the whole stone is worth. Until a crack
  // shows, they price it as if it were clean — that optimism is exactly
  // what makes selling early tempting, and grinding into the crack fatal.
  // Buyers are jade merchants: they bid toward what the finished piece
  // could fetch, not just the raw material value, discounted for risk.
  const believedValue =
    (hasCrack && !stats.crackRevealed
      ? (input.rawValue / Math.max(0.3, flaw.mult)) * 1.08
      : input.rawValue) * (gen2 ? 1.35 : 1.55);

  // Geometric interpolation from list price toward believed value as the
  // window grows: a glimpse moves the price a lot, certainty settles it.
  const confidence = Math.pow(c, 0.45);
  let bid = P * Math.pow(Math.max(20, believedValue) / P, confidence);

  // Colour quality / texture quality on a log scale, roughly -0.2..1.15.
  const q = Math.max(-0.2, Math.min(1.15, Math.log2(color.mult + 0.4) / 3.2));
  const t = Math.max(-0.2, Math.min(1.1, Math.log2(texture.mult + 0.3) / 3.4));
  const glimpse = Math.min(1, c * 6); // how much of a look they've had
  const uncertainty = Math.pow(1 - c, 1.25); // premium fades as it becomes certain

  // 擦出绿： coloured window + good colour -> surge.
  // 稀有高品质： rare colour or fine texture glimpsed -> explosion.
  // The combined gambling premium is capped so bids stay believable.
  let boost = 1 + 1.6 * stats.greenRatio * Math.max(0, q) * glimpse * uncertainty;
  if (stats.flags.rareHint) boost *= 1 + 0.75 * Math.max(0.3, q) * uncertainty;
  if (stats.flags.fineTexture) boost *= 1 + 0.45 * Math.max(0, t) * uncertainty;
  // 雪花棉： flakes suspended in clear flesh — a selling point, not a flaw.
  if (stats.flags.snow) boost *= 1 + 0.4 * uncertainty;
  bid *= Math.min(gen2 ? 2.0 : 2.3, boost);
  // Coarse texture showing drags it down a little.
  if (t < 0) bid *= 1 + 0.5 * t * glimpse * uncertainty;

  // 擦出白肉 / 棉杂质： price sags.
  if (!WHITE_BASE.has(input.colorKey)) {
    bid *= 1 - 0.38 * stats.whiteRatio * glimpse * (1 - c * 0.45);
  }
  if (input.flawKey !== "snow-cotton") {
    bid *= 1 - Math.min(0.45, stats.cottonRatio * 0.95) * glimpse * (1 - c * 0.4);
  }
  // 石纹 showing: buyers mark it down a little, nothing like a crack.
  if (input.flawKey === "stone-line") bid *= 1 - 0.12 * glimpse * (1 - c * 0.5);
  if (input.flawKey === "wu-ceng") bid *= 1 - 0.1 * glimpse * (1 - c * 0.5);

  // 擦出裂： plunge. It recovers toward true value only as the rest of
  // the stone is ground open and proves itself.
  if (stats.crackRevealed) {
    const severity =
      input.flawKey === "big-crack"
        ? 0.2
        : input.flawKey === "sui-lie"
          ? 0.34
          : input.flawKey === "pi-lie"
            ? 0.55
            : 0.3;
    bid *= severity + (1 - severity) * Math.pow(c, 1.5);
  }

  // Fully ground open: settle on the true value.
  if (c > 0.9) {
    const w = (c - 0.9) / 0.1;
    bid = bid * (1 - w) + input.rawValue * (gen2 ? 1.18 : 1.35) * w;
  }
  return Math.max(30, Math.round(bid));
}

export type BidEventKind =
  | "green"
  | "crack"
  | "cotton"
  | "white"
  | "rare"
  | "fine"
  | "snow"
  | "surge"
  | "explode";

export interface BidEvent {
  kind: BidEventKind;
  text: string;
}

/** New things buyers just saw, comparing flags before/after this grind. */
export function bidEvents(
  before: RevealFlags,
  after: RevealFlags,
  bid: number,
  listPrice: number,
  prevBid: number,
): BidEvent[] {
  const events: BidEvent[] = [];
  if (!before.green && after.green) {
    events.push({ kind: "green", text: "擦出色了！窗口见色，买家们眼睛都亮了" });
  }
  if (!before.rareHint && after.rareHint) {
    events.push({ kind: "rare", text: "这颜色不一般……好像是稀有高货！" });
  }
  if (!before.fineTexture && after.fineTexture) {
    events.push({ kind: "fine", text: "种水好得起光，行家开始抢了" });
  }
  if (!before.snow && after.snow) {
    events.push({ kind: "snow", text: "雪花棉飘起来了，像下雪一样，行家抢着要" });
  }
  if (!before.crack && after.crack) {
    events.push({ kind: "crack", text: "哎呀，擦出裂了！出价一下子垮了" });
  }
  if (!before.cotton && after.cotton) {
    events.push({ kind: "cotton", text: "棉和杂质露出来了，买家直摇头" });
  }
  if (!before.white && after.white) {
    events.push({ kind: "white", text: "擦开大片白肉，颜色没吃进去" });
  }
  if (prevBid < listPrice * 2 && bid >= listPrice * 2) {
    events.push({ kind: "surge", text: "价格翻倍了！已经涨过买入价两倍" });
  }
  if (prevBid < listPrice * 5 && bid >= listPrice * 5) {
    events.push({ kind: "explode", text: "价值爆炸！出价冲到五倍了" });
  }
  return events;
}
