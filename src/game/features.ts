// Deterministic jade interior for a stone, derived from its seed.
// Shared by the client (rendering what grinding reveals) and the server
// (computing live buyer bids from exactly which cells are revealed).
// Coordinates are slab space 0..100.
//
// The interior is layered the way real jadeite is: a base flesh, colour
// pooling in clouds, ribbons/bands of colour wandering through, deep
// colour roots （色根）, white flesh where colour never got in, cotton
// floss, snowflake cotton, crystal grain （晶体颗粒 — coarse in 豆种,
// invisible in 玻璃种）, dark mineral spots （癣）, healed stone lines
// （石纹） and cracks. Each colour pattern distributes these differently:
// 白底青 is hard green patches on white, 乌鸡 is ink blotches, 春带彩 is
// two colour zones meeting, 墨翠 is near-black with a green glow.

import { colorByKey, textureByKey } from "./catalog";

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

export interface JadeBlob {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot: number;
  o: number;
  tone: number; // 0 light, 1 mid, 2 deep
}

/** A patch of a secondary colour (accent), e.g. the green on 白底青,
 *  the purple zone of 春带彩, the ink blotch of 乌鸡. */
export interface AccentPatch extends JadeBlob {
  accent: number; // index into the colour's accents palette
  hard: boolean; // hard-edged patch vs soft cloud
}

/** A wandering ribbon of colour （色带/飘花丝）. */
export interface ColourBand {
  points: { x: number; y: number }[];
  width: number;
  o: number;
  accent: number; // -1 = deepest base tone
}

export interface JadeFeatures {
  clouds: JadeBlob[];
  whitePatches: JadeBlob[];
  drifts: JadeBlob[];
  cotton: { cx: number; cy: number; r: number; o: number }[];
  crack: { x: number; y: number }[] | null;
  crackBranch: { x: number; y: number }[] | null;
  /* --- fine detail layer --- */
  accentPatches: AccentPatch[];
  bands: ColourBand[];
  /** deep colour roots with tendrils reaching out */
  roots: { cx: number; cy: number; r: number; o: number; tendrils: { x: number; y: number }[][] }[];
  /** crystal grain: coarse and visible in 豆种， gone in 玻璃种 */
  grains: { cx: number; cy: number; r: number; rot: number; o: number; light: boolean }[];
  /** soft cotton floss clusters （棉絮团） */
  floss: JadeBlob[];
  /** distinct snowflake-cotton flakes （雪花棉） */
  snow: { cx: number; cy: number; r: number; o: number }[];
  /** dark mineral spots （癣/黑点） */
  darkSpots: { cx: number; cy: number; r: number; o: number }[];
  /** healed hairlines （石纹） — not cracks, but visible */
  stoneLines: { x: number; y: number }[][];
  /** foggy patches （雾） under the skin */
  fog: JadeBlob[];
  /** tiny crystal glints in high-clarity material （起光点） */
  glints: { cx: number; cy: number; r: number; o: number }[];
  /** micro branches off the main crack */
  microCracks: { x: number; y: number }[][];
}

const WHITE_BASE = new Set([
  "white-ice",
  "piao-hua",
  "piao-lan-hua",
  "wu-ji",
  "qing-shui",
  "bai-di-qing",
  "lan-shui",
  "mi-tang",
  "pink-violet",
  "lan-zi",
  // pale-ground colours from the expanded catalog
  "dou-qing",
  "hu-shui",
  "bing-lan",
  "tian-kong-lan",
  "shen-hai-lan",
  "shui-cao",
  "dan-zi",
  "fen-chun",
  "mei-gui-zi",
  "ning-meng-huang",
  "tao-hong",
  "nai-bai",
  "wu-se",
  "sa-jin",
  // pale-ground colours from the nephrite expansion
  "dan-lv",
  "cui-qing",
  "qing-hua",
  "piao-zi-hua",
  "yan-zi",
  "ou-fen",
  "yang-zhi",
  "qing-bai",
  "ci-bai",
  "yin-hui",
]);
const FULL_COLOUR = new Set([
  "imperial",
  "mo-cui",
  "yang-green",
  "la-green",
  "tie-long-sheng",
  "gan-qing",
  "hua-qing",
  "cong-xin",
  // saturated colours that fill the flesh with almost no white
  "bo-cai",
  "mo-lv",
  "huang-yang",
  "man-lv",
  "cui-lv",
  "yan-lv",
  "bao-shi-lv",
  "zu-mu",
  "qie-zi",
  "hong-zi",
  "huang-jia-zi",
  "zao-hong",
  "ji-you-huang",
  "ji-guan-hong",
  "hei-bing",
  "zheng-lv",
  "pu-tao-zi",
  "zhu-hong",
  "mo-yu",
]);

export function jadeFeatures(
  seed: number,
  colorKey: string,
  textureKey: string,
  flawKey: string,
): JadeFeatures {
  const rand = mulberry32(seed * 7919 + 104729);
  const color = colorByKey(colorKey);
  const texture = textureByKey(textureKey);
  const blob = (rxMin: number, rxMax: number, flat = 1): JadeBlob => ({
    cx: 6 + rand() * 88,
    cy: 6 + rand() * 88,
    rx: rxMin + rand() * (rxMax - rxMin),
    ry: (rxMin + rand() * (rxMax - rxMin)) * (0.45 + rand() * 0.55) * flat,
    rot: rand() * 180,
    o: 0.3 + rand() * 0.4,
    tone: Math.floor(rand() * 3),
  });

  // Colour clouds: the base colour pools unevenly instead of filling flat.
  const clouds = Array.from({ length: 7 }, () => blob(16, 40));

  // White flesh: pale areas where the colour didn't get in.
  const whiteCount = FULL_COLOUR.has(colorKey)
    ? rand() > 0.55
      ? 1
      : 0
    : WHITE_BASE.has(colorKey)
      ? 4
      : 2 + Math.floor(rand() * 2);
  const whitePatches = Array.from({ length: whiteCount }, () => ({
    ...blob(11, 27),
    o: 0.4 + rand() * 0.35,
  }));

  // Drifting colour （飘绿 / 色根）: streaks of the deepest tone wandering through.
  const driftCount =
    colorKey === "piao-hua" || colorKey === "piao-lan-hua" || colorKey === "jin-si" || colorKey === "shui-cao" || colorKey === "qing-hua" || colorKey === "piao-zi-hua"
      ? 8
      : WHITE_BASE.has(colorKey)
        ? 5
        : 3 + Math.floor(rand() * 3);
  const drifts = Array.from({ length: driftCount }, () => ({
    ...blob(12, 30, 0.42),
    o: 0.45 + rand() * 0.4,
    tone: 2,
  }));

  // Cotton （棉）: white flossy specks, clustered. Fine textures hide it,
  // coarse / cottony flaws show a lot.
  let cottonCount =
    flawKey === "cotton"
      ? 46
      : flawKey === "za-zhi"
        ? 28
      : flawKey === "snow-cotton"
        ? 34
        : flawKey === "light-cotton"
          ? 20
          : flawKey === "perfect"
            ? 6
            : 14;
  if (texture.grain >= 0.85) cottonCount += 16;
  else if (texture.grain >= 0.6) cottonCount += 8;
  if (texture.clarity >= 0.9) cottonCount = Math.round(cottonCount * 0.4);
  const cottonCenters = Array.from({ length: 4 }, () => ({
    cx: 14 + rand() * 72,
    cy: 14 + rand() * 72,
  }));
  const cotton = Array.from({ length: cottonCount }, () => {
    const c = cottonCenters[Math.floor(rand() * cottonCenters.length)] ?? { cx: 50, cy: 50 };
    return {
      cx: c.cx + (rand() - 0.5) * 34,
      cy: c.cy + (rand() - 0.5) * 34,
      r: 0.7 + rand() * 2.4,
      o: 0.25 + rand() * 0.45,
    };
  });

  // Crack: a jagged line across part (small) or most (big) of the slab.
  let crack: JadeFeatures["crack"] = null;
  let crackBranch: JadeFeatures["crackBranch"] = null;
  if (
    flawKey === "small-crack" ||
    flawKey === "big-crack" ||
    flawKey === "pi-lie" ||
    flawKey === "sui-lie"
  ) {
    const big = flawKey === "big-crack";
    const horizontal = rand() > 0.5;
    const steps = big ? 6 : 4;
    const start =
      flawKey === "pi-lie" ? 6 + rand() * 14 : big ? 4 + rand() * 10 : 22 + rand() * 30;
    const span =
      flawKey === "pi-lie" ? 20 + rand() * 14 : big ? 78 + rand() * 16 : 34 + rand() * 22;
    let drift = 18 + rand() * 64;
    crack = Array.from({ length: steps + 1 }, (_, i) => {
      const along = start + (span * i) / steps;
      drift += (rand() - 0.5) * 17;
      drift = Math.max(6, Math.min(94, drift));
      return horizontal ? { x: along, y: drift } : { x: drift, y: along };
    });
    if (big) {
      const mid = crack[3] ?? { x: 50, y: 50 };
      crackBranch = [
        mid,
        { x: mid.x + (rand() - 0.5) * 34, y: mid.y + 12 + rand() * 16 },
        { x: mid.x + (rand() - 0.5) * 46, y: mid.y + 26 + rand() * 20 },
      ];
    }
  }

  /* ============ fine detail layer (generated after the base so the
     base interior of existing stones stays exactly as it was) ============ */
  const pattern = color.pattern;
  const accentCount = Math.max(1, color.accents.length);

  // Accent patches. Multi-colour stones get zones: each accent colour
  // clusters around its own centre, the way 三彩/春带彩 actually sit.
  const zoneCenters = Array.from({ length: accentCount }, (_, i) => ({
    cx: 22 + (56 * (i + 0.5)) / accentCount + (rand() - 0.5) * 16,
    cy: 26 + rand() * 48,
  }));
  const patchCount =
    pattern === "speckled"
      ? 30
      : pattern === "banded" || pattern === "veined" || pattern === "gradient"
        ? 3
        : pattern === "patch"
          ? 7
      : pattern === "ink"
        ? 9
        : pattern === "mottled"
          ? 8
          : pattern === "multi"
            ? 9
            : pattern === "dark"
              ? 4
              : pattern === "gilded"
                ? 3
                : 4;
  const accentPatches: AccentPatch[] = Array.from({ length: patchCount }, (_, i) => {
    const accent = i % accentCount;
    const b =
      pattern === "speckled"
        ? blob(1.6, 4.2)
        : blob(pattern === "patch" ? 9 : 12, pattern === "patch" ? 22 : 30);
    if (pattern === "multi") {
      const z = zoneCenters[accent] ?? { cx: 50, cy: 50 };
      b.cx = Math.max(4, Math.min(96, z.cx + (rand() - 0.5) * 44));
      b.cy = Math.max(4, Math.min(96, z.cy + (rand() - 0.5) * 44));
    }
    return {
      ...b,
      accent,
      hard: pattern === "patch" || pattern === "ink" || pattern === "speckled",
      o:
        pattern === "speckled"
          ? 0.8 + rand() * 0.2
          : pattern === "patch"
            ? 0.75 + rand() * 0.25
          : pattern === "ink"
            ? 0.55 + rand() * 0.4
            : pattern === "dark"
              ? 0.3 + rand() * 0.35
              : 0.4 + rand() * 0.4,
    };
  });

  // Colour bands: sinuous ribbons wandering across the slab. 金丝绿 gets
  // many thin parallel-ish threads; 飘花 gets a few wide soft ones.
  const bandCount =
    pattern === "banded"
      ? 13
      : pattern === "veined"
        ? 16
        : colorKey === "shui-cao"
          ? 10
      : colorKey === "jin-si" || textureKey === "jin-si-zhong"
        ? 9
        : pattern === "drift"
          ? 6
          : pattern === "multi"
            ? 3
            : 4;
  const bandAngle = rand() * Math.PI;
  const bands: ColourBand[] = Array.from({ length: bandCount }, (_, i) => {
    // veined stones （萝卜纹/水墨） cross two directions into a web;
    // banded stones keep one direction so the stripes stay parallel
    const angle =
      pattern === "veined" && i % 2 === 1 ? bandAngle + Math.PI / 2.4 : bandAngle;
    const off =
      pattern === "banded" ? -36 + (72 * i) / Math.max(1, bandCount - 1) + (rand() - 0.5) * 3 : (rand() - 0.5) * 72;
    const phase = rand() * Math.PI * 2;
    const amp = 4 + rand() * 9;
    const points = Array.from({ length: 9 }, (_, s) => {
      const t = -58 + (116 * s) / 8;
      const wobble = Math.sin(phase + s * (0.7 + rand() * 0.35)) * amp;
      const px = 50 + Math.cos(angle) * t - Math.sin(angle) * (off + wobble);
      const py = 50 + Math.sin(angle) * t + Math.cos(angle) * (off + wobble);
      return { x: px, y: py };
    });
    return {
      points,
      width:
        pattern === "veined"
          ? 0.7 + rand() * 1.1
          : pattern === "banded"
            ? 2.6 + rand() * 3.4
            : colorKey === "jin-si" || textureKey === "jin-si-zhong"
              ? 1.1 + rand() * 1.6
              : colorKey === "shui-cao"
                ? 1.4 + rand() * 2.2
                : 2.2 + rand() * 5.5,
      o: 0.28 + rand() * 0.42,
      accent:
        pattern === "drift" ||
        pattern === "multi" ||
        pattern === "banded" ||
        pattern === "veined" ||
        colorKey === "jin-si" ||
        textureKey === "jin-si-zhong"
          ? i % accentCount
          : -1,
    };
  });

  // Colour roots （色根）: where the colour is deepest, with tendrils
  // reaching out into paler flesh.
  const rootSources = [...drifts].sort((a, b) => b.o - a.o).slice(0, 3);
  const roots = rootSources.map((d) => ({
    cx: d.cx,
    cy: d.cy,
    r: 5 + rand() * 8,
    o: 0.5 + rand() * 0.35,
    tendrils: Array.from({ length: 3 }, () => {
      const ang = rand() * Math.PI * 2;
      const len = 14 + rand() * 22;
      return Array.from({ length: 4 }, (_, s) => {
        const t = (len * s) / 3;
        return {
          x: d.cx + Math.cos(ang) * t + (rand() - 0.5) * 7,
          y: d.cy + Math.sin(ang) * t + (rand() - 0.5) * 7,
        };
      });
    }),
  }));

  // Crystal grain: the mineral颗粒. Coarse textures （豆种） are visibly
  // granular; glassy ones are almost perfectly smooth.
  const grainCount = Math.round(26 + texture.grain * 260);
  const grains = Array.from({ length: grainCount }, () => ({
    cx: rand() * 100,
    cy: rand() * 100,
    r: 0.35 + rand() * (0.5 + texture.grain * 1.5),
    rot: rand() * 180,
    o: 0.08 + rand() * (0.12 + texture.grain * 0.3),
    light: rand() > 0.45,
  }));

  // Cotton floss: soft clustered clouds, heavier when the flaw says so.
  const flossCount =
    flawKey === "cotton" ? 12 : flawKey === "light-cotton" ? 6 : flawKey === "perfect" ? 2 : 5;
  const floss = Array.from({ length: flossCount }, () => {
    const c = cottonCenters[Math.floor(rand() * cottonCenters.length)] ?? { cx: 50, cy: 50 };
    return {
      cx: c.cx + (rand() - 0.5) * 30,
      cy: c.cy + (rand() - 0.5) * 30,
      rx: 5 + rand() * 11,
      ry: 3.5 + rand() * 7,
      rot: rand() * 180,
      o: 0.16 + rand() * 0.3,
      tone: 0,
    };
  });

  // Snowflake cotton: distinct round flakes suspended in clear flesh —
  // the 木那 signature. Pretty, not a flaw in buyers' eyes.
  const snowCount = flawKey === "snow-cotton" ? 64 : flawKey === "light-cotton" && texture.clarity > 0.6 ? 14 : 0;
  const snow = Array.from({ length: snowCount }, () => ({
    cx: 5 + rand() * 90,
    cy: 5 + rand() * 90,
    r: 0.8 + rand() * 2.1,
    o: 0.5 + rand() * 0.45,
  }));

  // Dark mineral spots （癣）: heavy for 癣点/铁龙生/花青， a few elsewhere.
  const darkCount =
    flawKey === "dark-spot"
      ? 42
      : flawKey === "hei-dian"
        ? 28
        : flawKey === "sha-yan"
          ? 34
          : flawKey === "za-zhi"
            ? 22
      : colorKey === "tie-long-sheng"
        ? 34
        : pattern === "mottled"
          ? 16
          : pattern === "ink"
            ? 10
            : 5;
  const darkCenters = Array.from({ length: 3 }, () => ({
    cx: 16 + rand() * 68,
    cy: 16 + rand() * 68,
  }));
  const darkSpots = Array.from({ length: darkCount }, () => {
    const c = darkCenters[Math.floor(rand() * darkCenters.length)] ?? { cx: 50, cy: 50 };
    const clustered = rand() > 0.35;
    return {
      cx: clustered ? c.cx + (rand() - 0.5) * 36 : rand() * 100,
      cy: clustered ? c.cy + (rand() - 0.5) * 36 : rand() * 100,
      r: 0.5 + rand() * 1.9,
      o: 0.35 + rand() * 0.5,
    };
  });

  // Stone lines （石纹）: healed hairlines, faint and slightly milky.
  const lineCount = flawKey === "stone-line" ? 3 : rand() > 0.6 ? 1 : 0;
  const stoneLines = Array.from({ length: lineCount }, () => {
    const horizontal = rand() > 0.5;
    const start = 8 + rand() * 24;
    const span = 46 + rand() * 40;
    let drift = 16 + rand() * 68;
    return Array.from({ length: 6 }, (_, i) => {
      const along = start + (span * i) / 5;
      drift += (rand() - 0.5) * 9;
      drift = Math.max(5, Math.min(95, drift));
      return horizontal ? { x: along, y: drift } : { x: drift, y: along };
    });
  });

  // Fog （雾）: a milky layer, common under 黄翡/红翡 skins and in coarse flesh.
  const fogCount =
    flawKey === "wu-ceng"
      ? 9
      : colorKey === "yellow" ||
      colorKey === "red" ||
      colorKey === "mi-tang" ||
      colorKey === "ji-you-huang" ||
      colorKey === "ji-guan-hong" ||
      colorKey === "zao-hong" ||
      colorKey === "ju-huang" ||
      colorKey === "li-zi-huang" ||
      colorKey === "ning-meng-huang" ||
      colorKey === "tao-hong" ||
      colorKey === "sa-jin"
      ? 5
      : texture.grain > 0.6
        ? 4
        : 2;
  const fog = Array.from({ length: fogCount }, () => ({
    ...blob(14, 30),
    o: 0.14 + rand() * 0.22,
  }));

  // Glints: tiny bright crystal points where light catches — the 起光
  // of high-clarity material.
  const glintCount = Math.round(texture.clarity * texture.clarity * 46);
  const glints = Array.from({ length: glintCount }, () => ({
    cx: rand() * 100,
    cy: rand() * 100,
    r: 0.3 + rand() * 0.8,
    o: 0.35 + rand() * 0.55,
  }));

  // Micro-cracks branching off the main crack. 碎裂 adds a whole web
  // of extra fine lines across the slab.
  const microCracks: { x: number; y: number }[][] = [];
  if (flawKey === "sui-lie") {
    for (let i = 0; i < 7; i++) {
      const horizontal = rand() > 0.5;
      const start = 8 + rand() * 30;
      const span = 30 + rand() * 44;
      let drift = 12 + rand() * 76;
      microCracks.push(
        Array.from({ length: 5 }, (_, sIdx) => {
          const along = start + (span * sIdx) / 4;
          drift += (rand() - 0.5) * 13;
          drift = Math.max(5, Math.min(95, drift));
          return horizontal ? { x: along, y: drift } : { x: drift, y: along };
        }),
      );
    }
  }
  if (crack) {
    for (let i = 1; i < crack.length - 1; i++) {
      if (flawKey !== "sui-lie" && rand() > 0.45) continue;
      const p = crack[i]!;
      const ang = rand() * Math.PI * 2;
      const len = 6 + rand() * 13;
      microCracks.push([
        p,
        {
          x: p.x + Math.cos(ang) * len * 0.55 + (rand() - 0.5) * 4,
          y: p.y + Math.sin(ang) * len * 0.55 + (rand() - 0.5) * 4,
        },
        { x: p.x + Math.cos(ang) * len, y: p.y + Math.sin(ang) * len },
      ]);
    }
  }

  return {
    clouds,
    whitePatches,
    drifts,
    cotton,
    crack,
    crackBranch,
    accentPatches,
    bands,
    roots,
    grains,
    floss,
    snow,
    darkSpots,
    stoneLines,
    fog,
    glints,
    microCracks,
  };
}

/** Plain-language tags describing what is inside this piece. */
export function featureTags(
  seed: number,
  colorKey: string,
  textureKey: string,
  flawKey: string,
): string[] {
  const f = jadeFeatures(seed, colorKey, textureKey, flawKey);
  const color = colorByKey(colorKey);
  const texture = textureByKey(textureKey);
  const tags: string[] = [];
  if (colorKey === "piao-hua") tags.push("飘花灵动");
  else if (colorKey === "piao-lan-hua") tags.push("蓝花如水墨");
  else if (colorKey === "jin-si") tags.push("绿丝顺着走");
  else if (colorKey === "shui-cao") tags.push("水草在冰底里摇曳");
  else if (colorKey === "sa-jin") tags.push("金粉洒满玉肉");
  else if (colorKey === "bai-di-qing") tags.push("白底蹦鲜绿");
  else if (colorKey === "man-lv") tags.push("满绿不留白");
  else if (colorKey === "jin-bao-yin") tags.push("金雾包着白肉");
  else if (colorKey === "wu-se") tags.push("无色胜有色");
  else if (colorKey === "yang-zhi") tags.push("白如凝脂，油润得很");
  else if (colorKey === "tang-yu") tags.push("糖色裹着白肉");
  else if (colorKey === "cui-qing") tags.push("白肉渐渐绿起来");
  else if (colorKey === "qing-hua") tags.push("青花瓷一样的蓝花");
  else if (colorKey === "mao-yan") tags.push("有一条猫眼亮带");
  else if (colorKey === "luo-bo-wen") tags.push("萝卜纹细网");
  else if (color.pattern === "banded") tags.push("条带分明");
  else if (color.pattern === "speckled") tags.push("黑点是它的标志");
  else if (color.pattern === "veined") tags.push("纹路像水墨晕开");
  else if (color.pattern === "multi") tags.push("几色同在一块玉上");
  else if (f.drifts.length >= 4) tags.push("有飘绿");
  if (f.roots.length >= 3 && color.pattern === "full") tags.push("色根扎实");
  if (f.whitePatches.length >= 3 && color.pattern !== "patch") tags.push("白肉多");
  else if (f.whitePatches.length >= 1 && color.pattern === "full") tags.push("带一点白");
  else if (color.pattern === "full") tags.push("颜色较满");
  if (textureKey === "jin-si-zhong") tags.push("金丝顺着排");
  else if (textureKey === "qi-gang") tags.push("起刚性，寒光凛凛");
  else if (textureKey === "dan-qing") tags.push("蛋清一样透亮");
  else if (texture.grain > 0.6) tags.push("颗粒感明显");
  else if (texture.clarity > 0.85) tags.push("透得起光");
  if (flawKey === "snow-cotton") tags.push("雪花棉飘着，像下雪");
  else if (flawKey === "cotton") tags.push("棉比较多");
  else if (flawKey === "light-cotton") tags.push("有一点棉");
  else if (flawKey === "perfect") tags.push("干净无瑕");
  if (flawKey === "stone-line") tags.push("有石纹，躲着它雕");
  if (flawKey === "dark-spot") tags.push("有癣点，避开黑点雕");
  if (flawKey === "small-crack") tags.push("有一道小裂");
  if (flawKey === "big-crack") tags.push("有一道大裂，躲着它雕");
  if (flawKey === "hei-dian") tags.push("有黑点，躲着雕");
  if (flawKey === "wu-ceng") tags.push("皮下有一层雾");
  if (flawKey === "za-zhi") tags.push("杂质有点多");
  if (flawKey === "sha-yan") tags.push("有细细的沙眼");
  if (flawKey === "pi-lie") tags.push("皮上有裂，进肉不深");
  if (flawKey === "sui-lie") tags.push("碎裂像蛛网，取小件");
  return tags.slice(0, 6);
}
