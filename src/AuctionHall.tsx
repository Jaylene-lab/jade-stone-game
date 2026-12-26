import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Crown, Gavel, Hammer, Radio } from "lucide-react";
import type { ApiResponse } from "./api";
import type { api } from "./api";
import { StoneArt } from "./JadeArt";
import {
  AppraisalOverlay,
  AppraisalPanel,
  useAppraisal,
  type AppraisalHandlers,
  type AppraisalProgress,
  type AppraisalRecord,
} from "./Appraisal";
import { fieldByKey, fieldOriginLabel } from "./game/catalog";
/* 自由喊价输入的限制与 game/actions.ts 里 placeAuctionBid 的
   request schema 保持一致（正整数，上限一千万）。 */
const BID_AMOUNT_FIELD = {
  type: "number",
  min: 1,
  max: 10_000_000,
  step: 1,
  required: true,
} as const;

type Auction = ApiResponse<typeof api, "getState">["auction"];
type BidResult = ApiResponse<typeof api, "placeAuctionBid">;
type BuyoutResult = ApiResponse<typeof api, "buyoutAuction">;
type GiveUpResult = ApiResponse<typeof api, "giveUpAuction">;
type AuctionEvent = BidResult["events"][number];

export type AuctionSound =
  | "bid"
  | "fold"
  | "hesitate"
  | "warn"
  | "gavel"
  | "gasp"
  | "applause";

interface AuctionHallProps {
  coins: number;
  gameDay: number;
  auction: Auction;
  fmt: (n: number) => string;
  bidding: boolean;
  onBid: (amount: number) => Promise<BidResult>;
  onBuyout: () => Promise<BuyoutResult>;
  onGiveUp: () => Promise<GiveUpResult>;
  onGoGrind: (pieceId: number) => void;
  onSound?: (kind: AuctionSound) => void;
  appraisalProgress?: AppraisalProgress;
  appraisalRecords?: AppraisalRecord[];
  appraisalHandlers?: AppraisalHandlers;
  onGoGrowth?: () => void;
}

/* ------------------------------------------------------------------ */
/* The people in the hall. Each rival keeps the same paddle number,   */
/* seat look and hometown every day, so regulars become familiar.     */
/* ------------------------------------------------------------------ */

interface Persona {
  short: string;
  title: string;
  paddle: string;
  skin: string;
  hair: string;
  hairStyle: "short" | "long" | "bun" | "slick" | "grey";
  outfit: string;
  trim: string;
  accessory: "glasses" | "silver" | "pearl" | "thanaka" | "chain" | "loupe" | "none";
}

const PERSONAS: Record<string, Persona> = {
  "广东藏家老陈": {
    short: "老陈", title: "广州藏家", paddle: "18",
    skin: "#e8b98d", hair: "#8d8d8d", hairStyle: "grey",
    outfit: "#7a2e2a", trim: "#d9b26a", accessory: "glasses",
  },
  "云南玉商阿依": {
    short: "阿依", title: "腾冲玉商", paddle: "36",
    skin: "#d99e6f", hair: "#1d1712", hairStyle: "long",
    outfit: "#0f6e5c", trim: "#e8e3d3", accessory: "silver",
  },
  "台湾收藏家林姐": {
    short: "林姐", title: "台北藏家", paddle: "52",
    skin: "#f0c8a4", hair: "#2a1c14", hairStyle: "bun",
    outfit: "#5b3a6e", trim: "#c9a7d9", accessory: "pearl",
  },
  "缅甸矿主吴吞": {
    short: "吴吞", title: "帕敢矿主", paddle: "07",
    skin: "#c98a5a", hair: "#14100c", hairStyle: "short",
    outfit: "#37424a", trim: "#8fa3ad", accessory: "thanaka",
  },
  "北京玩家赵总": {
    short: "赵总", title: "北京玩家", paddle: "66",
    skin: "#eec39b", hair: "#191919", hairStyle: "slick",
    outfit: "#22304f", trim: "#d9b26a", accessory: "chain",
  },
  "揭阳雕刻大师黄师傅": {
    short: "黄师傅", title: "揭阳大师", paddle: "29",
    skin: "#e2ac7e", hair: "#4a4238", hairStyle: "short",
    outfit: "#5c4a33", trim: "#a68a5f", accessory: "loupe",
  },
};

const PLAYER_PERSONA: Persona = {
  short: "你", title: "本场主角", paddle: "88",
  skin: "#f0c8a4", hair: "#241a12", hairStyle: "short",
  outfit: "#0a6e4c", trim: "#f3d98b", accessory: "none",
};

function personaFor(name: string): Persona {
  const known = PERSONAS[name];
  if (known) return known;
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return {
    short: name.slice(-2),
    title: "行家",
    paddle: String(10 + (hash % 80)),
    skin: "#e8b98d",
    hair: "#2a1c14",
    hairStyle: "short",
    outfit: "#44503f",
    trim: "#d9b26a",
    accessory: "none",
  };
}

function shortName(name: string): string {
  if (name === "你") return "88号";
  return personaFor(name).short;
}

/* ------------------------------------------------------------------ */
/* Figures                                                             */
/* ------------------------------------------------------------------ */

function Bust({ persona, dimmed, shaking }: { persona: Persona; dimmed: boolean; shaking: boolean }) {
  const { skin, hair, hairStyle, outfit, trim, accessory } = persona;
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden>
      {hairStyle === "long" && (
        <path d="M22 30 C20 52 22 66 26 76 L54 76 C58 66 60 52 58 30 C58 16 22 16 22 30Z" fill={hair} />
      )}
      {/* shoulders / outfit */}
      <path d="M6 80 C8 63 22 55 40 55 C58 55 72 63 74 80 Z" fill={outfit} />
      <path d="M32 56 L40 68 L48 56 L44 54 L40 60 L36 54 Z" fill={trim} opacity="0.9" />
      <circle cx="40" cy="72" r="1.8" fill={trim} />
      {/* neck + head */}
      <rect x="35.5" y="44" width="9" height="13" rx="3" fill={skin} />
      <g className={shaking ? "head-shake" : undefined}>
        <circle cx="25" cy="34" r="3.4" fill={skin} />
        <circle cx="55" cy="34" r="3.4" fill={skin} />
        <ellipse cx="40" cy="33" rx="15" ry="17" fill={skin} />
        {hairStyle === "bun" && <circle cx="40" cy="13" r="7" fill={hair} />}
        {hairStyle === "slick" ? (
          <path d="M25 32 C24 17 34 13 42 14 C53 15 56 22 55 32 C52 23 46 20 38 21 C31 22 27 25 25 32Z" fill={hair} />
        ) : (
          <path d="M25 33 C24 18 32 14 40 14 C48 14 56 18 55 33 C53 24 48 20 40 20 C32 20 27 24 25 33Z" fill={hair} />
        )}
        {accessory === "thanaka" && (
          <>
            <circle cx="30" cy="39" r="4.6" fill="#f2e3b8" opacity="0.85" />
            <circle cx="50" cy="39" r="4.6" fill="#f2e3b8" opacity="0.85" />
          </>
        )}
        {/* face */}
        <circle cx="34" cy="34" r="1.7" fill="#241a12" />
        <circle cx="46" cy="34" r="1.7" fill="#241a12" />
        <path d="M30.5 29.5 Q34 27.8 37.5 29.5" stroke="#241a12" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <path d="M42.5 29.5 Q46 27.8 49.5 29.5" stroke="#241a12" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        {dimmed ? (
          <path d="M35.5 45 Q40 42.8 44.5 45" stroke="#8a5a3a" strokeWidth="1.7" fill="none" strokeLinecap="round" />
        ) : (
          <path d="M35.5 43.5 Q40 46.8 44.5 43.5" stroke="#8a5a3a" strokeWidth="1.7" fill="none" strokeLinecap="round" />
        )}
        {accessory === "glasses" && (
          <g stroke="#2c2c2c" strokeWidth="1.6" fill="rgba(255,255,255,0.14)">
            <circle cx="34" cy="34" r="6" />
            <circle cx="46" cy="34" r="6" />
            <path d="M40 31.5 Q40 30 40 31.5" fill="none" />
            <line x1="39.6" y1="32" x2="40.4" y2="32" strokeLinecap="round" />
          </g>
        )}
        {accessory === "silver" && (
          <>
            <circle cx="24.5" cy="40" r="2.2" fill="#e8e8ec" />
            <circle cx="55.5" cy="40" r="2.2" fill="#e8e8ec" />
            <circle cx="50" cy="19" r="2" fill="#e8e8ec" />
          </>
        )}
        {accessory === "pearl" && (
          <>
            <circle cx="24.8" cy="39" r="1.9" fill="#f6efe2" />
            <circle cx="55.2" cy="39" r="1.9" fill="#f6efe2" />
          </>
        )}
      </g>
      {accessory === "pearl" && (
        <g fill="#f6efe2">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const a = Math.PI * (0.18 + (i / 6) * 0.64);
            return <circle key={i} cx={40 + Math.cos(a) * 11} cy={52 + Math.sin(a) * 7} r="1.7" />;
          })}
        </g>
      )}
      {accessory === "silver" && (
        <path d="M31 54 Q40 63 49 54" stroke="#e8e8ec" strokeWidth="2" fill="none" />
      )}
      {accessory === "chain" && (
        <>
          <path d="M31 54 Q40 65 49 54" stroke="#e7c25e" strokeWidth="2.6" fill="none" />
          <circle cx="40" cy="62.5" r="2.6" fill="#e7c25e" />
        </>
      )}
      {accessory === "loupe" && (
        <>
          <path d="M33 55 L40 66 L47 55" stroke="#2c2118" strokeWidth="1.3" fill="none" />
          <circle cx="40" cy="69" r="4.4" fill="rgba(190,225,235,0.5)" stroke="#8a6b42" strokeWidth="1.8" />
        </>
      )}
    </svg>
  );
}

type PaddleState = "up" | "mid" | "down";

function Seat({
  persona,
  label,
  paddleState,
  waving,
  dimmed,
  shaking,
  glowing,
  tag,
  tagGold,
  big,
}: {
  persona: Persona;
  label: string;
  paddleState: PaddleState;
  waving: boolean;
  dimmed: boolean;
  shaking: boolean;
  glowing: boolean;
  tag: string | null;
  tagGold: boolean;
  big?: boolean;
}) {
  const paddleTransform =
    paddleState === "up"
      ? "translateY(-30px) rotate(-5deg)"
      : paddleState === "mid"
        ? "translateY(-13px) rotate(-13deg)"
        : "translateY(15px) rotate(9deg)";
  return (
    <div
      className={`relative flex shrink-0 flex-col items-center ${big ? "w-[76px] sm:w-[92px]" : "w-[64px] sm:w-[80px]"}`}
      aria-label={label}
    >
      {/* paddle */}
      <div
        className="absolute -right-1.5 top-3 z-20 transition-transform duration-500 ease-[cubic-bezier(0.2,1.4,0.4,1)]"
        style={{ transform: paddleTransform }}
        aria-hidden
      >
        <div className={waving ? "paddle-wave" : undefined}>
          <div
            className={`flex items-center justify-center rounded-lg border-2 font-display font-black shadow-lg ${
              big
                ? "h-12 w-10 border-amber-300 bg-gradient-to-b from-amber-200 to-amber-400 text-base text-amber-950"
                : "h-10 w-8 border-amber-200/80 bg-gradient-to-b from-[#fdf6e0] to-[#e9d9ae] text-sm text-[#5c4312]"
            } ${dimmed ? "opacity-45 saturate-50" : ""}`}
          >
            {persona.paddle}
          </div>
          <div className="mx-auto h-5 w-1.5 rounded bg-[#6b4a26]" />
        </div>
      </div>
      {/* bust */}
      <div
        className={`relative ${big ? "h-[76px] w-[76px] sm:h-[92px] sm:w-[92px]" : "h-16 w-16 sm:h-20 sm:w-20"} transition-all duration-500 ${
          dimmed ? "opacity-45 saturate-[0.35]" : ""
        } ${glowing ? "drop-shadow-[0_0_14px_rgba(251,191,36,0.75)]" : "drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)]"}`}
      >
        <Bust persona={persona} dimmed={dimmed} shaking={shaking} />
      </div>
      {tag && (
        <span
          className={`absolute -top-1.5 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 py-px text-[10px] font-bold shadow ${
            tagGold ? "bg-amber-400 text-amber-950" : "bg-black/70 text-white/70 ring-1 ring-white/20"
          }`}
        >
          {tag}
        </span>
      )}
      {/* nameplate */}
      <div
        className={`mt-1 w-full rounded-md px-1 py-1 text-center leading-tight ${
          big ? "bg-amber-400/95 text-amber-950" : "bg-black/55 text-amber-50 ring-1 ring-white/12"
        } ${dimmed ? "opacity-55" : ""}`}
      >
        <span className="block whitespace-nowrap text-xs font-bold">{persona.short}</span>
        <span className={`block whitespace-nowrap text-[10px] ${big ? "text-amber-900/80" : "text-amber-50/60"}`}>
          {persona.title}
        </span>
      </div>
    </div>
  );
}

function Auctioneer({ hammer }: { hammer: "idle" | "raised" | "down" }) {
  const angle = hammer === "raised" ? -52 : hammer === "down" ? 20 : -8;
  const armStyle: CSSProperties = {
    transform: `rotate(${angle}deg)`,
    transformOrigin: "94px 88px",
    transformBox: "view-box",
    transition:
      hammer === "down" ? "transform 0.13s ease-in" : "transform 0.38s cubic-bezier(0.2,1.2,0.4,1)",
  };
  return (
    <svg viewBox="0 0 130 150" className="h-full w-full" aria-hidden>
      {/* torso: dark suit, white shirt, red bowtie */}
      <path d="M28 150 C30 112 44 96 65 96 C86 96 100 112 102 150 Z" fill="#1d2b26" />
      <path d="M52 97 L65 124 L78 97 L70 94 L65 104 L60 94 Z" fill="#f5f1e6" />
      <path d="M52 97 L65 124 L58 150 L42 150 C44 124 47 108 52 97Z" fill="#16211c" />
      <path d="M78 97 L65 124 L72 150 L88 150 C86 124 83 108 78 97Z" fill="#16211c" />
      <g fill="#b3312a">
        <path d="M65 102 L53 96 L53 109 Z" />
        <path d="M65 102 L77 96 L77 109 Z" />
        <rect x="61.5" y="98.5" width="7" height="7.5" rx="2" />
      </g>
      <rect x="84" y="118" width="9" height="5" rx="1" fill="#f3d98b" transform="rotate(-8 88 120)" />
      {/* left arm resting toward the podium */}
      <path d="M34 104 C24 118 22 132 28 146 L40 146 C36 132 38 118 44 108 Z" fill="#1d2b26" />
      <circle cx="34" cy="147" r="5.5" fill="#eec39b" />
      {/* neck + head */}
      <rect x="59" y="76" width="12" height="20" rx="4" fill="#e8b98d" />
      <circle cx="46" cy="58" r="4.5" fill="#eec39b" />
      <circle cx="84" cy="58" r="4.5" fill="#eec39b" />
      <ellipse cx="65" cy="56" rx="19" ry="22" fill="#eec39b" />
      <path d="M46 54 C44 34 54 28 65 28 C76 28 86 34 84 54 C82 42 76 37 65 37 C54 37 48 42 46 54Z" fill="#3a332c" />
      <path d="M46 54 C45 44 48 38 52 35 C49 42 49 48 50 54Z" fill="#8d8578" />
      <circle cx="57.5" cy="57" r="2.1" fill="#241a12" />
      <circle cx="72.5" cy="57" r="2.1" fill="#241a12" />
      <path d="M53 51.5 Q57.5 49.5 62 51.5" stroke="#241a12" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M68 51.5 Q72.5 49.5 77 51.5" stroke="#241a12" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <ellipse cx="65" cy="70" rx="4.6" ry="3.4" fill="#9c4a38" />
      {/* headset + mic boom */}
      <path d="M45 52 C45 32 85 32 85 52" stroke="#222" strokeWidth="3" fill="none" />
      <rect x="41" y="50" width="7" height="13" rx="3" fill="#222" />
      <path d="M45 62 C50 72 56 75 61 74" stroke="#222" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <circle cx="62" cy="74" r="2.8" fill="#222" />
      {/* right arm + gavel */}
      <g style={armStyle}>
        <path d="M88 96 C98 90 106 82 110 72 L120 78 C115 92 106 102 96 108 Z" fill="#1d2b26" />
        <circle cx="114" cy="75" r="6" fill="#eec39b" />
        <g transform="rotate(38 114 75)">
          <rect x="111.5" y="44" width="5" height="34" rx="2.4" fill="#7a4f24" />
          <rect x="100" y="32" width="28" height="13" rx="5" fill="#8a5a2a" />
          <rect x="100" y="32" width="6" height="13" rx="3" fill="#6e451e" />
          <rect x="122" y="32" width="6" height="13" rx="3" fill="#6e451e" />
          <rect x="111" y="32" width="6" height="13" fill="#c9a24d" />
        </g>
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The hall                                                            */
/* ------------------------------------------------------------------ */

interface Display {
  price: number;
  leader: string;
  rivalsOut: string[];
  status: "open" | "won" | "lost";
  finalPrice: number | null;
}

function snapshot(a: Auction): Display {
  return {
    price: a.currentBid,
    leader: a.leaderName,
    rivalsOut: a.rivalsOut,
    status: a.status,
    finalPrice: a.finalPrice,
  };
}

interface FeedEntry {
  key: number;
  kind: string;
  text: string;
}

export function AuctionHall({
  coins,
  gameDay,
  auction,
  fmt,
  bidding,
  onBid,
  onBuyout,
  onGiveUp,
  onGoGrind,
  onSound,
  appraisalProgress,
  appraisalRecords,
  appraisalHandlers,
  onGoGrowth,
}: AuctionHallProps) {
  const appraisal = useAppraisal(`auction-${auction.id}`);
  const field = fieldByKey(auction.fieldKey) ?? fieldByKey("pa-gan");
  const fieldName = field ? fieldOriginLabel(field) : "名产地";
  const reduced = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  const openingFeed = (a: Auction): FeedEntry[] => {
    if (a.status === "won")
      return [{ key: 1, kind: "won", text: `落槌成交！标王以 ${a.finalPrice ?? a.currentBid} 金币归88号` }];
    if (a.status === "lost")
      return [
        {
          key: 1,
          kind: "lost",
          text: `落槌成交，标王以 ${a.finalPrice ?? a.currentBid} 金币归${a.leaderName}`,
        },
      ];
    if (a.leaderName === "拍卖师起拍")
      return [
        {
          key: 1,
          kind: "call",
          text: `拍卖师宣布：本场标王，${fieldName}，${a.grams} 克，起拍价 ${a.startPrice} 金币`,
        },
        { key: 2, kind: "call", text: "四位行家已经就座，号牌在手——88号，就等你举牌了" },
      ];
    return [
      {
        key: 1,
        kind: "call",
        text: `竞价进行中：${a.leaderName}以 ${a.currentBid} 金币领先`,
      },
      ...(a.rivalsOut.length > 0
        ? [
            {
              key: 2,
              kind: "fold",
              text: `${a.rivalsOut.join("、")}已经退出竞价`,
            },
          ]
        : []),
    ];
  };

  const openingSpeech = (a: Auction): string => {
    if (a.status === "won") return "成交！标王归88号，恭喜恭喜！";
    if (a.status === "lost") return `标王归${shortName(a.leaderName)}了，明天还有一块新的。`;
    if (a.leaderName === "拍卖师起拍")
      return `本场标王，${fieldName} ${a.grams}克！起拍 ${fmt(a.startPrice)}，请出价——`;
    return `现在是${shortName(a.leaderName)}的 ${fmt(a.currentBid)}！88号，还跟不跟？`;
  };

  const [display, setDisplay] = useState<Display>(() => snapshot(auction));
  const [seats, setSeats] = useState<string[]>(() => [
    ...auction.rivalsIn,
    ...auction.rivalsOut,
  ]);
  const [feed, setFeed] = useState<FeedEntry[]>(() => openingFeed(auction));
  const [speech, setSpeech] = useState<string>(() => openingSpeech(auction));
  const [playing, setPlaying] = useState(false);
  const [activeBidder, setActiveBidder] = useState<string | null>(null);
  const [hesitating, setHesitating] = useState<string | null>(null);
  const [folding, setFolding] = useState<string | null>(null);
  const [hammer, setHammer] = useState<"idle" | "raised" | "down">(
    auction.status === "open" ? "idle" : "down",
  );
  const [stamp, setStamp] = useState<"won" | "lost" | null>(
    auction.status === "open" ? null : auction.status,
  );
  const [confetti, setConfetti] = useState(false);
  const [cheer, setCheer] = useState(false);
  const [flashAt, setFlashAt] = useState<number | null>(null);
  const [customBid, setCustomBid] = useState("");
  const [customError, setCustomError] = useState("");
  const [confirmBuyout, setConfirmBuyout] = useState(false);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);

  const feedKeyRef = useRef(100);
  const feedBoxRef = useRef<HTMLDivElement | null>(null);
  const cancelledRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const lastAuctionIdRef = useRef(auction.id);

  useEffect(() => {
    cancelledRef.current = false;
    const timers = timersRef.current;
    return () => {
      cancelledRef.current = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms);
    timersRef.current.push(t);
  };

  /* a new day = a new lot: reset the whole hall */
  useEffect(() => {
    if (lastAuctionIdRef.current === auction.id) return;
    lastAuctionIdRef.current = auction.id;
    setSeats([...auction.rivalsIn, ...auction.rivalsOut]);
    setFeed(openingFeed(auction));
    setSpeech(openingSpeech(auction));
    setDisplay(snapshot(auction));
    setStamp(auction.status === "open" ? null : auction.status);
    setHammer(auction.status === "open" ? "idle" : "down");
    setActiveBidder(null);
    setHesitating(null);
    setFolding(null);
    setConfetti(false);
    setCheer(false);
    setConfirmBuyout(false);
    setConfirmGiveUp(false);
    setCustomBid("");
    setCustomError("");
    // openingFeed/openingSpeech read the fresh auction only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auction]);

  /* keep the displayed price/leader in sync with the server whenever
     we are not mid-performance (during playback we stage it ourselves) */
  useEffect(() => {
    if (!playing) setDisplay(snapshot(auction));
  }, [auction, playing]);

  /* LED price counts up to the new bid */
  const [shownPrice, setShownPrice] = useState(auction.currentBid);
  const shownPriceRef = useRef(auction.currentBid);
  useEffect(() => {
    const from = shownPriceRef.current;
    const to = display.price;
    if (from === to) return;
    if (reduced) {
      shownPriceRef.current = to;
      setShownPrice(to);
      return;
    }
    if (!Number.isFinite(from) || Math.abs(from - to) > 10_000_000) {
      shownPriceRef.current = to;
      setShownPrice(to);
      return;
    }
    let raf = 0;
    let start: number | null = null;
    const tick = (t: number) => {
      if (start === null) start = t;
      const p = Math.min(1, Math.max(0, (t - start) / 550));
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(from + (to - from) * eased);
      shownPriceRef.current = v;
      setShownPrice(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [display.price, reduced]);

  /* feed keeps the latest call in view */
  useEffect(() => {
    const box = feedBoxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [feed]);

  /* audience camera flashes */
  const crowd = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const r = Math.sin(i * 127.1 + 311.7) * 43758.5453;
        const frac = r - Math.floor(r);
        return {
          left: 1 + i * 4.15 + frac * 1.6,
          size: 22 + Math.round(frac * 10),
          tone: ["#241a20", "#1d1626", "#2a1d18", "#182420"][i % 4] ?? "#241a20",
          delay: (frac * 2.4).toFixed(2),
          back: i % 2 === 0,
        };
      }),
    [],
  );
  useEffect(() => {
    if (reduced) return;
    const iv = window.setInterval(() => {
      setFlashAt(Math.floor(Math.random() * crowd.length));
      later(() => setFlashAt(null), 560);
    }, 2700);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, crowd.length]);

  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => {
        const r = Math.sin(i * 269.5 + 97.3) * 28001.8384;
        const frac = r - Math.floor(r);
        const r2 = Math.sin(i * 113.9 + 41.7) * 12543.123;
        const frac2 = r2 - Math.floor(r2);
        return {
          left: frac * 100,
          delay: frac2 * 0.9,
          w: 5 + Math.round(frac2 * 5),
          h: 8 + Math.round(frac * 7),
          color: ["#f3d98b", "#e7c25e", "#b3312a", "#17b57e", "#fdf6e0"][i % 5] ?? "#f3d98b",
          round: i % 4 === 0,
        };
      }),
    [],
  );

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, reduced ? Math.min(ms, 90) : ms);
    });

  const pushFeed = (kind: string, text: string) => {
    feedKeyRef.current += 1;
    const key = feedKeyRef.current;
    setFeed((prev) => [...prev.slice(-29), { key, kind, text }]);
  };

  const delayFor = (kind: string): number =>
    kind === "hesitate"
      ? 1350
      : kind === "warn"
        ? 1150
        : kind === "fold"
          ? 1000
          : kind === "call"
            ? 850
            : kind === "won" || kind === "lost"
              ? 700
              : 900;

  /** Play the server's stage directions beat by beat. The first event
   *  (the player's own move) was already shown optimistically. */
  const playEvents = async (events: AuctionEvent[], finalAuction: Auction) => {
    for (let i = 1; i < events.length; i += 1) {
      const e = events[i];
      if (!e || cancelledRef.current) return;
      pushFeed(e.kind, e.text);
      if (e.kind === "call") {
        setHammer("raised");
        setSpeech(e.text.replace(/^拍卖师：/, "").replace(/^全场哗然——拍卖师愣了一下：/, "全场哗然！"));
      } else if (e.kind === "hesitate") {
        setHesitating(e.who);
        setSpeech(`${shortName(e.who)}还在犹豫……`);
        onSound?.("hesitate");
      } else if (e.kind === "fold") {
        setFolding(e.who);
        setDisplay((d) => ({
          ...d,
          rivalsOut: d.rivalsOut.includes(e.who) ? d.rivalsOut : [...d.rivalsOut, e.who],
        }));
        setSpeech(`${shortName(e.who)}退出竞价。`);
        onSound?.("fold");
      } else if (e.kind === "rival-bid") {
        setActiveBidder(e.who);
        setDisplay((d) => ({ ...d, price: e.amount, leader: e.who }));
        setSpeech(`${shortName(e.who)}出价 ${fmt(e.amount)}！`);
        onSound?.("bid");
      } else if (e.kind === "warn") {
        setHammer("raised");
        setSpeech(e.text.replace(/^拍卖师环视全场：/, ""));
        onSound?.("warn");
      } else if (e.kind === "won") {
        setHammer("down");
        setStamp("won");
        setConfetti(true);
        setCheer(true);
        setSpeech("成交！标王归88号，恭喜恭喜！");
        onSound?.("gavel");
        later(() => onSound?.("applause"), 380);
        later(() => setConfetti(false), 3400);
        later(() => setCheer(false), 4200);
      } else if (e.kind === "lost") {
        setHammer("down");
        setStamp("lost");
        setActiveBidder(e.who);
        setSpeech(`成交，标王归${shortName(e.who)}。`);
        onSound?.("gavel");
      }
      await sleep(delayFor(e.kind));
      if (e.kind === "hesitate") setHesitating(null);
      if (e.kind === "fold") setFolding(null);
      if (e.kind === "rival-bid") setActiveBidder(null);
    }
    if (cancelledRef.current) return;
    setDisplay(snapshot(finalAuction));
    if (finalAuction.status === "open") setHammer("idle");
  };

  const busy = playing || bidding;
  const isOpen = display.status === "open";
  const inc = auction.minIncrement;
  const minBid = display.price + inc;
  // Never shout past the buyout — the same stone costs no more than
  // the 一口价, however hard the paddle goes up.
  const bidOptions = [
    { label: "跟价", amount: Math.min(display.price + inc, auction.buyoutPrice) },
    { label: "加码", amount: Math.min(display.price + inc * 3, auction.buyoutPrice) },
    { label: "豪掷", amount: Math.min(display.price + inc * 8, auction.buyoutPrice) },
  ];

  const runBid = async (amount: number) => {
    if (busy || !isOpen) return;
    setPlaying(true);
    setConfirmBuyout(false);
    setConfirmGiveUp(false);
    setCustomError("");
    setActiveBidder("你");
    setHammer("raised");
    setSpeech(`88号出价 ${fmt(amount)}！`);
    setDisplay((d) => ({ ...d, price: amount, leader: "你" }));
    pushFeed("player-bid", `88号举牌——你出价 ${amount} 金币`);
    onSound?.("bid");
    try {
      const result = await onBid(amount);
      await playEvents(result.events, result.auction);
    } catch {
      if (!cancelledRef.current) {
        setDisplay(snapshot(auction));
        setSpeech("刚才那一下没喊出去，再举一次牌试试。");
        setHammer("idle");
      }
    } finally {
      if (!cancelledRef.current) {
        setPlaying(false);
        setActiveBidder(null);
      }
    }
  };

  const runBuyout = async () => {
    if (busy || !isOpen) return;
    setPlaying(true);
    setConfirmBuyout(false);
    setActiveBidder("你");
    setHammer("raised");
    setSpeech(`一口价，${fmt(auction.buyoutPrice)}！`);
    setDisplay((d) => ({ ...d, price: auction.buyoutPrice, leader: "你" }));
    pushFeed("player-bid", `你站起身，直接喊出一口价：${auction.buyoutPrice}！`);
    onSound?.("gasp");
    try {
      const result = await onBuyout();
      await playEvents(result.events, result.auction);
    } catch {
      if (!cancelledRef.current) {
        setDisplay(snapshot(auction));
        setSpeech("一口价没喊成，再试一次。");
        setHammer("idle");
      }
    } finally {
      if (!cancelledRef.current) {
        setPlaying(false);
        setActiveBidder(null);
      }
    }
  };

  const runGiveUp = async () => {
    if (busy || !isOpen) return;
    setPlaying(true);
    setConfirmGiveUp(false);
    setActiveBidder(null);
    setSpeech("88号放下号牌，退出竞价。");
    pushFeed("call", "你放下号牌，退出竞价");
    onSound?.("fold");
    try {
      const result = await onGiveUp();
      await playEvents(result.events, result.auction);
    } catch {
      if (!cancelledRef.current) {
        setDisplay(snapshot(auction));
        setSpeech("没退成，再试一次。");
      }
    } finally {
      if (!cancelledRef.current) {
        setPlaying(false);
        setActiveBidder(null);
      }
    }
  };

  const submitCustomBid = () => {
    const amount = Number(customBid);
    if (!customBid.trim() || !Number.isFinite(amount) || amount <= 0) {
      setCustomError("先写个你想喊的价");
      return;
    }
    if (!Number.isInteger(amount)) {
      setCustomError("喊价要喊整数金币");
      return;
    }
    if (amount < minBid) {
      setCustomError(`至少要喊 ${fmt(minBid)} 金币，才能压过现在的价`);
      return;
    }
    if (amount > auction.buyoutPrice) {
      setCustomError(
        `喊过一口价啦——点下面「一口价拿下」只要 ${fmt(auction.buyoutPrice)} 金币，不用多花`,
      );
      return;
    }
    if (amount > coins) {
      setCustomError(`金币不够，你手头只有 ${fmt(coins)} 金币`);
      return;
    }
    setCustomBid("");
    void runBid(amount);
  };

  const leaderLabel =
    display.leader === "拍卖师起拍"
      ? "尚未有人出价"
      : display.leader === "你"
        ? "88号 · 你"
        : `${personaFor(display.leader).paddle}号 · ${shortName(display.leader)}`;

  const half = Math.ceil(seats.length / 2);
  const leftSeats = seats.slice(0, half);
  const rightSeats = seats.slice(half);

  const seatFor = (name: string) => {
    const persona = personaFor(name);
    const isLeader = display.leader === name;
    const isOut = display.rivalsOut.includes(name) && !isLeader;
    const isActive = activeBidder === name;
    const paddleState: PaddleState =
      isActive || isLeader ? "up" : hesitating === name ? "mid" : "down";
    const tag =
      display.status !== "open" && isLeader
        ? "拍得标王"
        : isLeader && isOpen
          ? "领先"
          : isOut
            ? "已退出"
            : null;
    return (
      <Seat
        key={name}
        persona={persona}
        label={`${name}，${persona.paddle}号牌${isOut ? "，已退出竞价" : isLeader ? "，当前领先" : ""}`}
        paddleState={paddleState}
        waving={isActive}
        dimmed={isOut}
        shaking={folding === name}
        glowing={isLeader && !isOut}
        tag={tag}
        tagGold={isLeader}
      />
    );
  };

  const playerIsLeader = display.leader === "你";
  const playerPaddle: PaddleState =
    activeBidder === "你" || playerIsLeader ? "up" : "down";

  return (
    <div className="relative mt-4 overflow-hidden rounded-[28px] text-[#f3ead8] shadow-xl ring-1 ring-black/40">
      {/* marquee */}
      <div className="relative flex items-center justify-between gap-2 bg-gradient-to-r from-[#5c1712] via-[#8e2f28] to-[#5c1712] px-4 py-2.5">
        <h3 className="flex shrink-0 items-center gap-1.5 whitespace-nowrap font-display text-lg font-bold tracking-wide text-amber-100">
          <Gavel className="h-5 w-5 text-amber-300" aria-hidden />
          标王专场 · 第 {gameDay} 天
        </h3>
        <span
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
            isOpen ? "bg-black/35 text-red-100" : "bg-black/35 text-amber-100"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${isOpen ? "live-dot bg-red-400" : "bg-amber-300"}`}
            aria-hidden
          />
          {isOpen ? "现场竞价中" : "已落槌"}
        </span>
      </div>

      {/* stage */}
      <div
        className="relative overflow-hidden"
        style={{
          background:
            "radial-gradient(ellipse 90% 70% at 42% 8%, #2c4a3a 0%, #14291f 46%, #0a1a12 100%)",
        }}
      >
        {/* valance + curtains */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-8"
          style={{
            background:
              "radial-gradient(circle at 16px -6px, transparent 15px, #6e1f1a 16px)",
            backgroundSize: "32px 32px",
            filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.5))",
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-9 sm:w-14"
          style={{
            background:
              "repeating-linear-gradient(90deg, #57150f 0 7px, #8e2f28 7px 13px, #471009 13px 20px)",
            boxShadow: "inset -14px 0 18px rgba(0,0,0,0.55)",
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-9 sm:w-14"
          style={{
            background:
              "repeating-linear-gradient(90deg, #471009 0 7px, #8e2f28 7px 13px, #57150f 13px 20px)",
            boxShadow: "inset 14px 0 18px rgba(0,0,0,0.55)",
          }}
          aria-hidden
        />
        {/* spotlight cone on the lot */}
        <div
          className="spotlight-sway pointer-events-none absolute left-[6%] top-0 z-[1] h-[86%] w-[62%] sm:left-[14%] sm:w-[46%]"
          style={{
            background:
              "linear-gradient(to bottom, rgba(255,226,160,0.25), rgba(255,226,160,0.04) 78%, transparent)",
            clipPath: "polygon(38% 0, 62% 0, 100% 100%, 0 100%)",
          }}
          aria-hidden
        />
        {/* dust in the beam */}
        {[18, 30, 42].map((left, i) => (
          <span
            key={left}
            className="dust-mote pointer-events-none absolute top-16 z-[2] h-1 w-1 rounded-full bg-amber-100/80"
            style={{ left: `${left}%`, animationDelay: `${i * 1.7}s` }}
            aria-hidden
          />
        ))}

        <div className="relative z-[5] flex items-end gap-1 px-8 pb-3 pt-11 sm:px-16">
          {/* the lot on its velvet drape */}
          <div className="relative flex-1">
            <div className="relative mx-auto w-36 sm:w-52">
              <span className="absolute -right-3 top-1 z-20 flex rotate-6 items-center gap-1 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-2.5 py-0.5 text-xs font-black text-amber-950 shadow-lg">
                <Crown className="h-3.5 w-3.5" aria-hidden />
                标王
              </span>
              <div
                className="glow-pulse pointer-events-none absolute inset-2 rounded-full"
                style={{
                  background:
                    "radial-gradient(circle, rgba(255,220,150,0.2), transparent 68%)",
                }}
                aria-hidden
              />
              {field && (
                <div className="relative">
                  <StoneArt
                    rich
                    field={field}
                    seed={auction.seed}
                    grams={auction.grams}
                    skinSigns={auction.skinSigns}
                    className="relative z-[2] aspect-square w-full drop-shadow-[0_14px_16px_rgba(0,0,0,0.55)]"
                  />
                  {auction.status === "open" && appraisalProgress && appraisalHandlers && (
                    <AppraisalOverlay
                      state={appraisal}
                      records={appraisalRecords ?? []}
                      showWindowPatches={false}
                    />
                  )}
                </div>
              )}
              {/* velvet drape */}
              <div
                className="relative z-[1] mx-auto -mt-7 h-9 w-[112%] max-w-none -translate-x-[5%]"
                style={{
                  background:
                    "linear-gradient(to bottom, #8e2f28, #5c1712 70%, #471009)",
                  clipPath: "polygon(6% 0, 94% 0, 100% 100%, 0 100%)",
                  boxShadow: "0 10px 14px rgba(0,0,0,0.5)",
                }}
                aria-hidden
              />
            </div>
            {/* lot placard */}
            <div className="mx-auto mt-2.5 w-fit max-w-full rounded-lg bg-gradient-to-b from-[#f7ecd2] to-[#e6d3a3] px-3 py-1.5 text-center shadow-md ring-1 ring-[#b08d3e]">
              <p className="font-display text-[13px] font-black tracking-wide text-[#4a3410]">
                LOT 001 · {fieldName}
              </p>
              <p className="text-xs font-bold text-[#6e5518]">
                {field?.skinDesc} · {auction.grams} 克巨无霸
              </p>
              <p className="text-[11px] font-medium leading-snug text-[#6e5518]">
                {field?.specialty}
              </p>
            </div>
          </div>

          {/* auctioneer */}
          <div className="relative w-[112px] shrink-0 sm:w-[140px]">
            <div className="relative z-[2] aspect-[130/150] w-full drop-shadow-[0_8px_10px_rgba(0,0,0,0.5)]">
              <Auctioneer hammer={hammer} />
            </div>
            {/* podium */}
            <div className="relative z-[3] -mt-9">
              <div
                className="mx-auto h-14 w-full sm:h-16"
                style={{
                  background:
                    "linear-gradient(105deg, #4a2f1a, #6e4a26 45%, #3d2716)",
                  clipPath: "polygon(4% 0, 96% 0, 88% 100%, 12% 100%)",
                  boxShadow: "0 10px 14px rgba(0,0,0,0.55)",
                }}
                aria-hidden
              />
              <div className="absolute inset-x-0 top-2.5 flex justify-center">
                <span className="rounded bg-gradient-to-b from-amber-200 to-amber-400 px-2 py-0.5 font-display text-[11px] font-black tracking-[0.2em] text-amber-950 shadow">
                  拍卖台
                </span>
              </div>
              <p className="mt-1 text-center text-[11px] font-semibold text-emerald-50/70">
                拍卖师 · 老周
              </p>
            </div>
          </div>
        </div>

        {/* speech bubble */}
        <div className="pointer-events-none absolute right-8 top-9 z-20 max-w-[154px] sm:right-20 sm:max-w-[236px]">
          <div
            key={speech}
            className="speech-pop relative rounded-2xl bg-[#fdf6e0] px-2.5 py-1.5 text-[13px] font-semibold leading-snug text-[#3d2c10] shadow-xl sm:px-3 sm:py-2 sm:text-sm"
          >
            {speech}
            <span
              className="absolute -bottom-1.5 right-8 h-3.5 w-3.5 rotate-45 bg-[#fdf6e0]"
              aria-hidden
            />
          </div>
        </div>

        {/* sold stamp */}
        {stamp && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
            <span
              className={`seal-stamp rounded-xl border-4 px-4 py-1 font-display text-[22px] font-black tracking-[0.12em] shadow-2xl backdrop-blur-[1px] sm:text-3xl ${
                stamp === "won"
                  ? "border-amber-300 bg-black/35 text-amber-300"
                  : "border-rose-300/90 bg-black/40 text-rose-200"
              }`}
            >
              {stamp === "won" ? "成交·归88号" : "已成交"}
            </span>
          </div>
        )}
      </div>

      {/* LED price board */}
      <div className="relative flex items-stretch gap-3 bg-[#0b0f0d] px-4 py-3 ring-1 ring-white/10">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold tracking-[0.25em] text-amber-200/60">
            {isOpen ? "当前价 CURRENT BID" : "成交价 SOLD"}
          </p>
          <p className="flex items-baseline gap-1.5">
            <span
              key={display.price}
              className={`led-flash font-mono text-4xl font-black tabular-nums leading-none ${
                playerIsLeader ? "text-emerald-300" : "text-amber-300"
              }`}
              style={{ textShadow: "0 0 16px rgba(251,191,36,0.45)" }}
            >
              {fmt(shownPrice)}
            </span>
            <span className="text-sm font-semibold text-amber-100/70">金币</span>
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-emerald-50/85">
            {isOpen ? `领先：${leaderLabel}` : `拍得：${leaderLabel}`}
          </p>
        </div>
        <div className="flex shrink-0 flex-col justify-center gap-1 border-l border-white/10 pl-3 text-right text-xs leading-tight text-emerald-50/70">
          <span>
            起拍 <b className="tabular-nums text-emerald-50">{fmt(auction.startPrice)}</b>
          </span>
          <span>
            一口价 <b className="tabular-nums text-rose-200">{fmt(auction.buyoutPrice)}</b>
          </span>
          <span>
            加价幅度 <b className="tabular-nums text-emerald-50">{fmt(inc)}</b>
          </span>
        </div>
      </div>

      {/* audience floor */}
      <div
        className="relative overflow-hidden px-2 pb-3 pt-9 sm:px-4"
        style={{
          background:
            "linear-gradient(to bottom, #1a0f14 0%, #33131c 34%, #571f28 78%, #47161f 100%)",
        }}
      >
        {/* crowd silhouettes */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16" aria-hidden>
          {crowd.map((head, i) => (
            <span
              key={i}
              className={`absolute rounded-t-full ${cheer ? "crowd-cheer" : "crowd-bob"}`}
              style={{
                left: `${head.left}%`,
                bottom: head.back ? 16 : 0,
                width: head.back ? head.size - 6 : head.size,
                height: head.back ? head.size : head.size + 8,
                background: head.tone,
                opacity: head.back ? 0.65 : 0.92,
                animationDelay: `${head.delay}s`,
              }}
            >
              {flashAt === i && (
                <span className="flash-pop absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-white shadow-[0_0_18px_8px_rgba(255,255,255,0.85)]" />
              )}
            </span>
          ))}
        </div>
        <div className="relative z-[5] flex items-end justify-center gap-0.5 sm:gap-2">
          {leftSeats.map(seatFor)}
          <Seat
            persona={PLAYER_PERSONA}
            label={`你，88号牌${playerIsLeader ? "，当前领先" : ""}`}
            paddleState={playerPaddle}
            waving={activeBidder === "你"}
            dimmed={display.status === "lost"}
            shaking={false}
            glowing={playerIsLeader}
            tag={
              display.status === "won"
                ? "拍得标王"
                : playerIsLeader && isOpen
                  ? "领先"
                  : null
            }
            tagGold
            big
          />
          {rightSeats.map(seatFor)}
        </div>
      </div>

      {/* controls */}
      <div className="bg-[#140f0c] px-4 pb-4 pt-3">
        {isOpen && appraisalProgress && appraisalHandlers && onGoGrowth && (
          <div className="mb-3">
            <AppraisalPanel
              dark
              progress={appraisalProgress}
              records={appraisalRecords ?? []}
              state={appraisal}
              stone={{
                field: field ?? fieldByKey("pa-gan")!,
                seed: auction.seed,
                grams: auction.grams,
                skinSigns: auction.skinSigns,
                label: `标王 · ${fieldName}`,
              }}
              handlers={appraisalHandlers}
              windowCount={0}
              windowDisabledReason="拍卖的标王不能现场开窗，只能看皮打灯；拍下来之后想开几窗开几窗。"
              fmt={fmt}
              onGoGrowth={onGoGrowth}
            />
          </div>
        )}
        {isOpen ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              {bidOptions.map((opt) => {
                const afford = coins >= opt.amount;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    disabled={busy || !afford}
                    onClick={() => void runBid(opt.amount)}
                    aria-label={`举88号牌，${opt.label}出价 ${opt.amount} 金币${afford ? "" : "，金币不够"}`}
                    className="rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 px-2 py-2.5 font-bold text-amber-950 shadow-md transition active:scale-95 disabled:opacity-45 disabled:shadow-none"
                  >
                    <span className="block text-base leading-tight">{opt.label}举牌</span>
                    <span className="block text-xs font-semibold tabular-nums leading-tight">
                      {afford ? `${fmt(opt.amount)} 金币` : `还差 ${fmt(opt.amount - coins)}`}
                    </span>
                  </button>
                );
              })}
            </div>

            <form
              className="mt-2.5 flex items-stretch gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                submitCustomBid();
              }}
            >
              <label className="sr-only" htmlFor="auction-custom-bid">
                自由喊价金额
              </label>
              <input
                {...BID_AMOUNT_FIELD}
                id="auction-custom-bid"
                value={customBid}
                disabled={busy}
                onChange={(e) => {
                  setCustomBid(e.target.value);
                  setCustomError("");
                }}
                placeholder={`自由喊价，至少 ${fmt(minBid)}`}
                aria-label="自由喊价金额"
                className="min-w-0 flex-1 rounded-full bg-white/10 px-4 py-2.5 text-base font-semibold tabular-nums text-amber-50 ring-1 ring-white/20 placeholder:text-sm placeholder:font-normal placeholder:text-emerald-50/45 focus:outline-none focus:ring-2 focus:ring-amber-300 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={busy}
                className="shrink-0 rounded-full bg-emerald-500 px-5 py-2.5 font-bold text-white shadow-md transition active:scale-95 disabled:opacity-45"
              >
                喊价
              </button>
            </form>
            {customError && (
              <p className="mt-1.5 text-sm font-medium text-rose-300" role="alert">
                {customError}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {confirmBuyout ? (
                <>
                  <span className="text-sm text-emerald-50/85">
                    站起来喊一口价 {fmt(auction.buyoutPrice)}，直接拿下？
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runBuyout()}
                    className="rounded-full bg-rose-500 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                  >
                    就它了，喊！
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBuyout(false)}
                    className="rounded-full bg-white/12 px-4 py-2 text-sm font-medium ring-1 ring-white/25"
                  >
                    再想想
                  </button>
                </>
              ) : confirmGiveUp ? (
                <>
                  <span className="text-sm text-emerald-50/85">
                    放下号牌，退出今天的竞价？
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runGiveUp()}
                    className="rounded-full bg-white/85 px-4 py-2 text-sm font-bold text-[#3d2c10] disabled:opacity-50"
                  >
                    放下号牌
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmGiveUp(false)}
                    className="rounded-full bg-white/12 px-4 py-2 text-sm font-medium ring-1 ring-white/25"
                  >
                    继续抢
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busy || coins < auction.buyoutPrice}
                    onClick={() => setConfirmBuyout(true)}
                    className="rounded-full bg-white/12 px-4 py-2 text-sm font-semibold ring-1 ring-white/25 transition active:scale-95 disabled:opacity-45"
                  >
                    一口价拿下 · {fmt(auction.buyoutPrice)}
                    {coins < auction.buyoutPrice &&
                      `（还差 ${fmt(auction.buyoutPrice - coins)}）`}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmGiveUp(true)}
                    className="rounded-full px-3 py-2 text-sm text-emerald-50/65 underline-offset-2 transition hover:underline disabled:opacity-50"
                  >
                    放下号牌，让给他们
                  </button>
                </>
              )}
            </div>
            <p className="mt-2 text-center text-xs text-emerald-50/50" aria-live="polite">
              {playing
                ? "现场竞价中，拍卖师正在喊价……"
                : "成交才扣金币，没抢到不花钱。"}
            </p>
          </>
        ) : display.status === "won" && auction.pieceId !== null ? (
          <div className="text-center">
            <p className="text-sm text-emerald-50/80">
              标王已经送到擦石台，擦开看看里面藏着什么。
            </p>
            <button
              type="button"
              onClick={() => {
                if (auction.pieceId !== null) onGoGrind(auction.pieceId);
              }}
              className="mt-2.5 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-8 py-3 text-lg font-bold text-white shadow-md transition active:scale-95"
            >
              <Hammer className="h-5 w-5" aria-hidden />
              去擦开标王
            </button>
          </div>
        ) : (
          <p className="text-center text-sm text-emerald-50/80">
            没关系，进入下一天，拍卖厅里还有一块新的标王。
          </p>
        )}

        {/* live commentary feed */}
        <div className="mt-3.5 rounded-2xl bg-black/40 p-3 ring-1 ring-white/10">
          <p className="flex items-center gap-1.5 text-xs font-bold tracking-[0.2em] text-amber-200/70">
            <Radio className="h-3.5 w-3.5" aria-hidden />
            现场播报
          </p>
          <div
            ref={feedBoxRef}
            className="mt-2 max-h-36 space-y-1 overflow-y-auto pr-1"
            aria-live="polite"
          >
            {feed.map((entry) => (
              <p
                key={entry.key}
                className={`rise-in rounded-lg px-2.5 py-1.5 text-sm leading-snug ${
                  entry.kind === "won"
                    ? "bg-amber-400 font-bold text-amber-950"
                    : entry.kind === "player-bid"
                      ? "bg-emerald-400/20 font-semibold text-emerald-50 ring-1 ring-emerald-300/30"
                      : entry.kind === "rival-bid"
                        ? "bg-rose-400/15 font-semibold text-rose-50 ring-1 ring-rose-300/25"
                        : entry.kind === "fold" || entry.kind === "hesitate"
                          ? "text-emerald-50/55"
                          : entry.kind === "lost"
                            ? "bg-white/10 font-semibold text-emerald-50"
                            : "bg-white/[0.07] text-emerald-50/90"
                }`}
              >
                {entry.text}
              </p>
            ))}
          </div>
        </div>
      </div>

      {/* confetti over the whole hall */}
      {confetti && (
        <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden" aria-hidden>
          {confettiPieces.map((piece, i) => (
            <span
              key={i}
              className="confetti-fall absolute top-0"
              style={{
                left: `${piece.left}%`,
                width: piece.w,
                height: piece.h,
                background: piece.color,
                borderRadius: piece.round ? "50%" : 2,
                animationDelay: `${piece.delay}s`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
