import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Landmark,
  Lightbulb,
  Magnet,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import type { ApiResponse } from "./api";
import type { api } from "./api";
import { PieceArt } from "./JadeArt";
import {
  OFFLINE_GRACE_MINUTES,
  coinRatePerMinute,
  donorTipMultiplier,
  colorByKey,
  museumLevelInfo,
  offlineCoinCap,
  textureByKey,
} from "./game/catalog";

export type Piece = ApiResponse<typeof api, "getState">["pieces"][number];

export interface CollectFx {
  pieceId: number | null;
  amount: number;
  key: number;
}

interface MuseumProps {
  museumPieces: Piece[];
  museumValue: number;
  dataUpdatedAt: number;
  fmt: (n: number) => string;
  pieceName: (p: Piece) => string;
  onSelect: (p: Piece) => void;
  onPlace: (slot: number) => void;
  onCollect: (pieceId: number) => void;
  onCollectAll: () => void;
  collecting: boolean;
  collectFx: CollectFx | null;
  /** visitor coins are picked up automatically when on */
  autoCollect: boolean;
  onToggleAutoCollect: (enabled: boolean) => void;
  /** museum expansion level: more halls, grander plaque, richer tips */
  museumLevel: number;
  slotCount: number;
  /** charity title earned by donating, shown on a stele at the door */
  donorTitle: string | null;
  /** lifetime donations — donor fame speeds up visitor tip coins */
  totalDonated: number;
  /** collector-circle reputation — fame draws a few more visitors */
  reputation: number;
}

/** 每间展厅 8 件：展柜做小、做得整齐划一，正面一面展柜墙——
 *  手机上两列四排，宽屏四列两排。玉完整露在柜子中央，
 *  游客在柜前的抛光石地面上看展、留金币。 */
const PER_HALL = 8;

/* ---------------- per-exhibit lighting ----------------
 * 每件玉有自己的光：按颜色配专属光（紫罗兰配紫气光、墨翠透光、
 * 晴水配晴水光…），稀有度越高光越盛。点展柜上的灯，还能亲手
 * 给这一件换一种光，选择会记住。 */

type LightKey = "auto" | "warm" | "cool" | "moon" | "violet" | "gold";
const LIGHT_CYCLE: LightKey[] = ["auto", "warm", "cool", "moon", "violet", "gold"];

interface LightDef {
  name: string;
  /** "r,g,b" triplet, alpha is composed from rarity intensity */
  rgb: string;
  dot: string;
}

const MANUAL_LIGHTS: Record<Exclude<LightKey, "auto">, LightDef> = {
  warm: { name: "暖光", rgb: "255,214,150", dot: "#ffd696" },
  cool: { name: "冷光", rgb: "190,225,255", dot: "#bee1ff" },
  moon: { name: "月光", rgb: "232,242,255", dot: "#e8f2ff" },
  violet: { name: "紫光", rgb: "216,180,254", dot: "#d8b4fe" },
  gold: { name: "金光", rgb: "252,211,106", dot: "#fcd36a" },
};

/** The light a piece gets by default, matched to what the jade is. */
function autoLight(piece: Piece): LightDef {
  const color = colorByKey(piece.colorKey);
  if (color.pattern === "dark")
    return { name: "透光", rgb: "110,240,190", dot: "#6ef0be" };
  switch (color.family) {
    case "翠绿系":
      return { name: "暖玉光", rgb: "255,231,189", dot: "#ffe7bd" };
    case "晴水蓝系":
      return { name: "晴水光", rgb: "168,222,255", dot: "#a8deff" };
    case "紫罗兰系":
      return { name: "紫气光", rgb: "227,204,255", dot: "#e3ccff" };
    case "红黄系":
      return { name: "琥珀光", rgb: "255,205,140", dot: "#ffcd8c" };
    case "多彩系":
      return { name: "流光", rgb: "255,240,214", dot: "#fff0d6" };
    default:
      return { name: "月光", rgb: "232,242,255", dot: "#e8f2ff" };
  }
}

function lightIntensity(piece: Piece, featured: boolean): number {
  const rarity = colorByKey(piece.colorKey).rarity;
  const base =
    rarity === "传说" ? 1.3 : rarity === "珍品" ? 1.15 : rarity === "稀有" ? 1 : rarity === "少见" ? 0.88 : 0.78;
  return Math.min(1.4, base + (featured ? 0.12 : 0));
}

const LIGHT_STORE_KEY = "museum-exhibit-lights";

function loadLightOverrides(): Record<number, LightKey> {
  try {
    const raw = window.localStorage.getItem(LIGHT_STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<number, LightKey> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && (LIGHT_CYCLE as string[]).includes(v)) {
        out[Number(k)] = v as LightKey;
      }
    }
    return out;
  } catch {
    return {};
  }
}

/* ---------------- coin pile ---------------- */

function CoinGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#f6c453" stroke="#b97e1e" strokeWidth="2" />
      <rect x="9" y="9" width="6" height="6" fill="#8a5a12" />
      <circle cx="12" cy="12" r="7.4" fill="none" stroke="#ffe1a1" strokeWidth="1.2" />
    </svg>
  );
}

/* ---------------- vitrine (one exhibit, front view) ----------------
 * 所有展柜一个模样、一个大小，整齐排成网格：柜子小一点、每厅多摆
 * 几件。玉完整露在柜子中央，上下左右都留着空，灯牌、金币按钮、
 * 镇馆之宝标记全在展品之外，不压、不挡、不裁。 */

function DustMotes({ rgb }: { rgb: string }) {
  const motes = [
    { left: "38%", top: "30%", delay: "0s", size: 3 },
    { left: "55%", top: "22%", delay: "1.4s", size: 2 },
    { left: "47%", top: "44%", delay: "2.6s", size: 2.5 },
    { left: "62%", top: "38%", delay: "0.8s", size: 2 },
    { left: "33%", top: "52%", delay: "3.4s", size: 2 },
  ];
  return (
    <>
      {motes.map((m, i) => (
        <span
          key={i}
          aria-hidden
          className="dust-mote pointer-events-none absolute rounded-full"
          style={{
            left: m.left,
            top: m.top,
            width: m.size,
            height: m.size,
            background: `rgba(${rgb},.85)`,
            boxShadow: `0 0 6px 2px rgba(${rgb},.45)`,
            animationDelay: m.delay,
          }}
        />
      ))}
    </>
  );
}

const CASE_FRAME = "rounded-t-[26px] rounded-b-[14px] p-[4px]";
const CASE_INNER = "rounded-t-[22px] rounded-b-[11px]";
const CASE_ASPECT = "aspect-[4/3.6]";

function Vitrine({
  piece,
  slot,
  featured,
  pending,
  lightKey,
  fmt,
  pieceName,
  fxAmount,
  onSelect,
  onPlace,
  onCollect,
  onCycleLight,
}: {
  piece: Piece | null;
  slot: number;
  featured: boolean;
  pending: number;
  lightKey: LightKey;
  fmt: (n: number) => string;
  pieceName: (p: Piece) => string;
  fxAmount: number | null;
  onSelect: (p: Piece) => void;
  onPlace: (slot: number) => void;
  onCollect: (pieceId: number) => void;
  onCycleLight: (pieceId: number) => void;
}) {
  const frameBg = "linear-gradient(180deg,#5a4a2c,#3a2f1c 45%,#241c10)";
  const labelBg = "linear-gradient(180deg,#33291a,#1e170d 70%,#140f07)";

  if (!piece) {
    return (
      <div className="relative flex flex-col">
        <button
          type="button"
          aria-label={`空展位 ${slot + 1}，点击摆放展品`}
          onClick={() => onPlace(slot)}
          className="group block w-full text-center"
        >
          <span
            className={`block ${CASE_FRAME} shadow-[0_14px_22px_rgba(0,0,0,.5)]`}
            style={{ background: frameBg }}
          >
            <span
              className={`relative flex ${CASE_ASPECT} flex-col items-center justify-center overflow-hidden ${CASE_INNER}`}
              style={{
                background:
                  "radial-gradient(ellipse 75% 55% at 50% 42%, rgba(210,228,255,.13), transparent 70%), linear-gradient(180deg,#1a2620,#0d1712 75%)",
                boxShadow:
                  "inset 0 0 0 1px rgba(255,255,255,.07), inset 0 -22px 28px rgba(0,0,0,.55)",
              }}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-2.5 rounded-t-[18px] rounded-b-[8px] border border-dashed border-amber-100/18"
              />
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-100/25 bg-white/5 text-amber-100/70 transition group-hover:bg-white/10 group-hover:text-amber-100">
                <Plus className="h-5 w-5" aria-hidden />
              </span>
              <span className="mt-2 font-display text-[13px] tracking-[0.35em] text-amber-50/55">
                空展位
              </span>
              <span className="mt-0.5 text-[11px] text-amber-50/40">点我摆放展品</span>
            </span>
          </span>
          <span
            className="mx-0.5 block rounded-b-[10px] px-1.5 pb-1.5 pt-1.5"
            style={{ background: labelBg }}
          >
            <span className="flex min-h-[34px] items-center justify-center font-display text-[13px] tracking-[0.3em] text-amber-100/45">
              待 展 出
            </span>
            <span className="block whitespace-nowrap text-[11px] leading-tight text-amber-200/40">
              摆上成品，游客就来啦
            </span>
          </span>
        </button>
        {/* 与有展品的格子同高，整排对齐 */}
        <div className="mt-1.5 h-8" aria-hidden />
      </div>
    );
  }

  const color = colorByKey(piece.colorKey);
  const light = lightKey === "auto" ? autoLight(piece) : MANUAL_LIGHTS[lightKey];
  const intensity = lightIntensity(piece, featured);
  const pendingFloor = Math.floor(pending);
  const rare = color.rarity === "传说" || color.rarity === "珍品";

  return (
    <div className="relative flex flex-col">
      <button
        type="button"
        aria-label={`展品 ${pieceName(piece)}${featured ? "，镇馆之宝" : ""}，价值${piece.value}金币${pendingFloor > 0 ? `，台边有${pendingFloor}金币待收` : ""}`}
        onClick={() => onSelect(piece)}
        className="block w-full text-center"
      >
        {/* brass-framed case, same size for every exhibit */}
        <span
          className={`block ${CASE_FRAME} shadow-[0_14px_22px_rgba(0,0,0,.55)]`}
          style={{
            background:
              featured || rare
                ? "linear-gradient(180deg,#8a6b2e,#5c4718 45%,#382b0e)"
                : frameBg,
          }}
        >
          <span
            className={`relative flex ${CASE_ASPECT} flex-col items-center overflow-hidden ${CASE_INNER} px-2 pb-2 pt-6`}
            style={{
              background: [
                `radial-gradient(ellipse 78% 58% at 50% 46%, rgba(${light.rgb},${0.34 * intensity}), transparent 72%)`,
                "repeating-linear-gradient(90deg, rgba(255,255,255,.022) 0 1px, transparent 1px 7px)",
                "linear-gradient(180deg,#1c2a22 0%,#101b14 55%,#0a130e 100%)",
              ].join(", "),
              boxShadow:
                "inset 0 0 0 1px rgba(255,255,255,.08), inset 0 -24px 30px rgba(0,0,0,.6), inset 0 14px 20px rgba(0,0,0,.45)",
            }}
          >
            {/* 每座展柜同一款灯：柜顶一条灯带，光从上往下洒 */}
            <span aria-hidden className="absolute inset-x-[24%] top-2 z-10">
              <span className="block h-[5px] rounded-full bg-[#14181a] ring-1 ring-amber-200/30" />
              <span
                className="mx-auto block h-[3px] w-[88%] rounded-full"
                style={{
                  background: light.dot,
                  boxShadow: `0 3px 14px 4px rgba(${light.rgb},.75)`,
                }}
              />
            </span>

            {/* 光束在玉身后，不罩在玉上 */}
            <span
              aria-hidden
              className="beam-breathe pointer-events-none absolute inset-x-[6%] top-[8%] z-0 h-[84%]"
              style={{
                clipPath: "polygon(38% 0, 62% 0, 100% 100%, 0 100%)",
                background: `linear-gradient(180deg, rgba(${light.rgb},${0.4 * intensity}), rgba(${light.rgb},${0.12 * intensity}) 58%, transparent 92%)`,
                mixBlendMode: "screen",
              }}
            />
            <DustMotes rgb={light.rgb} />

            {/* 玉完整站在木座上，四周留空，谁也不挡它 */}
            <span className="relative z-10 flex w-full flex-col items-center">
              <PieceArt
                rich
                colorKey={piece.colorKey}
                textureKey={piece.textureKey}
                flawKey={piece.flawKey}
                shapeKey={piece.shapeKey}
                seed={piece.seed}
                placeX={piece.placeX}
                placeY={piece.placeY}
                placeScale={piece.placeScale}
                placeRot={piece.placeRot}
                className="relative w-[58%]"
              />
              <span
                aria-hidden
                className="block h-[9px] w-[44%]"
                style={{
                  clipPath: "polygon(7% 0, 93% 0, 100% 100%, 0 100%)",
                  background:
                    "linear-gradient(180deg,#6e4a26 0%,#4a2f16 38%,#2c1c0c 100%)",
                  boxShadow: "inset 0 1.5px 0 rgba(246,215,137,.55)",
                }}
              />
              <span
                aria-hidden
                className="mt-1 block h-2.5 w-[62%] rounded-[50%]"
                style={{
                  background: `radial-gradient(ellipse, rgba(${light.rgb},${0.4 * intensity}), transparent 70%)`,
                }}
              />
            </span>

            {rare && (
              <>
                <Sparkles
                  aria-hidden
                  className="glow-pulse absolute left-[6%] top-[22%] z-10 h-3.5 w-3.5 text-amber-200"
                />
                <Sparkles
                  aria-hidden
                  className="glow-pulse absolute bottom-[24%] right-[6%] z-10 h-3 w-3 text-amber-200"
                  style={{ animationDelay: "0.8s" }}
                />
              </>
            )}
          </span>
        </span>

        {/* 铭牌：名字预留两行高，每块牌子一样高 */}
        <span
          className="mx-0.5 block rounded-b-[10px] px-1.5 pb-1.5 pt-1.5 shadow-[0_10px_16px_rgba(0,0,0,.5)]"
          style={{
            background: labelBg,
            boxShadow:
              "inset 0 1.5px 0 rgba(217,178,106,.5), inset 0 0 0 1px rgba(217,178,106,.16), 0 10px 16px rgba(0,0,0,.5)",
          }}
        >
          <span className="flex min-h-[34px] items-center justify-center gap-1 break-words font-display text-[13px] font-bold leading-[17px] tracking-wide text-amber-50">
            {featured && (
              <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden />
            )}
            {pieceName(piece)}
          </span>
          <span className="flex items-center justify-center gap-1.5 whitespace-nowrap text-[11px] leading-tight text-amber-200/85">
            <span className="flex items-center gap-1 tabular-nums">
              <CoinGlyph className="h-3 w-3 shrink-0" />
              {fmt(piece.value)}
            </span>
            <span aria-hidden className="text-amber-200/40">·</span>
            <span>{color.rarity}</span>
            <span aria-hidden className="text-amber-200/40">·</span>
            <span className={featured ? "font-bold text-amber-300" : undefined}>
              {featured ? "镇馆之宝" : textureByKey(piece.textureKey).name}
            </span>
          </span>
        </span>
      </button>

      {/* 柜外操作行：换灯在左、收金币在右，都不压展品 */}
      <div className="mt-1.5 flex h-8 items-center justify-between gap-1 px-0.5">
        <button
          type="button"
          aria-label={`给${pieceName(piece)}换灯光，现在是${lightKey === "auto" ? `专属的${light.name}` : light.name}，点一下换一种光`}
          onClick={() => onCycleLight(piece.id)}
          className="flex h-7 min-h-0 items-center gap-1 whitespace-nowrap rounded-full bg-black/40 py-0 pl-2 pr-2.5 text-[11px] font-semibold leading-none text-amber-50/90 ring-1 ring-white/20 transition active:scale-95"
        >
          <Lightbulb className="h-3.5 w-3.5" style={{ color: light.dot }} aria-hidden />
          {light.name}
        </button>
        {fxAmount !== null && fxAmount > 0 ? (
          <span
            className="collect-fly pointer-events-none flex items-center gap-0.5 font-display text-[15px] font-bold text-amber-300 drop-shadow-[0_2px_3px_rgba(0,0,0,.65)]"
            aria-hidden
          >
            <CoinGlyph className="h-4 w-4" />+{fmt(fxAmount)}
          </span>
        ) : pendingFloor >= 1 ? (
          <button
            type="button"
            aria-label={`收取${pieceName(piece)}台边的 ${pendingFloor} 金币`}
            onClick={() => onCollect(piece.id)}
            className="flex h-7 min-h-0 items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-b from-amber-300 to-amber-500 py-0 pl-2 pr-2.5 text-[11px] font-bold leading-none text-amber-950 shadow ring-1 ring-amber-100 transition active:scale-95"
          >
            <CoinGlyph className="h-3.5 w-3.5" />
            收 +{fmt(pendingFloor)}
          </button>
        ) : (
          <span aria-hidden />
        )}
      </div>
    </div>
  );
}

/* ---------------- visitors ---------------- */

interface Variant2 {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  hat: "none" | "cap" | "bun" | "cat";
  kid: boolean;
  cat: boolean;
}

const SKINS = ["#f6cfa5", "#eebd93", "#d99e6f", "#f9dcbc"];
const HAIRS = ["#2b2118", "#4a3220", "#17130f", "#6e4a2a", "#8a8a8a"];
const SHIRTS = ["#e0655a", "#3f7fbf", "#e8a13a", "#5aa469", "#8a6fc9", "#e5e0d5", "#d96f9e", "#2f8f83"];
const PANTS = ["#3a4a63", "#5a4632", "#2e2e38", "#6b7a5a", "#7a4a52"];

function randomVariant(): Variant2 {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)] ?? arr[0]!;
  const cat = Math.random() < 0.14;
  return {
    skin: pick(SKINS),
    hair: pick(HAIRS),
    shirt: cat ? "#14532d" : pick(SHIRTS),
    pants: pick(PANTS),
    hat: cat ? "cat" : pick(["none", "none", "cap", "bun"] as const),
    kid: !cat && Math.random() < 0.22,
    cat,
  };
}

function VisitorFigure({ v, walking }: { v: Variant2; walking: boolean }) {
  return (
    <svg viewBox="0 0 40 58" className="h-full w-full drop-shadow-[0_3px_3px_rgba(0,0,0,.5)]" aria-hidden="true">
      <g className={walking ? "leg-a" : undefined}>
        <rect x="15" y="42" width="4.6" height="13" rx="2.3" fill={v.pants} />
      </g>
      <g className={walking ? "leg-b" : undefined}>
        <rect x="21" y="42" width="4.6" height="13" rx="2.3" fill={v.pants} opacity="0.82" />
      </g>
      <rect x="11" y="24" width="18" height="20" rx="6" fill={v.shirt} />
      {v.cat && <path d="M20 24l-4 8h8Z" fill="#f3ead8" />}
      <rect x="27" y="27" width="4" height="12" rx="2" fill={v.shirt} transform="rotate(-14 29 27)" />
      <rect x="29" y="37" width="7" height="8" rx="2" fill="#a9713d" />
      <rect x="9" y="27" width="4" height="12" rx="2" fill={v.shirt} transform="rotate(12 11 27)" />
      {v.cat ? (
        <>
          <path d="M11 12 9 3l8 5Z" fill="#e8933c" />
          <path d="M29 12 31 3l-8 5Z" fill="#e8933c" />
          <circle cx="20" cy="15" r="10" fill="#f2a54a" />
          <ellipse cx="20" cy="19" rx="6" ry="4.6" fill="#fdf3e3" />
          <circle cx="16.4" cy="14" r="1.5" fill="#26302a" />
          <circle cx="23.6" cy="14" r="1.5" fill="#26302a" />
          <path d="M18.6 18h2.8l-1.4 1.8Z" fill="#d96f8a" />
          <path d="M8 17h6M26 17h6" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity=".8" />
        </>
      ) : (
        <>
          <circle cx="20" cy="15" r="9.5" fill={v.skin} />
          {v.hat === "cap" ? (
            <>
              <path d="M10.5 13a9.5 9.5 0 0 1 19 0Z" fill="#c94f42" />
              <rect x="24" y="11.5" width="9" height="2.6" rx="1.3" fill="#a83e33" />
            </>
          ) : v.hat === "bun" ? (
            <>
              <circle cx="20" cy="4.6" r="3.6" fill={v.hair} />
              <path d="M10.5 14a9.5 9.5 0 0 1 19 0l-2.5.6a12 12 0 0 0-14 0Z" fill={v.hair} />
            </>
          ) : (
            <path d="M10.5 14.5a9.5 9.5 0 0 1 19 0l-3 .8a13 13 0 0 0-13 0Z" fill={v.hair} />
          )}
          <circle cx="16.6" cy="16" r="1.35" fill="#26302a" />
          <circle cx="23.4" cy="16" r="1.35" fill="#26302a" />
          <path d="M17.4 20c1.6 1.4 3.6 1.4 5.2 0" stroke="#9a5a44" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <circle cx="13.6" cy="19" r="1.8" fill="#f2a49a" opacity=".65" />
          <circle cx="26.4" cy="19" r="1.8" fill="#f2a49a" opacity=".65" />
        </>
      )}
    </svg>
  );
}

interface Visitor {
  id: number;
  x: number;
  dir: 1 | -1;
  targetX: number;
  targetSlot: number | null;
  state: "walk" | "pause" | "exit";
  pauseUntil: number;
  visits: number;
  speed: number;
  variant: Variant2;
  bubble: string | null;
}

interface CoinDrop {
  id: number;
  x: number;
  until: number;
}

/** 八件展品在展厅里的横向位置（%），游客走到对应展柜前停下看展 */
const SLOT_X = [25, 75, 25, 75, 25, 75, 25, 75];

function phraseFor(piece: Piece | null, v: Variant2): string {
  if (v.cat) return "喵～馆长巡视中";
  if (!piece) return "等展品中…";
  const texture = textureByKey(piece.textureKey);
  if (texture.key === "qi-gang") return "起刚了！寒光凛凛";
  if (texture.key === "long-shi") return "龙石种？！这辈子值了";
  if (texture.key === "glass" || texture.key === "zhun-bo-li") return "玻璃种！起荧光了";
  const rarity = colorByKey(piece.colorKey).rarity;
  const pool =
    rarity === "传说"
      ? ["镇馆之宝！", "这辈子值了！", "传说级啊！"]
      : rarity === "珍品"
        ? ["哇，好东西！", "拍照打卡！", "太稀有了"]
        : rarity === "稀有"
          ? ["这颜色绝了！", "好透亮！", "真漂亮"]
          : ["挺好看的", "这雕工不错", "绿得真舒服", "想带回家"];
  return pool[Math.floor(Math.random() * pool.length)] ?? pool[0]!;
}

function useVisitors(
  exhibits: (Piece | null)[],
  count: number,
  reduced: boolean,
): { visitors: Visitor[]; drops: CoinDrop[] } {
  const exhibitsRef = useRef(exhibits);
  exhibitsRef.current = exhibits;
  const idRef = useRef(1);
  const [visitors, setVisitors] = useState<Visitor[]>(() =>
    Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      x: 18 + i * 30,
      dir: 1 as const,
      targetX: SLOT_X[i % PER_HALL] ?? 50,
      targetSlot: i % PER_HALL,
      state: "walk" as const,
      pauseUntil: 0,
      visits: 0,
      speed: 6 + Math.random() * 3,
      variant: randomVariant(),
      bubble: null,
    })),
  );
  const [drops, setDrops] = useState<CoinDrop[]>([]);

  useEffect(() => {
    setVisitors((prev) => {
      if (prev.length === count) return prev;
      if (prev.length > count) return prev.slice(0, count);
      const extra = Array.from({ length: count - prev.length }, () => ({
        id: ++idRef.current + 100,
        x: Math.random() < 0.5 ? -6 : 106,
        dir: 1 as const,
        targetX: 50,
        targetSlot: 0,
        state: "walk" as const,
        pauseUntil: 0,
        visits: 0,
        speed: 6 + Math.random() * 3,
        variant: randomVariant(),
        bubble: null,
      }));
      return [...prev, ...extra];
    });
  }, [count]);

  useEffect(() => {
    if (reduced) return;
    const tickMs = 120;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      const slots = exhibitsRef.current;
      const filled = slots.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
      const newDrops: CoinDrop[] = [];
      setVisitors((prev) =>
        prev.map((v) => {
          if (v.state === "pause") {
            if (now < v.pauseUntil) return v;
            const visits = v.visits + 1;
            if (visits >= 3) {
              const exitLeft = v.x < 50;
              return {
                ...v,
                visits,
                state: "exit" as const,
                bubble: null,
                targetX: exitLeft ? -8 : 108,
                dir: exitLeft ? (-1 as const) : (1 as const),
              };
            }
            const choices = filled.filter((i) => i !== v.targetSlot);
            const next =
              choices.length > 0
                ? choices[Math.floor(Math.random() * choices.length)]!
                : null;
            const targetX =
              next !== null ? (SLOT_X[next] ?? 50) : 14 + Math.random() * 72;
            return {
              ...v,
              visits,
              state: "walk" as const,
              bubble: null,
              targetSlot: next,
              targetX,
              dir: targetX >= v.x ? (1 as const) : (-1 as const),
            };
          }
          const step = (v.speed * tickMs) / 1000;
          const dist = v.targetX - v.x;
          if (Math.abs(dist) <= step) {
            if (v.state === "exit") {
              const fromLeft = Math.random() < 0.5;
              const slot = Math.floor(Math.random() * PER_HALL);
              return {
                ...v,
                id: ++idRef.current + 1000,
                x: fromLeft ? -6 : 106,
                dir: fromLeft ? (1 as const) : (-1 as const),
                targetX: SLOT_X[slot] ?? 50,
                targetSlot: slot,
                state: "walk" as const,
                visits: 0,
                speed: 6 + Math.random() * 3,
                variant: randomVariant(),
                bubble: null,
              };
            }
            const piece =
              v.targetSlot !== null ? (slots[v.targetSlot] ?? null) : null;
            if (piece) {
              newDrops.push({ id: now + Math.random(), x: v.x, until: now + 800 });
            }
            return {
              ...v,
              x: v.targetX,
              state: "pause" as const,
              pauseUntil: now + 2600 + Math.random() * 2200,
              bubble: phraseFor(piece, v.variant),
            };
          }
          return {
            ...v,
            x: v.x + Math.sign(dist) * step,
            dir: dist > 0 ? (1 as const) : (-1 as const),
          };
        }),
      );
      setDrops((prev) => [...prev.filter((d) => d.until > now), ...newDrops]);
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [reduced]);

  return { visitors, drops };
}

/* ---------------- halls ---------------- */

interface HallDef {
  theme: string;
  banner: string;
  /** 深色墙面，上下两色——玉在暗处才发光 */
  wall: [string, string];
  accent: string;
}

const HALLS: HallDef[] = [
  { theme: "翠色厅", banner: "翠", wall: ["#173a2b", "#0a1f16"], accent: "#2f8f5f" },
  { theme: "彩宝厅", banner: "彩", wall: ["#2d2748", "#16122b"], accent: "#8a6fc9" },
  { theme: "珍品厅", banner: "珍", wall: ["#3e3016", "#201708"], accent: "#c9a45c" },
  { theme: "紫气厅", banner: "紫", wall: ["#392141", "#1d1024"], accent: "#a06fc0" },
  { theme: "金玉厅", banner: "金", wall: ["#41330f", "#241a06"], accent: "#e3b959" },
  { theme: "山水厅", banner: "山", wall: ["#18373e", "#0c1e23"], accent: "#3f8f9e" },
  { theme: "御宝厅", banner: "御", wall: ["#3e211a", "#221009"], accent: "#c94f42" },
  { theme: "镇馆厅", banner: "镇", wall: ["#28261d", "#151410"], accent: "#d9b26a" },
  { theme: "冰清厅", banner: "冰", wall: ["#1e353a", "#0f1f23"], accent: "#6fb4c9" },
  { theme: "阳绿厅", banner: "阳", wall: ["#1f3b1d", "#0f2010"], accent: "#5aa469" },
  { theme: "春带彩厅", banner: "春", wall: ["#2a3620", "#151f10"], accent: "#7a9e6f" },
  { theme: "黄翡厅", banner: "黄", wall: ["#3e3010", "#221806"], accent: "#e8a13a" },
  { theme: "墨翠厅", banner: "墨", wall: ["#151e1a", "#090f0d"], accent: "#4a6b5e" },
  { theme: "红翡厅", banner: "红", wall: ["#3b1e18", "#200f0a"], accent: "#d96f5a" },
  { theme: "龙石厅", banner: "龙", wall: ["#103025", "#071b13"], accent: "#17b57e" },
  { theme: "圣殿厅", banner: "圣", wall: ["#2f2717", "#191308"], accent: "#f6d789" },
];

const CN_NUM = [
  "一", "二", "三", "四", "五", "六", "七", "八",
  "九", "十", "十一", "十二", "十三", "十四", "十五", "十六",
];

function hallName(index: number): string {
  return `第${CN_NUM[index] ?? index + 1}展厅`;
}

function HallRoom({
  def,
  hallIndex,
  slots,
  featuredId,
  pendingOf,
  lightOf,
  fmt,
  pieceName,
  collectFx,
  reduced,
  onSelect,
  onPlace,
  onCollect,
  onCycleLight,
}: {
  def: HallDef;
  hallIndex: number;
  slots: (Piece | null)[];
  featuredId: number | null;
  pendingOf: (p: Piece) => number;
  lightOf: (p: Piece) => LightKey;
  fmt: (n: number) => string;
  pieceName: (p: Piece) => string;
  collectFx: CollectFx | null;
  reduced: boolean;
  onSelect: (p: Piece) => void;
  onPlace: (slot: number) => void;
  onCollect: (pieceId: number) => void;
  onCycleLight: (pieceId: number) => void;
}) {
  const filled = slots.filter(Boolean).length;
  const visitorCount = filled === 0 ? 1 : filled <= 3 ? 2 : filled <= 6 ? 3 : 4;
  const { visitors, drops } = useVisitors(slots, visitorCount, reduced);
  const base = hallIndex * PER_HALL;

  /** light pool a piece spills onto the polished floor */
  const poolOf = (i: number) => {
    const piece = slots[i] ?? null;
    if (!piece) return "rgba(210,228,255,.10)";
    const key = lightOf(piece);
    const light = key === "auto" ? autoLight(piece) : MANUAL_LIGHTS[key];
    return `rgba(${light.rgb},.30)`;
  };

  return (
    <section
      aria-label={`${hallName(hallIndex)} ${def.theme}，${filled} 件展品`}
      className="relative mx-auto w-full overflow-hidden rounded-[26px] shadow-[0_24px_44px_rgba(0,0,0,.4)] ring-1 ring-black/60 sm:max-w-[760px]"
      style={{
        backgroundImage: [
          "radial-gradient(ellipse 90% 46% at 50% 0%, rgba(255,232,190,.14), transparent 65%)",
          "repeating-linear-gradient(90deg, rgba(255,255,255,.028) 0 1px, transparent 1px 74px)",
          `linear-gradient(180deg, ${def.wall[0]}, ${def.wall[1]} 72%)`,
        ].join(", "),
        boxShadow: "inset 0 0 90px rgba(0,0,0,.55), 0 24px 44px rgba(0,0,0,.4)",
      }}
    >
      {/* 天花：轨道射灯 + 厅名匾 + 灯带 */}
      <div className="relative h-[48px]" aria-hidden>
        <div
          className="absolute inset-x-0 top-0 h-full"
          style={{
            background:
              "linear-gradient(180deg, rgba(0,0,0,.55), rgba(0,0,0,.18) 70%, transparent)",
          }}
        />
        <div className="absolute inset-x-[6%] top-[13px] h-[3px] rounded-full bg-black/70 ring-1 ring-white/10" />
        {[25, 75].map((x) => (
          <span
            key={x}
            className="absolute top-[11px] flex -translate-x-1/2 flex-col items-center"
            style={{ left: `${x}%` }}
          >
            <span className="h-[7px] w-[7px] rounded-full bg-[#22262a] ring-1 ring-amber-200/40" />
            <span className="h-[13px] w-[17px] rounded-t-[6px] rounded-b-[3px] bg-gradient-to-b from-[#343a3e] to-[#12161a] ring-1 ring-white/15" />
            <span className="h-[4px] w-[11px] rounded-full bg-amber-100 shadow-[0_0_12px_4px_rgba(255,222,160,.75)]" />
          </span>
        ))}
        <div className="absolute left-1/2 top-[7px] -translate-x-1/2">
          <div
            className="rounded-md px-3.5 py-1 text-center ring-1 ring-amber-200/45"
            style={{
              background: "linear-gradient(180deg,#2e2110,#1a1206)",
              boxShadow:
                "inset 0 0 0 1px rgba(246,215,137,.3), inset 0 0 0 3.5px #1a1206, inset 0 0 0 4.5px rgba(246,215,137,.18), 0 6px 14px rgba(0,0,0,.55)",
            }}
          >
            <p className="whitespace-nowrap font-display text-[15px] font-bold leading-tight tracking-[0.34em] text-amber-100">
              {def.theme}
            </p>
            <p className="whitespace-nowrap text-[9.5px] leading-tight text-amber-200/70">
              {hallName(hallIndex)} · {filled}/{PER_HALL} 件
            </p>
          </div>
        </div>
        {/* 两侧竖幅 */}
        {(["left-2", "right-2"] as const).map((pos) => (
          <span
            key={pos}
            className={`banner-sway absolute top-0 ${pos} flex w-[19px] flex-col items-center rounded-b-md pb-1 pt-0.5 shadow-md`}
            style={{ background: `linear-gradient(180deg, ${def.accent}, rgba(0,0,0,.35))` }}
          >
            <span className="font-display text-[12px] font-bold text-amber-50 drop-shadow">
              {def.banner}
            </span>
          </span>
        ))}
        {/* 灯带 */}
        <div
          className="absolute inset-x-0 bottom-0 h-[3px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${def.accent} 22%, rgba(255,236,190,.95) 50%, ${def.accent} 78%, transparent)`,
            boxShadow: "0 2px 12px rgba(255,226,160,.45)",
          }}
        />
      </div>

      {/* 展柜墙：八座一样大小的展柜，整齐排成网格，一件不挡一件 */}
      <div className="relative grid grid-cols-2 gap-x-2.5 gap-y-3 px-3 pt-3.5 sm:grid-cols-4 sm:gap-x-3 sm:px-4">
        {slots.map((piece, i) => (
          <Vitrine
            key={base + i}
            piece={piece}
            slot={base + i}
            featured={piece !== null && piece.id === featuredId}
            pending={piece ? pendingOf(piece) : 0}
            lightKey={piece ? lightOf(piece) : "auto"}
            fmt={fmt}
            pieceName={pieceName}
            fxAmount={
              piece && collectFx?.pieceId === piece.id ? collectFx.amount : null
            }
            onSelect={onSelect}
            onPlace={onPlace}
            onCollect={onCollect}
            onCycleLight={onCycleLight}
          />
        ))}
      </div>

      {/* 抛光石地面：光池、游客在柜前走动看展、留金币 */}
      <div className="relative mt-1 h-[72px]" aria-hidden>
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: [
              `radial-gradient(ellipse 30% 62% at 25% 30%, ${poolOf(0)}, transparent 72%)`,
              `radial-gradient(ellipse 30% 62% at 75% 30%, ${poolOf(1)}, transparent 72%)`,
              "repeating-linear-gradient(90deg, rgba(255,255,255,.05) 0 1px, transparent 1px 58px)",
              "linear-gradient(180deg, rgba(255,255,255,.07), rgba(0,0,0,.42) 78%)",
            ].join(", "),
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-px"
          style={{ background: "linear-gradient(90deg, transparent, rgba(246,215,137,.4), transparent)" }}
        />
        {drops.map((d) => (
          <span
            key={d.id}
            className="coin-drop absolute bottom-9 z-30"
            style={{ left: `calc(${d.x}% + 12px)` }}
          >
            <CoinGlyph className="h-4 w-4" />
          </span>
        ))}
        {visitors.map((v) => (
          <div
            key={v.id}
            className="absolute bottom-1 z-20"
            style={{
              left: `${v.x}%`,
              transform: "translateX(-50%)",
              height: v.variant.kid ? 40 : 52,
              width: v.variant.kid ? 28 : 37,
            }}
          >
            {v.bubble && (
              <span
                className="absolute -top-6 left-1/2 z-30"
                style={{
                  transform: `translateX(${v.x < 22 ? "-6%" : v.x > 78 ? "-94%" : "-50%"})`,
                }}
              >
                <span className="bubble-pop block whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-emerald-950 shadow">
                  {v.bubble}
                </span>
              </span>
            )}
            <span
              className="absolute -bottom-1 left-1/2 h-2 w-[86%] -translate-x-1/2 rounded-[50%] bg-black/55 blur-[2px]"
              aria-hidden
            />
            <div
              className={v.state === "pause" ? "relative h-full w-full" : "visitor-bob relative h-full w-full"}
              style={{ transform: v.dir === -1 ? "scaleX(-1)" : undefined }}
            >
              <VisitorFigure v={v.variant} walking={v.state !== "pause"} />
            </div>
          </div>
        ))}
      </div>

      {/* 地面收边 */}
      <div
        aria-hidden
        className="h-3"
        style={{
          background:
            "linear-gradient(180deg, rgba(0,0,0,.25), rgba(0,0,0,.72)), repeating-linear-gradient(90deg, rgba(255,255,255,.045) 0 1px, transparent 1px 58px)",
        }}
      />
    </section>
  );
}

/* ---------------- entrance + whole museum ---------------- */

export function MuseumScene({
  museumPieces,
  museumValue,
  dataUpdatedAt,
  fmt,
  pieceName,
  onSelect,
  onPlace,
  onCollect,
  onCollectAll,
  collecting,
  collectFx,
  autoCollect,
  onToggleAutoCollect,
  museumLevel,
  slotCount,
  donorTitle,
  totalDonated,
  reputation,
}: MuseumProps) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const reduced = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  const [lightOverrides, setLightOverrides] = useState<Record<number, LightKey>>(
    loadLightOverrides,
  );
  const cycleLight = (pieceId: number) => {
    setLightOverrides((prev) => {
      const current = prev[pieceId] ?? "auto";
      const next =
        LIGHT_CYCLE[(LIGHT_CYCLE.indexOf(current) + 1) % LIGHT_CYCLE.length] ?? "auto";
      const updated = { ...prev, [pieceId]: next };
      try {
        window.localStorage.setItem(LIGHT_STORE_KEY, JSON.stringify(updated));
      } catch {
        /* light choice just won't persist */
      }
      return updated;
    });
  };

  const pendingOf = (p: Piece): number =>
    Math.min(
      p.coinCap,
      p.coinsPending +
        (coinRatePerMinute(p.value, museumLevel, totalDonated, reputation) * Math.max(0, now - dataUpdatedAt)) / 60_000,
    );
  const totalPending = museumPieces.reduce((sum, p) => sum + pendingOf(p), 0);
  const totalFloor = Math.floor(totalPending);
  const featuredId = useMemo(() => {
    let best: Piece | null = null;
    for (const p of museumPieces) if (!best || p.value > best.value) best = p;
    return best?.id ?? null;
  }, [museumPieces]);

  const slots: (Piece | null)[] = Array.from({ length: slotCount }, (_, i) =>
    museumPieces.find((p) => p.slot === i) ?? null,
  );
  const hallCount = Math.max(1, Math.ceil(slotCount / PER_HALL));

  // 默认打开镇馆之宝所在的展厅；新摆上的展品会自动切到它那间
  const [hall, setHall] = useState<number>(() => {
    let best: Piece | null = null;
    for (const p of museumPieces) if (!best || p.value > best.value) best = p;
    return best?.slot != null ? Math.floor(best.slot / PER_HALL) : 0;
  });
  const knownIds = useRef<Set<number>>(new Set(museumPieces.map((p) => p.id)));
  useEffect(() => {
    const fresh = museumPieces.find((p) => !knownIds.current.has(p.id));
    knownIds.current = new Set(museumPieces.map((p) => p.id));
    if (fresh?.slot != null) setHall(Math.floor(fresh.slot / PER_HALL));
  }, [museumPieces]);
  const currentHall = Math.min(hall, hallCount - 1);
  const hallSlots = slots.slice(currentHall * PER_HALL, currentHall * PER_HALL + PER_HALL);
  while (hallSlots.length < PER_HALL) hallSlots.push(null);
  const def = HALLS[currentHall % HALLS.length]!;

  const hallFilled = (hi: number) =>
    slots.slice(hi * PER_HALL, hi * PER_HALL + PER_HALL).filter(Boolean).length;
  const hallPending = (hi: number) =>
    Math.floor(
      slots
        .slice(hi * PER_HALL, hi * PER_HALL + PER_HALL)
        .reduce((sum, p) => sum + (p ? pendingOf(p) : 0), 0),
    );

  return (
    <div className="space-y-3">
      {/* 门头：收紧成一条，把画面让给展厅 */}
      <div className="relative overflow-hidden rounded-[24px] bg-[var(--stage)] px-4 pb-3 pt-3.5 text-[var(--stage-text)] shadow-lg">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-24"
          style={{
            background:
              "radial-gradient(ellipse 75% 90% at 50% 0%, rgba(255,214,140,.26), transparent 70%)",
          }}
          aria-hidden
        />
        {museumLevel >= 1 &&
          (["left-1", "right-1"] as const).map((pos) => (
            <span
              key={pos}
              aria-hidden
              className={`banner-sway pointer-events-none absolute top-0 ${pos} z-10 flex flex-col items-center`}
            >
              <span className="h-2 w-px bg-amber-200/70" />
              <span className="flex h-7 w-6 items-center justify-center rounded-[50%] bg-[radial-gradient(ellipse_at_50%_40%,#e0655a,#a83226_75%)] font-display text-[11px] font-bold text-amber-100 shadow-[0_0_14px_rgba(224,101,90,.5)] ring-1 ring-amber-300/60">
                玉
              </span>
              <span className="h-1.5 w-px bg-amber-200/70" />
              <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
            </span>
          ))}
        <div className="relative flex items-start justify-between gap-3 px-2.5">
          <div className="min-w-0">
            <h2 className="inline-flex items-center gap-2 whitespace-nowrap rounded-md bg-[#0d2f22] px-3 py-1.5 font-display text-[17px] font-bold tracking-[0.1em] text-amber-100 shadow-[inset_0_0_0_1px_rgba(246,196,83,.55),inset_0_0_0_4px_#0d2f22,inset_0_0_0_5px_rgba(246,196,83,.3)]">
              <Landmark className="h-5 w-5 shrink-0 text-amber-300" aria-hidden />
              {museumLevelInfo(museumLevel).name}
            </h2>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-emerald-50/85">
              <span>
                {hallCount} 间展厅 · 展品 {museumPieces.length}/{slotCount}
              </span>
              <span aria-hidden className="text-emerald-50/40">·</span>
              <span>馆藏总值 {fmt(museumValue)} 金币</span>
              {museumLevel > 0 && (
                <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-semibold text-amber-200 ring-1 ring-amber-300/40">
                  扩建 {museumLevel} 层
                </span>
              )}
              {donorTitle && (
                <span className="rounded-full bg-[#8e2f28] px-2 py-0.5 font-display font-bold tracking-wider text-amber-100 ring-1 ring-amber-300/50">
                  功德碑 · {donorTitle} · 游客金币 +
                  {Math.round((donorTipMultiplier(totalDonated) - 1) * 100)}%
                </span>
              )}
            </p>
          </div>

          {/* 金币罐：一键全收 */}
          <div className="relative flex shrink-0 flex-col items-center">
            <svg viewBox="0 0 64 64" className={`h-10 w-10 ${totalFloor >= 1 ? "pile-bounce" : ""}`} aria-hidden="true">
              <ellipse cx="32" cy="10" rx="17" ry="4.5" fill="#8a5a12" />
              <path
                d="M15 12c-3 10-4 20-1 30 2 8 8 12 18 12s16-4 18-12c3-10 2-20-1-30Z"
                fill="rgba(190,230,220,.28)"
                stroke="rgba(255,255,255,.55)"
                strokeWidth="1.6"
              />
              {[
                { x: 20, y: 44 }, { x: 32, y: 46 }, { x: 43, y: 44 },
                { x: 25, y: 37 }, { x: 38, y: 37 }, { x: 31, y: 31 },
              ].map((c, i) => (
                <g key={i} transform={`translate(${c.x - 6} ${c.y - 5})`}>
                  <ellipse cx="6" cy="5" rx="6.4" ry="4.6" fill="#f6c453" stroke="#b97e1e" strokeWidth="1.3" />
                  <rect x="4.4" y="3.4" width="3.2" height="3.2" fill="#8a5a12" />
                </g>
              ))}
              <path d="M19 16c-2 9-2 18 1 27" stroke="rgba(255,255,255,.6)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            </svg>
            {collectFx?.pieceId === null && collectFx.amount > 0 && (
              <span className="collect-fly pointer-events-none absolute -top-1 z-10 flex items-center gap-0.5 font-display text-base font-bold text-amber-300">
                <CoinGlyph className="h-4 w-4" />+{fmt(collectFx.amount)}
              </span>
            )}
            <button
              type="button"
              onClick={onCollectAll}
              disabled={collecting || totalFloor < 1}
              aria-label={
                totalFloor >= 1
                  ? `一键收取全部 ${totalFloor} 金币`
                  : autoCollect
                    ? "自动拾取中，游客留下的金币会自动收取"
                    : "还没有金币可收"
              }
              className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-3 py-1.5 text-[13px] font-bold text-amber-950 shadow-[0_8px_20px_rgba(245,180,60,.4)] transition active:scale-95 disabled:opacity-45 disabled:shadow-none"
            >
              {autoCollect && totalFloor < 1 ? (
                <Magnet className="h-4 w-4" aria-hidden />
              ) : (
                <Coins className="h-4 w-4" aria-hidden />
              )}
              {totalFloor >= 1
                ? `收金币 +${fmt(totalFloor)}`
                : autoCollect
                  ? "自动拾取中"
                  : "等游客留金币"}
            </button>
          </div>
        </div>

        <div className="relative mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <button
            type="button"
            role="switch"
            aria-checked={autoCollect}
            aria-label={`自动拾取博物馆金币，现在${autoCollect ? "开着" : "关着"}`}
            onClick={() => onToggleAutoCollect(!autoCollect)}
            className="flex items-center gap-2 rounded-full bg-white/10 py-1 pl-3 pr-1.5 ring-1 ring-white/15 transition active:scale-[0.98]"
          >
            <Magnet
              className={`h-4 w-4 ${autoCollect ? "text-amber-300" : "text-white/50"}`}
              aria-hidden
            />
            <span className="text-xs font-semibold">自动拾取金币</span>
            <span
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                autoCollect ? "bg-amber-400" : "bg-white/20"
              }`}
              aria-hidden
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  autoCollect ? "left-[22px]" : "left-0.5"
                }`}
              />
            </span>
            <span
              className={`text-xs font-bold ${autoCollect ? "text-amber-300" : "text-white/50"}`}
            >
              {autoCollect ? "开" : "关"}
            </span>
          </button>
          <p className="flex items-center gap-1 text-[11px] leading-snug text-emerald-50/65">
            <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>
              在线时游客持续留金币{autoCollect ? "，自动进袋" : "，堆在展台边点着收"}
              ；离线最多再攒 {OFFLINE_GRACE_MINUTES} 分钟、封顶{" "}
              {fmt(offlineCoinCap(museumValue))} 金币，回来在线继续攒 · 点展柜的灯换光
            </span>
          </p>
        </div>
        {museumPieces.length === 0 && (
          <p className="relative mt-2.5 flex items-center gap-1.5 rounded-2xl bg-white/8 px-3 py-2 text-[13px] text-emerald-50/85 ring-1 ring-white/12">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-300" aria-hidden />
            还没有展品。把雕好的成品摆上展台，游客就会进来看展、留金币啦。
          </p>
        )}
      </div>

      {/* 展厅切换 */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="上一间展厅"
          onClick={() => setHall((currentHall - 1 + hallCount) % hallCount)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)] transition active:scale-95"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <p className="flex-1 text-center font-display text-[15px] font-bold tracking-[0.18em] text-[var(--text)]">
          {hallName(currentHall)} · {def.theme}
          <span className="ml-2 text-xs font-normal tracking-normal text-[var(--dim)]">
            {hallFilled(currentHall)}/{PER_HALL} 件
          </span>
        </p>
        <button
          type="button"
          aria-label="下一间展厅"
          onClick={() => setHall((currentHall + 1) % hallCount)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)] transition active:scale-95"
        >
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
        {Array.from({ length: hallCount }, (_, hi) => {
          const hDef = HALLS[hi % HALLS.length]!;
          const selected = hi === currentHall;
          const pending = hallPending(hi);
          return (
            <button
              key={hi}
              type="button"
              aria-label={`进入${hallName(hi)} ${hDef.theme}，${hallFilled(hi)} 件展品${pending >= 1 ? `，有 ${pending} 金币待收` : ""}`}
              aria-current={selected ? "true" : undefined}
              onClick={() => setHall(hi)}
              className={`relative flex items-center justify-center gap-1 rounded-full px-1 py-1.5 shadow-sm ring-1 transition active:scale-95 ${
                selected
                  ? "bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 ring-amber-600/50"
                  : "bg-[var(--surface)] text-[var(--dim)] ring-[var(--border)]"
              }`}
            >
              <span
                aria-hidden
                className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full font-display text-[10px] font-bold text-white shadow-inner"
                style={{ background: hDef.accent, height: 18, width: 18 }}
              >
                {hDef.banner}
              </span>
              <span className="whitespace-nowrap text-[11px] font-semibold leading-none">
                {hDef.theme}
              </span>
              <span
                className={`text-[10px] leading-none ${selected ? "text-amber-900/70" : "text-[var(--dim)]/70"}`}
              >
                {hallFilled(hi)}/{PER_HALL}
              </span>
              {pending >= 1 && (
                <span
                  aria-hidden
                  className="absolute right-1 top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-[var(--bg)]"
                />
              )}
            </button>
          );
        })}
      </div>

      <HallRoom
        key={currentHall}
        def={def}
        hallIndex={currentHall}
        slots={hallSlots}
        featuredId={featuredId}
        pendingOf={pendingOf}
        lightOf={(p) => lightOverrides[p.id] ?? "auto"}
        fmt={fmt}
        pieceName={pieceName}
        collectFx={collectFx}
        reduced={reduced}
        onSelect={onSelect}
        onPlace={onPlace}
        onCollect={onCollect}
        onCycleLight={cycleLight}
      />
    </div>
  );
}
