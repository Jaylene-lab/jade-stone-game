import { memo, useEffect, useId, useState } from "react";
import { FIELDS, colorByKey, textureByKey, type StoneField } from "./game/catalog";
import {
  featureTags,
  jadeFeatures,
  type JadeFeatures,
} from "./game/features";
import { jadeTextureUrl } from "./jadeTexture";
import {
  skinTextureUrl,
  type StoneFace,
} from "./skinTexture";

export {
  SKIN_PALETTE,
  STONE_FACE_LABELS,
  stoneFaceCss,
  stoneFaceInverse,
  stoneFacePoint,
  type StoneFace,
} from "./skinTexture";

export { featureTags, jadeFeatures };
export type { JadeFeatures };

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

/** Texture generation is ~50-200ms of pixel work. Hero/bench stones
 *  render synchronously; list thumbnails generate in idle time,
 *  staggered by seed, so entering a page of thirty stones never
 *  blocks a tap. The silhouette/gradient shows first. */
function useAsyncTexture(
  sync: boolean,
  seed: number,
  gen: () => string,
  deps: unknown[],
): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (sync) return;
    let cancelled = false;
    const timer = window.setTimeout(
      () => {
        const generated = gen();
        if (!cancelled) setUrl(generated);
      },
      (Math.abs(seed) % 10) * 24,
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return sync ? gen() : url;
}

/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour. */
function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp((n >> 16) + amt * 255);
  const g = clamp(((n >> 8) & 0xff) + amt * 255);
  const b = clamp((n & 0xff) + amt * 255);
  return `rgb(${r},${g},${b})`;
}

const CORD = "#8f2620";
const CORD_DARK = "#6d1a16";
const GOLD = "#c9a45c";
const GOLD_DARK = "#8a6b2a";
const GOLD_LIGHT = "#f3ddab";
const SERIF = "'Songti SC','STSong','Noto Serif SC','SimSun',serif";

/** Red braided cord loop with a gold bead, above a pendant. Drawn
 *  before the body so the body overlaps the cord ends, like a real
 *  pendant on a string. The dash overlay reads as braiding. */
function cordLoop(cx: number, attachY: number, gold: string = GOLD): React.ReactNode {
  const d = `M${cx} ${attachY} C${cx - 11} ${attachY - 6} ${cx - 10.5} 4 ${cx} 4 C${cx + 10.5} 4 ${cx + 11} ${attachY - 6} ${cx} ${attachY}`;
  return (
    <>
      <path d={d} fill="none" stroke={CORD_DARK} strokeWidth="3.1" strokeLinecap="round" />
      <path d={d} fill="none" stroke={CORD} strokeWidth="2.5" strokeLinecap="round" />
      <path
        d={d}
        fill="none"
        stroke="rgba(255,176,146,.26)"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeDasharray="1.2 2.3"
      />
      <circle cx={cx} cy={attachY - 4.2} r="3.2" fill={gold} stroke={GOLD_DARK} strokeWidth="0.8" />
      <circle cx={cx - 1.1} cy={attachY - 5.4} r="1" fill={GOLD_LIGHT} opacity="0.9" />
      <circle cx={cx} cy={attachY - 4.2} r="0.9" fill={CORD_DARK} opacity="0.55" />
    </>
  );
}

/** Small gold bail ring where the cord meets the jade. */
function bailRing(cx: number, cy: number, gold: string = GOLD): React.ReactNode {
  return (
    <>
      <circle cx={cx} cy={cy} r="3.4" fill="none" stroke={gold} strokeWidth="2.1" />
      <path
        d={`M${cx - 2.5} ${cy - 2.3} a3.4 3.4 0 0 1 2.9-1.1`}
        fill="none"
        stroke={GOLD_LIGHT}
        strokeWidth="0.95"
        strokeLinecap="round"
      />
    </>
  );
}

/** Silhouette elements for a carved shape, drawn in a 100x100 box.
 *  Fill only — used for the base, the clip path and the template.
 *  With `jadeOnly`, non-jade fittings (cord, gold, wood base) are
 *  omitted: that is exactly where jade is, for the interior-pattern
 *  clip and the edge shading. Bodies are single paths wherever the
 *  real carving is one mass, so no seam lines cross the piece. */
function shapeElements(
  shapeKey: string | null,
  fill: string,
  jadeOnly = false,
  gold: string = GOLD,
): React.ReactNode {
  const op = (v: number) => (jadeOnly ? 1 : v);
  switch (shapeKey) {
    case "ping-an-kou":
      return (
        <>
          {!jadeOnly && (
            <>
              {/* cord threaded through the hole, loop above */}
              <path
                d="M45 52 C41 34 42 13 50 4.5 C58 13 59 34 55 52"
                fill="none"
                stroke={CORD_DARK}
                strokeWidth="3.1"
                strokeLinecap="round"
              />
              <path
                d="M45 52 C41 34 42 13 50 4.5 C58 13 59 34 55 52"
                fill="none"
                stroke={CORD}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M45 52 C41 34 42 13 50 4.5 C58 13 59 34 55 52"
                fill="none"
                stroke="rgba(255,176,146,.26)"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeDasharray="1.2 2.3"
              />
            </>
          )}
          <path
            fillRule="evenodd"
            fill={fill}
            d="M50 21a37 37 0 1 0 .001 0ZM50 44.5a13.5 13.5 0 1 1-.001 0Z"
          />
          {!jadeOnly && (
            <>
              <circle cx="50" cy="15.5" r="3.4" fill={gold} stroke={GOLD_DARK} strokeWidth="0.8" />
              <circle cx="48.8" cy="14.2" r="1.05" fill={GOLD_LIGHT} opacity="0.9" />
            </>
          )}
        </>
      );
    case "bangle":
      return (
        <path
          fillRule="evenodd"
          fill={fill}
          d="M50 6a44 44 0 1 0 .001 0ZM50 23a27 27 0 1 1-.001 0Z"
        />
      );
    case "leaf":
      return (
        <>
          {!jadeOnly && cordLoop(60, 18, gold)}
          <path
            fill={fill}
            d="M63 13 C78 24 84 42 79 60 C74 78 58 90 43 89 C30 88 21 74 24 55 C27 36 43 19 63 13 Z"
          />
          <path
            d="M44 88 C39 93 34 96 28 97"
            fill="none"
            stroke={fill}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          {!jadeOnly && bailRing(60, 17, gold)}
        </>
      );
    case "gourd":
      return (
        <>
          {!jadeOnly && cordLoop(50, 22, gold)}
          <path fill={fill} opacity={op(0.94)} d="M46 22 C38 12 27 9 18 13 C23 22 34 26 45 25 Z" />
          <path
            fill={fill}
            d="M50 21 C59 21 65 27 64.5 35 C64 42 60 47 56.5 50.5 C66 55 73 63 73 73 C73 86 63 95 50 95 C37 95 27 86 27 73 C27 63 34 55 43.5 50.5 C40 47 36 42 35.5 35 C35 27 41 21 50 21 Z"
          />
          {/* vine tendril curling from the stem */}
          <path
            d="M52 22 C53 15 59 12 62.5 15 C65.5 17.6 63 21.6 59.8 20"
            fill="none"
            stroke={fill}
            strokeWidth="3"
            strokeLinecap="round"
          />
          {!jadeOnly && bailRing(50, 21, gold)}
        </>
      );
    case "fu-gua":
      return (
        <>
          {!jadeOnly && cordLoop(50, 21, gold)}
          <path fill={fill} opacity={op(0.94)} d="M46 21 C38 11 27 8 18 12 C23 21 34 25 45 24 Z" />
          <path
            fill={fill}
            d="M50 20 C64 20 72 34 71 52 C70 71 62 89 50 95 C38 89 30 71 29 52 C28 34 36 20 50 20 Z"
          />
          <path
            d="M51 20 C52 13 58 10 61.5 13 C64.5 15.6 62 19.6 58.8 18"
            fill="none"
            stroke={fill}
            strokeWidth="3"
            strokeLinecap="round"
          />
          {!jadeOnly && bailRing(50, 20, gold)}
        </>
      );
    case "fu-dou":
      return (
        <>
          {!jadeOnly && cordLoop(50, 18, gold)}
          <path fill={fill} opacity={op(0.94)} d="M46 19 C38 10 27 7 18 11 C23 20 34 24 45 23 Z" />
          <path
            fill={fill}
            d="M50 17 C59 19 64 26 62.5 34 C61 40 57 43 54 45 C62 48 66 54 64.5 61 C63.5 66 60 69 56.5 70.5 C62 74 64 80 61 86 C58 92 42 92 39 86 C36 80 38 74 43.5 70.5 C40 69 36.5 66 35.5 61 C34 54 38 48 46 45 C43 43 39 40 38 34 C36 26 41 19 50 17 Z"
          />
          {!jadeOnly && bailRing(50, 18, gold)}
        </>
      );
    case "zhu-jie":
      return (
        <>
          {!jadeOnly && cordLoop(50, 25, gold)}
          <path fill={fill} opacity={op(0.92)} d="M60 32 C70 20 81 13 91 12 C86 23 74 31 61 34 Z" />
          <path fill={fill} opacity={op(0.85)} d="M61 42 C72 36 83 34 91 37 C83 44 71 46 61 45 Z" />
          <path fill={fill} opacity={op(0.92)} d="M40 36 C32 26 23 20 14 19 C18 29 28 36 39 38 Z" />
          <path
            fill={fill}
            d="M40 24 L60 24 C61 34 61 44 60 50 C62 53 62 57 60 60 C61 71 60.5 82 59.5 93 L40.5 93 C39.5 82 39 71 40 60 C38 57 38 53 40 50 C39 44 39 34 40 24 Z"
          />
          {!jadeOnly && bailRing(50, 24, gold)}
        </>
      );
    case "shou-tao":
      return (
        <>
          {!jadeOnly && cordLoop(50, 20, gold)}
          <path fill={fill} opacity={op(0.94)} d="M47 24 C38 13 26 9 15 13 C21 24 34 28 46 27 Z" />
          <path fill={fill} opacity={op(0.94)} d="M53 24 C62 13 74 9 85 13 C79 24 66 28 54 27 Z" />
          <path
            fill={fill}
            d="M50 28 C54 21 64 18 72 24 C83 32 85 48 79 64 C73 80 61 93 50 94 C39 93 27 80 21 64 C15 48 17 32 28 24 C36 18 46 21 50 28 Z"
          />
          {!jadeOnly && bailRing(50, 21, gold)}
        </>
      );
    case "lian-hua":
      return (
        <>
          {!jadeOnly && cordLoop(50, 20, gold)}
          {/* side petals opening out */}
          <path fill={fill} opacity={op(0.9)} d="M14 44 C26 42 38 50 43 63 C35 69 23 66 17.5 57 C14 51.5 13 47 14 44 Z" />
          <path fill={fill} opacity={op(0.9)} d="M86 44 C74 42 62 50 57 63 C65 69 77 66 82.5 57 C86 51.5 87 47 86 44 Z" />
          <path fill={fill} opacity={op(0.95)} d="M31 24 C40 33 44 47 41.5 61 C34 61 28 53.5 26.8 43.5 C25.8 35 27.5 27.5 31 24 Z" />
          <path fill={fill} opacity={op(0.95)} d="M69 24 C60 33 56 47 58.5 61 C66 61 72 53.5 73.2 43.5 C74.2 35 72.5 27.5 69 24 Z" />
          {/* centre petal */}
          <path fill={fill} d="M50 17 C58.5 24 62.5 38 59.5 52 C57.5 60 53.5 65.5 50 65.5 C46.5 65.5 42.5 60 40.5 52 C37.5 38 41.5 24 50 17 Z" />
          {/* front petals cupping the seed pod */}
          <path fill={fill} d="M25 62 C35 58.5 45 64 48.5 73 C42 81.5 30.5 80.5 26 72.5 C23.8 68.5 23.5 64.5 25 62 Z" />
          <path fill={fill} d="M75 62 C65 58.5 55 64 51.5 73 C58 81.5 69.5 80.5 74 72.5 C76.2 68.5 76.5 64.5 75 62 Z" />
          <path fill={fill} d="M41 75 C45 71.5 55 71.5 59 75 C58 81 54.5 84.5 50 84.5 C45.5 84.5 42 81 41 75 Z" />
          {/* lotus-leaf base */}
          <path
            fill={fill}
            d="M15 74 C30 83.5 70 83.5 85 74 C81.5 90 66.5 97.5 50 97.5 C33.5 97.5 18.5 90 15 74 Z"
          />
          {!jadeOnly && bailRing(50, 19, gold)}
        </>
      );
    case "cat-paw":
      return (
        <>
          {!jadeOnly && cordLoop(50, 21, gold)}
          <ellipse cx="23" cy="45" rx="8.6" ry="12.4" fill={fill} transform="rotate(-21 23 45)" />
          <ellipse cx="40.5" cy="33" rx="9.4" ry="13.4" fill={fill} transform="rotate(-7 40.5 33)" />
          <ellipse cx="59.5" cy="33" rx="9.4" ry="13.4" fill={fill} transform="rotate(7 59.5 33)" />
          <ellipse cx="77" cy="45" rx="8.6" ry="12.4" fill={fill} transform="rotate(21 77 45)" />
          <path
            fill={fill}
            d="M50 54 C63 54 74 64 73 77 C72 89 62 95 50 95 C38 95 28 89 27 77 C26 64 37 54 50 54 Z"
          />
          {!jadeOnly && bailRing(50, 21, gold)}
        </>
      );
    case "cat":
      return (
        <>
          {!jadeOnly && cordLoop(50, 21, gold)}
          {/* tail wrapping round the front */}
          <path
            d="M70 90 C82 91 89 83 87 72"
            fill="none"
            stroke={fill}
            strokeWidth="8.2"
            strokeLinecap="round"
          />
          {/* head, ears and sitting body in one mass */}
          <path
            fill={fill}
            d="M30 12 C29 20 29.5 27 31.5 33 C27 39 26 47 29 54 C24 63 22 76 24 88 C24.5 93 28 95.5 34 95.5 L66 95.5 C72 95.5 75.5 93 76 88 C78 76 76 63 71 54 C74 47 73 39 68.5 33 C70.5 27 71 20 70 12 C65 16 60 20 56.5 24 C52.5 21.5 47.5 21.5 43.5 24 C40 20 35 16 30 12 Z"
          />
          {!jadeOnly && bailRing(50, 20, gold)}
        </>
      );
    case "buddha":
      return (
        <>
          {!jadeOnly && cordLoop(50, 15, gold)}
          {/* bun, head, long earlobes, belly — one mass */}
          <path
            fill={fill}
            d="M50 13 C54 13 56.5 16 56 19.5 C62 21 66 26 66.5 32 C70 33 72 38 71.5 44 C71 50 68.5 54 65.5 55.5 C77 60 83.5 70 82.5 81 C81.5 90.5 72 95.5 50 95.5 C28 95.5 18.5 90.5 17.5 81 C16.5 70 23 60 34.5 55.5 C31.5 54 29 50 28.5 44 C28 38 30 33 33.5 32 C34 26 38 21 44 19.5 C43.5 16 46 13 50 13 Z"
          />
        </>
      );
    case "guanyin":
      return (
        <>
          {!jadeOnly && (
            <>
              <circle cx="50" cy="27" r="19.5" fill="none" stroke={gold} strokeWidth="2.3" opacity="0.8" />
              <circle cx="50" cy="27" r="16" fill="none" stroke={gold} strokeWidth="0.95" opacity="0.5" />
              {Array.from({ length: 16 }, (_, i) => {
                const a = (i / 16) * Math.PI * 2;
                return (
                  <circle
                    key={i}
                    cx={50 + Math.cos(a) * 19.5}
                    cy={27 + Math.sin(a) * 19.5}
                    r="1.35"
                    fill={gold}
                    opacity="0.9"
                  />
                );
              })}
            </>
          )}
          {/* bun, head and flowing robe in one mass */}
          <path
            fill={fill}
            d="M50 11.5 C53.8 11.5 56 14.2 55.4 17.6 C60.5 19.2 63.8 23.8 63.2 29.5 C62.7 34.2 59.6 37.8 55.8 39.8 C65 43.5 70.5 52.5 72 64.5 L75.5 88 C76 92.2 72.5 94.2 67 94.2 L33 94.2 C27.5 94.2 24 92.2 24.5 88 L28 64.5 C29.5 52.5 35 43.5 44.2 39.8 C40.4 37.8 37.3 34.2 36.8 29.5 C36.2 23.8 39.5 19.2 44.6 17.6 C44 14.2 46.2 11.5 50 11.5 Z"
          />
          {/* wide sleeves */}
          <path fill={fill} d="M36.5 45 C30 53 27.5 66 29.5 79 L38.5 79 C36.5 67 36.5 55 38.5 46.5 Z" />
          <path fill={fill} d="M63.5 45 C70 53 72.5 66 70.5 79 L61.5 79 C63.5 67 63.5 55 61.5 46.5 Z" />
          {/* lotus seat */}
          <path
            fill={fill}
            d="M22 92 C29 85.5 38 84 44 88 C46 83.8 54 83.8 56 88 C62 84 71 85.5 78 92 C71.5 97.2 28.5 97.2 22 92 Z"
          />
        </>
      );
    case "wu-shi-pai":
      return (
        <>
          {!jadeOnly && cordLoop(50, 20, gold)}
          <rect x="30" y="21" width="40" height="73" rx="8" fill={fill} />
          {!jadeOnly && (
            <>
              <rect x="42.5" y="15.5" width="15" height="8.5" rx="3" fill={gold} stroke={GOLD_DARK} strokeWidth="0.85" />
              <path d="M45.5 17 v5 M50 16.8 v5.4 M54.5 17 v5" stroke={GOLD_DARK} strokeWidth="0.9" opacity="0.65" strokeLinecap="round" />
            </>
          )}
        </>
      );
    case "shan-shui":
      return (
        <>
          {!jadeOnly && cordLoop(50, 20, gold)}
          <rect x="25" y="19" width="50" height="75" rx="9" fill={fill} />
          {!jadeOnly && (
            <>
              <rect x="42.5" y="13.5" width="15" height="8.5" rx="3" fill={gold} stroke={GOLD_DARK} strokeWidth="0.85" />
              <path d="M45.5 15 v5 M50 14.8 v5.4 M54.5 15 v5" stroke={GOLD_DARK} strokeWidth="0.9" opacity="0.65" strokeLinecap="round" />
            </>
          )}
        </>
      );
    case "ru-yi":
      return (
        <>
          {!jadeOnly && cordLoop(50, 14, gold)}
          {/* three-lobed cloud head flowing into the S-curved handle */}
          <path
            fill={fill}
            d="M27 40 C18 33 21.5 20.5 32 19.5 C34.5 11.5 46.5 8.5 52 15 C60.5 10 72 15.5 70.5 25.5 C79.5 27 83 37.5 76 44 C69.5 50 58.5 48.5 54.5 42 C56.5 55 53 72 43.5 84 C36.5 92.5 25.5 90.5 25.5 82.5 C25.5 75.5 32.5 72 37.5 76 C41.5 66.5 42.5 55 40.5 45.5 C35.5 47.5 30 45 27 40 Z"
          />
          {!jadeOnly && bailRing(50, 13, gold)}
        </>
      );
    case "pixiu":
      return (
        <>
          {!jadeOnly && cordLoop(56, 20, gold)}
          {/* tail rising behind the haunch, teardrop tuft */}
          <path
            d="M79 47 C87.5 44 92 35 90.5 25"
            fill="none"
            stroke={fill}
            strokeWidth="6.6"
            strokeLinecap="round"
          />
          <path fill={fill} d="M90.5 27 C85 19 87 10 93.5 6.5 C95.5 14.5 94 22 91.5 27.5 Z" />
          {/* single horn sweeping back from the forehead */}
          <path fill={fill} d="M30 25 C33.5 13 43 5.5 54.5 5 C46.5 10.5 40.5 17.5 37 27 Z" />
          {/* small ear tucked behind the horn */}
          <path fill={fill} opacity={op(0.92)} d="M39 27 C37.5 20 40 14.5 45 13.5 C46 19.5 44 25 41 28.5 Z" />
          {/* head, bulky body and two legs in one mass */}
          <path
            fill={fill}
            d="M14.5 42 C14 35.5 18.5 30.5 25 28.5 C29 23.5 35.5 21.5 41.5 23.5 C50 18 63 17.5 72.5 22.5 C82 27.5 86.5 36.5 84.5 47 C83.5 54.5 79.5 60 74.5 63 L75.5 80 C75.7 84.5 72.5 87 68.5 87 L62 87 C58.5 87 57 84 57.8 80.5 L59 68.5 C51.5 71.5 44 71.5 38 68.5 L38.5 81 C38.6 85 35.5 87.5 31.5 87.5 L25 87.5 C21.5 87.5 20 84.5 20.8 81 L23 64 C17.5 60 15 53.5 15.8 47.5 C14.8 45.8 14.4 44 14.5 42 Z"
          />
          {!jadeOnly && bailRing(56, 19, gold)}
        </>
      );
    case "jin-chan":
      return (
        <>
          {!jadeOnly && cordLoop(50, 29, gold)}
          {/* hind feet */}
          <ellipse cx="16" cy="80" rx="8.4" ry="6" fill={fill} transform="rotate(24 16 80)" />
          <ellipse cx="84" cy="80" rx="8.4" ry="6" fill={fill} transform="rotate(-24 84 80)" />
          {/* body with eye bumps in one mass */}
          <path
            fill={fill}
            d="M42 30 C44 26 56 26 58 30 C63 27 70 29 73 35 C76 41 74 47 70 50 C79 55 84 64 83 74 C82.5 80 79 84 74 85 C76 89 73 93 68 93 L32 93 C27 93 24 89 26 85 C21 84 17.5 80 17 74 C16 64 21 55 30 50 C26 47 24 41 27 35 C30 29 37 27 42 30 Z"
          />
          {/* front feet */}
          <ellipse cx="34" cy="90.5" rx="9" ry="5" fill={fill} />
          <ellipse cx="66" cy="90.5" rx="9" ry="5" fill={fill} />
          {!jadeOnly && bailRing(50, 28, gold)}
        </>
      );
    case "bai-cai":
      return (
        <>
          {!jadeOnly && cordLoop(50, 14, gold)}
          {/* outer leaves wrapping round the heart */}
          <path
            fill={fill}
            opacity={op(0.9)}
            d="M13 38 C17 28 28 23 37 28 C43 31.5 46 38.5 45 46 C41.5 52.5 42 60 45.5 66 L46.5 78 C29.5 76.5 14.5 60 13 38 Z"
          />
          <path
            fill={fill}
            opacity={op(0.9)}
            d="M87 38 C83 28 72 23 63 28 C57 31.5 54 38.5 55 46 C58.5 52.5 58 60 54.5 66 L53.5 78 C70.5 76.5 85.5 60 87 38 Z"
          />
          <path fill={fill} opacity={op(0.95)} d="M26 15 C36.5 20.5 44 35.5 45.5 58 L33.5 60.5 C27 45.5 23.5 29 26 15 Z" />
          <path fill={fill} opacity={op(0.95)} d="M74 15 C63.5 20.5 56 35.5 54.5 58 L66.5 60.5 C73 45.5 76.5 29 74 15 Z" />
          <path fill={fill} d="M50 8.5 C60.5 16 65.5 33 62.5 48 C61 54.5 58.5 58.5 55 60 L45 60 C41.5 58.5 39 54.5 37.5 48 C34.5 33 39.5 16 50 8.5 Z" />
          {/* pale stem, widened so the cabbage stands steady */}
          <path fill={fill} d="M37 60 L63 60 L59 91.5 C56 95.5 44 95.5 41 91.5 Z" />
          {!jadeOnly && bailRing(50, 13, gold)}
        </>
      );
    case "ring-face":
      return (
        <>
          {!jadeOnly && (
            <>
              <circle cx="50" cy="68" r="22" fill="none" stroke={gold} strokeWidth="6.4" />
              <path d="M30 50 C25.5 56 23.5 62 24.5 68 L32.5 64 C31.5 59 32 54 34 50 Z" fill={gold} />
              <path d="M70 50 C74.5 56 76.5 62 75.5 68 L67.5 64 C68.5 59 68 54 66 50 Z" fill={gold} />
              <ellipse cx="50" cy="33" rx="23" ry="28" fill={gold} />
              <ellipse cx="50" cy="33" rx="23" ry="28" fill="none" stroke={GOLD_DARK} strokeWidth="1" opacity="0.65" />
              {/* prongs */}
              <circle cx="33.5" cy="15" r="2.2" fill={gold} stroke={GOLD_DARK} strokeWidth="0.7" />
              <circle cx="66.5" cy="15" r="2.2" fill={gold} stroke={GOLD_DARK} strokeWidth="0.7" />
              <circle cx="33.5" cy="51" r="2.2" fill={gold} stroke={GOLD_DARK} strokeWidth="0.7" />
              <circle cx="66.5" cy="51" r="2.2" fill={gold} stroke={GOLD_DARK} strokeWidth="0.7" />
            </>
          )}
          <ellipse cx="50" cy="33" rx="20" ry="25" fill={fill} />
        </>
      );
    case "earrings":
      return (
        <>
          {!jadeOnly && (
            <>
              <path d="M32 21 C32 10 41 6.5 44.5 12" fill="none" stroke={gold} strokeWidth="2.8" strokeLinecap="round" />
              <path d="M68 21 C68 10 59 6.5 55.5 12" fill="none" stroke={gold} strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="32" cy="32" r="2.5" fill="none" stroke={gold} strokeWidth="1.7" />
              <circle cx="68" cy="32" r="2.5" fill="none" stroke={gold} strokeWidth="1.7" />
              <path d="M26.5 38.5 L37.5 38.5 L34.8 45 L29.2 45 Z" fill={gold} stroke={GOLD_DARK} strokeWidth="0.75" />
              <path d="M62.5 38.5 L73.5 38.5 L70.8 45 L65.2 45 Z" fill={gold} stroke={GOLD_DARK} strokeWidth="0.75" />
            </>
          )}
          <circle cx="32" cy="24.5" r="6" fill={fill} />
          <circle cx="68" cy="24.5" r="6" fill={fill} />
          <path fill={fill} d="M32 43 C39 54 41 65 38 74 C35.5 81.5 28.5 81.5 26 74 C23 65 25 54 32 43 Z" />
          <path fill={fill} d="M68 43 C75 54 77 65 74 74 C71.5 81.5 64.5 81.5 62 74 C59 65 61 54 68 43 Z" />
        </>
      );
    case "beads": {
      const beads = Array.from({ length: 15 }, (_, i) => {
        const angle = (i / 15) * Math.PI * 2 - Math.PI / 2;
        return { cx: 50 + Math.cos(angle) * 35.5, cy: 46 + Math.sin(angle) * 35.5 };
      });
      return (
        <>
          {!jadeOnly && (
            <>
              <circle cx="50" cy="46" r="35.5" fill="none" stroke={CORD_DARK} strokeWidth="1.7" opacity="0.85" />
              {/* tassel */}
              <path
                d="M43.5 93.5 L41 99 M46.5 94 L45.2 99 M50 94.2 L50 99 M53.5 94 L54.8 99 M56.5 93.5 L59 99"
                stroke={CORD}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path d="M43.5 88.5 L56.5 88.5 L54.8 94 L45.2 94 Z" fill={gold} stroke={GOLD_DARK} strokeWidth="0.8" />
              <path d="M45 90.2 h10 M45.6 92.2 h8.8" stroke={GOLD_DARK} strokeWidth="0.85" opacity="0.6" strokeLinecap="round" />
            </>
          )}
          {beads.map((b, i) => (
            <circle key={i} cx={b.cx} cy={b.cy} r="7.7" fill={fill} />
          ))}
        </>
      );
    }
    case "seal":
      return (
        <>
          {/* coiled dragon knob in profile, facing left */}
          <path
            d="M36 26 C45 12.5 61 11 69.5 20.5 C76 28 74.5 37.5 66.5 40"
            fill="none"
            stroke={fill}
            strokeWidth="11"
            strokeLinecap="round"
          />
          {/* tail curling up at the back */}
          <path fill={fill} d="M65 40.5 C72.5 42 78.5 37.5 78.5 29.5 C72.5 30.5 67.5 34.5 65 40.5 Z" />
          {/* horn sweeping back from the dragon's head */}
          <path fill={fill} d="M30.5 20.5 C32.5 13.5 38.5 9 45.5 9 C40.5 13 37.5 16.8 36.5 21.5 Z" />
          {/* head with a squared snout */}
          <path
            fill={fill}
            d="M20.5 32 C18.5 24.5 23 18.5 30 18.5 L37.5 20.5 C40.5 25 39.5 32 35.5 35.5 C29.5 39 22 37.5 20.5 32 Z"
          />
          {/* two legs gripping the platform */}
          <path d="M36 34.5 L34 42.5" fill="none" stroke={fill} strokeWidth="6.4" strokeLinecap="round" />
          <path d="M62 38.5 L64 42.5" fill="none" stroke={fill} strokeWidth="6.4" strokeLinecap="round" />
          {/* platform slab, then the square seal body */}
          <rect x="23" y="42" width="54" height="7.5" rx="2.5" fill={fill} />
          <rect x="22" y="49.5" width="56" height="42.5" rx="3.5" fill={fill} />
        </>
      );
    case "shan-zi":
      return (
        <>
          <path
            fill={fill}
            d="M8 84 C11 71.5 18.5 55.5 27.5 43.5 C28.8 41.8 30.8 41.8 32 43.5 C35 48 37.5 51.5 40 54.5 C43 44.5 46.5 32.5 50.5 23 C51.3 21.2 53.2 21.2 54 23 C57.5 31.5 61 40 64.5 47.5 C67 42.5 69.5 37 72 32.5 C73 30.8 75 31 75.8 32.8 C80.5 44.5 85 59.5 88 72.5 L90.5 84 Z"
          />
          {!jadeOnly && (
            <>
              <rect x="8" y="84" width="83" height="9.5" rx="3" fill="#5d3f27" />
              <rect x="8" y="84" width="83" height="3" rx="1.5" fill="#86603c" />
              <path d="M16 93.5 h10 M73 93.5 h10" stroke="#4a3018" strokeWidth="2.6" strokeLinecap="round" />
            </>
          )}
        </>
      );
    case "mu-dan":
      return (
        <>
          {!jadeOnly && cordLoop(50, 20, gold)}
          {/* back petals, round and overlapping like a real peony */}
          <path fill={fill} opacity={op(0.88)} d="M25 34 C15.5 47 19.5 65 34 73 C34.5 57 31 44 25 34 Z" />
          <path fill={fill} opacity={op(0.88)} d="M75 34 C84.5 47 80.5 65 66 73 C65.5 57 69 44 75 34 Z" />
          <path fill={fill} opacity={op(0.94)} d="M35 20 C25.5 31 26.5 48 37.5 58 C41.5 43.5 40.5 29 35 20 Z" />
          <path fill={fill} opacity={op(0.94)} d="M65 20 C74.5 31 73.5 48 62.5 58 C58.5 43.5 59.5 29 65 20 Z" />
          <path fill={fill} d="M50 14 C59.5 21 63 35.5 59.5 48.5 C57 56.5 53.5 60.5 50 60.5 C46.5 60.5 43 56.5 40.5 48.5 C37 35.5 40.5 21 50 14 Z" />
          {/* front petals cupping the centre */}
          <path fill={fill} opacity={op(0.97)} d="M25 61 C36 56 46 62 49 73 C41 82 29 79 25 69 Z" />
          <path fill={fill} opacity={op(0.97)} d="M75 61 C64 56 54 62 51 73 C59 82 71 79 75 69 Z" />
          <path fill={fill} d="M35.5 68 C42.5 61.5 57.5 61.5 64.5 68 C64 81 58 89.5 50 91.5 C42 89.5 36 81 35.5 68 Z" />
          {!jadeOnly && bailRing(50, 19, gold)}
        </>
      );
    case "mei-hua":
      return (
        <>
          {!jadeOnly && cordLoop(50, 18, gold)}
          {/* five round petals around the heart */}
          <circle cx="50" cy="28" r="14.5" fill={fill} />
          <circle cx="71" cy="44" r="14.5" fill={fill} />
          <circle cx="63" cy="69" r="14.5" fill={fill} />
          <circle cx="37" cy="69" r="14.5" fill={fill} />
          <circle cx="29" cy="44" r="14.5" fill={fill} />
          <circle cx="50" cy="52" r="11" fill={fill} />
          {!jadeOnly && bailRing(50, 17, gold)}
        </>
      );
    case "pu-tao":
      return (
        <>
          {!jadeOnly && cordLoop(50, 19, gold)}
          {/* two leaves over the bunch */}
          <path fill={fill} opacity={op(0.9)} d="M47 23 C39 13 27 9 15 13 C19 23 32 28 45 27 Z" />
          <path fill={fill} opacity={op(0.95)} d="M53 23 C61 12 74 9 85 14 C80 24 66 28 55 27 Z" />
          <path d="M50 27 C50 22 51 18 53 15" fill="none" stroke={fill} strokeWidth="3.6" strokeLinecap="round" />
          {/* grapes in tapering rows */}
          <circle cx="35" cy="41" r="10.5" fill={fill} />
          <circle cx="50" cy="39" r="10.5" fill={fill} />
          <circle cx="65" cy="41" r="10.5" fill={fill} />
          <circle cx="37" cy="57" r="10.5" fill={fill} />
          <circle cx="50" cy="58" r="10.5" fill={fill} />
          <circle cx="63" cy="57" r="10.5" fill={fill} />
          <circle cx="43" cy="73" r="10" fill={fill} />
          <circle cx="57" cy="73" r="10" fill={fill} />
          <circle cx="50" cy="86" r="9.5" fill={fill} />
          {!jadeOnly && bailRing(50, 18, gold)}
        </>
      );
    case "shi-zi":
      return (
        <>
          {!jadeOnly && cordLoop(50, 20, gold)}
          <path
            fill={fill}
            d="M50 31 C68 29 84 43 84 61 C84 80 69 93 50 93 C31 93 16 80 16 61 C16 43 32 29 50 31 Z"
          />
          {/* four-lobed calyx hugging the top */}
          <path
            fill={fill}
            opacity={op(0.92)}
            d="M33 33 C34 25 42 21 47 26 C49 20 57 19 61 25 C66 20 73 24 72 32 C63 38 41 38 33 33 Z"
          />
          <path d="M52 25 C52 20 54 16 57 14" fill="none" stroke={fill} strokeWidth="4" strokeLinecap="round" />
          {!jadeOnly && bailRing(50, 19, gold)}
        </>
      );
    case "yu-tu":
      return (
        <>
          {!jadeOnly && cordLoop(52, 20, gold)}
          {/* long ears swept back */}
          <path fill={fill} opacity={op(0.9)} d="M54 31 C60 17 69 8 79 7 C77 20 69 31 59 35 Z" />
          <path fill={fill} d="M45 29 C47 14 55 5 64 4 C64 17 58 28 50 33 Z" />
          {/* sitting body, head turned to the moon */}
          <path
            fill={fill}
            d="M28 35 C24 43 26 51 32 55 C24 63 20 75 22 85 C23 91 28 94 36 94 L72 94 C82 94 88 87 86 75 C84 61 74 50 62 46 C60 38 54 31 45 30 C38 29 31 31 28 35 Z"
          />
          <circle cx="85" cy="71" r="7" fill={fill} />
          <path fill={fill} d="M50 89 C60 84 76 84 83 88 C81 92.5 74 94.5 63 94.5 C55 94.5 48 92.5 50 89 Z" />
          {!jadeOnly && bailRing(52, 19, gold)}
        </>
      );
    case "xiong-mao":
      return (
        <>
          {!jadeOnly && cordLoop(50, 18, gold)}
          <circle cx="27" cy="27" r="10.5" fill={fill} />
          <circle cx="73" cy="27" r="10.5" fill={fill} />
          {/* head flowing into the round sitting body */}
          <path
            fill={fill}
            d="M50 17 C66 17 78 29 78 44 C86 54 88 69 84 81 C80 91 69 94 50 94 C31 94 20 91 16 81 C12 69 14 54 22 44 C22 29 34 17 50 17 Z"
          />
          {/* arms resting at the sides */}
          <path fill={fill} opacity={op(0.95)} d="M25 57 C18 65 18 77 25 83 C30 78 31 65 29 57 Z" />
          <path fill={fill} opacity={op(0.95)} d="M75 57 C82 65 82 77 75 83 C70 78 69 65 71 57 Z" />
          {/* bamboo stalk held in front */}
          <rect x="46.5" y="62" width="7" height="29" rx="3.5" fill={fill} />
          <path fill={fill} opacity={op(0.92)} d="M47 66 C40 60 32 58 26 61 C31 67 40 69 46 68 Z" />
          <path fill={fill} opacity={op(0.92)} d="M53 66 C60 60 68 58 74 61 C69 67 60 69 54 68 Z" />
          {!jadeOnly && bailRing(50, 17, gold)}
        </>
      );
    case "da-xiang":
      return (
        <>
          {!jadeOnly && cordLoop(52, 18, gold)}
          {/* tail */}
          <path d="M84 42 C89 52 89 63 86 71" fill="none" stroke={fill} strokeWidth="4.6" strokeLinecap="round" />
          <path fill={fill} d="M86 69 C82 74 83 80 87 82 C90 77 89 72 86 69 Z" />
          {/* head, back and legs in one mass */}
          <path
            fill={fill}
            d="M31 24 C41 18 58 17 70 23 C82 29 87 40 85 52 L84 78 C84 84 80 87.5 75 87.5 L68 87.5 C64 87.5 62 84.5 63 80 L64 68 C56 71.5 46 71.5 39 68 L38 80 C38 85 35 87.5 30 87.5 L24 87.5 C20 87.5 18.5 84.5 19.5 80 L22 58 C16 52 14 42 18 33 C21 27.5 25.5 24.5 31 24 Z"
          />
          {/* trunk curling down in front */}
          <path
            d="M25 43 C16.5 53 14.5 66 18.5 76 C20.5 81.5 26 83.5 30 80.5"
            fill="none"
            stroke={fill}
            strokeWidth="9"
            strokeLinecap="round"
          />
          {!jadeOnly && bailRing(52, 17, gold)}
        </>
      );
    case "yu-yu":
      return (
        <>
          {!jadeOnly && cordLoop(50, 19, gold)}
          {/* dorsal and belly fins */}
          <path fill={fill} opacity={op(0.9)} d="M38 31 C44 20 57 15 65 20 C58 28 48 32 38 31 Z" />
          <path fill={fill} opacity={op(0.9)} d="M42 80 C48 89 59 91 65 88 C59 81 50 79 42 80 Z" />
          {/* body sweeping into the forked tail */}
          <path
            fill={fill}
            d="M13 52 C23 34 43 24 61 30 C71 33.5 77.5 41 79.5 49 L90 35 C92.5 47.5 92.5 62 89.5 74.5 L79 62.5 C76 72.5 68 80.5 56 84.5 C39 89 21 76 13 52 Z"
          />
          {!jadeOnly && bailRing(50, 18, gold)}
        </>
      );
    case "hu-die":
      return (
        <>
          {!jadeOnly && cordLoop(50, 15, gold)}
          {/* antennae with curled tips */}
          <path d="M47 27 C42 19 36 14 30 13" fill="none" stroke={fill} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M53 27 C58 19 64 14 70 13" fill="none" stroke={fill} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="29" cy="13" r="3" fill={fill} />
          <circle cx="71" cy="13" r="3" fill={fill} />
          {/* upper wings */}
          <path fill={fill} d="M48 39 C36 22 18 15 11.5 25.5 C6.5 34.5 13.5 48 28 52.5 C38 55.5 46 49 48 39 Z" />
          <path fill={fill} d="M52 39 C64 22 82 15 88.5 25.5 C93.5 34.5 86.5 48 72 52.5 C62 55.5 54 49 52 39 Z" />
          {/* lower wings */}
          <path fill={fill} opacity={op(0.95)} d="M48 55 C36 52 23.5 58.5 23.5 70.5 C23.5 82.5 36 88.5 44 80.5 C49 75 50 64 48 55 Z" />
          <path fill={fill} opacity={op(0.95)} d="M52 55 C64 52 76.5 58.5 76.5 70.5 C76.5 82.5 64 88.5 56 80.5 C51 75 50 64 52 55 Z" />
          <circle cx="50" cy="29" r="7" fill={fill} />
          <ellipse cx="50" cy="59" rx="6.5" ry="25" fill={fill} />
        </>
      );
    case "yuan-bao":
      return (
        <>
          {!jadeOnly && cordLoop(50, 25, gold)}
          {/* boat-shaped base with upturned ends */}
          <path
            fill={fill}
            d="M11 40 C24 52 37 58.5 50 58.5 C63 58.5 76 52 89 40 C90.5 56 82.5 72 68 82 C57.5 89 42.5 89 32 82 C17.5 72 9.5 56 11 40 Z"
          />
          {/* raised oval mound in the middle */}
          <ellipse cx="50" cy="46" rx="21" ry="12.5" fill={fill} />
          {!jadeOnly && bailRing(50, 24, gold)}
        </>
      );
    case "yu-bi":
      return (
        <>
          {!jadeOnly && cordLoop(50, 18, gold)}
          <path
            fillRule="evenodd"
            fill={fill}
            d="M50 17a39 39 0 1 0 .001 0ZM50 43a13 13 0 1 1-.001 0Z"
          />
          {!jadeOnly && bailRing(50, 17, gold)}
        </>
      );
    case "yu-suo":
      return (
        <>
          {!jadeOnly && cordLoop(50, 20, gold)}
          {/* cloud-shaped top bar of the lock */}
          <path fill={fill} d="M27 40 C25 28 35 19 50 19 C65 19 75 28 73 40 Z" />
          {/* lock plate, wider at the shoulders */}
          <path
            fill={fill}
            d="M17 45 C30 38.5 70 38.5 83 45 C87 59 84.5 75 76.5 85 C68 92.5 32 92.5 23.5 85 C15.5 75 13 59 17 45 Z"
          />
          {!jadeOnly && (
            <>
              <circle cx="19" cy="41" r="5" fill="none" stroke={gold} strokeWidth="2.6" />
              <circle cx="81" cy="41" r="5" fill="none" stroke={gold} strokeWidth="2.6" />
              {bailRing(50, 19, gold)}
            </>
          )}
        </>
      );
    case "yu-shan":
      return (
        <>
          {/* open folding fan, pivot at the bottom */}
          <path fill={fill} d="M50 88 L11 35 C22 13 78 13 89 35 Z" />
          {!jadeOnly && (
            <>
              <circle cx="50" cy="88" r="5" fill={gold} stroke={GOLD_DARK} strokeWidth="1" />
              <path
                d="M45.5 92 L43 98 M50 93 L50 99 M54.5 92 L57 98"
                stroke={CORD}
                strokeWidth="2"
                strokeLinecap="round"
              />
            </>
          )}
        </>
      );
    case "xiang-lu":
      return (
        <>
          {/* handles curling out at the shoulders */}
          <path d="M25 41 C14.5 40 11.5 52 19.5 58.5" fill="none" stroke={fill} strokeWidth="6.4" strokeLinecap="round" />
          <path d="M75 41 C85.5 40 88.5 52 80.5 58.5" fill="none" stroke={fill} strokeWidth="6.4" strokeLinecap="round" />
          {/* lid with knob */}
          <circle cx="50" cy="16.5" r="6" fill={fill} />
          <path fill={fill} d="M27 35 C33 22.5 67 22.5 73 35 Z" />
          {/* bowl body */}
          <path fill={fill} d="M21 36 L79 36 C81 52.5 74.5 66.5 62 72.5 L38 72.5 C25.5 66.5 19 52.5 21 36 Z" />
          {/* three legs */}
          <path d="M33 71 L30.5 87" fill="none" stroke={fill} strokeWidth="7.4" strokeLinecap="round" />
          <path d="M50 73 L50 89" fill="none" stroke={fill} strokeWidth="7.4" strokeLinecap="round" />
          <path d="M67 71 L69.5 87" fill="none" stroke={fill} strokeWidth="7.4" strokeLinecap="round" />
          <ellipse cx="30" cy="90" rx="7" ry="3.2" fill={fill} />
          <ellipse cx="50" cy="92" rx="7" ry="3.2" fill={fill} />
          <ellipse cx="70" cy="90" rx="7" ry="3.2" fill={fill} />
        </>
      );
    default:
      // Raw polished chunk （明料）: an irregular water-worn lump.
      return (
        <path
          fill={fill}
          d="M50 7 C67 6 83 17 88.5 34 C94 52 87 72 71 84 C56 95 35 93.5 21.5 81 C8.5 69 7 46 17.5 29 C25.5 16.5 37 7.5 50 7 Z"
        />
      );
  }
}

/** Clip geometry: only where jade actually is, so the interior pattern
 *  never paints over cords, gold fittings or the wooden base. */
function clipElements(shapeKey: string | null): React.ReactNode {
  return shapeElements(shapeKey, "#000", true);
}

/* ------------------------------------------------------------------ */
/* Tonal modelling: soft dark/light masses clipped inside the jade,   */
/* so each carving has volume — domed rings, melon ribs, robe folds, */
/* mountain facets. Darkening does most of the work; the light is a   */
/* broad warm lift, never a white gloss blob over the interior.       */
/* ------------------------------------------------------------------ */
const D1 = "rgba(9,36,25,.10)";
const D2 = "rgba(9,36,25,.17)";
const D3 = "rgba(9,36,25,.26)";
const L1 = "rgba(206,238,214,.10)";
const L2 = "rgba(206,238,214,.16)";

function shapeShadeElements(shapeKey: string | null, domeGrad: string): React.ReactNode {
  switch (shapeKey) {
    case "ping-an-kou":
      // domed donut: dark at both rims, light on the crown
      return (
        <>
          <circle cx="50" cy="58" r="35" fill="none" stroke="rgba(9,36,25,.13)" strokeWidth="4.5" />
          <circle cx="50" cy="58" r="31.5" fill="none" stroke="rgba(9,36,25,.05)" strokeWidth="5" />
          <circle cx="50" cy="58" r="27.5" fill="none" stroke="rgba(206,238,214,.13)" strokeWidth="6" />
          <circle cx="50" cy="58" r="23" fill="none" stroke="rgba(9,36,25,.04)" strokeWidth="5" />
          <circle cx="50" cy="58" r="19" fill="none" stroke="rgba(9,36,25,.11)" strokeWidth="4.5" />
          <circle cx="50" cy="58" r="15.2" fill="none" stroke={D3} strokeWidth="2.4" />
        </>
      );
    case "bangle":
      // round cross-section: crown light between two shaded flanks
      return (
        <>
          <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(9,36,25,.13)" strokeWidth="4.5" />
          <circle cx="50" cy="50" r="38.5" fill="none" stroke="rgba(9,36,25,.05)" strokeWidth="5" />
          <circle cx="50" cy="50" r="35" fill="none" stroke="rgba(206,238,214,.14)" strokeWidth="6" />
          <circle cx="50" cy="50" r="31.5" fill="none" stroke="rgba(9,36,25,.05)" strokeWidth="5" />
          <circle cx="50" cy="50" r="28.6" fill="none" stroke="rgba(9,36,25,.15)" strokeWidth="3.8" />
        </>
      );
    case "leaf":
      return (
        <>
          <path d="M60 17 C52 40 47 65 44 87 C33 85 25 72 27 54 C29 36 43 21 60 17 Z" fill={D1} />
          <path d="M63 14 C76 25 82 42 77 59 C73 72 63 83 51 87 C62 70 66 40 63 14 Z" fill={L1} />
        </>
      );
    case "gourd":
      return (
        <>
          <ellipse cx="50" cy="52" rx="13" ry="4.5" fill={D2} />
          <path d="M28 68 C30 82 39 92 50 94 C38 94 28 84 27.5 73 C27.4 71 27.6 69.4 28 68 Z" fill={D1} />
          <ellipse cx="50" cy="90" rx="17" ry="5" fill={D1} />
          <ellipse cx="50" cy="27" rx="10" ry="4" fill={L1} />
        </>
      );
    case "fu-gua":
      // melon ribs: alternating shaded and lit vertical bands
      return (
        <>
          <path d="M41 22 C36 44 37 70 44 91 C38 84 33 68 33 50 C33 36 36 26 41 22 Z" fill={D1} />
          <path d="M59 22 C64 44 63 70 56 91 C62 84 67 68 67 50 C67 36 64 26 59 22 Z" fill={D1} />
          <path d="M46 21 C44 45 45 72 49 93 C45 78 43 48 46 21 Z" fill={L1} />
          <ellipse cx="50" cy="90" rx="13" ry="5" fill={D1} />
        </>
      );
    case "fu-dou":
      return (
        <>
          <ellipse cx="50" cy="44" rx="11" ry="3.6" fill={D2} />
          <ellipse cx="50" cy="69.5" rx="11.5" ry="3.6" fill={D2} />
          <ellipse cx="50" cy="88" rx="11" ry="4" fill={D1} />
          <ellipse cx="50" cy="24" rx="8.5" ry="3.4" fill={L1} />
          <ellipse cx="50" cy="52" rx="9.5" ry="3.4" fill={L1} />
        </>
      );
    case "zhu-jie":
      // cylinder: dark flanks, lit centre, shadow under the node
      return (
        <>
          <rect x="38" y="22" width="6.5" height="73" fill={D2} />
          <rect x="55.5" y="22" width="6.5" height="73" fill={D2} />
          <rect x="46" y="22" width="7" height="73" fill={L1} />
          <rect x="38" y="57" width="24" height="4.5" fill={D2} />
          <rect x="38" y="48.5" width="24" height="3" fill={L1} />
        </>
      );
    case "shou-tao":
      return (
        <>
          <ellipse cx="34" cy="52" rx="10" ry="15" fill="rgba(255,118,128,.17)" />
          <ellipse cx="66" cy="52" rx="10" ry="15" fill="rgba(255,118,128,.13)" />
          <path d="M50 29 C45 48 45 71 50 92 C46 74 44 50 47 31 Z" fill={D1} />
          <ellipse cx="50" cy="89" rx="14" ry="5" fill={D1} />
        </>
      );
    case "lian-hua":
      return (
        <>
          <path d="M44 62 C47 69 53 69 56 62 C55 52 53 42 50 34 C47 42 45 52 44 62 Z" fill={D1} />
          <ellipse cx="50" cy="83" rx="10" ry="3.4" fill={D2} />
          <path d="M15 72 C30 82 70 82 85 72 C81 87 66 94 50 94 C34 94 19 87 15 72 Z" fill={D1} />
          <ellipse cx="50" cy="30" rx="5.5" ry="9" fill={L1} />
        </>
      );
    case "cat-paw":
      return (
        <>
          <ellipse cx="50" cy="88" rx="17" ry="6.5" fill={D1} />
          <ellipse cx="50" cy="66" rx="13" ry="8" fill={L1} />
        </>
      );
    case "cat":
      return (
        <>
          <ellipse cx="50" cy="80" rx="14" ry="13" fill={L1} />
          <path d="M24 84 C24 70 27 60 31 54 C27 66 26 80 28 92 C25.5 90 24.2 87.4 24 84 Z" fill={D1} />
          <path d="M76 84 C76 70 73 60 69 54 C73 66 74 80 72 92 C74.5 90 75.8 87.4 76 84 Z" fill={D1} />
        </>
      );
    case "buddha":
      return (
        <>
          <ellipse cx="50" cy="76" rx="17" ry="14" fill={L1} />
          <path d="M20 78 C21 68 26 61 33 57 C27 66 25 78 27 89 C23 86.5 20.6 82.6 20 78 Z" fill={D1} />
          <path d="M80 78 C79 68 74 61 67 57 C73 66 75 78 73 89 C77 86.5 79.4 82.6 80 78 Z" fill={D1} />
          <ellipse cx="50" cy="92" rx="20" ry="4" fill={D1} />
        </>
      );
    case "guanyin":
      return (
        <>
          <path d="M28 64.5 L24.5 88 C24.3 91.8 27.5 94.2 32.5 94.2 L38 94.2 C35 80 34 58 37 45 C32.5 50 29 56.5 28 64.5 Z" fill={D1} />
          <path d="M72 64.5 L75.5 88 C75.7 91.8 72.5 94.2 67.5 94.2 L62 94.2 C65 80 66 58 63 45 C67.5 50 71 56.5 72 64.5 Z" fill={D1} />
          <path d="M44 46 C46 62 46 78 45 94 L55 94 C54 78 54 62 56 46 C52 43.5 48 43.5 44 46 Z" fill={L1} />
        </>
      );
    case "wu-shi-pai":
      return (
        <>
          <rect x="30" y="21" width="7" height="73" fill={D1} />
          <rect x="63" y="21" width="7" height="73" fill={D2} />
          <rect x="44" y="21" width="11" height="73" fill={L1} />
          <rect x="30" y="86" width="40" height="8" fill={D1} />
        </>
      );
    case "shan-shui":
      // landscape tonal layers: far ridge pale, near ridge deep
      return (
        <>
          <path d="M27 64 L39 42 L46 54 L53 45 L65 64 Z" fill={D1} />
          <path d="M27 78 L37 58 L45 69 L54 56 L73 78 Z" fill={D2} />
          <path d="M27 78 L37 58 L41 63 L34 78 Z" fill={D1} />
          <rect x="25" y="81" width="50" height="13" fill={D1} />
          <rect x="25" y="19" width="5.5" height="75" fill={D1} />
          <rect x="69.5" y="19" width="5.5" height="75" fill={D2} />
        </>
      );
    case "ru-yi":
      return (
        <>
          <ellipse cx="50" cy="46" rx="17" ry="5" fill={D1} />
          <path d="M39.5 48 C41 58 39 69 35 78.5 C30.5 75 24.4 78 24 84.5 C23.5 92 33 94.5 40 88 C48 80 52 66 51 52 Z" fill={D1} />
          <ellipse cx="44" cy="24" rx="12" ry="6" fill={L1} />
        </>
      );
    case "pixiu":
      return (
        <>
          <ellipse cx="54" cy="64" rx="20" ry="6.5" fill={D1} />
          <path d="M59 68.5 L57.8 80.5 C57.4 84.5 59.5 87 62.5 87 L66 87 L66.5 69.5 Z" fill={D1} />
          <path d="M38 68.5 L38.5 81 C38.6 85 35.5 87.5 31.5 87.5 L28 87.5 L29 67 Z" fill={D1} />
          <ellipse cx="52" cy="30" rx="17" ry="6" fill={L1} />
        </>
      );
    case "jin-chan":
      return (
        <>
          <ellipse cx="50" cy="38" rx="19" ry="7" fill={D1} />
          <ellipse cx="50" cy="82" rx="21" ry="9" fill={L1} />
          <path d="M17 70 C18 80 22 86 29 88 C23 82 20 75 19.5 66 Z" fill={D1} />
          <path d="M83 70 C82 80 78 86 71 88 C77 82 80 75 80.5 66 Z" fill={D1} />
        </>
      );
    case "bai-cai":
      // whiten the stem, shade the leaf bases
      return (
        <>
          <path d="M38 58 L62 58 L58.5 92 C55.5 96 44.5 96 41.5 92 Z" fill="rgba(248,250,236,.58)" />
          <path d="M44 58 C46 69 46 81 45.5 93 L50 94.5 C49 81 49 69 50 58 Z" fill="rgba(240,248,230,.32)" />
          <ellipse cx="50" cy="57" rx="16" ry="4.5" fill={D1} />
        </>
      );
    case "ring-face":
      return <ellipse cx="50" cy="33" rx="20" ry="25" fill={domeGrad} />;
    case "earrings":
      return (
        <>
          <circle cx="32" cy="24.5" r="6" fill={domeGrad} />
          <circle cx="68" cy="24.5" r="6" fill={domeGrad} />
          <path d="M32 43 C39 54 41 65 38 74 C35.5 81.5 28.5 81.5 26 74 C23 65 25 54 32 43 Z" fill={domeGrad} />
          <path d="M68 43 C75 54 77 65 74 74 C71.5 81.5 64.5 81.5 62 74 C59 65 61 54 68 43 Z" fill={domeGrad} />
        </>
      );
    case "beads":
      return (
        <>
          {Array.from({ length: 15 }, (_, i) => {
            const angle = (i / 15) * Math.PI * 2 - Math.PI / 2;
            return (
              <circle
                key={i}
                cx={50 + Math.cos(angle) * 35.5}
                cy={46 + Math.sin(angle) * 35.5}
                r="7.7"
                fill={domeGrad}
              />
            );
          })}
        </>
      );
    case "seal":
      return (
        <>
          <rect x="22" y="49.5" width="56" height="6.5" fill={D1} />
          <rect x="69" y="49.5" width="9" height="42.5" fill={D2} />
          <rect x="22" y="85.5" width="56" height="6.5" fill={D1} />
          <rect x="23" y="42" width="54" height="3" fill={L1} />
          <path d="M38 20 a24 15 0 0 1 24 1.5" fill="none" stroke={L2} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case "shan-zi":
      // rock facet planes
      return (
        <>
          <path d="M52 20 L65 47 L60 68 L52 84 L43 84 C45.5 62 48.5 40 52 20 Z" fill={D1} />
          <path d="M74 30 C79 42 84 58 88 72 L90.5 84 L72 84 C71 66 71.5 48 74 30 Z" fill={D2} />
          <path d="M30 40 C34 46 37 50 40 53 L37 70 L33 84 L18 84 C21 68 25 53 30 40 Z" fill={D1} />
          <path d="M65 47 C68 41 71 35 74 30 C73 48 73.5 66 75 84 L64 84 C63.5 71 64 58 65 47 Z" fill={D1} />
        </>
      );
    case "mu-dan":
      return (
        <>
          <ellipse cx="50" cy="84" rx="17" ry="7" fill={D1} />
          <ellipse cx="50" cy="34" rx="10" ry="13" fill={L1} />
          <path d="M24 40 C18 52 22 65 33 71 C29 60 27 49 24 40 Z" fill={D1} />
          <path d="M76 40 C82 52 78 65 67 71 C71 60 73 49 76 40 Z" fill={D1} />
        </>
      );
    case "mei-hua":
      return (
        <>
          <circle cx="50" cy="28" r="14.5" fill={domeGrad} />
          <circle cx="71" cy="44" r="14.5" fill={domeGrad} />
          <circle cx="63" cy="69" r="14.5" fill={domeGrad} />
          <circle cx="37" cy="69" r="14.5" fill={domeGrad} />
          <circle cx="29" cy="44" r="14.5" fill={domeGrad} />
          <circle cx="50" cy="52" r="11" fill={D1} />
        </>
      );
    case "pu-tao":
      return (
        <>
          {[[35, 41], [50, 39], [65, 41], [37, 57], [50, 58], [63, 57], [43, 73], [57, 73], [50, 86]].map(
            ([cx = 0, cy = 0], i) => (
              <circle key={i} cx={cx} cy={cy} r={i === 8 ? 9.5 : 10.5} fill={domeGrad} />
            ),
          )}
        </>
      );
    case "shi-zi":
      return (
        <>
          <ellipse cx="50" cy="86" rx="19" ry="6.5" fill={D1} />
          <ellipse cx="50" cy="44" rx="16" ry="7" fill={L1} />
          <path d="M18 56 C19 72 29 85 42 90 C30 86 20 73 18 56 Z" fill={D1} />
          <path d="M82 56 C81 72 71 85 58 90 C70 86 80 73 82 56 Z" fill={D1} />
        </>
      );
    case "yu-tu":
      return (
        <>
          <ellipse cx="56" cy="76" rx="19" ry="13" fill={L1} />
          <path d="M84 66 C87 76 84 87 75 92 C82 85 84 76 82 66 Z" fill={D1} />
          <path d="M48 10 C48 19 51 26 55 30 C50 25 47 18 46 11 Z" fill={D1} />
        </>
      );
    case "xiong-mao":
      return (
        <>
          <circle cx="27" cy="27" r="10.5" fill={D2} />
          <circle cx="73" cy="27" r="10.5" fill={D2} />
          <ellipse cx="50" cy="72" rx="17" ry="16" fill={L1} />
          <ellipse cx="50" cy="38" rx="19" ry="14" fill={L1} />
        </>
      );
    case "da-xiang":
      return (
        <>
          <path d="M39 28 C48.5 26 55.5 34.5 54.5 46.5 C53.5 57.5 45.5 63.5 37.5 60.5 C31.5 50 32.5 36 39 28 Z" fill={D1} />
          <ellipse cx="58" cy="64" rx="20" ry="6.5" fill={D1} />
          <path d="M72 68 L73 86 L66 86 L65.5 69 Z" fill={D1} />
        </>
      );
    case "yu-yu":
      return (
        <>
          <path d="M20 44 C34 30 56 27 70 36 C56 32 36 35 24 48 Z" fill={D1} />
          <ellipse cx="48" cy="72" rx="19" ry="8" fill={L1} />
          <path d="M80 49 L90 35 C92.5 47.5 92.5 62 89.5 74.5 L79 62.5 Z" fill={D1} />
        </>
      );
    case "hu-die":
      return (
        <>
          <path d="M48 39 C40 28 28 21 19 22 C28 30 38 37 46 44 Z" fill={D1} />
          <path d="M52 39 C60 28 72 21 81 22 C72 30 62 37 54 44 Z" fill={D1} />
          <ellipse cx="50" cy="59" rx="6.5" ry="25" fill={D2} />
          <ellipse cx="50" cy="78" rx="13" ry="6" fill={D1} />
        </>
      );
    case "yuan-bao":
      return (
        <>
          <ellipse cx="50" cy="46" rx="21" ry="12.5" fill={domeGrad} />
          <path d="M20 66 C30 80 42 87 50 87 C40 88 26 80 20 66 Z" fill={D1} />
          <path d="M80 66 C70 80 58 87 50 87 C60 88 74 80 80 66 Z" fill={D1} />
          <ellipse cx="50" cy="86" rx="17" ry="5" fill={D1} />
        </>
      );
    case "yu-bi":
      return (
        <>
          <circle cx="50" cy="56" r="37" fill="none" stroke="rgba(9,36,25,.12)" strokeWidth="4.5" />
          <circle cx="50" cy="56" r="30" fill="none" stroke="rgba(206,238,214,.11)" strokeWidth="7" />
          <circle cx="50" cy="56" r="20" fill="none" stroke="rgba(9,36,25,.06)" strokeWidth="5" />
          <circle cx="50" cy="56" r="15" fill="none" stroke={D3} strokeWidth="2.6" />
        </>
      );
    case "yu-suo":
      return (
        <>
          <ellipse cx="50" cy="86" rx="19" ry="6" fill={D1} />
          <path d="M27 40 C25 28 35 19 50 19 C42 22 34 30 32 40 Z" fill={D1} />
          <ellipse cx="50" cy="52" rx="17" ry="7" fill={L1} />
        </>
      );
    case "yu-shan":
      return (
        <>
          <path d="M50 88 L24 24 C31 18 40 15 48 14.5 Z" fill={D1} />
          <path d="M50 88 L62 16.5 C70 18.5 77 22.5 82 28.5 Z" fill={D1} />
          <path d="M50 88 L11 35 C15 27 20 21.5 26 17.5 Z" fill={L1} />
          <ellipse cx="50" cy="80" rx="12" ry="6" fill={D1} />
        </>
      );
    case "xiang-lu":
      return (
        <>
          <path d="M27 35 C33 22.5 67 22.5 73 35 C60 30 40 30 27 35 Z" fill={L1} />
          <path d="M23 44 C25 58 31 67 40 71 C30 68 23.5 58 23 44 Z" fill={D1} />
          <path d="M77 44 C75 58 69 67 60 71 C70 68 76.5 58 77 44 Z" fill={D2} />
          <ellipse cx="50" cy="68" rx="17" ry="5" fill={D1} />
        </>
      );
    default:
      return (
        <>
          <ellipse cx="50" cy="86" rx="24" ry="7" fill={D1} />
          <ellipse cx="40" cy="30" rx="17" ry="11" fill={L1} />
        </>
      );
  }
}

/* ------------------------------------------------------------------ */
/* Carved line-work: veins, robe folds, faces, feathers, cloud        */
/* scrolls — the difference between a silhouette and a carving.       */
/* Rendered twice by PieceArt: a pale relief pass offset down-right   */
/* (the lit lip of the groove) under the dark groove itself. In the   */
/* relief pass, coloured accents (gold coin, blush, eyes) vanish —    */
/* only the groove lines catch the light.                             */
/* ------------------------------------------------------------------ */
function shapeDetailElements(
  shapeKey: string | null,
  relief = false,
  gold: string = GOLD,
): React.ReactNode {
  const P = relief
    ? {
        line: "rgba(216,242,220,.34)",
        soft: "rgba(216,242,220,.25)",
        fine: "rgba(216,242,220,.17)",
        ink: "transparent",
        gold: "transparent",
        goldDark: "transparent",
        pink: "transparent",
        blush: "transparent",
        white: "transparent",
        pale: "transparent",
      }
    : {
        line: "rgba(17,43,31,.54)",
        soft: "rgba(17,43,31,.36)",
        fine: "rgba(17,43,31,.23)",
        ink: "rgba(11,29,21,.88)",
        gold,
        goldDark: GOLD_DARK,
        pink: "rgba(216,104,142,.95)",
        blush: "rgba(255,150,160,.4)",
        white: "#ffffff",
        pale: "rgba(255,255,255,.72)",
      };
  const s = {
    stroke: P.line,
    strokeWidth: 1.3,
    fill: "none",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const soft = { ...s, stroke: P.soft, strokeWidth: 1.05 };
  const fine = { ...s, stroke: P.fine, strokeWidth: 0.8 };
  const glyph = (x: number, y: number, size: number, ch: string) => (
    <text
      x={x}
      y={y}
      fontSize={size}
      fontFamily={SERIF}
      fontWeight="600"
      fill={P.line}
      textAnchor="middle"
      dominantBaseline="central"
    >
      {ch}
    </text>
  );
  switch (shapeKey) {
    case "ping-an-kou":
      return (
        <>
          <circle cx="50" cy="58" r="35.2" {...fine} />
          <circle cx="50" cy="58" r="15.6" {...fine} />
        </>
      );
    case "bangle":
      return (
        <>
          <circle cx="50" cy="50" r="43" {...fine} />
          <circle cx="50" cy="50" r="28" {...fine} />
        </>
      );
    case "leaf":
      return (
        <>
          <path d="M60 17 C52 40 47 65 44 87" {...s} />
          <path d="M57.5 27 C63 24.5 68.5 20 72.5 14.5 M54.5 39 C61 36.5 67.5 32 72 25.5 M51.5 52 C58 50 65 45.5 69.5 39.5 M48.5 65 C54.5 64 60.5 60.5 65 55 M46 77 C51.5 76.5 56.5 74 60 69.5" {...soft} />
          <path d="M57.5 28 C51 25 45 20.5 41 15 M54.5 40.5 C47.5 38 41 33.5 36.5 27.5 M51.5 53.5 C44.5 51.5 38 47 34 41 M48.5 66.5 C42 65.5 36.5 62 32.5 56.5" {...soft} />
          {/* dew drop resting on the leaf */}
          <circle cx="59" cy="59" r="2.7" fill={P.pale} opacity="0.55" />
          <circle cx="59" cy="59" r="2.7" {...fine} />
          <circle cx="58.1" cy="58" r="0.8" fill={P.white} />
        </>
      );
    case "gourd":
      return (
        <>
          <path d="M40 51 C46 55 54 55 60 51" {...soft} />
          <path d="M37 30 C42 27 58 27 63 30" {...fine} />
          <circle cx="50" cy="74" r="10.5" {...soft} />
          <circle cx="50" cy="74" r="8.8" {...fine} />
          {glyph(50, 74.5, 12.5, "福")}
          <path d="M24 18 C31 16 39 18 44 22 M27 14.5 C33 14 39 15.5 43 19" {...fine} />
          <path d="M33 64 C31 73 33 83 39 89 M67 64 C69 73 67 83 61 89" {...fine} />
        </>
      );
    case "fu-gua":
      return (
        <>
          <path d="M50 23 C50 46 50 71 50 92 M41.5 24.5 C37.5 46 38.5 71 44.5 90 M58.5 24.5 C62.5 46 61.5 71 55.5 90" {...soft} />
          <path d="M34.5 30 C31.5 49 33.5 69 39.5 84 M65.5 30 C68.5 49 66.5 69 60.5 84" {...fine} />
          <circle cx="50" cy="92.8" r="1.7" fill={P.soft} />
          <path d="M24 17 C31 15 39 17 44 21" {...fine} />
        </>
      );
    case "fu-dou":
      return (
        <>
          <path d="M41 26 C45 22.5 55 22.5 59 26 C61.5 31 59.5 38 54 41.5 C49 44.5 44 43 41.5 39 C39 34.5 38.5 29.5 41 26 Z" {...soft} />
          <path d="M39.5 52 C44 48.5 56 48.5 60.5 52 C62.5 57.5 60 64.5 54 67.5 C48.5 70 43 68.5 40.5 64 C38 59.5 37.5 55 39.5 52 Z" {...soft} />
          <path d="M42 76.5 C46 73.5 54 73.5 58 76.5 C60 81 57.5 87 52.5 89 C47.5 90.5 43.5 88.5 41.8 84.5 C40.4 81 40.2 78.4 42 76.5 Z" {...soft} />
          {glyph(50, 58.5, 10, "福")}
          <path d="M24 16 C31 14 39 16 44 20" {...fine} />
        </>
      );
    case "zhu-jie":
      return (
        <>
          <ellipse cx="50" cy="25" rx="9.6" ry="2.4" {...soft} />
          <ellipse cx="50" cy="25" rx="5.5" ry="1.4" {...fine} />
          <path d="M38.5 50.5 h23 M38.5 54.5 h23 M39.5 58.5 h21" {...s} />
          <path d="M44.5 29 C44.2 36 44.2 42 44.5 47 M55.5 29 C55.8 36 55.8 42 55.5 47 M44.5 62 C44.3 71 44.5 81 44.9 89 M55.5 62 C55.7 71 55.5 81 55.1 89" {...fine} />
          {/* leaf veins */}
          <path d="M61.5 32.5 C70 24 80 17 89.5 13.5 M62 43 C71 39 81 37 89.5 37.5 M39 36.5 C31 29.5 22.5 23.5 15.5 20.5" {...soft} />
          <path d="M70 26.5 l3.4-4.6 M76 21.5 l3.2-4 M72 41.4 l4-2.6 M79 39.4 l4-1.8 M31 31 l-3.8-3.4 M25 26.4 l-3.6-2.6" {...fine} />
        </>
      );
    case "shou-tao":
      return (
        <>
          <path d="M50 30 C45.5 49 45.5 72 50 91" {...soft} />
          <path d="M21 19 C29 18 38 20.5 44 24.5 M79 19 C71 18 62 20.5 56 24.5" {...fine} />
          <path d="M27 15.5 C33 16 39 18.5 43 22 M73 15.5 C67 16 61 18.5 57 22" {...fine} />
          {glyph(62, 64, 11.5, "寿")}
        </>
      );
    case "lian-hua":
      return (
        <>
          <path d="M50 26 V58 M45 34 C43.5 43 44 51 46 58 M55 34 C56.5 43 56 51 54 58" {...soft} />
          <path d="M32.5 33 C36 41 38.5 49.5 39 57 M67.5 33 C64 41 61.5 49.5 61 57" {...soft} />
          <path d="M22 49.5 C28 53 33.5 58 37.5 62.5 M78 49.5 C72 53 66.5 58 62.5 62.5" {...soft} />
          <path d="M33 67.5 C37.5 68.5 42 71 45 74 M67 67.5 C62.5 68.5 58 71 55 74" {...soft} />
          <circle cx="45" cy="78.5" r="1.6" fill={P.soft} />
          <circle cx="50" cy="77.8" r="1.6" fill={P.soft} />
          <circle cx="55" cy="78.5" r="1.6" fill={P.soft} />
          {/* leaf-base veins fanning from the stem */}
          <path d="M50 84 V95 M36 81.5 C39.5 85.5 43 88.5 47 90.5 M64 81.5 C60.5 85.5 57 88.5 53 90.5" {...fine} />
        </>
      );
    case "cat-paw":
      return (
        <>
          <path
            d="M50 61.5 C60 61.5 67.5 68.5 66.5 77.5 C65.5 85.5 58.5 89 50 89 C41.5 89 34.5 85.5 33.5 77.5 C32.5 68.5 40 61.5 50 61.5 Z"
            {...soft}
          />
          <ellipse cx="23" cy="45" rx="4.4" ry="7.6" {...soft} transform="rotate(-21 23 45)" />
          <ellipse cx="40.5" cy="33" rx="4.8" ry="8.4" {...soft} transform="rotate(-7 40.5 33)" />
          <ellipse cx="59.5" cy="33" rx="4.8" ry="8.4" {...soft} transform="rotate(7 59.5 33)" />
          <ellipse cx="77" cy="45" rx="4.4" ry="7.6" {...soft} transform="rotate(21 77 45)" />
          {/* little heart in the pad */}
          <path
            d="M50 80.5 C46 76.8 43.8 74.4 43.8 71.8 C43.8 69.6 45.4 68.2 47.2 68.2 C48.5 68.2 49.5 69 50 70 C50.5 69 51.5 68.2 52.8 68.2 C54.6 68.2 56.2 69.6 56.2 71.8 C56.2 74.4 54 76.8 50 80.5 Z"
            fill={P.blush}
            stroke={P.soft}
            strokeWidth="0.9"
          />
        </>
      );
    case "cat":
      return (
        <>
          <path d="M32.5 19 L31.5 27.5 L39 23.5 Z" fill={P.blush} />
          <path d="M67.5 19 L68.5 27.5 L61 23.5 Z" fill={P.blush} />
          <path d="M42 25.5 v5 M50 24.2 v5.6 M58 25.5 v5" {...soft} />
          <ellipse cx="40.5" cy="41" rx="3.3" ry="4.3" fill={P.ink} />
          <ellipse cx="59.5" cy="41" rx="3.3" ry="4.3" fill={P.ink} />
          <circle cx="41.7" cy="39.4" r="1.15" fill={P.white} />
          <circle cx="60.7" cy="39.4" r="1.15" fill={P.white} />
          <path d="M36.8 36.8 q3.7-2.2 7.4 0 M55.8 36.8 q3.7-2.2 7.4 0" {...fine} />
          <ellipse cx="33" cy="50" rx="4.2" ry="2.7" fill={P.blush} />
          <ellipse cx="67" cy="50" rx="4.2" ry="2.7" fill={P.blush} />
          <path d="M47.2 48.2 h5.6 l-2.8 3.6 Z" fill={P.pink} />
          <path d="M50 52 v2.2 M50 54.2 c-1.7 2.5-5.2 2.7-7.1.8 M50 54.2 c1.7 2.5 5.2 2.7 7.1.8" {...s} />
          <path d="M32 48.5 L25.5 46.8 M32.5 52.5 L26.5 53.5 M68 48.5 L74.5 46.8 M67.5 52.5 L73.5 53.5" {...fine} />
          {/* red collar with gold bell */}
          <path d="M37 60.5 C43 64.5 57 64.5 63 60.5 L61.8 65.5 C56 68.8 44 68.8 38.2 65.5 Z" fill={relief ? "transparent" : "#a52a21"} />
          <circle cx="50" cy="69.5" r="4.6" fill={P.gold} stroke={P.goldDark} strokeWidth="1" />
          <path d="M46.2 71.2 h7.6 M50 71.2 v2.6" stroke={P.goldDark} strokeWidth="1" strokeLinecap="round" />
          <circle cx="48.4" cy="67.6" r="1" fill={P.white} opacity="0.85" />
          {/* front paws and toes */}
          <path d="M42 76 C41 82 41 88 42 93.5 M58 76 C59 82 59 88 58 93.5" {...soft} />
          <path d="M34 93.8 h7 M59 93.8 h7 M45.5 93.8 h9" {...soft} />
          <path d="M81 84.5 l4.6 1.8 M84.5 76.5 l4.8.6" {...soft} />
        </>
      );
    case "buddha":
      return (
        <>
          <path d="M45.5 16.5 a5.2 4.6 0 0 1 8-1.6 M44 19.8 a6.4 5.4 0 0 1 11-2" {...fine} />
          <path d="M37.5 28.5 q4.6-2.6 9.2 0 M53.3 28.5 q4.6-2.6 9.2 0" {...soft} />
          <path d="M38 33.5 q4.2 3.4 8.4 0 M53.6 33.5 q4.2 3.4 8.4 0" {...s} />
          <path d="M50 36 c-1.5 2.3-1.5 4.2.4 5.4" {...soft} />
          <path d="M40 44.5 q10 7.2 20 0" {...s} />
          <path d="M43.5 49.3 q6.5 3.2 13 0" {...fine} />
          <path d="M31.5 37 v11 M68.5 37 v11 M33.5 40 v7 M66.5 40 v7" {...fine} />
          {/* robe drape over the shoulders, open at the belly */}
          <path d="M35 55 C29 64 27 76 30.5 87 M65 55 C71 64 73 76 69.5 87" {...soft} />
          <path d="M37 56.5 C43 62 57 62 63 56.5" {...soft} />
          {/* prayer beads across the chest */}
          {Array.from({ length: 11 }, (_, i) => {
            const a = Math.PI * (0.14 + (i / 10) * 0.72);
            return (
              <circle
                key={i}
                cx={50 + Math.cos(a) * 16.5}
                cy={57 + Math.sin(a) * 13.5}
                r="1.85"
                fill={P.soft}
              />
            );
          })}
          <circle cx="50" cy="79.5" r="2.1" fill={P.soft} />
          {/* hands resting either side of the belly */}
          <path d="M33 80 c4.5 5.5 11 8.5 17 8.5 M67 80 c-4.5 5.5-11 8.5-17 8.5" {...soft} />
          <path d="M37 84.5 l3 2.4 M63 84.5 l-3 2.4" {...fine} />
          <path d="M36 92.5 h28" {...fine} />
        </>
      );
    case "guanyin":
      return (
        <>
          <path d="M42.5 24.8 q3.2 2.4 6.4 0 M51.1 24.8 q3.2 2.4 6.4 0" {...s} strokeWidth="1.15" />
          <path d="M42 21.4 q3.8-2 7.6 0 M50.4 21.4 q3.8-2 7.6 0" {...soft} />
          <path d="M50 26.8 c-1.1 1.7-1.1 3 .3 4" {...soft} />
          <path d="M47 33.6 q3 1.9 6 0" {...s} strokeWidth="1.15" />
          <path d="M40.5 20 a10.5 10 0 0 1 19 0 M43 16.8 a8 7.4 0 0 1 14 0" {...fine} />
          <circle cx="50" cy="14.8" r="1.7" fill={P.gold} stroke={P.goldDark} strokeWidth="0.65" />
          <circle cx="38.6" cy="33" r="1.3" fill={P.gold} />
          <circle cx="61.4" cy="33" r="1.3" fill={P.gold} />
          {/* necklace with pendant */}
          {Array.from({ length: 7 }, (_, i) => {
            const a = Math.PI * (0.22 + (i / 6) * 0.56);
            return (
              <circle key={i} cx={50 + Math.cos(a) * 8.6} cy={39.5 + Math.sin(a) * 6.4} r="1.3" fill={P.soft} />
            );
          })}
          <path d="M50 48.2 l-2.4 4 a2.6 2.6 0 1 0 4.8 0 Z" fill={P.soft} />
          {/* robe collar, sash and flowing folds */}
          <path d="M41 42.5 L50 55 L59 42.5 M43.4 44.6 L50 53.2 L56.6 44.6" {...soft} />
          <path d="M36.5 61 C44 67 56 67 63.5 61" {...soft} />
          <path d="M39 70 C38.2 77 38.2 84.5 39 91 M45.8 72 C45.4 78.5 45.4 85 45.8 91 M54.2 72 C54.6 78.5 54.6 85 54.2 91 M61 70 C61.8 77 61.8 84.5 61 91" {...fine} />
          <path d="M33 56 C34.5 66 34.5 78 33.5 88 M67 56 C65.5 66 65.5 78 66.5 88" {...fine} />
          {/* lotus seat petals */}
          <path d="M33 90.5 c3-2.8 7-3.2 10-1 M57 89.5 c3-2.2 7-1.8 10 1 M45 88.8 c3-2.4 7-2.4 10 0" {...soft} />
        </>
      );
    case "wu-shi-pai":
      return (
        <>
          <rect x="34.5" y="25.5" width="31" height="64" rx="6" {...soft} />
          <rect x="37.8" y="28.8" width="24.4" height="57.4" rx="4.2" {...fine} />
          {/* cloud scrolls in the corners */}
          <path d="M41 36 c2.4-2.4 6-1.8 7.4.8 c1.2 2.2-.3 4.8-2.7 4.8 c-2 0-3.2-1.7-2.6-3.4" {...soft} />
          <path d="M59 36 c-2.4-2.4-6-1.8-7.4.8 c-1.2 2.2.3 4.8 2.7 4.8 c2 0 3.2-1.7 2.6-3.4" {...soft} />
          <path d="M41 80 c2.4 2.4 6 1.8 7.4-.8 c1.2-2.2-.3-4.8-2.7-4.8 c-2 0-3.2 1.7-2.6 3.4" {...soft} />
          <path d="M59 80 c-2.4 2.4-6 1.8-7.4-.8 c-1.2-2.2.3-4.8 2.7-4.8 c2 0 3.2 1.7 2.6 3.4" {...soft} />
          <circle cx="50" cy="24.6" r="1.6" fill={P.soft} />
        </>
      );
    case "shan-shui":
      return (
        <>
          <rect x="29" y="23" width="42" height="67" rx="6.5" {...soft} />
          <circle cx="61.5" cy="33.5" r="4.4" fill={P.pale} />
          <circle cx="61.5" cy="33.5" r="4.4" {...fine} />
          <path d="M29.5 64 L39 42 L46 54 L53 45 L64.5 64 M29.5 78 L37 58 L45 69 L54 56 L70.5 78" {...soft} />
          <path d="M39 42 L42.5 50 M53 45 L56.5 53 M37 58 L40.5 65 M54 56 L58 64" {...fine} />
          {/* pine on the left crag */}
          <path d="M35.5 75 C34.8 66.5 33.8 60 32 54" {...s} strokeWidth="1.7" />
          <path d="M24.5 52 q7-4.6 14 0 M27 47 q5.8-4 11.6 0 M29.4 42.4 q4.4-3.2 8.8 0 M25.8 56.4 q6.2-3.8 12.4 0" {...soft} />
          {/* waterfall */}
          <path d="M50.5 59 c-1 6 1 10.5 0 16.5 M54 58 c-1 6 1 11.5 0 17.5" stroke={P.pale} strokeWidth="1.5" fill="none" strokeLinecap="round" />
          {/* pavilion on the right ridge */}
          <path d="M59.5 50.5 l4.8-3.3 4.8 3.3 M61.4 50.5 v4.8 M67.2 50.5 v4.8 M60 55.3 h8.8 M62.4 55.3 v2.6 M65.8 55.3 v2.6" {...soft} />
          {/* ripples at the foot of the falls */}
          <path d="M31.5 82.5 c5-2.6 10-2.6 15 0 s10 2.6 15 0 M35.5 86.8 c4.4-2.2 8.8-2.2 13.2 0 s8.8 2.2 13.2 0" {...soft} />
        </>
      );
    case "ru-yi":
      return (
        <>
          <path d="M38 30 c-2.6-5.6 2.2-11 8.2-10.4 c5 .5 7.4 5.6 5 9.8 c-2 3.6-7.2 4-9.8 1.2" {...soft} />
          <path d="M61 23.5 c4.8-1.8 10 1 10.6 5.8 c.6 4.6-3 8.6-7.6 8.6" {...soft} />
          <path d="M31 38.5 c3.2 3.4 8.6 4.4 12.8 2.4" {...fine} />
          {/* handle bands, parallel to each other */}
          <path d="M45.5 57.5 c3.4-.8 6.6 1.2 7.6 4.4 M42.5 71.5 c3.2-.6 6.2 1.4 7 4.6" {...soft} />
          <circle cx="31.5" cy="83" r="3.4" {...soft} />
        </>
      );
    case "pixiu":
      return (
        <>
          {/* almond eye, nostril and a calm closed mouth */}
          <path d="M22.5 36.5 q4.2-2.8 8.4-.6 q-3.6 3.4-8.4.6 Z" fill={P.ink} />
          <circle cx="26.8" cy="35.6" r="0.9" fill={P.white} />
          <path d="M21.5 31.5 q5-2.6 10-1" {...soft} />
          <circle cx="18.5" cy="40.5" r="1.5" fill={P.soft} />
          <path d="M15.8 47.5 C21 51 28.5 51.8 34.5 50" {...s} />
          <path d="M23 50.5 l1.4 4 2.2-3.6" fill={P.pale} />
          {/* beard under the chin */}
          <path d="M28 54.5 c2.6 2.4 6.6 2.6 9.4.2" {...soft} />
          {/* mane scallops down the neck, each inside the body */}
          <path d="M38 30 c4.6-2.6 10-1.6 13 2.2 M38.5 39 c4.8-2.4 10.2-1.2 13.2 2.6 M40 48 c4.6-2 9.6-.8 12.4 2.8" {...soft} />
          {/* folded wing on the flank: outline plus parallel feathers */}
          <path d="M52 36.5 C61.5 31.5 72 33.5 77.5 40.5 C73.5 48 63.5 51 55 48 C50.5 44.5 49 39.5 52 36.5 Z" {...soft} />
          <path d="M56.5 39.5 C63 37 69.5 37.8 74 41 M57.5 44.5 C63 42.8 68.5 43.2 72 45.8" {...fine} />
          {/* leg separations and claws */}
          <path d="M29.5 67.5 L29 83.5 M66 68.5 L66.5 83.5" {...soft} />
          <path d="M24 85.8 h7.5 M61.5 85.8 h7.5" {...soft} />
          <path d="M86.5 35.5 l3.6 1.2 M88 27.5 l3.6.2" {...fine} />
        </>
      );
    case "jin-chan":
      return (
        <>
          <circle cx="33" cy="38" r="4.1" fill={P.ink} />
          <circle cx="67" cy="38" r="4.1" fill={P.ink} />
          <circle cx="34.5" cy="36.4" r="1.3" fill={P.white} />
          <circle cx="68.5" cy="36.4" r="1.3" fill={P.white} />
          <path d="M25.5 31.5 a9.5 9.5 0 0 1 13.5-3.4 M61 28.1 a9.5 9.5 0 0 1 13.5 3.4" {...soft} />
          <path d="M46.5 45.5 q1.4 1.2 2.8 0 M50.7 45.5 q1.4 1.2 2.8 0" {...fine} />
          {/* coin held in the mouth */}
          <circle cx="50" cy="64" r="11" fill={P.gold} stroke={P.goldDark} strokeWidth="1.6" />
          <rect x="45.9" y="59.9" width="8.2" height="8.2" fill="none" stroke={P.goldDark} strokeWidth="1.5" />
          <circle cx="50" cy="56.8" r="1" fill={P.goldDark} />
          <circle cx="50" cy="71.2" r="1" fill={P.goldDark} />
          <circle cx="42.8" cy="64" r="1" fill={P.goldDark} />
          <circle cx="57.2" cy="64" r="1" fill={P.goldDark} />
          {/* bumpy back */}
          <circle cx="27.5" cy="60" r="2.2" fill={P.fine} />
          <circle cx="72.5" cy="60" r="2.2" fill={P.fine} />
          <circle cx="31" cy="72" r="1.9" fill={P.fine} />
          <circle cx="69" cy="72" r="1.9" fill={P.fine} />
          <circle cx="38" cy="82" r="2.1" fill={P.fine} />
          <circle cx="62" cy="82" r="2.1" fill={P.fine} />
          <circle cx="24" cy="68" r="1.8" fill={P.fine} />
          <circle cx="76" cy="68" r="1.8" fill={P.fine} />
          <path d="M28.5 90 h11 M60.5 90 h11" {...soft} />
          <path d="M31 87.5 v3.4 M34.5 87.5 v3.4 M65.5 87.5 v3.4 M69 87.5 v3.4" {...fine} />
        </>
      );
    case "bai-cai":
      return (
        <>
          <path d="M50 16 V54 M44.5 28 C45.5 37 45.8 46 45.5 54 M55.5 28 C54.5 37 54.2 46 54.5 54" {...soft} />
          <path d="M32 25 C36 35 38.5 46 39 56 M68 25 C64 35 61.5 46 61 56" {...fine} />
          <path d="M21 44 C26.5 51.5 31.5 59.5 34.5 67 M79 44 C73.5 51.5 68.5 59.5 65.5 67" {...soft} />
          {/* stem fibres, all running the same way */}
          <path d="M44.5 63 V89 M50 63 V91 M55.5 63 V89" stroke={relief ? P.fine : "rgba(96,118,74,.45)"} strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </>
      );
    case "ring-face":
      return <ellipse cx="50" cy="33" rx="14.8" ry="19.8" {...fine} />;
    case "earrings":
      return (
        <>
          <path d="M32 49 C36.5 58.5 37.5 67 35 74.5 M68 49 C63.5 58.5 62.5 67 65 74.5" {...fine} />
          <circle cx="32" cy="24.5" r="3.4" {...fine} />
          <circle cx="68" cy="24.5" r="3.4" {...fine} />
        </>
      );
    case "beads":
      return (
        <>
          {/* gold guru bead at the top */}
          <circle cx="50" cy="10.5" r="7.7" fill={P.gold} stroke={P.goldDark} strokeWidth="1.3" />
          <path d="M44.4 8.2 a7.7 7.7 0 0 1 9.6-1.9 M44 13.2 a7.7 7.7 0 0 0 12 .5" stroke={P.goldDark} strokeWidth="1.05" fill="none" opacity="0.7" strokeLinecap="round" />
          <circle cx="50" cy="10.5" r="1.8" fill="none" stroke={P.goldDark} strokeWidth="1" opacity="0.8" />
        </>
      );
    case "seal":
      return (
        <>
          {/* dragon in profile: eye, nostril, mouth, beard */}
          <circle cx="29" cy="26.5" r="2.1" fill={P.ink} />
          <circle cx="29.7" cy="25.7" r="0.75" fill={P.white} />
          <path d="M25 22.5 q4-2.2 8-.8" {...soft} />
          <circle cx="24" cy="30" r="1.3" fill={P.soft} />
          <path d="M22.8 33.5 C26 35.5 30.5 35.8 34 34.5" {...soft} />
          <path d="M28 36.5 c1.8 2.2 4.8 2.8 7.4 1.6" {...fine} />
          {/* smooth ridge scallops along the arched back */}
          <path d="M42 19.5 c2.6-1.8 6-1.6 8.4.6 M52.5 18.5 c2.8-1.2 6-.4 8 2 M61.5 23 c2.6-.4 5.2 1 6.4 3.4" {...soft} />
          {/* belly curve and claws on the platform */}
          <path d="M40 33.5 C48 27.5 58 27 64 32.5" {...fine} />
          <path d="M30.5 44.5 h6 M60.5 44.5 h6" {...soft} />
          {/* seal face: recessed panel, four characters in a grid */}
          <path d="M23.5 53 h53 M23.5 88.5 h53" {...soft} />
          <rect x="29" y="57" width="42" height="27" {...fine} />
          <path d="M50 57 v27 M29 70.5 h42" {...fine} />
          {glyph(39.5, 64, 11, "受")}
          {glyph(60.5, 64, 11, "命")}
          {glyph(39.5, 77.5, 11, "于")}
          {glyph(60.5, 77.5, 11, "天")}
        </>
      );
    case "shan-zi":
      return (
        <>
          {/* ridge lines following the peaks */}
          <path d="M29 41 L40 54.5 M52 20.5 L64.5 47.5 M73.5 30.5 C78.5 43 84 59 88 72.5" {...soft} />
          <path d="M40 54.5 C38 64 36.5 74 36 84 M64.5 47.5 C65.5 59 66 71 66.5 84" {...fine} />
          {/* pines */}
          <path d="M27 80 C26.2 71 25 64.5 23 58.5" {...s} strokeWidth="1.65" />
          <path d="M14.5 56.5 q8-5.2 16 0 M17.5 51 q6.6-4.4 13.2 0 M20.2 45.8 q5-3.6 10 0" {...soft} />
          <path d="M79 80 C78.6 73 77.8 67.8 76.3 63" {...s} strokeWidth="1.55" />
          <path d="M69.8 61.2 q6.6-4.2 13.2 0 M72.4 56.2 q5.4-3.6 10.8 0" {...soft} />
          {/* pavilion and waterfall, kept apart */}
          <path d="M58 52 l6.4-4.4 6.4 4.4 M60.6 52 v6.4 M68.2 52 v6.4 M58.8 58.4 h11.2" {...soft} />
          <path d="M45.5 62 c-1.2 7 1.2 13.5 0 22 M49.5 61 c-1.2 7 1.2 14.5 0 23" stroke={P.pale} strokeWidth="1.5" fill="none" strokeLinecap="round" />
          <path d="M20 34 c3.4-3 9.2-2.8 11.6.4" {...fine} />
        </>
      );
    case "mu-dan":
      return (
        <>
          {/* one inner arc per petal, following its own curve */}
          <path d="M50 24 C56 32 57 43 53.5 52 M44.5 26 C41 35 41.5 45 45 52" {...soft} />
          <path d="M35 30 C30.5 39 31 49 36.5 55 M65 30 C69.5 39 69 49 63.5 55" {...soft} />
          <path d="M31 65 C37 62.5 43.5 65 46.5 70 M69 65 C63 62.5 56.5 65 53.5 70" {...soft} />
          <path d="M42 72 C46 68.5 54 68.5 58 72" {...soft} />
          {/* golden stamens around the heart */}
          {Array.from({ length: 9 }, (_, i) => {
            const a = Math.PI * (0.08 + (i / 8) * 0.84);
            return (
              <circle
                key={i}
                cx={50 + Math.cos(a) * 7.5}
                cy={63 - Math.sin(a) * 5.5}
                r="1.5"
                fill={P.gold}
                stroke={P.goldDark}
                strokeWidth="0.55"
              />
            );
          })}
          <circle cx="50" cy="62.5" r="2.6" fill={P.gold} stroke={P.goldDark} strokeWidth="0.7" />
        </>
      );
    case "mei-hua":
      return (
        <>
          {/* inner ring on each petal, stamens in the middle */}
          <circle cx="50" cy="28" r="8.6" {...fine} />
          <circle cx="71" cy="44" r="8.6" {...fine} />
          <circle cx="63" cy="69" r="8.6" {...fine} />
          <circle cx="37" cy="69" r="8.6" {...fine} />
          <circle cx="29" cy="44" r="8.6" {...fine} />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <g key={i}>
                <path
                  d={`M50 52 L${(50 + Math.cos(a) * 6.4).toFixed(1)} ${(52 + Math.sin(a) * 6.4).toFixed(1)}`}
                  {...fine}
                />
                <circle cx={50 + Math.cos(a) * 7.4} cy={52 + Math.sin(a) * 7.4} r="1.45" fill={P.gold} />
              </g>
            );
          })}
          <circle cx="50" cy="52" r="2.4" fill={P.gold} stroke={P.goldDark} strokeWidth="0.65" />
        </>
      );
    case "pu-tao":
      return (
        <>
          <path d="M45 24 C37 19 27 17 19 18.5 M55 24 C63 18.5 73 16.5 81 18" {...soft} />
          {/* a soft crescent on each grape, all facing the same way */}
          {[[35, 41], [50, 39], [65, 41], [37, 57], [50, 58], [63, 57], [43, 73], [57, 73], [50, 86]].map(
            ([cx = 0, cy = 0], i) => (
              <path
                key={i}
                d={`M${cx - 5.5} ${cy - 3.5} a6.8 6.8 0 0 1 5.5-3.6`}
                {...fine}
              />
            ),
          )}
        </>
      );
    case "shi-zi":
      return (
        <>
          {/* calyx lobes radiating from the stem */}
          <path d="M50 31 L39 27 M50 31 L46 24.5 M50 31 L55 24 M50 31 L64 27.5" {...soft} />
          <path d="M36 36.5 C42 34.5 58 34.5 64 36.5" {...fine} />
          {/* gentle fruit curves, stopping clear of the calyx */}
          <path d="M30 48 C27 62 31 76 40 84 M70 48 C73 62 69 76 60 84" {...fine} />
          {glyph(50, 66, 13, "柿")}
        </>
      );
    case "yu-tu":
      return (
        <>
          {/* gold crescent moon the rabbit is watching */}
          <path
            d="M22 12 a10.5 10.5 0 1 0 7.5 17.5 a13 13 0 0 1-7.5-17.5 Z"
            fill={P.gold}
            stroke={P.goldDark}
            strokeWidth="0.8"
          />
          <path d="M50 14 C51 20 53.5 25.5 57 29.5 M61 15 C60 22 57 28.5 52.5 32.5" {...soft} />
          <circle cx="37" cy="42" r="2.4" fill={P.ink} />
          <circle cx="37.9" cy="41.1" r="0.85" fill={P.white} />
          <path d="M27.5 47.5 q2.2 1.4 4.4.4 M29.5 50.5 q2 1.8 4.4 1.2" {...soft} />
          <ellipse cx="33" cy="49" rx="3.4" ry="2.2" fill={P.blush} />
          {/* front leg and hind foot, lines inside the body only */}
          <path d="M38 64 C37 74 37.5 84 39.5 92 M44.5 66 C44 75 44.5 84 46 91" {...soft} />
          <path d="M56 88.5 C64 85.5 75 85.5 81 88" {...soft} />
          <path d="M70 90.5 v2.6 M76 90 v2.8" {...fine} />
        </>
      );
    case "xiong-mao":
      return (
        <>
          <circle cx="27" cy="27" r="5.4" fill={P.soft} />
          <circle cx="73" cy="27" r="5.4" fill={P.soft} />
          {/* eye patches slanting like a real panda's */}
          <path d="M34.5 35 C40.5 33.5 44.5 38.5 43.5 45 C42.5 51 36.5 53 32.5 49 C28.5 45 29.5 37 34.5 35 Z" fill={P.ink} />
          <path d="M65.5 35 C59.5 33.5 55.5 38.5 56.5 45 C57.5 51 63.5 53 67.5 49 C71.5 45 70.5 37 65.5 35 Z" fill={P.ink} />
          <circle cx="37.5" cy="43" r="2.5" fill={P.white} />
          <circle cx="62.5" cy="43" r="2.5" fill={P.white} />
          <circle cx="37.5" cy="43.4" r="1.35" fill={P.ink} />
          <circle cx="62.5" cy="43.4" r="1.35" fill={P.ink} />
          <ellipse cx="50" cy="52.5" rx="4.4" ry="3" fill={P.ink} />
          <path d="M50 55.5 v2.4 M50 57.9 c-1.8 2.4-5.4 2.6-7.4.8 M50 57.9 c1.8 2.4 5.4 2.6 7.4.8" {...s} />
          <ellipse cx="33" cy="54" rx="4" ry="2.5" fill={P.blush} />
          <ellipse cx="67" cy="54" rx="4" ry="2.5" fill={P.blush} />
          {/* bamboo joints and leaf veins */}
          <path d="M46.8 71.5 h6.4 M46.8 80.5 h6.4" {...soft} />
          <path d="M45 65.5 C39 62.5 32.5 61.5 28 62.5 M55 65.5 C61 62.5 67.5 61.5 72 62.5" {...fine} />
          {/* paws gripping the stalk */}
          <path d="M42 74 c2.4-1.8 5.4-1.6 7.4.4 M50.6 74.4 c2-2 5-2.2 7.4-.4" {...soft} />
          <path d="M30 88.5 h9 M61 88.5 h9" {...soft} />
        </>
      );
    case "da-xiang":
      return (
        <>
          {/* big ear with one inner curve */}
          <path d="M39 28 C48.5 26 55.5 34.5 54.5 46.5 C53.5 57.5 45.5 63.5 37.5 60.5 C31.5 50 32.5 36 39 28 Z" {...soft} />
          <path d="M42 34 C47.5 34.5 50.5 40 49.5 47.5 C48.5 53.5 44.5 57 40.5 55.5" {...fine} />
          <circle cx="29.5" cy="38" r="2.3" fill={P.ink} />
          <circle cx="30.3" cy="37.1" r="0.8" fill={P.white} />
          <path d="M24.5 33.5 q4-2.2 8-.8" {...fine} />
          {/* tusk and trunk rings */}
          <path d="M27 53 C21 57 16.5 62 15.5 67.5 C20.5 66.5 25.5 62 28.5 57 Z" fill={P.pale} stroke={P.soft} strokeWidth="0.8" />
          <path d="M17.5 56.5 q4.5 2.4 9 1 M16.8 66 q4.6 2.6 9.4 1.2" {...fine} />
          {/* saddle blanket on the back */}
          <path d="M56 23.5 L74 27 L73 43 C66.5 46 58.5 45 54.5 41 Z" {...soft} />
          <path d="M58.5 27.5 L71 30.5 L70.2 40.5" {...fine} />
          <circle cx="63.5" cy="34.5" r="3.2" {...soft} />
          {/* leg separations and toenails */}
          <path d="M39 68 L38.5 84 M64 68 L64.5 84" {...soft} />
          <path d="M24 84.5 a3 2.4 0 0 1 5.4 0 M68 84.5 a3 2.4 0 0 1 5.4 0" {...fine} />
        </>
      );
    case "yu-yu":
      return (
        <>
          <circle cx="27" cy="46" r="2.7" fill={P.ink} />
          <circle cx="28" cy="45" r="0.95" fill={P.white} />
          <path d="M15.5 54 q3.4 1.8 6.8.6" {...soft} />
          {/* gill curve, then scale arcs in neat rows behind it */}
          <path d="M37 35 C32 45.5 32 58.5 37.5 68.5" {...s} />
          <path d="M46 42 a5 5 0 0 1 0 10 M58 40 a5 5 0 0 1 0 10 M52 54 a5 5 0 0 1 0 10 M64 52 a5 5 0 0 1 0 10 M46 63 a5 5 0 0 1 0 10" {...fine} />
          {/* pectoral fin */}
          <path d="M40 62 C46 60 51 63 52.5 68.5 C47 71.5 41.5 69.5 40 62 Z" {...soft} />
          <path d="M81 50 L88 42 M80.5 57 L87.5 66" {...fine} />
          <path d="M43 27.5 C49 22.5 57 20 63 21.5" {...fine} />
        </>
      );
    case "hu-die":
      return (
        <>
          <circle cx="46.8" cy="28.5" r="1.7" fill={P.ink} />
          <circle cx="53.2" cy="28.5" r="1.7" fill={P.ink} />
          {/* wing veins following each wing's sweep */}
          <path d="M46 42 C36 31 24 25 15.5 27.5 M45.5 47.5 C35 42.5 24 41.5 16.5 44" {...soft} />
          <path d="M54 42 C64 31 76 25 84.5 27.5 M54.5 47.5 C65 42.5 76 41.5 83.5 44" {...soft} />
          <path d="M46.5 60 C38 57.5 30 60 27.5 67 M53.5 60 C62 57.5 70 60 72.5 67" {...soft} />
          {/* spots, one pair per wing */}
          <circle cx="27" cy="35" r="4" fill={P.soft} />
          <circle cx="73" cy="35" r="4" fill={P.soft} />
          <circle cx="27" cy="35" r="1.7" fill={P.gold} />
          <circle cx="73" cy="35" r="1.7" fill={P.gold} />
          <circle cx="36" cy="71" r="3.2" fill={P.soft} />
          <circle cx="64" cy="71" r="3.2" fill={P.soft} />
          {/* body segments */}
          <path d="M44.5 48 h11 M44 58 h12 M44.5 68 h11 M46 77.5 h8" stroke={P.fine} strokeWidth="1" strokeLinecap="round" />
        </>
      );
    case "yuan-bao":
      return (
        <>
          <ellipse cx="50" cy="46" rx="13.5" ry="7.5" {...soft} />
          <ellipse cx="50" cy="46" rx="6.5" ry="3.6" {...fine} />
          {/* base curve echoing the boat's sweep */}
          <path d="M21 60 C33 70.5 67 70.5 79 60" {...soft} />
          {glyph(50, 79, 12.5, "宝")}
        </>
      );
    case "yu-bi":
      return (
        <>
          <circle cx="50" cy="56" r="34.5" {...fine} />
          <circle cx="50" cy="56" r="18.5" {...fine} />
          {/* grain pattern: one even ring of carved dots */}
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            return (
              <circle
                key={i}
                cx={50 + Math.cos(a) * 26.5}
                cy={56 + Math.sin(a) * 26.5}
                r="1.7"
                fill={P.soft}
              />
            );
          })}
        </>
      );
    case "yu-suo":
      return (
        <>
          <path d="M33 38 C33 29.5 40.5 24.5 50 24.5 C59.5 24.5 67 29.5 67 38" {...soft} />
          <circle cx="50" cy="31.5" r="3" {...soft} />
          {/* inner border following the lock plate */}
          <path
            d="M23.5 48.5 C34 43.5 66 43.5 76.5 48.5 C79.5 60 77.5 72.5 71.5 80.5 C64.5 86.5 35.5 86.5 28.5 80.5 C22.5 72.5 20.5 60 23.5 48.5 Z"
            {...soft}
          />
          {glyph(41, 59, 12.5, "长")}
          {glyph(59, 59, 12.5, "命")}
          {glyph(41, 75, 12.5, "富")}
          {glyph(59, 75, 12.5, "贵")}
        </>
      );
    case "yu-shan":
      return (
        <>
          {/* ribs radiating from the pivot, evenly spaced */}
          <path d="M50 86 L16.5 33 M50 86 L28 21.5 M50 86 L39.5 16 M50 86 L50 14.5 M50 86 L60.5 16 M50 86 L72 21.5 M50 86 L83.5 33" {...soft} />
          {/* painted band following the fan's arc */}
          <path d="M19.5 38.5 C29 20.5 71 20.5 80.5 38.5" {...fine} />
          {/* plum blossoms scattered along the band */}
          {[[33, 29], [50, 24.5], [67, 29], [41.5, 38], [58.5, 38]].map(([cx = 0, cy = 0], i) => (
            <g key={i}>
              <circle cx={cx} cy={cy - 2.6} r="2.2" fill={P.blush} />
              <circle cx={cx - 2.5} cy={cy + 0.8} r="2.2" fill={P.blush} />
              <circle cx={cx + 2.5} cy={cy + 0.8} r="2.2" fill={P.blush} />
              <circle cx={cx} cy={cy + 0.4} r="1.2" fill={P.gold} />
            </g>
          ))}
          <path d="M28 52 C40 44 60 44 72 52" {...fine} />
        </>
      );
    case "xiang-lu":
      return (
        <>
          <circle cx="50" cy="16.5" r="3" {...soft} />
          <path d="M31 32.5 C38 24.5 62 24.5 69 32.5" {...soft} />
          <path d="M22.5 42.5 h55" {...soft} />
          {/* cloud scrolls either side of the centre medallion */}
          <path d="M30 54 c3-2.8 7.6-2.2 9.4 1 c1.5 2.6-.4 5.6-3.2 5.6 c-2.4 0-3.8-2-3-4" {...soft} />
          <path d="M70 54 c-3-2.8-7.6-2.2-9.4 1 c-1.5 2.6.4 5.6 3.2 5.6 c2.4 0 3.8-2 3-4" {...soft} />
          <circle cx="50" cy="56" r="8.5" {...soft} />
          {glyph(50, 56.5, 10.5, "鼎")}
          <path d="M31.5 76 L30 84 M50 78 v7 M68.5 76 L70 84" {...fine} />
        </>
      );
    default:
      return (
        <>
          <path d="M24 66 C34 78 52 84 68 80" {...fine} />
          <path d="M30 30 C40 20 56 16 68 21" {...fine} />
        </>
      );
  }
}

/** Details that sit outside the jade itself (gold coin, side diamonds,
 *  wooden base grain, collector's seal) — drawn unclipped, above the
 *  piece. */
function shapeAccentElements(shapeKey: string | null, gold: string = GOLD): React.ReactNode {
  switch (shapeKey) {
    case "pixiu":
      return (
        <>
          <circle cx="24" cy="92" r="5.2" fill={gold} stroke={GOLD_DARK} strokeWidth="1.25" />
          <rect x="22" y="90" width="4" height="4" fill="none" stroke={GOLD_DARK} strokeWidth="1.15" />
        </>
      );
    case "wu-shi-pai":
      return (
        <>
          <rect x="58.5" y="77.5" width="7" height="7" rx="1" fill="#b03a2e" opacity="0.92" />
          <text
            x="62"
            y="81.2"
            fontSize="5"
            fontFamily={SERIF}
            fontWeight="700"
            fill="#fdf6ec"
            textAnchor="middle"
            dominantBaseline="central"
          >
            无
          </text>
        </>
      );
    case "ring-face":
      return (
        <>
          <circle cx="25.8" cy="55" r="2.7" fill="#ffffff" opacity="0.95" />
          <circle cx="74.2" cy="55" r="2.7" fill="#ffffff" opacity="0.95" />
          <path d="M23.6 53.2 l4.4 3.6 M27.9 53.2 l-4.2 3.6 M72 53.2 l4.4 3.6 M76.3 53.2 l-4.2 3.6" stroke="rgba(160,180,200,.75)" strokeWidth="0.8" strokeLinecap="round" />
          <path d="M36 85.5 a22 22 0 0 0 28 0" stroke={GOLD_DARK} strokeWidth="1.3" fill="none" opacity="0.5" strokeLinecap="round" />
        </>
      );
    case "shan-zi":
      return (
        <>
          <path d="M14 88.2 h71" stroke="rgba(255,220,180,.38)" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M20 91 h26 M56 91 h22" stroke="rgba(40,24,10,.4)" strokeWidth="1.1" strokeLinecap="round" />
        </>
      );
    default:
      return null;
  }
}

export interface Placement {
  placeX?: number | null;
  placeY?: number | null;
  placeScale?: number | null;
  placeRot?: number | null;
}

export const PieceArt = memo(function PieceArt({
  colorKey,
  textureKey,
  flawKey,
  shapeKey,
  seed,
  className,
  rich = false,
  wet = true,
  depth = 0.8,
  placeX,
  placeY,
  placeScale,
  placeRot,
}: {
  colorKey: string;
  textureKey: string;
  flawKey: string;
  shapeKey: string | null;
  seed: number;
  className?: string;
  /** larger texture bucket for hero displays */
  rich?: boolean;
  /** polished/wet look (saturated, translucent) vs dry放 (powdery) */
  wet?: boolean;
  /** how deep into the stone this piece was carved */
  depth?: number;
} & Placement) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const color = colorByKey(colorKey);
  const gradId = `g${uid}`;
  const goldId = `au${uid}`;
  const formId = `fm${uid}`;
  const domeId = `dm${uid}`;
  const shadowId = `sh${uid}`;
  const glowId = `gl${uid}`;
  const sheenId = `sn${uid}`;
  const clipId = `c${uid}`;
  // The stone's real interior as a rendered mineral texture. No gloss
  // highlight is painted over it — the player wants to see the jade
  // itself: colour, cotton, crack and all. Volume comes from tonal
  // modelling and contour shading, not from a white shine.
  const clarity = textureByKey(textureKey).clarity;
  const textureUrl = useAsyncTexture(
    rich,
    seed,
    () =>
      jadeTextureUrl(seed, colorKey, textureKey, flawKey, rich ? 448 : 192, {
        depth,
        wet,
      }),
    [rich, seed, colorKey, textureKey, flawKey, depth, wet],
  );

  // If the player placed the template somewhere on the slab, sample the
  // interior from exactly that spot: circled green stays green, a crack
  // inside the outline stays on the finished piece.
  const placed =
    shapeKey !== null && placeX != null && placeY != null && placeScale != null && placeScale > 0;
  const patternTransform = placed
    ? `translate(50 50) rotate(${-(placeRot ?? 0)}) scale(${1 / (placeScale as number)}) translate(${-(placeX as number)} ${-(placeY as number)})`
    : undefined;

  const gold = `url(#${goldId})`;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-hidden="true">
      <defs>
        <radialGradient id={gradId} cx="42%" cy="36%" r="88%">
          <stop offset="0%" stopColor={color.stops[0]} />
          <stop offset="58%" stopColor={color.stops[1]} />
          <stop offset="100%" stopColor={shade(color.stops[2], -0.04)} />
        </radialGradient>
        <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f6e3ae" />
          <stop offset="38%" stopColor="#ddb96f" />
          <stop offset="72%" stopColor="#b08a3e" />
          <stop offset="100%" stopColor="#e8cf96" />
        </linearGradient>
        {/* broad form light, tinted by the jade's own light colour —
            the player asked for no white highlight: it hid the
            interior. Volume comes from this tinted lift deepening
            to the rim, so colour/cotton/crack stay readable. */}
        <radialGradient id={formId} cx="38%" cy="29%" r="98%">
          <stop offset="0%" stopColor={color.stops[0]} stopOpacity="0.16" />
          <stop offset="46%" stopColor={color.stops[0]} stopOpacity="0" />
          <stop offset="82%" stopColor="rgba(8,34,24,.09)" />
          <stop offset="100%" stopColor="rgba(8,34,24,.25)" />
        </radialGradient>
        {/* cabochon dome for ring faces, beads and drops */}
        <radialGradient id={domeId} cx="37%" cy="30%" r="88%">
          <stop offset="0%" stopColor={color.stops[0]} stopOpacity="0.2" />
          <stop offset="52%" stopColor={color.stops[0]} stopOpacity="0" />
          <stop offset="100%" stopColor="rgba(8,34,24,.3)" />
        </radialGradient>
        <radialGradient id={shadowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(4,18,12,.26)" />
          <stop offset="68%" stopColor="rgba(4,18,12,.1)" />
          <stop offset="100%" stopColor="rgba(4,18,12,0)" />
        </radialGradient>
        <radialGradient id={glowId} cx="50%" cy="46%" r="55%">
          <stop offset="0%" stopColor={color.stops[0]} stopOpacity={0.1 + clarity * 0.3} />
          <stop offset="62%" stopColor={color.stops[1]} stopOpacity={0.05 + clarity * 0.14} />
          <stop offset="100%" stopColor={color.stops[1]} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={sheenId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="18%" stopColor={color.stops[0]} stopOpacity="0" />
          <stop offset="42%" stopColor={color.stops[0]} stopOpacity={wet ? 0.05 + clarity * 0.13 : 0.02} />
          <stop offset="66%" stopColor={color.stops[0]} stopOpacity="0" />
        </linearGradient>
        <clipPath id={clipId}>{clipElements(shapeKey)}</clipPath>
      </defs>
      {/* light the jade itself throws back — stronger the clearer
          the 种水， tinted by its own colour, behind the piece */}
      <ellipse cx="50" cy="52" rx="47" ry="44" fill={`url(#${glowId})`} />
      {/* soft ground shadow */}
      <ellipse cx="50" cy="96.5" rx="27" ry="3.8" fill={`url(#${shadowId})`} />
      {/* thickness: the carved body has a side wall, seen as a deep
          offset silhouette behind the face — one mass, no seams */}
      <g transform="translate(1.15 1.8)" opacity="0.6">
        {shapeElements(shapeKey, shade(color.stops[2], -0.2), true)}
      </g>
      {shapeElements(shapeKey, `url(#${gradId})`, false, gold)}
      <g clipPath={`url(#${clipId})`}>
        <g transform={patternTransform}>
          <image
            href={textureUrl ?? undefined}
            x="0"
            y="0"
            width="100"
            height="100"
            preserveAspectRatio="none"
          />
        </g>
        <rect x="0" y="0" width="100" height="100" fill={`url(#${formId})`} />
        {/* broad polished sheen, tinted by the jade — never a white
            gloss blob hiding the interior */}
        <rect x="0" y="0" width="100" height="100" fill={`url(#${sheenId})`} />
        {shapeShadeElements(shapeKey, `url(#${domeId})`)}
        {/* carved grooves: a whisper of pale relief under the dark
            line, offset by less than half a unit so the two passes
            read as one groove, never as crossed double lines */}
        <g transform="translate(0.32 0.42)" opacity="0.55">
          {shapeDetailElements(shapeKey, true, gold)}
        </g>
        {shapeDetailElements(shapeKey, false, gold)}
        {/* rounded polished rim: soft contour shading centred exactly
            on the silhouette and clipped inside it — no offset copies,
            so overlapping parts never draw crossed outlines */}
        <g fill="none" stroke="rgba(8,34,24,.07)" strokeWidth="6">
          {shapeElements(shapeKey, "none", true)}
        </g>
        <g fill="none" stroke="rgba(8,34,24,.13)" strokeWidth="2.2">
          {shapeElements(shapeKey, "none", true)}
        </g>
        {/* 起荧： clear material carries a tinted fluorescent rim
            just inside the polished edge */}
        {clarity > 0.52 && (
          <g
            fill="none"
            stroke={color.stops[0]}
            strokeWidth="1.7"
            opacity={0.1 + (clarity - 0.52) * 0.55}
          >
            {shapeElements(shapeKey, "none", true)}
          </g>
        )}
      </g>
      {shapeAccentElements(shapeKey, gold)}
    </svg>
  );
});

/** The cut slab （板料） the player grinds open and lays shape templates
 *  on: the stone's interior as one rendered mineral texture image.
 *  A plain <img> on purpose — while a template is dragged over it, the
 *  compositor never has to repaint the jade, so dragging stays at
 *  finger speed. No wet sheen or gloss over the surface either: the
 *  colour, cotton and crack are exactly what the player sees. */
export const SlabArt = memo(function SlabArt({
  colorKey,
  textureKey,
  flawKey,
  seed,
  className,
  wet = false,
  depth = 0.35,
  style,
}: {
  colorKey: string;
  textureKey: string;
  flawKey: string;
  seed: number;
  className?: string;
  /** wet while grinding / 喷水看色： saturated and darker */
  wet?: boolean;
  depth?: number;
  style?: React.CSSProperties;
}) {
  const textureUrl = jadeTextureUrl(seed, colorKey, textureKey, flawKey, 448, {
    depth,
    wet,
  });
  return (
    <img
      src={textureUrl}
      alt=""
      draggable={false}
      className={className}
      style={{
        objectFit: "cover",
        userSelect: "none",
        WebkitUserSelect: "none",
        ...style,
      }}
    />
  );
});

/** Translucent shape silhouette used as the draggable template.
 *  Memoised: while dragging, only the overlay's transform changes,
 *  so the silhouette itself must never re-render. */
export const ShapeSilhouette = memo(function ShapeSilhouette({
  shapeKey,
  fill,
  className,
}: {
  shapeKey: string;
  fill: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-hidden="true">
      {shapeElements(shapeKey, fill)}
      {/* faint carved lines so the template previews the finished piece.
          No outline stroke: stroking every overlapping part of a
          multi-piece silhouette draws crossed seams across the piece. */}
      <g opacity="0.4">{shapeDetailElements(shapeKey)}</g>
    </svg>
  );
});

/** Rough stone: silhouette, skin type and size vary with the seed, field
 *  and grams, so every stone on the stall looks like a real, different
 *  piece of rough — sandy or waxy skin, mottling, facets, pits, a 莽带
 *  band, subtle 松花 flecks, 癣 patches and hairline skin cracks.
 *  Only the skin is visible; the inside stays unknown until ground. */
export interface SkinSignsArt {
  mangDai: number;
  songHua: number;
  xian: number;
  piLie: number;
  sand: number;
  skinTight: number;
  mist?: number;
  mistKind?: number;
}

/** Irregular crust blob path around a centre —癣 and mist patches
 *  with torn edges instead of clean ellipses. */
function crustBlob(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotDeg: number,
  rand: () => number,
): string {
  const rot = (rotDeg * Math.PI) / 180;
  const n = 9;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = 0.68 + rand() * 0.5;
    const lx = Math.cos(a) * rx * rr;
    const ly = Math.sin(a) * ry * rr;
    pts.push({
      x: cx + lx * Math.cos(rot) - ly * Math.sin(rot),
      y: cy + lx * Math.sin(rot) + ly * Math.cos(rot),
    });
  }
  let d = "";
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const next = pts[(i + 1) % n]!;
    const mx = (p.x + next.x) / 2;
    const my = (p.y + next.y) / 2;
    d +=
      i === 0
        ? `M${mx.toFixed(1)} ${my.toFixed(1)} `
        : `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)} `;
  }
  return d + "Z";
}

export const StoneArt = memo(function StoneArt({
  field,
  seed,
  grams,
  cracking,
  rich = false,
  className,
  skinSigns,
  face = 0,
  wet = false,
}: {
  field: StoneField;
  seed: number;
  grams?: number;
  cracking?: boolean;
  rich?: boolean;
  className?: string;
  /** when present, the skin is drawn to match the appraisal signs:
   *  莽带/松花/癣/皮裂/沙粒 strength 0..3, so what the player sees
   *  is what 看皮壳 talks about */
  skinSigns?: SkinSignsArt;
  /** which face of the stone is turned toward the player */
  face?: StoneFace;
  /** 喷水： skin darkens, colours saturate, 莽带/松花 read greener —
   *  exactly why dealers wet a stone before judging it */
  wet?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rand = mulberry32(seed * 2654435761 % 2147483647);
  const signRand = mulberry32((seed ^ 0x51ab3) >>> 0);
  const signs = skinSigns ?? {
    mangDai: 1 + Math.floor(signRand() * 2),
    songHua: 1 + Math.floor(signRand() * 2),
    xian: Math.floor(signRand() * 2),
    piLie: Math.floor(signRand() * 2),
    sand: 1 + Math.floor(signRand() * 2),
    skinTight: 1 + Math.floor(signRand() * 2),
    mist: 1,
    mistKind: field.skinType === "rust" ? 1 : 0,
  };
  // The skin itself is a pixel-rendered mineral texture (height-field
  // relief, sand grain, band ridge, crack depth — see skinTexture),
  // cached per stone/face/wet. This SVG only carries the silhouette,
  // ground shadow and rim shading, so flipping and zooming move a
  // plain image and never repaint the stone.
  /* Rich stones (hero, bench, auction) render synchronously — one
     texture, ~150ms once, then cached. List thumbnails generate in
     idle time, staggered, so a 32-stone strip never blocks a tap:
     the silhouette shows skin tones first, texture fades in. */
  const signsKey = `${signs.mangDai},${signs.songHua},${signs.xian},${signs.piLie},${signs.sand},${signs.skinTight},${signs.mist},${signs.mistKind}`;
  const textureUrl = useAsyncTexture(
    rich,
    seed,
    () => skinTextureUrl(seed, field, signs, face, wet, rich ? 384 : 128),
    [rich, seed, field.key, signsKey, face, wet],
  );

  /* silhouette: one irregular mass with facets, a notch or two, and
     a slightly flattened underside where it sits. The same base
     points serve every face, so it stays recognisably one stone. */
  const stretchX = 0.82 + rand() * 0.36;
  const stretchY = 0.84 + rand() * 0.3;
  const sizeScale = grams
    ? Math.max(0.52, Math.min(1, 0.45 + Math.log10(Math.max(15, grams)) / 3.4))
    : 0.95;
  const pointCount = 18;
  const notchAt = Math.floor(rand() * pointCount);
  const basePoints = Array.from({ length: pointCount }, (_, i) => {
    const angle = (i / pointCount) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    let r = (34 + rand() * 12) * sizeScale;
    if (i === notchAt) r *= 0.8;
    if (rand() > 0.86) r *= 0.93; // worn flat
    let x = 50 + Math.cos(angle) * r * stretchX;
    let y = 50 + Math.sin(angle) * r * stretchY;
    if (y > 83) y = 83 + (y - 83) * 0.42; // sits on the table
    x = Math.max(3, Math.min(97, x));
    y = Math.max(3, Math.min(95, y));
    return { x, y };
  });
  const silPoint = (p: { x: number; y: number }) => {
    if (face === 2) return { x: 100 - p.x, y: p.y };
    if (face === 1 || face === 3)
      return { x: 50 + (p.x - 50) * 0.8, y: p.y };
    return p;
  };
  const points = basePoints.map(silPoint);
  const facetChance =
    field.skinType === "black-wax" || field.skinType === "cement" ? 0.42 : 0.24;
  let blob = "";
  for (let i = 0; i < points.length; i++) {
    const p = points[i]!;
    const next = points[(i + 1) % points.length]!;
    const m = { x: (p.x + next.x) / 2, y: (p.y + next.y) / 2 };
    if (i === 0) blob += `M${m.x.toFixed(1)} ${m.y.toFixed(1)} `;
    else if (rand() > 1 - facetChance)
      blob += `L${m.x.toFixed(1)} ${m.y.toFixed(1)} `;
    else
      blob += `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${m.x.toFixed(1)} ${m.y.toFixed(1)} `;
  }
  blob += "Z";

  const clipId = `sc${uid}`;
  return (
    <svg
      viewBox="0 0 100 100"
      className={`${className ?? ""} ${cracking ? "stone-shake" : ""}`}
      role="img"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={blob} />
        </clipPath>
      </defs>
      {/* ground shadow: wide soft pool + dark contact patch */}
      <ellipse cx="52" cy="94" rx={36 * sizeScale} ry="5.5" fill="#000000" opacity="0.22" />
      <ellipse cx="50" cy="92.5" rx={24 * sizeScale} ry="3.6" fill="#000000" opacity="0.34" />
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="100" height="100" fill={field.skin[1]} />
        {textureUrl && (
          <image
            href={textureUrl ?? undefined}
            x="0"
            y="0"
            width="100"
            height="100"
            preserveAspectRatio="none"
          />
        )}
        {/* rim falloff centred on the silhouette — edge thickness */}
        <path d={blob} fill="none" stroke="rgba(10,6,2,.18)" strokeWidth="7" />
        <path d={blob} fill="none" stroke="rgba(10,6,2,.24)" strokeWidth="2.4" />
        {cracking && (
          <g stroke="#14100a" strokeWidth="2.4" fill="none" strokeLinecap="round" className="crack-lines">
            <path d="M50 8 46 30 58 46 44 64 52 92" />
            <path d="M46 30 28 40M58 46l20 6M44 64 24 72" strokeWidth="1.8" />
          </g>
        )}
      </g>
      <path d={blob} fill="none" stroke="rgba(12,8,4,.45)" strokeWidth="1.1" />
    </svg>
  );
});

/** A rough stone cut open: skin rim still on the outside, the jade
 *  inside exposed across the cut face. This is what the album shows —
 *  the original stone, not a carved shape. */
const CUT_SKIN_TONES: [string, string][] = [
  ["#c8a878", "#8a6b42"], // 黄沙皮
  ["#e8dcc4", "#b3a284"], // 白盐沙
  ["#6e5f4c", "#3a3228"], // 黑乌沙
  ["#a8a294", "#6e6a5e"], // 水泥皮
  ["#c49a68", "#7d5230"], // 红雾皮
];

export const CutStoneArt = memo(function CutStoneArt({
  colorKey,
  textureKey,
  flawKey,
  seed,
  className,
  textureSize = 256,
  wet = false,
  depth = 0.5,
}: {
  colorKey: string;
  textureKey: string;
  flawKey: string;
  seed: number;
  className?: string;
  /** album tiles pass a smaller bucket so 90+ stones stay smooth */
  textureSize?: number;
  wet?: boolean;
  depth?: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const color = colorByKey(colorKey);
  const clarity = textureByKey(textureKey).clarity;
  const textureUrl = useAsyncTexture(
    textureSize >= 384,
    seed,
    () =>
      jadeTextureUrl(seed, colorKey, textureKey, flawKey, textureSize, {
        depth,
        wet,
      }),
    [seed, colorKey, textureKey, flawKey, textureSize, depth, wet],
  );
  const rand = mulberry32((seed * 2654435761) % 2147483647);
  const skin = CUT_SKIN_TONES[Math.abs(seed) % CUT_SKIN_TONES.length] ?? CUT_SKIN_TONES[0]!;

  const stretchX = 0.86 + rand() * 0.28;
  const stretchY = 0.86 + rand() * 0.28;
  const pointCount = 14;
  const outer = Array.from({ length: pointCount }, (_, i) => {
    const angle = (i / pointCount) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    const r = 37 + rand() * 10;
    return {
      x: 50 + Math.cos(angle) * r * stretchX,
      y: 50 + Math.sin(angle) * r * stretchY,
    };
  });
  // the cut face: same outline pulled in unevenly — skin thickness
  // varies around the stone, thin where it wore, thick in the hollows
  const rimPhase = rand() * Math.PI * 2;
  const inner = outer.map((p, i) => {
    const k =
      0.83 +
      Math.sin(rimPhase + (i / outer.length) * Math.PI * 3) * 0.035 +
      (rand() - 0.5) * 0.03;
    return { x: 50 + (p.x - 50) * k, y: 50 + (p.y - 50) * k };
  });
  // detail views get the real pixel skin around the cut; album tiles
  // keep the light SVG rim so ninety stones stay smooth
  const skinTexture =
    textureSize >= 384
      ? skinTextureUrl(
          seed,
          FIELDS[Math.abs(seed) % FIELDS.length]!,
          { mangDai: 1, songHua: 1, xian: 1, piLie: 1, sand: 2, skinTight: 2, mist: 2, mistKind: Math.abs(seed >> 3) % 4 },
          0,
          wet,
          384,
        )
      : null;
  const blobPath = (pts: { x: number; y: number }[]) => {
    let d = "";
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      const next = pts[(i + 1) % pts.length]!;
      const mx = (p.x + next.x) / 2;
      const my = (p.y + next.y) / 2;
      d +=
        i === 0
          ? `M${mx.toFixed(1)} ${my.toFixed(1)} `
          : `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)} `;
    }
    return d + "Z";
  };
  const outerD = blobPath(outer);
  const innerD = blobPath(inner);

  // sand grain on the skin rim (the middle gets covered by the cut face)
  const grains = Array.from({ length: 150 }, () => ({
    cx: 4 + rand() * 92,
    cy: 4 + rand() * 92,
    r: 0.4 + rand() * 1.2,
    light: rand() > 0.48,
    o: 0.1 + rand() * 0.26,
  }));
  // a few scraps of skin still clinging to the edge of the cut face
  const scraps = Array.from({ length: 3 }, () => {
    const p = inner[Math.floor(rand() * inner.length)] ?? { x: 50, y: 16 };
    return {
      cx: p.x + (rand() - 0.5) * 5,
      cy: p.y + (rand() - 0.5) * 5,
      rx: 3.5 + rand() * 4,
      ry: 2.4 + rand() * 3,
      rot: rand() * 180,
    };
  });

  // rim mottling + pits, and the mist layer between skin and flesh
  const rimMottles = Array.from({ length: 22 }, () => ({
    cx: 4 + rand() * 92,
    cy: 4 + rand() * 92,
    rx: 3 + rand() * 8,
    ry: 2.2 + rand() * 5,
    rot: rand() * 180,
    light: rand() > 0.5,
    o: 0.1 + rand() * 0.2,
  }));
  const rimPits = Array.from({ length: 26 }, () => ({
    cx: 6 + rand() * 88,
    cy: 6 + rand() * 88,
    rx: 0.6 + rand() * 1.6,
    ry: 0.45 + rand() * 1,
    rot: rand() * 180,
    o: 0.1 + rand() * 0.18,
  }));
  const mistTone = ["#f0e8d4", "#c07a4a", "#d9b26a", "#4a4034"][Math.abs(seed >> 3) % 4]!;
  const skinGradId = `cs${uid}`;
  const domeGradId = `cd${uid}`;
  const outerClipId = `co${uid}`;
  const innerClipId = `ci${uid}`;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-hidden="true">
      <defs>
        <radialGradient id={skinGradId} cx="36%" cy="28%" r="92%">
          <stop offset="0%" stopColor={shade(skin[0], 0.06)} />
          <stop offset="58%" stopColor={skin[0]} />
          <stop offset="100%" stopColor={shade(skin[1], -0.05)} />
        </radialGradient>
        <radialGradient id={domeGradId} cx="42%" cy="36%" r="78%">
          <stop offset="0%" stopColor={color.stops[0]} stopOpacity={0.05 + clarity * 0.1} />
          <stop offset="58%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#06150e" stopOpacity="0.34" />
        </radialGradient>
        <clipPath id={outerClipId}>
          <path d={outerD} />
        </clipPath>
        <clipPath id={innerClipId}>
          <path d={innerD} />
        </clipPath>
      </defs>
      <ellipse cx="52" cy="94" rx="34" ry="5" fill="#000000" opacity="0.2" />
      <ellipse cx="50" cy="92.5" rx="23" ry="3.4" fill="#000000" opacity="0.32" />
      {/* rough skin rim, still crusty around the cut */}
      <path d={outerD} fill={`url(#${skinGradId})`} />
      {skinTexture && (
        <g clipPath={`url(#${outerClipId})`}>
          <image href={skinTexture} x="0" y="0" width="100" height="100" preserveAspectRatio="none" />
        </g>
      )}
      <g clipPath={`url(#${outerClipId})`}>
        {rimMottles.map((m, i) => (
          <ellipse key={`rm${i}`} cx={m.cx} cy={m.cy} rx={m.rx} ry={m.ry}
            fill={m.light ? skin[0] : skin[1]} opacity={m.o}
            transform={`rotate(${m.rot} ${m.cx} ${m.cy})`} />
        ))}
        {grains.map((g, i) => (
          <circle
            key={`gr${i}`}
            cx={g.cx}
            cy={g.cy}
            r={g.r}
            fill={g.light ? "#f2e6cc" : "#3c2f1e"}
            opacity={g.o}
          />
        ))}
        {rimPits.map((m, i) => (
          <g key={`rp${i}`} transform={`rotate(${m.rot} ${m.cx} ${m.cy})`}>
            <ellipse cx={m.cx} cy={m.cy} rx={m.rx} ry={m.ry} fill="#171208" opacity={m.o} />
            <ellipse cx={m.cx - m.rx * 0.3} cy={m.cy - m.ry * 0.7}
              rx={m.rx * 0.7} ry={m.ry * 0.45} fill="#f5e8c8" opacity={m.o * 0.5} />
          </g>
        ))}
        <path d={outerD} fill="none" stroke="rgba(10,6,2,.2)" strokeWidth="6" />
      </g>
      {/* 雾层 ring: the mist layer the cut passed through, between
          skin and flesh — its colour is itself a clue */}
      <path d={innerD} fill="none" stroke={mistTone} strokeWidth="4.6" opacity="0.5" />
      <path d={innerD} fill="none" stroke={mistTone} strokeWidth="1.8" opacity="0.65" />
      {/* the cut face: jade as it was inside the stone */}
      <g clipPath={`url(#${innerClipId})`}>
        <image
          href={textureUrl ?? undefined}
          x="9"
          y="9"
          width="82"
          height="82"
          preserveAspectRatio="none"
        />
        {/* slight dome: the cut face is never perfectly flat, and
            clear flesh transmits colour at the thin edge */}
        <rect x="0" y="0" width="100" height="100" fill={`url(#${domeGradId})`} />
        {wet && (
          <polygon points="20,100 54,0 76,0 42,100" fill={color.stops[0]} opacity="0.08" />
        )}
        {scraps.map((s, i) => (
          <path
            key={`sc${i}`}
            d={crustBlob(s.cx, s.cy, s.rx, s.ry, s.rot, mulberry32((seed ^ (i * 7919)) >>> 0))}
            fill={skin[1]}
            opacity="0.92"
          />
        ))}
        <path d={innerD} fill="none" stroke="rgba(6,21,14,.28)" strokeWidth="3.4" />
        {clarity > 0.52 && (
          <path d={innerD} fill="none" stroke={color.stops[0]} strokeWidth="1.5"
            opacity={0.12 + (clarity - 0.52) * 0.5} />
        )}
      </g>
      <path d={innerD} fill="none" stroke="rgba(30,22,12,.45)" strokeWidth="1.3" />
      <path d={outerD} fill="none" stroke="rgba(12,8,4,.45)" strokeWidth="1.1" />
    </svg>
  );
});
