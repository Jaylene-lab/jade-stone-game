import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Droplets, FlipHorizontal2, Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import type { ApiResponse } from "./api";
import type { api } from "./api";
import { PieceArt, featureTags } from "./JadeArt";
import {
  colorByKey,
  fieldByKey,
  fieldOriginLabel,
  fieldPlaceLabel,
  flawByKey,
  shapeByKey,
  textureByKey,
} from "./game/catalog";

export type AlbumPiece = ApiResponse<typeof api, "getState">["albumPieces"][number];

/* ================= 放大查看：双指捏合 / 拖动 / 双击 / 按钮 ================= */

export function Zoomable({
  children,
  className = "",
  label,
}: {
  children: ReactNode;
  className?: string;
  label: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    startDist: number;
    startScale: number;
    lastX: number;
    lastY: number;
    moved: number;
    downAt: number;
  } | null>(null);
  const lastTap = useRef(0);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const scaleRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });

  const apply = (nextScale: number, nextOffset: { x: number; y: number }) => {
    const s = Math.min(4.5, Math.max(1, nextScale));
    const box = boxRef.current;
    const maxX = box ? ((s - 1) * box.clientWidth) / 2 : 0;
    const maxY = box ? ((s - 1) * box.clientHeight) / 2 : 0;
    const o =
      s <= 1.01
        ? { x: 0, y: 0 }
        : {
            x: Math.min(maxX, Math.max(-maxX, nextOffset.x)),
            y: Math.min(maxY, Math.max(-maxY, nextOffset.y)),
          };
    scaleRef.current = s;
    offsetRef.current = o;
    setScale(s);
    setOffset(o);
  };

  const centerOf = () => {
    const pts = [...pointers.current.values()];
    if (pts.length < 2) return null;
    const [a, b] = [pts[0]!, pts[1]!];
    return {
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setDragging(true);
    const c = centerOf();
    gesture.current = {
      startDist: c?.dist ?? 0,
      startScale: scaleRef.current,
      lastX: c?.x ?? e.clientX,
      lastY: c?.y ?? e.clientY,
      moved: 0,
      downAt: Date.now(),
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (pointers.current.size >= 2) {
      const c = centerOf();
      if (!c || g.startDist === 0) return;
      g.moved += Math.abs(c.x - g.lastX) + Math.abs(c.y - g.lastY);
      apply((g.startScale * c.dist) / g.startDist, {
        x: offsetRef.current.x + (c.x - g.lastX),
        y: offsetRef.current.y + (c.y - g.lastY),
      });
      g.lastX = c.x;
      g.lastY = c.y;
    } else if (scaleRef.current > 1.01) {
      g.moved += Math.abs(e.clientX - g.lastX) + Math.abs(e.clientY - g.lastY);
      apply(scaleRef.current, {
        x: offsetRef.current.x + (e.clientX - g.lastX),
        y: offsetRef.current.y + (e.clientY - g.lastY),
      });
      g.lastX = e.clientX;
      g.lastY = e.clientY;
    } else {
      g.moved += Math.abs(e.clientX - g.lastX) + Math.abs(e.clientY - g.lastY);
      g.lastX = e.clientX;
      g.lastY = e.clientY;
    }
  };

  const endPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      setDragging(false);
      gesture.current = null;
      // 双击 / 双击放大缩小
      if (g && g.moved < 12 && Date.now() - g.downAt < 350) {
        const now = Date.now();
        if (now - lastTap.current < 380) {
          lastTap.current = 0;
          apply(scaleRef.current > 1.4 ? 1 : 2.6, { x: 0, y: 0 });
        } else {
          lastTap.current = now;
        }
      }
      if (scaleRef.current <= 1.05) apply(1, { x: 0, y: 0 });
    } else {
      const c = centerOf();
      const [only] = [...pointers.current.values()];
      gesture.current = {
        startDist: c?.dist ?? 0,
        startScale: scaleRef.current,
        lastX: c?.x ?? only?.x ?? 0,
        lastY: c?.y ?? only?.y ?? 0,
        moved: 99,
        downAt: Date.now(),
      };
    }
  };

  const zoomBy = (factor: number) =>
    apply(scaleRef.current * factor, offsetRef.current);

  return (
    <div
      ref={boxRef}
      role="img"
      aria-label={label}
      className={`relative touch-none select-none overflow-hidden ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onWheel={(e) => {
        apply(scaleRef.current * (e.deltaY < 0 ? 1.12 : 0.89), offsetRef.current);
      }}
    >
      <div
        className="flex h-full w-full items-center justify-center"
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
          transition: dragging ? "none" : "transform .28s cubic-bezier(.2,.9,.3,1)",
          cursor: scale > 1.01 ? (dragging ? "grabbing" : "grab") : "zoom-in",
        }}
      >
        {children}
      </div>
      <div
        className="absolute bottom-2 right-2 z-10 flex items-center gap-1"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {scale > 1.01 && (
          <span className="rounded-full bg-black/55 px-2 py-1 text-[11px] font-medium tabular-nums text-white">
            {Math.round(scale * 100)}%
          </span>
        )}
        <button
          type="button"
          aria-label="放大"
          onClick={() => zoomBy(1.45)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition active:scale-90"
        >
          <ZoomIn className="h-4.5 w-4.5" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="缩小"
          onClick={() => zoomBy(1 / 1.45)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition active:scale-90"
        >
          <ZoomOut className="h-4.5 w-4.5" aria-hidden />
        </button>
        {scale > 1.01 && (
          <button
            type="button"
            aria-label="还原大小"
            onClick={() => apply(1, { x: 0, y: 0 })}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition active:scale-90"
          >
            <Maximize2 className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      {scale <= 1.01 && (
        <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/45 px-2 py-1 text-[11px] text-white/90">
          双指捏合或双击放大看细节
        </span>
      )}
    </div>
  );
}

/* ================= 成品图册：册页、题诗、印章 ================= */

/** Original short verses per carving shape (two lines each). */
const SHAPE_POEMS: Record<string, [string, string]> = {
  "ping-an-kou": ["圆圆一扣系红绳", "岁岁平安入梦中"],
  leaf: ["金枝斜倚玉叶新", "节节高升报早春"],
  gourd: ["藤上葫芦藏福禄", "人间好事一壶收"],
  "fu-gua": ["福瓜垂蔓子孙多", "绵绵瓜瓞乐如何"],
  "fu-dou": ["三颗福豆连中元", "青云直上不须言"],
  "zhu-jie": ["虚心有节凌云志", "步步登高向碧天"],
  "shou-tao": ["瑶池寿桃呈膝下", "福寿双全岁月长"],
  "lian-hua": ["出淤泥而不染尘", "清风明月伴莲心"],
  "cat-paw": ["小小肉垫软如云", "一掌拍开烦恼门"],
  cat: ["橘白小猫抱金来", "招财进宝笑颜开"],
  buddha: ["大肚能容天下事", "笑口常开福自来"],
  guanyin: ["慈眉低垂听世音", "一身清净护平安"],
  "wu-shi-pai": ["无事二字值千金", "平安无事即是福"],
  "shan-shui": ["方寸之间藏山水", "云起松间听瀑声"],
  "ru-yi": ["如意如意称心意", "事事顺遂岁岁安"],
  pixiu: ["貔貅只进不出门", "财源滚滚入家门"],
  "jin-chan": ["金蟾口衔明月钱", "财源广进福满堂"],
  "bai-cai": ["玉白菜上百财来", "清清白白守家财"],
  "ring-face": ["小小蛋面凝翠光", "指间一抹春水长"],
  earrings: ["双葫芦坠耳边摇", "步步生莲步步娇"],
  beads: ["圆珠一串颗颗圆", "念念不忘是团圆"],
  bangle: ["腕上明月一轮圆", "玉润生辉伴流年"],
  seal: ["受命于天既寿昌", "方寸之间镇山河"],
  "shan-zi": ["大料雕成小山川", "松下听泉忘岁年"],
  "mu-dan": ["牡丹花开富贵来", "国色天香入玉怀"],
  "mei-hua": ["梅花傲雪报春早", "五福临门喜眉梢"],
  "pu-tao": ["葡萄垂串子孙多", "硕果累累乐如何"],
  "shi-zi": ["柿子红透挂枝头", "事事如意不用愁"],
  "yu-tu": ["玉兔望月思故乡", "月圆人圆两相望"],
  "xiong-mao": ["熊猫抱竹憨态生", "黑白分明是国宝"],
  "da-xiang": ["太平有象兆吉祥", "福禄安康岁月长"],
  "yu-yu": ["玉鱼游水年年余", "富足常乐庆有余"],
  "hu-die": ["蝴蝶双飞花间舞", "破茧成蝶向天涯"],
  "yuan-bao": ["元宝一锭招财来", "金玉满堂福满怀"],
  "yu-bi": ["玉璧圆圆礼苍天", "平安圆满度流年"],
  "yu-suo": ["长命锁住小平安", "富贵荣华伴一生"],
  "yu-shan": ["玉扇轻摇清风来", "扇面山水入怀开"],
  "xiang-lu": ["香炉袅袅青烟起", "鼎盛千秋福满堂"],
};

const FAMILY_LINES: Record<string, string> = {
  翠绿系: "一泓翠色凝成玉",
  晴水蓝系: "晴水一湾入玉来",
  紫罗兰系: "紫气东来满堂春",
  红黄系: "红黄暖色照人间",
  白黑系: "素心一片冰雪清",
  多彩系: "几色同辉映一玉",
};

function textureLine(clarity: number): string {
  if (clarity >= 0.95) return "透如玻璃起荧光";
  if (clarity >= 0.75) return "冰清玉洁水头足";
  if (clarity >= 0.5) return "糯化胶润起温光";
  if (clarity >= 0.3) return "温润细腻如糯汤";
  return "质朴温厚有古意";
}

function poemFor(piece: AlbumPiece): string[] {
  const shape = SHAPE_POEMS[piece.shapeKey ?? ""] ?? ["匠心雕琢出新样", "玉成器兮有文章"];
  const color = colorByKey(piece.colorKey);
  const texture = textureByKey(piece.textureKey);
  return [shape[0], shape[1], FAMILY_LINES[color.family] ?? "翠色天成不可言", textureLine(texture.clarity)];
}

function sealText(piece: AlbumPiece): string {
  const rarity = colorByKey(piece.colorKey).rarity;
  if (rarity === "传说") return "镇馆之宝";
  if (rarity === "珍品") return "珍藏雅玩";
  if (rarity === "稀有") return "翠馆雅玩";
  return "翠馆藏玉";
}

function statusLabel(): string {
  // the album only holds pieces collected in the museum
  return "博物馆展出中";
}

function carvedDate(piece: AlbumPiece): string {
  const d = new Date(piece.createdAt);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 朱红印章：白文四字，微微歪一点，像真盖上去的。 */
function Seal({ text, size = 44 }: { text: string; size?: number }) {
  const chars = [...text].slice(0, 4);
  return (
    <span
      aria-hidden
      className="seal-stamp grid shrink-0 grid-cols-2 place-items-center rounded-[4px] font-display font-bold text-[#f9ecdc] shadow-[0_2px_6px_rgba(120,30,20,.35)]"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.34,
        lineHeight: 1.05,
        transform: "rotate(-4deg)",
        background:
          "radial-gradient(circle at 32% 28%, #c0452f, #a52f21 62%, #8e281b)",
        boxShadow: "inset 0 0 0 2px rgba(249,236,220,.35), 0 2px 6px rgba(120,30,20,.35)",
      }}
    >
      {chars.map((c, i) => (
        <span key={i}>{c}</span>
      ))}
    </span>
  );
}

/** 册页背景：远山、旭日、竹影、流云——都用这件玉自己的颜色晕染。 */
function PageBackdrop({ piece }: { piece: AlbumPiece }) {
  const color = colorByKey(piece.colorKey);
  const deep = color.stops[2];
  const mid = color.stops[1];
  return (
    <svg
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden
    >
      {/* 旭日 */}
      <circle cx="72" cy="62" r="30" fill={mid} opacity="0.32" />
      <circle cx="72" cy="62" r="21" fill={mid} opacity="0.38" />
      {/* 流云 */}
      <g fill="none" stroke={deep} strokeWidth="2" opacity="0.28" strokeLinecap="round">
        <path d="M118 52h54M132 64h40" />
        <path d="M238 36h46M250 47h32" />
      </g>
      {/* 远山三叠 */}
      <path d="M0 236 L70 176 L128 220 L196 158 L268 222 L330 182 L400 232 L400 300 L0 300 Z" fill={deep} opacity="0.1" />
      <path d="M0 262 L92 208 L168 252 L248 196 L322 250 L400 214 L400 300 L0 300 Z" fill={deep} opacity="0.14" />
      <path d="M0 286 L110 244 L210 282 L300 240 L400 278 L400 300 L0 300 Z" fill={deep} opacity="0.18" />
      {/* 竹影（右上角垂下） */}
      <g stroke={deep} strokeWidth="2.4" fill={deep} opacity="0.5" strokeLinecap="round">
        <path d="M392 -6 C384 44 372 84 354 118" fill="none" />
        <path d="M378 40 C362 30 346 28 332 34 C344 44 362 47 378 40 Z" stroke="none" opacity="0.75" />
        <path d="M370 70 C354 62 338 62 326 68 C338 77 355 78 370 70 Z" stroke="none" opacity="0.65" />
        <path d="M384 18 C372 6 358 2 346 5 C355 15 370 20 384 18 Z" stroke="none" opacity="0.8" />
        <path d="M360 100 C346 94 332 95 322 101 C332 108 347 108 360 100 Z" stroke="none" opacity="0.55" />
      </g>
      {/* 飞鸟 */}
      <g fill="none" stroke="#5a4a32" strokeWidth="1.8" strokeLinecap="round" opacity="0.55">
        <path d="M150 84 q6-6 12 0 q6-6 12 0" />
        <path d="M196 66 q5-5 10 0 q5-5 10 0" />
      </g>
    </svg>
  );
}

const PAPER =
  "linear-gradient(160deg,#faf4e2 0%,#f5ecd2 55%,#efe0bd 100%)";
const INK = "#33301f";
const INK_DIM = "#7a6f52";

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] tracking-[0.18em]" style={{ color: INK_DIM }}>
        {label}
      </p>
      <p className="truncate font-display text-[13px] font-semibold" style={{ color: INK }}>
        {value}
      </p>
    </div>
  );
}

function pieceTitle(piece: AlbumPiece): string {
  const shape = shapeByKey(piece.shapeKey ?? "")?.name ?? "玉件";
  return `${textureByKey(piece.textureKey).name}${colorByKey(piece.colorKey).name}${shape}`;
}

function AlbumPage({
  piece,
  fmt,
  onOpen,
}: {
  piece: AlbumPiece;
  fmt: (n: number) => string;
  onOpen: (p: AlbumPiece) => void;
}) {
  const color = colorByKey(piece.colorKey);
  const texture = textureByKey(piece.textureKey);
  const field = fieldByKey(piece.fieldKey);
  const shape = shapeByKey(piece.shapeKey ?? "");
  const poem = poemFor(piece);
  return (
    <button
      type="button"
      onClick={() => onOpen(piece)}
      aria-label={`查看成品图册：${pieceTitle(piece)}，${statusLabel()}，估价${piece.value}金币`}
      className="group relative block w-full overflow-hidden rounded-md text-left shadow-[0_10px_28px_rgba(60,45,15,.22)] ring-1 ring-[#c9b98a] transition active:scale-[0.99]"
      style={{ background: PAPER }}
    >
      <PageBackdrop piece={piece} />
      {/* 双线边框 */}
      <span className="pointer-events-none absolute inset-2 rounded-sm border border-[#a98f57]/70" aria-hidden />
      <span className="pointer-events-none absolute inset-[13px] rounded-sm border border-[#a98f57]/40" aria-hidden />

      <span className="relative flex gap-1 px-5 pb-4 pt-5">
        <span className="flex min-w-0 flex-1 flex-col items-center">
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
            className="h-40 w-40 drop-shadow-[0_14px_16px_rgba(70,55,20,.3)] sm:h-48 sm:w-48"
          />
          {/* 木座 */}
          <span className="-mt-2 block h-2 w-28 rounded-[50%] bg-[#6b4a2f]/85 shadow" aria-hidden />
          <span
            className="mt-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
            style={{
              color: "#7a4a12",
              background: "rgba(217,164,65,.22)",
            }}
          >
            {statusLabel()} · 估价 {fmt(piece.value)} 金币
          </span>
        </span>

        {/* 竖排题字 + 题诗 + 印章 */}
        <span className="flex shrink-0 flex-row-reverse items-start gap-2.5 pr-1">
          <span
            className="font-display text-[19px] font-bold leading-snug tracking-[0.14em]"
            style={{ writingMode: "vertical-rl", color: INK }}
          >
            {pieceTitle(piece)}
          </span>
          <span
            className="font-display text-[12.5px] leading-relaxed tracking-[0.22em]"
            style={{ writingMode: "vertical-rl", color: "#5d543a" }}
          >
            {poem[0]}，{poem[1]}。
          </span>
          <span className="mt-1 flex flex-col items-center gap-2">
            <Seal text={sealText(piece)} size={40} />
            <span
              className="text-[10px] tracking-[0.3em]"
              style={{ writingMode: "vertical-rl", color: INK_DIM }}
            >
              {color.rarity}
            </span>
          </span>
        </span>
      </span>

      <span className="relative mx-5 mb-5 grid grid-cols-4 gap-2 border-t border-[#a98f57]/45 pt-3">
        <InfoCell label="造型" value={shape?.name ?? "—"} />
        <InfoCell label="颜色" value={color.name} />
        <InfoCell label="种水" value={texture.name} />
        <InfoCell label="产地" value={field ? fieldOriginLabel(field) : "—"} />
      </span>
    </button>
  );
}

export function FinishedAlbum({
  pieces,
  fmt,
  onUnplace,
  onSell,
  busy,
}: {
  /** only pieces collected in the museum — sold and warehoused pieces
   *  never enter the album */
  pieces: AlbumPiece[];
  fmt: (n: number) => string;
  onUnplace: (p: AlbumPiece) => void;
  onSell: (p: AlbumPiece) => void;
  busy: boolean;
}) {
  const [openId, setOpenId] = useState<number | null>(null);
  const sorted = [...pieces].sort((a, b) => b.value - a.value);
  const open = pieces.find((p) => p.id === openId) ?? null;
  const totalValue = pieces.reduce((sum, p) => sum + p.value, 0);

  if (pieces.length === 0) {
    return (
      <div
        className="relative mt-4 overflow-hidden rounded-md px-6 py-12 text-center shadow ring-1 ring-[#c9b98a]"
        style={{ background: PAPER }}
      >
        <span className="pointer-events-none absolute inset-2 rounded-sm border border-[#a98f57]/70" aria-hidden />
        <p className="relative font-display text-xl font-bold" style={{ color: INK }}>
          成品图册还空着
        </p>
        <p className="relative mx-auto mt-2 max-w-xs text-sm leading-relaxed" style={{ color: INK_DIM }}>
          这本图册只收你收藏在博物馆里的成品。把雕好的玉摆上博物馆展台，
          它就会收进图册——配上山水、题诗和印章。
        </p>
        <span className="relative mt-5 flex justify-center">
          <Seal text="翠馆藏玉" size={48} />
        </span>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-sm font-medium text-[var(--on-accent)]">
          博物馆馆藏 {pieces.length}
        </span>
        <span className="ml-auto text-sm text-[var(--dim)]">
          共 {pieces.length} 件 · 总估价 {fmt(totalValue)}
        </span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {sorted.map((p) => (
          <AlbumPage key={p.id} piece={p} fmt={fmt} onOpen={(piece) => setOpenId(piece.id)} />
        ))}
      </div>

      {open && (
        <AlbumDetailModal
          piece={open}
          fmt={fmt}
          busy={busy}
          onClose={() => setOpenId(null)}
          onUnplace={() => {
            onUnplace(open);
            setOpenId(null);
          }}
          onSell={() => {
            onSell(open);
            setOpenId(null);
          }}
        />
      )}
    </div>
  );
}

function AlbumDetailModal({
  piece,
  fmt,
  busy,
  onClose,
  onUnplace,
  onSell,
}: {
  piece: AlbumPiece;
  fmt: (n: number) => string;
  busy: boolean;
  onClose: () => void;
  onUnplace: () => void;
  onSell: () => void;
}) {
  const color = colorByKey(piece.colorKey);
  const texture = textureByKey(piece.textureKey);
  const field = fieldByKey(piece.fieldKey);
  const shape = shapeByKey(piece.shapeKey ?? "");
  const poem = poemFor(piece);
  const tags = featureTags(piece.seed, piece.colorKey, piece.textureKey, piece.flawKey);
  const [flipped, setFlipped] = useState(false);
  const [wet, setWet] = useState(true);
  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`成品图册：${pieceTitle(piece)}`}
      onClick={onClose}
    >
      <div
        className="rise-in relative max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-t-md pb-safe shadow-2xl ring-1 ring-[#c9b98a] sm:rounded-md"
        style={{ background: PAPER }}
        onClick={(e) => e.stopPropagation()}
      >
        <PageBackdrop piece={piece} />
        <span className="pointer-events-none absolute inset-2 rounded-sm border border-[#a98f57]/70" aria-hidden />
        <span className="pointer-events-none absolute inset-[13px] rounded-sm border border-[#a98f57]/40" aria-hidden />

        <div className="relative px-6 pb-6 pt-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-display text-[26px] font-bold leading-tight" style={{ color: INK }}>
                {pieceTitle(piece)}
              </h3>
              <p className="mt-0.5 text-[13px]" style={{ color: INK_DIM }}>
                {shape?.desc} · {statusLabel()}
              </p>
            </div>
            <button
              type="button"
              aria-label="关闭图册页"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6b4a2f]/12"
              style={{ color: INK }}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <Zoomable
            label={`${pieceTitle(piece)}放大图`}
            className="mt-2 h-[320px] rounded-sm sm:h-[360px]"
          >
            <div
              className="transition-transform duration-500"
              style={{
                transform: flipped
                  ? "perspective(900px) rotateY(180deg)"
                  : "perspective(900px) rotateY(0deg)",
                transformStyle: "preserve-3d",
              }}
            >
              <PieceArt
                rich
                wet={wet}
                colorKey={piece.colorKey}
                textureKey={piece.textureKey}
                flawKey={piece.flawKey}
                shapeKey={piece.shapeKey}
                seed={piece.seed}
                placeX={piece.placeX}
                placeY={piece.placeY}
                placeScale={piece.placeScale}
                placeRot={piece.placeRot}
                className="h-[300px] w-[300px] drop-shadow-[0_18px_20px_rgba(70,55,20,.32)] sm:h-[340px] sm:w-[340px]"
              />
            </div>
          </Zoomable>
          <div className="mx-auto -mt-3 h-2.5 w-36 rounded-[50%] bg-[#6b4a2f]/85 shadow" aria-hidden />
          <div className="mt-3 flex items-center justify-center gap-1.5">
            <button
              type="button"
              aria-pressed={flipped}
              aria-label={flipped ? "翻回正面" : "翻面看成品背面"}
              onClick={() => setFlipped((f) => !f)}
              className="flex items-center gap-1 rounded-full bg-[#6b4a2f]/12 px-3.5 py-1.5 text-sm ring-1 ring-[#a98f57]/50 transition active:scale-95"
              style={{ color: INK }}
            >
              <FlipHorizontal2 className="h-4 w-4" aria-hidden />
              {flipped ? "背面 · 翻回正面" : "翻面看背面"}
            </button>
            <button
              type="button"
              aria-pressed={wet}
              aria-label={wet ? "擦干，干放看成品" : "喷水看成品，湿润状态"}
              onClick={() => setWet((w) => !w)}
              className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-sm ring-1 transition active:scale-95 ${
                wet
                  ? "bg-sky-500 font-bold text-white ring-sky-400"
                  : "bg-[#6b4a2f]/12 ring-[#a98f57]/50"
              }`}
              style={wet ? undefined : { color: INK }}
            >
              <Droplets className="h-4 w-4" aria-hidden />
              {wet ? "湿润中" : "喷水看"}
            </button>
          </div>

          {/* 题诗 + 题词 + 印章 */}
          <div className="mt-5 flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1 font-display text-[14.5px] leading-[1.9] tracking-[0.06em]" style={{ color: "#433d28" }}>
              <p>{poem[0]}，{poem[1]}。</p>
              <p>{poem[2]}，{poem[3]}。</p>
              <p className="mt-2 text-[12.5px] tracking-[0.18em]" style={{ color: INK_DIM }}>
                {carvedDate(piece)} · 于翠馆亲手打磨
              </p>
            </div>
            <Seal text={sealText(piece)} size={56} />
          </div>

          {tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-[#6b4a2f]/10 px-2.5 py-1 text-xs ring-1 ring-[#a98f57]/50"
                  style={{ color: "#5d4a26" }}
                >
                  {t}
                </span>
              ))}
            </div>
          )}

          <div className="mt-5 grid grid-cols-4 gap-x-2 gap-y-3.5 border-t border-[#a98f57]/45 pt-4">
            <InfoCell label="造型" value={shape?.name ?? "—"} />
            <InfoCell label="颜色" value={`${color.name} · ${color.rarity}`} />
            <InfoCell label="种水" value={texture.name} />
            <InfoCell label="产地" value={field ? fieldOriginLabel(field) : "—"} />
            <InfoCell label="克重" value={`${piece.grams} 克`} />
            <InfoCell label="工艺" value={piece.craft ? `${Math.round(piece.craft * 100)} 分` : "—"} />
            <InfoCell label="瑕疵" value={flawByKey(piece.flawKey).name} />
            <InfoCell label="估价" value={`${fmt(piece.value)} 金币`} />
          </div>
          <p className="mt-3 text-[13px] leading-relaxed" style={{ color: INK_DIM }}>
            {color.desc}
            {field ? `产自${fieldPlaceLabel(field)}（${field.skinDesc}），${field.specialty}。` : ""}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onUnplace}
              disabled={busy}
              className="rounded-full bg-[#6b4a2f]/14 px-5 py-2.5 font-medium disabled:opacity-50"
              style={{ color: INK }}
            >
              从展台取下
            </button>
            <button
              type="button"
              onClick={onSell}
              disabled={busy}
              className="rounded-full bg-amber-400 px-5 py-2.5 font-semibold text-amber-950 disabled:opacity-50"
            >
              卖掉 · +{fmt(piece.value)}
            </button>
          </div>
          <p className="mt-2.5 text-xs" style={{ color: INK_DIM }}>
            从展台取下或卖掉后，这件玉就不再收在图册里啦。
          </p>
        </div>
      </div>
    </div>
  );
}
