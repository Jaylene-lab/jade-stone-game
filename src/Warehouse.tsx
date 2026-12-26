// 料子仓库： every rough stone the player has bought and not yet sold
// or carved lives here — unopened, partly ground, or ground through
// and waiting for a shape. Stones can sit here as long as the player
// likes; grinding progress and the ground window are kept exactly as
// left. Hidden interiors stay hidden: an unopened stone shows only
// its origin, weight and prices, a partly-ground one shows the window
// already ground plus plain-language hints, and only a stone ground
// through （磨透） names its colour / texture / flaw.
//
// The warehouse opens on 分类 groups, not one long list of stones:
// the same kind is filed together and a group is tapped open to look
// at the stones inside. The grouping dimension can switch between
// 状态 / 颜色 / 种水 / 产地. Grouping by colour or texture never leaks
// a hidden interior — a stone that is not ground through yet always
// lands in the single 「未开·未知」 group, whatever is inside it.
// Search cuts across groups and shows flat results.

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Gem,
  GraduationCap,
  Layers,
  MapPin,
  PackageOpen,
  Palette,
  Search,
  Store,
  Warehouse as WarehouseIcon,
  Waves,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ApiResponse } from "./api";
import type { api } from "./api";
import { CutStoneArt, SlabArt, StoneArt } from "./JadeArt";
import {
  colorByKey,
  fieldByKey,
  fieldOriginLabel,
  fieldPlaceLabel,
  flawByKey,
  textureByKey,
} from "./game/catalog";

export type Piece = ApiResponse<typeof api, "getState">["pieces"][number];

export type RawStoneState = "unopened" | "grinding" | "revealed";

export function rawStoneState(piece: Piece): RawStoneState {
  if (piece.identityRevealed) return "revealed";
  return piece.revealCoverage > 0 ? "grinding" : "unopened";
}

export const RAW_STATE_LABEL: Record<RawStoneState, string> = {
  unopened: "未开",
  grinding: "磨开中",
  revealed: "已磨透待雕",
};

/** Selector thumbnail for a partly-ground stone: the jade shows
 *  through exactly the window already ground, skin still covers the
 *  rest — coming back to it never looks like an untouched stone. */
export function GroundThumb({
  piece,
  className = "h-14 w-14",
}: {
  piece: Piece;
  className?: string;
}) {
  const skinPath = useMemo(() => {
    const revealed = new Set(piece.revealMask);
    let d = "";
    for (let idx = 0; idx < 400; idx++) {
      if (revealed.has(idx)) continue;
      const x = idx % 20;
      const y = Math.floor(idx / 20);
      d += `M${x} ${y}h1v1h-1Z`;
    }
    return d;
  }, [piece.revealMask]);
  const skin = fieldByKey(piece.fieldKey)?.skin ?? ["#a99c86", "#6f6355"];
  return (
    <span
      className={`relative mx-auto block overflow-hidden rounded-xl ring-1 ring-[var(--border)] ${className}`}
    >
      <SlabArt
        colorKey={piece.colorKey}
        textureKey={piece.textureKey}
        flawKey={piece.flawKey}
        seed={piece.seed}
        className="absolute inset-0 h-full w-full"
      />
      <svg
        viewBox="0 0 20 20"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        aria-hidden
      >
        <path d={skinPath} fill={skin[0]} />
        <path d={skinPath} fill={skin[1]} opacity="0.35" />
      </svg>
    </span>
  );
}

/** Plain-language hints from the window already ground — never the
 *  hidden colour/texture names themselves. */
export function windowHints(piece: Piece): string[] {
  const f = piece.flags;
  const hints: string[] = [];
  if (f.green) hints.push("窗口见绿");
  if (f.white) hints.push("窗口多白肉");
  if (f.crack) hints.push("窗口见裂");
  if (f.cotton) hints.push("窗口见棉");
  if (f.snow) hints.push("雪花棉飘着");
  if (f.fineTexture) hints.push("种水看着细腻");
  if (f.rareHint) hints.push("有稀有色的迹象");
  return hints;
}

/** One stone's thumbnail, honest to how far it has been ground:
 *  skin for unopened, the ground window for grinding, the cut face
 *  only once ground through. */
function PieceThumb({
  piece,
  className = "h-20 w-20",
  textureSize = 192,
}: {
  piece: Piece;
  className?: string;
  textureSize?: number;
}) {
  const state = rawStoneState(piece);
  if (state === "unopened") {
    return (
      <StoneArt
        field={fieldByKey(piece.fieldKey) ?? fieldByKey("mu-na")!}
        seed={piece.seed}
        grams={piece.grams}
        skinSigns={piece.skinSigns}
        className={`mx-auto ${className}`}
      />
    );
  }
  if (state === "grinding") {
    return <GroundThumb piece={piece} className={className} />;
  }
  return (
    <CutStoneArt
      colorKey={piece.colorKey}
      textureKey={piece.textureKey}
      flawKey={piece.flawKey}
      seed={piece.seed}
      textureSize={textureSize}
      className={`mx-auto ${className}`}
    />
  );
}

function stoneTitle(piece: Piece): string {
  return piece.identityRevealed
    ? `${textureByKey(piece.textureKey).name}${colorByKey(piece.colorKey).name}明料`
    : `${fieldByKey(piece.fieldKey)?.name ?? ""}原石`;
}

/** The full card for one stone inside an opened group (or search
 *  results): progress, prices, and the way onward — 擦石 / 放造型 /
 *  学习卡. */
function StoneCard({
  piece: p,
  fmt,
  onGoGrind,
  onOpenLearningCard,
}: {
  piece: Piece;
  fmt: (n: number) => string;
  onGoGrind: (pieceId: number) => void;
  onOpenLearningCard: (pieceId: number) => void;
}) {
  const state = rawStoneState(p);
  const field = fieldByKey(p.fieldKey);
  const pct = Math.round(p.revealCoverage * 100);
  const title = stoneTitle(p);
  const hints = state === "grinding" ? windowHints(p) : [];
  return (
    <article
      aria-label={`${title}，${RAW_STATE_LABEL[state]}，${field ? fieldOriginLabel(field) : ""}，${p.grams}克，磨开${pct}%，买家出价${p.currentBid}金币`}
      className="flex flex-col rounded-3xl bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]"
    >
      <div className="relative">
        <PieceThumb piece={p} />
        <span
          className={`absolute left-0 top-0 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${
            state === "revealed"
              ? "bg-emerald-100 text-emerald-900 ring-emerald-300"
              : state === "grinding"
                ? "bg-amber-100 text-amber-900 ring-amber-300"
                : "bg-[var(--surface-2)] text-[var(--dim)] ring-[var(--border)]"
          }`}
        >
          {RAW_STATE_LABEL[state]}
        </span>
      </div>
      <p className="mt-1.5 truncate text-center font-display text-[15px] font-bold">
        {title}
      </p>
      <p className="truncate text-center text-xs text-[var(--dim)]">
        {field ? fieldOriginLabel(field) : "产地不详"} · {p.grams} 克
      </p>

      {p.identityRevealed ? (
        <p className="mt-1.5 flex flex-wrap justify-center gap-1">
          {[
            colorByKey(p.colorKey).name,
            textureByKey(p.textureKey).name,
            flawByKey(p.flawKey).name,
          ].map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-medium ring-1 ring-[var(--border)]"
            >
              {tag}
            </span>
          ))}
        </p>
      ) : state === "grinding" ? (
        <p className="mt-1.5 flex flex-wrap justify-center gap-1">
          {hints.length > 0 ? (
            hints.map((hint) => (
              <span
                key={hint}
                className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900 ring-1 ring-amber-200"
              >
                {hint}
              </span>
            ))
          ) : (
            <span className="text-[11px] text-[var(--dim)]">
              窗口还看不出名堂
            </span>
          )}
        </p>
      ) : (
        <p className="mt-1.5 text-center text-[11px] text-[var(--dim)]">
          内部未知，磨开才知道
        </p>
      )}

      <div
        className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`打磨进度 ${pct}%`}
      >
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <dl className="mt-2 space-y-0.5 text-xs tabular-nums">
        <div className="flex justify-between">
          <dt className="text-[var(--dim)]">打磨进度</dt>
          <dd className="font-medium">{pct}%</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[var(--dim)]">买入价</dt>
          <dd className="font-medium">
            {p.purchasePrice === 0 ? "免费领的" : `${fmt(p.purchasePrice)} 金币`}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[var(--dim)]">买家出价</dt>
          <dd className="font-bold text-[var(--gold)]">
            {fmt(p.currentBid)} 金币
          </dd>
        </div>
        {p.bestBid > p.currentBid && (
          <div className="flex justify-between">
            <dt className="text-[var(--dim)]">最高出过</dt>
            <dd className="font-medium">{fmt(p.bestBid)} 金币</dd>
          </div>
        )}
      </dl>

      {state === "revealed" && (
        <button
          type="button"
          onClick={() => onOpenLearningCard(p.id)}
          aria-label={`查看${title}的学习卡`}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--surface-2)] px-3 py-2.5 text-sm font-semibold ring-1 ring-[var(--border)] transition active:scale-[0.98]"
        >
          <GraduationCap className="h-4 w-4 text-[var(--gold)]" aria-hidden />
          学习卡
        </button>
      )}
      <button
        type="button"
        onClick={() => onGoGrind(p.id)}
        aria-label={
          state === "revealed"
            ? `去给${title}放造型雕刻`
            : state === "grinding"
              ? `继续擦${title}，已磨开${pct}%`
              : `去擦开${title}`
        }
        className={`${state === "revealed" ? "mt-2" : "mt-3"} flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-2.5 text-sm font-semibold text-[var(--on-accent)] transition active:scale-[0.98]`}
      >
        <Gem className="h-4 w-4" aria-hidden />
        {state === "revealed"
          ? "去放造型"
          : state === "grinding"
            ? "继续擦石"
            : "去擦石"}
      </button>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* 分类 grouping                                                       */
/* ------------------------------------------------------------------ */

type Dimension = "state" | "color" | "texture" | "field";

const DIMENSIONS: { key: Dimension; label: string; icon: LucideIcon; hint: string }[] = [
  { key: "state", label: "按状态", icon: Layers, hint: "按打磨进度归类：未开、磨开中、已磨透待雕。" },
  {
    key: "color",
    label: "按颜色",
    icon: Palette,
    hint: "相同颜色归一类；还没磨透的都在「未开·未知」，磨透后自动归到它的颜色类。",
  },
  {
    key: "texture",
    label: "按种水",
    icon: Waves,
    hint: "相同种水归一类，从高到低排；还没磨透的都在「未开·未知」，磨透后自动归类。",
  },
  { key: "field", label: "按产地", icon: MapPin, hint: "相同产地归一类，看看哪座场口的料子存得最多。" },
];

const UNKNOWN_GROUP_KEY = "__unknown__";

interface StoneGroup {
  key: string;
  title: string;
  subtitle: string;
  /** ordering value within the dimension (state order, or -mult) */
  rank: number;
  unknown: boolean;
  pieces: Piece[];
}

const STATE_ORDER: RawStoneState[] = ["unopened", "grinding", "revealed"];
const STATE_SUBTITLE: Record<RawStoneState, string> = {
  unopened: "内部未知，磨开才知道",
  grinding: "窗口已开，接着擦",
  revealed: "可以放造型雕刻了",
};

/** Which group a stone belongs to under a dimension. Colour/texture
 *  grouping reads the hidden identity only once the stone is ground
 *  through; before that every stone is simply 「未开·未知」. */
function groupOf(
  piece: Piece,
  dimension: Dimension,
): { key: string; title: string; subtitle: string; rank: number; unknown: boolean } {
  if (dimension === "state") {
    const state = rawStoneState(piece);
    return {
      key: state,
      title: RAW_STATE_LABEL[state],
      subtitle: STATE_SUBTITLE[state],
      rank: STATE_ORDER.indexOf(state),
      unknown: false,
    };
  }
  if (dimension === "field") {
    const field = fieldByKey(piece.fieldKey);
    return {
      key: piece.fieldKey,
      title: field ? fieldOriginLabel(field) : "产地不详",
      subtitle: field ? `${field.area} · ${field.kind}` : "",
      rank: 0,
      unknown: false,
    };
  }
  if (!piece.identityRevealed) {
    return {
      key: UNKNOWN_GROUP_KEY,
      title: "未开·未知",
      subtitle: "还没磨透，磨透后自动归类",
      rank: 0,
      unknown: true,
    };
  }
  if (dimension === "color") {
    const color = colorByKey(piece.colorKey);
    return {
      key: color.key,
      title: color.name,
      subtitle: `${color.family} · ${color.rarity}`,
      rank: -color.mult,
      unknown: false,
    };
  }
  const texture = textureByKey(piece.textureKey);
  return {
    key: texture.key,
    title: texture.name,
    subtitle: texture.group,
    rank: -texture.mult,
    unknown: false,
  };
}

function buildGroups(pieces: Piece[], dimension: Dimension): StoneGroup[] {
  const map = new Map<string, StoneGroup>();
  for (const p of pieces) {
    const info = groupOf(p, dimension);
    const existing = map.get(info.key);
    if (existing) existing.pieces.push(p);
    else map.set(info.key, { ...info, pieces: [p] });
  }
  const groups = [...map.values()];
  groups.sort((a, b) => {
    // the unknown pile always sits last, however big it grows
    if (a.unknown !== b.unknown) return a.unknown ? 1 : -1;
    if (dimension === "state") return a.rank - b.rank;
    if (dimension === "texture") return a.rank - b.rank;
    // colour / field: biggest piles first, finer kinds break ties
    if (b.pieces.length !== a.pieces.length)
      return b.pieces.length - a.pieces.length;
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.title.localeCompare(b.title, "zh-CN");
  });
  return groups;
}

/** Compact state breakdown for a group, e.g. 已磨透 3 · 磨开中 1.
 *  Empty when every stone shares one state (the subtitle covers it). */
function stateBreakdown(pieces: Piece[]): string {
  const counts: Record<RawStoneState, number> = {
    unopened: 0,
    grinding: 0,
    revealed: 0,
  };
  for (const p of pieces) counts[rawStoneState(p)]++;
  const present = STATE_ORDER.filter((s) => counts[s] > 0);
  if (present.length <= 1) return "";
  return present
    .map((s) => `${s === "revealed" ? "已磨透" : RAW_STATE_LABEL[s]} ${counts[s]}`)
    .join(" · ");
}

/** One 分类 group on the warehouse front page: representative
 *  thumbnails, name, count — tap to open it and look inside. */
function GroupCard({
  group,
  fmt,
  onOpen,
}: {
  group: StoneGroup;
  fmt: (n: number) => string;
  onOpen: () => void;
}) {
  const reps = useMemo(
    () =>
      [...group.pieces]
        .sort((a, b) => b.currentBid - a.currentBid)
        .slice(0, 3),
    [group.pieces],
  );
  const totalGrams = group.pieces.reduce((sum, p) => sum + p.grams, 0);
  const topBid = group.pieces.reduce((m, p) => Math.max(m, p.currentBid), 0);
  const breakdown = stateBreakdown(group.pieces);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`打开「${group.title}」分类，共${group.pieces.length}块，点开仔细看`}
      className="flex w-full items-center gap-3 rounded-3xl bg-[var(--surface)] p-3 text-left ring-1 ring-[var(--border)] transition active:scale-[0.99]"
    >
      <span className="flex shrink-0 -space-x-4" aria-hidden>
        {reps.map((p, i) => (
          <span
            key={p.id}
            className="relative rounded-2xl bg-[var(--surface-2)] p-0.5 ring-2 ring-[var(--surface)]"
            style={{ zIndex: reps.length - i }}
          >
            <PieceThumb piece={p} className="h-12 w-12" textureSize={128} />
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="font-display text-lg font-bold leading-snug">
            {group.title}
          </span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${
              group.unknown
                ? "bg-[var(--surface-2)] text-[var(--dim)] ring-[var(--border)]"
                : "bg-emerald-100 text-emerald-900 ring-emerald-300"
            }`}
          >
            {group.pieces.length} 块
          </span>
        </span>
        <span className="mt-0.5 block truncate text-xs text-[var(--dim)]">
          {group.subtitle}
          {breakdown ? ` · ${breakdown}` : ""}
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed tabular-nums text-[var(--dim)]">
          共 {fmt(totalGrams)} 克 · 最高出价{" "}
          <span className="font-bold text-[var(--gold)]">{fmt(topBid)} 金币</span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-center gap-0.5 text-[var(--dim)]">
        <ChevronRight className="h-5 w-5" aria-hidden />
        <span className="text-[11px]">点开看</span>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */

interface WarehouseProps {
  rawPieces: Piece[];
  carvedCount: number;
  fmt: (n: number) => string;
  onGoGrind: (pieceId: number) => void;
  onGoStall: () => void;
  /** open a ground-through stone's 学习卡 */
  onOpenLearningCard: (pieceId: number) => void;
}

type StateFilter = "all" | RawStoneState;
type SortKey = "newest" | "bid" | "coverage" | "grams";

const STATE_FILTERS: { key: StateFilter; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "unopened", label: "未开" },
  { key: "grinding", label: "磨开中" },
  { key: "revealed", label: "已磨透待雕" },
];

/** Render in pages so a warehouse of hundreds stays smooth. */
const GROUP_PAGE = 30;
const STONE_PAGE = 24;

export function Warehouse({
  rawPieces,
  carvedCount,
  fmt,
  onGoGrind,
  onGoStall,
  onOpenLearningCard,
}: WarehouseProps) {
  const [dimension, setDimension] = useState<Dimension>("state");
  const [openGroupKey, setOpenGroupKey] = useState<string | null>(null);
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [fieldFilter, setFieldFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [groupShow, setGroupShow] = useState(GROUP_PAGE);
  const [stoneShow, setStoneShow] = useState(STONE_PAGE);

  const counts = useMemo(() => {
    const c: Record<RawStoneState, number> = {
      unopened: 0,
      grinding: 0,
      revealed: 0,
    };
    for (const p of rawPieces) c[rawStoneState(p)]++;
    return c;
  }, [rawPieces]);

  const fieldsPresent = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of rawPieces) {
      const f = fieldByKey(p.fieldKey);
      if (f && !seen.has(f.key)) seen.set(f.key, fieldOriginLabel(f));
    }
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1], "zh-CN"));
  }, [rawPieces]);

  const searching = query.trim().length > 0;

  /** Stones passing the state/field filters and the search text,
   *  in the chosen sort order. Grouping and search results both
   *  read from this list. */
  const visible = useMemo(() => {
    const q = query.trim();
    const list = rawPieces.filter((p) => {
      if (stateFilter !== "all" && rawStoneState(p) !== stateFilter) return false;
      if (fieldFilter !== "all" && p.fieldKey !== fieldFilter) return false;
      if (q) {
        const f = fieldByKey(p.fieldKey);
        const haystack = [
          f ? fieldOriginLabel(f) : "",
          f ? fieldPlaceLabel(f) : "",
          RAW_STATE_LABEL[rawStoneState(p)],
          // only a ground-through stone may be searched by its insides
          p.identityRevealed ? colorByKey(p.colorKey).name : "",
          p.identityRevealed ? textureByKey(p.textureKey).name : "",
          p.identityRevealed ? flawByKey(p.flawKey).name : "",
          ...windowHints(p),
        ].join(" ");
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    const sorted = [...list];
    if (sort === "newest") sorted.sort((a, b) => b.id - a.id);
    else if (sort === "bid") sorted.sort((a, b) => b.currentBid - a.currentBid);
    else if (sort === "coverage")
      sorted.sort((a, b) => b.revealCoverage - a.revealCoverage);
    else sorted.sort((a, b) => b.grams - a.grams);
    return sorted;
  }, [rawPieces, stateFilter, fieldFilter, query, sort]);

  const groups = useMemo(
    () => buildGroups(visible, dimension),
    [visible, dimension],
  );
  const openGroup =
    openGroupKey && !searching
      ? (groups.find((g) => g.key === openGroupKey) ?? null)
      : null;

  // back to the first page whenever the view changes underneath
  useEffect(() => {
    setGroupShow(GROUP_PAGE);
  }, [dimension, stateFilter, fieldFilter]);
  useEffect(() => {
    setStoneShow(STONE_PAGE);
  }, [dimension, openGroupKey, query, stateFilter, fieldFilter, sort]);

  const dimensionMeta =
    DIMENSIONS.find((d) => d.key === dimension) ?? DIMENSIONS[0]!;

  const clearFilters = () => {
    setStateFilter("all");
    setFieldFilter("all");
    setQuery("");
    setOpenGroupKey(null);
  };

  const stoneGrid = (pieces: Piece[]) => (
    <>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {pieces.slice(0, stoneShow).map((p) => (
          <StoneCard
            key={p.id}
            piece={p}
            fmt={fmt}
            onGoGrind={onGoGrind}
            onOpenLearningCard={onOpenLearningCard}
          />
        ))}
      </div>
      {pieces.length > stoneShow && (
        <button
          type="button"
          onClick={() => setStoneShow((n) => n + STONE_PAGE)}
          aria-label={`再显示更多石头，还剩${pieces.length - stoneShow}块`}
          className="mt-4 w-full rounded-full bg-[var(--surface)] py-3 text-sm font-semibold ring-1 ring-[var(--border)] transition active:scale-[0.99]"
        >
          再显示 {Math.min(STONE_PAGE, pieces.length - stoneShow)} 块（还剩{" "}
          {pieces.length - stoneShow} 块）
        </button>
      )}
    </>
  );

  return (
    <section aria-label="料子仓库">
      <div className="relative mt-4 overflow-hidden rounded-[28px] bg-[var(--stage)] px-5 pb-5 pt-5 text-[var(--stage-text)] shadow-lg">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-44"
          style={{
            background:
              "radial-gradient(ellipse 75% 90% at 50% 0%, rgba(110,231,183,.22), transparent 70%)",
          }}
          aria-hidden
        />
        <div className="relative text-center">
          <p className="flex items-center justify-center gap-1.5 text-xs tracking-[0.45em] text-emerald-200/85">
            <WarehouseIcon className="h-4 w-4" aria-hidden />
            料 子 仓 库
          </p>
          <h2 className="font-display mt-1.5 text-2xl font-bold tracking-wide">
            存着慢慢磨，不急着卖
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-emerald-50/85">
            买下的原石都收在这里，同类的归成一类，点开一类仔细看里面的石头，
            不用再一块一块翻。磨开的窗口一直保持原样，
            磨透的料子都有专属学习卡。
          </p>
        </div>
        <div className="relative mx-auto mt-4 grid max-w-md grid-cols-4 gap-2 text-center">
          {(
            [
              ["未开", counts.unopened],
              ["磨开中", counts.grinding],
              ["已磨透", counts.revealed],
              ["已雕成品", carvedCount],
            ] as const
          ).map(([label, n]) => (
            <div
              key={label}
              className="rounded-2xl bg-black/28 px-1 py-2.5 ring-1 ring-emerald-300/25"
            >
              <p className="font-display text-xl font-bold leading-tight text-amber-200">
                {n}
              </p>
              <p className="text-[11px] text-emerald-50/80">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 分类维度 */}
      <div
        className="mt-4 grid grid-cols-4 gap-1 rounded-full bg-[var(--surface-2)] p-1 ring-1 ring-[var(--border)]"
        role="group"
        aria-label="仓库分类方式"
      >
        {DIMENSIONS.map(({ key, label, icon: Icon }) => {
          const active = dimension === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              aria-label={`${label}分类`}
              onClick={() => {
                setDimension(key);
                setOpenGroupKey(null);
              }}
              className={`flex items-center justify-center gap-1 rounded-full px-1 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-[var(--accent)] text-[var(--on-accent)] shadow"
                  : "text-[var(--dim)]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {label}
            </button>
          );
        })}
      </div>
      <p className="mt-2 px-1 text-xs leading-relaxed text-[var(--dim)]">
        {dimensionMeta.hint}
      </p>

      {/* 筛选与搜索 */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="按状态筛选">
        {STATE_FILTERS.map(({ key, label }) => {
          const n =
            key === "all" ? rawPieces.length : counts[key as RawStoneState];
          const active = stateFilter === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setStateFilter(key);
                setOpenGroupKey(null);
              }}
              className={`rounded-full px-3.5 py-2 text-sm font-semibold ring-1 transition ${
                active
                  ? "bg-[var(--accent)] text-[var(--on-accent)] ring-[var(--accent)]"
                  : "bg-[var(--surface)] text-[var(--dim)] ring-[var(--border)]"
              }`}
            >
              {label} {n}
            </button>
          );
        })}
      </div>
      <div className="mt-2.5 flex gap-2">
        <label className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dim)]"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜产地/颜色，跨分类找"
            aria-label="搜索仓库料子"
            className="w-full rounded-full bg-[var(--surface)] py-2.5 pl-9 pr-3 text-sm ring-1 ring-[var(--border)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </label>
        <select
          value={fieldFilter}
          onChange={(e) => {
            setFieldFilter(e.target.value);
            setOpenGroupKey(null);
          }}
          aria-label="按产地筛选"
          className="max-w-[7.5rem] shrink-0 rounded-full bg-[var(--surface)] px-3 py-2.5 text-sm ring-1 ring-[var(--border)]"
        >
          <option value="all">全部产地</option>
          {fieldsPresent.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          aria-label="排序方式"
          className="shrink-0 rounded-full bg-[var(--surface)] px-3 py-2.5 text-sm ring-1 ring-[var(--border)]"
        >
          <option value="newest">最近买入</option>
          <option value="bid">出价最高</option>
          <option value="coverage">磨开最多</option>
          <option value="grams">分量最重</option>
        </select>
      </div>

      {rawPieces.length === 0 ? (
        <div className="mt-6 rounded-3xl bg-[var(--surface)] px-6 py-10 text-center ring-1 ring-[var(--border)]">
          <PackageOpen className="mx-auto h-10 w-10 text-[var(--dim)]" aria-hidden />
          <p className="mt-3 font-medium">仓库还是空的</p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            去石摊买块原石吧，买下就自动收进仓库，
            不想马上磨就先存着，磨透了还能看它的学习卡。
          </p>
          <button
            type="button"
            onClick={onGoStall}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-6 py-2.5 font-semibold text-[var(--on-accent)]"
          >
            <Store className="h-4 w-4" aria-hidden />
            去石摊挑石头
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-6 rounded-3xl bg-[var(--surface)] px-6 py-8 text-center ring-1 ring-[var(--border)]">
          <p className="font-medium">没有符合条件的料子</p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            换个状态、产地或关键词再找找；未开的石头搜不到颜色——里面是什么谁也不知道。
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 rounded-full bg-[var(--surface-2)] px-5 py-2 text-sm font-medium ring-1 ring-[var(--border)]"
          >
            清除筛选
          </button>
        </div>
      ) : searching ? (
        /* 搜索：跨分类平铺结果 */
        <div className="mt-4">
          <div className="flex items-center gap-2 rounded-2xl bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]">
            <Search className="h-4 w-4 shrink-0 text-[var(--dim)]" aria-hidden />
            <p className="min-w-0 flex-1 truncate text-sm">
              搜索「{query.trim()}」· 跨分类找到{" "}
              <span className="font-bold">{visible.length}</span> 块
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="清除搜索，回到分类"
              className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold ring-1 ring-[var(--border)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
              回到分类
            </button>
          </div>
          {stoneGrid(visible)}
        </div>
      ) : openGroup ? (
        /* 点开的一类：仔细看里面的石头 */
        <div className="mt-4">
          <div className="rounded-3xl bg-[var(--surface)] px-4 py-3.5 ring-1 ring-[var(--border)]">
            <button
              type="button"
              onClick={() => setOpenGroupKey(null)}
              aria-label={`返回${dimensionMeta.label}的分类列表`}
              className="flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-3.5 py-2 text-sm font-semibold ring-1 ring-[var(--border)] transition active:scale-[0.98]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              返回分类
            </button>
            <p className="mt-3 text-xs text-[var(--dim)]">
              仓库 · {dimensionMeta.label}分类
            </p>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h3 className="font-display text-2xl font-bold">{openGroup.title}</h3>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900 ring-1 ring-emerald-300">
                共 {openGroup.pieces.length} 块
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
              {openGroup.subtitle}
              {stateBreakdown(openGroup.pieces)
                ? ` · ${stateBreakdown(openGroup.pieces)}`
                : ""}
              {" · 共 "}
              {fmt(openGroup.pieces.reduce((s, p) => s + p.grams, 0))} 克 · 最高出价{" "}
              {fmt(openGroup.pieces.reduce((m, p) => Math.max(m, p.currentBid), 0))}{" "}
              金币
            </p>
          </div>
          {stoneGrid(openGroup.pieces)}
        </div>
      ) : (
        /* 分类组列表：先看类，点开再看石头 */
        <div className="mt-4">
          <p className="px-1 text-sm text-[var(--dim)]">
            共 <span className="font-bold text-[var(--text)]">{groups.length}</span> 类 ·{" "}
            {visible.length} 块，点开一类仔细看里面的石头
          </p>
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
            {groups.slice(0, groupShow).map((g) => (
              <GroupCard
                key={g.key}
                group={g}
                fmt={fmt}
                onOpen={() => setOpenGroupKey(g.key)}
              />
            ))}
          </div>
          {groups.length > groupShow && (
            <button
              type="button"
              onClick={() => setGroupShow((n) => n + GROUP_PAGE)}
              aria-label={`再显示更多分类，还剩${groups.length - groupShow}类`}
              className="mt-4 w-full rounded-full bg-[var(--surface)] py-3 text-sm font-semibold ring-1 ring-[var(--border)] transition active:scale-[0.99]"
            >
              再显示 {Math.min(GROUP_PAGE, groups.length - groupShow)} 类（还剩{" "}
              {groups.length - groupShow} 类）
            </button>
          )}
        </div>
      )}
    </section>
  );
}
