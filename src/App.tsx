import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Coins,
  Gavel,
  Gem,
  Gift,
  Hammer,
  Landmark,
  ScanSearch,
  ScrollText,
  Store,
  Sunrise,
  Volume2,
  VolumeX,
  Warehouse as WarehouseIcon,
  X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { PieceArt, StoneArt, featureTags } from "./JadeArt";
import type { CollectFx } from "./Museum";
import type { CarveRequest } from "./PolishStudio";
import {
  AppraisalOverlay,
  AppraisalPanel,
  useAppraisal,
  type AppraisalHandlers,
  type AppraisalTechnique,
  type PlayerJudgmentInput,
} from "./Appraisal";
import type { DiscoveryBatch, DiscoveryItem } from "./Discovery";
import type { AtlasDetailState, AtlasSection } from "./Atlas";

/* 首屏只加载石摊需要的代码：其余页面（仓库、擦石台、博物馆、玉市
   地图、图鉴、成品册和各种弹层）点开时才下载，避免打开游戏先等
   整个 2MB 的包下完、解析完，中间只剩一片空白。 */
const Warehouse = lazy(() =>
  import("./Warehouse").then((m) => ({ default: m.Warehouse })),
);
const GroundThumb = lazy(() =>
  import("./Warehouse").then((m) => ({ default: m.GroundThumb })),
);
const MuseumScene = lazy(() =>
  import("./Museum").then((m) => ({ default: m.MuseumScene })),
);
const Market = lazy(() =>
  import("./Market").then((m) => ({ default: m.Market })),
);
const LearningCard = lazy(() =>
  import("./LearningCard").then((m) => ({ default: m.LearningCard })),
);
const PolishStudio = lazy(() =>
  import("./PolishStudio").then((m) => ({ default: m.PolishStudio })),
);
const Growth = lazy(() =>
  import("./Growth").then((m) => ({ default: m.Growth })),
);
const DiscoveryCard = lazy(() =>
  import("./Discovery").then((m) => ({ default: m.DiscoveryCard })),
);
const FinishedAlbum = lazy(() =>
  import("./FinishedAlbum").then((m) => ({ default: m.FinishedAlbum })),
);
const Zoomable = lazy(() =>
  import("./FinishedAlbum").then((m) => ({ default: m.Zoomable })),
);
const Atlas = lazy(() =>
  import("./Atlas").then((m) => ({ default: m.Atlas })),
);
const AtlasDetailModal = lazy(() =>
  import("./Atlas").then((m) => ({ default: m.AtlasDetailModal })),
);

const tabFallback = (
  <div className="flex items-center justify-center py-20 text-sm text-[var(--dim)]">
    正在打开…
  </div>
);
const overlayFallback = (
  <div className="fixed inset-x-0 top-1/2 z-50 mx-auto w-fit -translate-y-1/2 rounded-full bg-[var(--stage)] px-5 py-2.5 text-sm font-medium text-[var(--stage-text)] shadow-xl ring-1 ring-white/20">
    正在打开…
  </div>
);
import {
  SHAPES,
  coinRatePerMinute,
  colorByKey,
  donorTitle,
  fieldByKey,
  fieldOriginLabel,
  fieldPlaceLabel,
  flawByKey,
  shapeByKey,
  textureByKey,
} from "./game/catalog";

type Piece = ApiResponse<typeof api, "getState">["pieces"][number];
type Tab =
  | "open"
  | "warehouse"
  | "workshop"
  | "museum"
  | "market"
  | "album";

function fmt(n: number): string {
  if (n >= 100_000) return `${(n / 10_000).toFixed(1)}万`;
  return n.toLocaleString("zh-CN");
}

function pieceName(p: Piece): string {
  const base = `${textureByKey(p.textureKey).name}${colorByKey(p.colorKey).name}`;
  return p.shapeKey ? `${base}${shapeByKey(p.shapeKey)?.name ?? ""}` : `${base}明料`;
}

/* 与 Warehouse 里的同名判断保持一致；放在这里是为了首屏不用
   静态加载整个仓库页面。 */
function rawStoneState(piece: Piece): "unopened" | "grinding" | "revealed" {
  if (piece.identityRevealed) return "revealed";
  return piece.revealCoverage > 0 ? "grinding" : "unopened";
}

/* 擦石选石顺序：还没磨开的排最前面方便点，其次磨开中的，
   已磨透的排后面；同状态保持原来的先后。 */
const WORKSHOP_STONE_RANK: Record<ReturnType<typeof rawStoneState>, number> = {
  unopened: 0,
  grinding: 1,
  revealed: 2,
};

/* tiny synth sounds, no audio files needed */
function useSound(enabled: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const tone = (freq: number, at: number, dur: number, type: OscillatorType, gain = 0.06) => {
    if (!enabled) return;
    try {
      ctxRef.current ??= new AudioContext();
      const ctx = ctxRef.current;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + dur);
    } catch {
      /* sound is optional */
    }
  };
  return {
    crack: () => {
      tone(140, 0, 0.18, "sawtooth", 0.05);
      tone(90, 0.12, 0.22, "square", 0.04);
      tone(220, 0.3, 0.15, "sawtooth", 0.04);
    },
    reveal: (rare: boolean) => {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.35, "sine", 0.07));
      if (rare) [1319, 1568].forEach((f, i) => tone(f, 0.4 + i * 0.12, 0.5, "sine", 0.07));
    },
    coin: () => {
      tone(988, 0, 0.12, "square", 0.035);
      tone(1319, 0.09, 0.25, "square", 0.035);
    },
    /* auction-hall sounds: paddle pops, the gavel, crowd noise */
    auction: (kind: string) => {
      if (!enabled) return;
      const noise = (
        at: number,
        dur: number,
        gain: number,
        freq: number,
        type: BiquadFilterType = "bandpass",
        swell = false,
      ) => {
        try {
          ctxRef.current ??= new AudioContext();
          const ctx = ctxRef.current;
          const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
          const ch = buffer.getChannelData(0);
          for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          const filter = ctx.createBiquadFilter();
          filter.type = type;
          filter.frequency.value = freq;
          filter.Q.value = 0.7;
          const g = ctx.createGain();
          const t0 = ctx.currentTime + at;
          if (swell) {
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.35);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
          } else {
            g.gain.setValueAtTime(gain, t0);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
          }
          src.connect(filter).connect(g).connect(ctx.destination);
          src.start(t0);
        } catch {
          /* sound is optional */
        }
      };
      if (kind === "bid") {
        tone(740, 0, 0.07, "sine", 0.05);
        tone(988, 0.05, 0.1, "sine", 0.04);
      } else if (kind === "fold") {
        tone(392, 0, 0.16, "sine", 0.032);
        tone(311, 0.12, 0.22, "sine", 0.028);
      } else if (kind === "hesitate") {
        noise(0, 0.7, 0.016, 480, "lowpass", true);
      } else if (kind === "warn") {
        tone(180, 0, 0.09, "triangle", 0.055);
        noise(0, 0.05, 0.028, 1900);
      } else if (kind === "gavel") {
        [0, 0.17].forEach((at) => {
          tone(148, at, 0.13, "triangle", 0.095);
          noise(at, 0.06, 0.05, 2300);
        });
      } else if (kind === "gasp") {
        noise(0, 0.55, 0.042, 950, "bandpass", true);
        tone(587, 0.04, 0.22, "sine", 0.018);
      } else if (kind === "applause") {
        for (let i = 0; i < 16; i++) {
          noise(i * 0.07 + Math.random() * 0.035, 0.05, 0.026, 1500 + Math.random() * 900);
        }
      }
    },
    polish: () => tone(1800 + Math.random() * 900, 0, 0.08, "sine", 0.02),
    event: (kind: string) => {
      if (kind === "crack") {
        tone(160, 0, 0.3, "sawtooth", 0.06);
        tone(98, 0.14, 0.42, "triangle", 0.07);
      } else if (kind === "cotton" || kind === "white") {
        tone(392, 0, 0.22, "sine", 0.05);
        tone(311, 0.16, 0.3, "sine", 0.05);
      } else if (kind === "rare" || kind === "explode") {
        [659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.09, 0.45, "sine", 0.07));
      } else {
        [523, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.32, "sine", 0.06));
      }
    },
    grind: () => {
      if (!enabled) return;
      try {
        ctxRef.current ??= new AudioContext();
        const ctx = ctxRef.current;
        const dur = 0.09;
        const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
        const ch = buffer.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = 2400 + Math.random() * 1400;
        filter.Q.value = 0.8;
        const g = ctx.createGain();
        g.gain.value = 0.05;
        src.connect(filter).connect(g).connect(ctx.destination);
        src.start();
      } catch {
        /* sound is optional */
      }
    },
  };
}

export function App() {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const [tab, setTab] = useState<Tab>("open");
  /* 鉴石成长不占底部导航：顶部徽标和各处「成长进度」点开这个面板 */
  const [showGrowth, setShowGrowth] = useState(false);
  const [toast, setToast] = useState("");
  const [soundOn, setSoundOn] = useState(true);
  const sound = useSound(soundOn);
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  };
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const onError = (e: unknown) =>
    showToast(e instanceof Error ? e.message : "出了点小问题，再试一次");

  /* ---------- 图鉴新发现提示 ----------
     服务器只在擦石首次磨透（>=80%）、且擦出的颜色/种水/内含是图鉴
     里没收过的时候才报 newDiscoveries——未磨开绝不剧透，同一新种类
     只报一次。这里再按 kind+key 去重兜底，多批排队一张张展示，
     卡片固定在底部、不占布局，拖动擦石不会被打断。 */
  const [discoveryQueue, setDiscoveryQueue] = useState<DiscoveryBatch[]>([]);
  const celebratedRef = useRef<Set<string>>(new Set());
  const enqueueDiscoveries = (
    piece: Piece | null,
    items: DiscoveryItem[],
    counts: DiscoveryBatch["counts"],
    specimen?: DiscoveryBatch["specimen"],
  ) => {
    const fresh = items.filter(
      (it) => !celebratedRef.current.has(`${it.kind}:${it.key}`),
    );
    if (fresh.length === 0) return;
    for (const it of fresh) celebratedRef.current.add(`${it.kind}:${it.key}`);
    const rare = fresh.some(
      (it) =>
        it.kind === "set" ||
        (it.kind === "color" &&
          ["珍品", "传说"].includes(colorByKey(it.key).rarity)) ||
        (it.kind === "texture" && textureByKey(it.key).mult >= 4),
    );
    sound.reveal(rare);
    setDiscoveryQueue((q) => [
      ...q,
      {
        id: `${piece?.id ?? specimen?.seed ?? "skin"}-${Date.now()}-${q.length}`,
        pieceId: piece?.id ?? null,
        fieldKey: piece?.fieldKey ?? specimen?.fieldKey ?? "mu-na",
        seed: piece?.seed ?? specimen?.seed ?? 1,
        colorKey: piece?.colorKey ?? specimen?.colorKey ?? "yang-green",
        textureKey: piece?.textureKey ?? specimen?.textureKey ?? "ice",
        flawKey: piece?.flawKey ?? specimen?.flawKey ?? "perfect",
        shapeKey: piece?.shapeKey ?? specimen?.shapeKey ?? null,
        specimen: specimen ?? null,
        items: fresh,
        counts,
      },
    ]);
  };
  const dismissDiscovery = () =>
    setDiscoveryQueue((q) => q.slice(1));

  const data = state.data;
  const pieces = useMemo(() => data?.pieces ?? [], [data]);
  const rawPieces = pieces.filter((p) => p.status === "raw");
  /* Only the workshop stone picker is re-sorted (unopened first);
     the warehouse keeps its own category order untouched. The
     original index is the tie-breaker so same-state stones never
     shuffle between renders. */
  const workshopRawPieces = rawPieces
    .map((piece, index) => ({ piece, index }))
    .sort(
      (a, b) =>
        WORKSHOP_STONE_RANK[rawStoneState(a.piece)] -
          WORKSHOP_STONE_RANK[rawStoneState(b.piece)] ||
        a.index - b.index,
    )
    .map(({ piece }) => piece);
  const workshopStoneCounts = { unopened: 0, grinding: 0, revealed: 0 };
  for (const p of rawPieces) workshopStoneCounts[rawStoneState(p)]++;
  const carvedPieces = pieces.filter((p) => p.status === "carved");
  const museumPieces = pieces.filter((p) => p.status === "museum");

  /* ---------- 石摊（游戏天数，玩家自己推进） ---------- */
  const offers = useMemo(() => data?.offers ?? [], [data]);
  const remainingOffers = offers.filter((o) => o.pieceId === null);
  const buyAllTotal = remainingOffers.reduce((sum, o) => sum + o.price, 0);
  const [offerId, setOfferId] = useState<number | null>(null);
  const selectedOffer =
    offers.find((o) => o.id === offerId) ??
    remainingOffers[0] ??
    offers[0] ??
    null;

  const goGrind = (pieceId: number) => {
    setRawId(pieceId);
    setCarvedResults([]);
    setConfirmSellAll(false);
    setTab("workshop");
  };

  /* ---------- 鉴石成长 ---------- */
  const offerAppraisal = useAppraisal(
    selectedOffer ? `offer-${selectedOffer.id}` : "offer-none",
  );
  const appraise = useMutation({
    mutationFn: (args: {
      targetType: "offer" | "piece" | "auction";
      targetId: number;
      technique: AppraisalTechnique;
      x?: number;
      y?: number;
      judgment?: PlayerJudgmentInput;
    }) => api.appraiseStone(args),
    onSuccess: ({ newDiscoveries, discoveredCounts, discoverySpecimen }) => {
      if (newDiscoveries.length > 0) {
        enqueueDiscoveries(null, newDiscoveries, discoveredCounts, discoverySpecimen);
      }
    },
    onSettled: invalidate,
  });
  const prepareTorch = useMutation({
    mutationFn: (args: {
      targetType: "offer" | "piece" | "auction";
      targetId: number;
    }) => api.prepareTorch(args),
  });
  const judgeWindow = useMutation({
    mutationFn: (args: { recordId: number; judgment: PlayerJudgmentInput }) =>
      api.judgeWindow(args),
    onSettled: invalidate,
  });
  const appraisalHandlers = (
    targetType: "offer" | "piece" | "auction",
    targetId: number,
  ): AppraisalHandlers => ({
    appraise: (technique, pos, judgment) =>
      appraise.mutateAsync({
        targetType,
        targetId,
        technique,
        x: pos?.x,
        y: pos?.y,
        judgment,
      }),
    prepareTorch: async () =>
      (await prepareTorch.mutateAsync({ targetType, targetId })).torch,
    judgeWindow: (recordId, judgment) =>
      judgeWindow.mutateAsync({ recordId, judgment }),
  });
  const recordsFor = (
    targetType: "offer" | "piece" | "auction",
    targetId: number,
    pieceId?: number | null,
  ) =>
    (data?.appraisalRecords ?? []).filter(
      (r) =>
        (r.targetType === targetType && r.targetId === targetId) ||
        (pieceId !== undefined && pieceId !== null && r.pieceId === pieceId),
    );
  const markLearning = useMutation({
    mutationFn: (pieceId: number) => api.markLearningCardRead({ pieceId }),
    onSuccess: ({ xpGained, leveledUp, unlockedSkills, progress }) => {
      if (leveledUp) {
        sound.reveal(true);
        showToast(
          `鉴石升级啦！Lv${progress.level} ${progress.title}${unlockedSkills.length ? `，解锁「${unlockedSkills.join("、")}」` : ""}`,
        );
      } else if (xpGained > 0) {
        showToast(`看完学习卡，鉴石经验 +${xpGained}（Lv${progress.level} ${progress.title}）`);
      }
    },
    onSettled: invalidate,
  });
  const openLearningCard = (pieceId: number) => {
    setLearningCardId(pieceId);
    markLearning.mutate(pieceId);
  };

  const buyOffer = useMutation({
    mutationFn: (id: number) => api.buyOffer({ offerId: id }),
    onSuccess: ({ piece }) => {
      sound.coin();
      showToast(
        piece.purchasePrice === 0
          ? "免费石头领到啦，已收进料子仓库，去擦开看看"
          : "买下啦，已收进料子仓库，里面是什么谁也不知道",
      );
      goGrind(piece.id);
    },
    onError,
    onSettled: invalidate,
  });
  const buyAll = useMutation({
    mutationFn: () => api.buyAllOffers({}),
    onSuccess: ({ pieces: bought, spent }) => {
      sound.coin();
      showToast(
        `全买下啦，一共 ${bought.length} 块，花了 ${fmt(spent)} 金币，都收进料子仓库啦`,
      );
      setTab("warehouse");
    },
    onError,
    onSettled: invalidate,
  });

  const [confirmNextDay, setConfirmNextDay] = useState(false);
  const nextDay = useMutation({
    mutationFn: () => api.nextDay({}),
    onSuccess: ({ gameDay, museumCoinsAdded }) => {
      sound.coin();
      setConfirmNextDay(false);
      setOfferId(null);
      showToast(
        museumCoinsAdded > 0
          ? `第 ${gameDay} 天啦，石摊换了新石头，博物馆游客还留下了约 ${fmt(museumCoinsAdded)} 金币`
          : `第 ${gameDay} 天啦，石摊换了一批新石头，其中一块免费`,
      );
    },
    onError,
    onSettled: invalidate,
  });

  /* ---------- 工坊 ---------- */
  const [rawId, setRawId] = useState<number | null>(null);
  const [carvedResults, setCarvedResults] = useState<Piece[]>([]);
  /* 一键卖掉的二次确认：只针对 carvedResults 里本次刚雕出、
     还没被单卖/摆进博物馆的剩余成品。 */
  const [confirmSellAll, setConfirmSellAll] = useState(false);
  const dropFromResults = (pieceId: number) =>
    setCarvedResults((rs) => rs.filter((p) => p.id !== pieceId));
  const selectedRaw =
    workshopRawPieces.find((p) => p.id === rawId) ??
    workshopRawPieces[0] ??
    null;

  const carve = useMutation({
    mutationFn: (args: { pieceId: number } & CarveRequest) => api.carve(args),
    onSuccess: ({ pieces: carved, newDiscoveries, discoveredCounts }) => {
      setConfirmSellAll(false);
      setCarvedResults(carved);
      sound.reveal(carved.some((p) => colorByKey(p.colorKey).rarity === "传说"));
      if (newDiscoveries.length > 0 && carved[0]) {
        enqueueDiscoveries(carved[0], newDiscoveries, discoveredCounts);
      }
    },
    onError,
    onSettled: invalidate,
  });

  const reveal = useMutation({
    mutationFn: (args: { pieceId: number; cells: number[] }) =>
      api.updateReveal(args),
    onSuccess: ({ piece, newDiscoveries, discoveredCounts, appraisal }) => {
      if (appraisal.leveledUp) {
        sound.reveal(true);
        showToast(
          `鉴石升级啦！Lv${appraisal.progress.level} ${appraisal.progress.title}${appraisal.unlockedSkills.length ? `，解锁「${appraisal.unlockedSkills.join("、")}」` : ""}`,
        );
      } else if (appraisal.xpGained > 0 && appraisal.reviews.length > 0) {
        showToast(`鉴定复盘完成，鉴石经验 +${appraisal.xpGained}，打开学习卡看为什么`);
      }
      if (newDiscoveries.length > 0) {
        enqueueDiscoveries(piece, newDiscoveries, discoveredCounts);
      }
      // Write the saved ground state straight into the cached state,
      // so switching to another stone and back shows this one exactly
      // as ground — never the untouched skin — even before the
      // refetch below lands.
      queryClient.setQueryData<ApiResponse<typeof api, "getState">>(
        ["state"],
        (old) =>
          old
            ? {
                ...old,
                pieces: old.pieces.map((p) => (p.id === piece.id ? piece : p)),
                albumPieces: old.albumPieces.map((p) =>
                  p.id === piece.id ? piece : p,
                ),
              }
            : old,
      );
    },
    onError,
    onSettled: invalidate,
  });

  /* ---------- 通用动作 ---------- */
  const sell = useMutation({
    mutationFn: (pieceId: number) => api.sell({ pieceId }),
    onSuccess: ({ gained }, pieceId) => {
      sound.coin();
      showToast(`成交啦，+${fmt(gained)} 金币`);
      setDetailId(null);
      dropFromResults(pieceId);
    },
    onError,
    onSettled: invalidate,
  });
  /* 一键卖掉本次这批剩余成品：id 只从 carvedResults 来，服务器
     再兜底只卖仍是成品状态的，馆藏和以前的成品不会被误卖。
     金币在服务器一次到账，这里只报一次总数。 */
  const sellAllResults = useMutation({
    mutationFn: (pieceIds: number[]) => api.sellCarvedBatch({ pieceIds }),
    onSuccess: ({ gained, soldCount }, pieceIds) => {
      sound.coin();
      showToast(`一键卖掉啦，${soldCount} 件一共 +${fmt(gained)} 金币`);
      setConfirmSellAll(false);
      setCarvedResults((rs) => rs.filter((p) => !pieceIds.includes(p.id)));
    },
    onError,
    onSettled: invalidate,
  });
  const place = useMutation({
    mutationFn: (args: { pieceId: number; slot: number }) => api.placeInMuseum(args),
    onSuccess: (_data, { pieceId }) => {
      showToast("摆上展台啦，游客会来看它、留金币");
      setPickerSlot(null);
      setDetailId(null);
      dropFromResults(pieceId);
    },
    onError,
    onSettled: invalidate,
  });
  const unplace = useMutation({
    mutationFn: (pieceId: number) => api.removeFromMuseum({ pieceId }),
    onSuccess: ({ gained }) => {
      if (gained > 0) sound.coin();
      showToast(
        gained > 0
          ? `取下来啦，还收走了脚下的 ${fmt(gained)} 金币`
          : "取下来啦，放回仓库",
      );
      setDetailId(null);
    },
    onError,
    onSettled: invalidate,
  });
  const [collectFx, setCollectFx] = useState<CollectFx | null>(null);
  const collectFxTimer = useRef<number | undefined>(undefined);
  const flashCollectFx = (pieceId: number | null, amount: number) => {
    setCollectFx({ pieceId, amount, key: Date.now() });
    window.clearTimeout(collectFxTimer.current);
    collectFxTimer.current = window.setTimeout(() => setCollectFx(null), 1100);
  };
  const collectOne = useMutation({
    mutationFn: (pieceId: number) => api.collectCoins({ pieceId }),
    onSuccess: ({ gained, pieceId }) => {
      if (gained > 0) {
        sound.coin();
        flashCollectFx(pieceId, gained);
        showToast(`收走游客留下的 ${fmt(gained)} 金币`);
      } else {
        showToast("这堆还没攒到一枚金币，再等游客逛逛");
      }
    },
    onError,
    onSettled: invalidate,
  });
  const collectAll = useMutation({
    mutationFn: () => api.collectAllCoins({}),
    onSuccess: ({ gained, piles }) => {
      if (gained > 0) {
        sound.coin();
        flashCollectFx(null, gained);
        showToast(`收了 ${piles} 堆金币，一共 +${fmt(gained)}`);
      } else {
        showToast("还没有金币可收，等游客多逛一会儿");
      }
    },
    onError,
    onSettled: invalidate,
  });
  /* ---------- 博物馆金币自动拾取 ----------
     开着时不用进博物馆一堆堆点：打开游戏先把攒下的收掉，之后
     每 15 秒检查一次，游客新留下的金币自动收进金币袋。静默收取，
     只在金币罐上飘一个 +N，不弹提示打扰擦石。 */
  const autoCollectSilent = useMutation({
    mutationFn: () => api.collectAllCoins({}),
    onSuccess: ({ gained }) => {
      if (gained > 0) flashCollectFx(null, gained);
    },
    onSettled: invalidate,
  });
  const setAutoCollect = useMutation({
    mutationFn: (enabled: boolean) => api.setAutoCollect({ enabled }),
    onSuccess: ({ autoCollect }) => {
      showToast(
        autoCollect
          ? "自动拾取开啦，游客留下的金币会自动收进金币袋"
          : "自动拾取关啦，金币会堆在展台脚下等你来收",
      );
    },
    onError,
    onSettled: invalidate,
  });
  const lastAutoCollectAtRef = useRef(0);
  const autoCollectMutateRef = useRef(autoCollectSilent.mutate);
  autoCollectMutateRef.current = autoCollectSilent.mutate;
  useEffect(() => {
    if (!data?.autoCollect) return;
    const check = () => {
      if (document.hidden) return;
      if (Date.now() - lastAutoCollectAtRef.current < 8_000) return;
      const elapsedMinutes = Math.max(
        0,
        (Date.now() - state.dataUpdatedAt) / 60_000,
      );
      const pendingNow = museumPieces.reduce(
        (sum, p) =>
          sum +
          Math.min(
            p.coinCap,
            p.coinsPending + coinRatePerMinute(p.value, data.museumLevel, data.totalDonated, data.reputation) * elapsedMinutes,
          ),
        0,
      );
      if (pendingNow >= 1) {
        lastAutoCollectAtRef.current = Date.now();
        autoCollectMutateRef.current();
      }
    };
    const first = window.setTimeout(check, 400);
    const timer = window.setInterval(check, 15_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
    // museumPieces is derived from data; pending total + fetch time
    // changing is the signal that the estimate needs refreshing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.autoCollect, data?.coinsPendingTotal, data?.museumLevel, state.dataUpdatedAt]);

  /* ---------- 在线心跳 ----------
     游戏开着且可见时每 45 秒报一次到，服务器就知道玩家在线，
     博物馆金币持续攒；关掉或切到后台后心跳停，离线只再攒一小段
     并封顶。切回来时立刻刷新状态，按封顶结算离线那段。 */
  useEffect(() => {
    const beat = () => {
      if (!document.hidden) void api.heartbeat({}).catch(() => {});
    };
    beat();
    const timer = window.setInterval(beat, 45_000);
    const onVisible = () => {
      if (!document.hidden) {
        beat();
        void queryClient.invalidateQueries({ queryKey: ["state"] });
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [queryClient]);

  const bailout = useMutation({
    mutationFn: () => api.bailout({}),
    onSuccess: ({ gained }) => showToast(`老乡借你 ${gained} 金币，翻本去吧`),
    onError,
    onSettled: invalidate,
  });
  /* ---------- 玉市：花钱的地方 ---------- */
  /* the auction hall stages the result itself (paddles, calls, the
     gavel), so these mutations stay quiet — no toast spoiling the
     一次/两次 before the hammer falls */
  const auctionBid = useMutation({
    mutationFn: (amount: number) => api.placeAuctionBid({ amount }),
    onError,
    onSettled: invalidate,
  });
  const auctionBuyout = useMutation({
    mutationFn: () => api.buyoutAuction({}),
    onError,
    onSettled: invalidate,
  });
  const auctionGiveUp = useMutation({
    mutationFn: () => api.giveUpAuction({}),
    onError,
    onSettled: invalidate,
  });
  const buyBatch = useMutation({
    mutationFn: (args: { fieldKey: string; mode: "bao-chang" | "si-cang" }) =>
      api.buyPrivateBatch(args),
    onSuccess: ({ pieces: bought, spent, batchName }) => {
      sound.coin();
      showToast(
        `${batchName}成功，${bought.length} 块大料收进料子仓库，花了 ${fmt(spent)} 金币`,
      );
      setTab("warehouse");
    },
    onError,
    onSettled: invalidate,
  });
  const upgradeMuseum = useMutation({
    mutationFn: () => api.upgradeMuseum({}),
    onSuccess: ({ museumName, museumSlots: slots, spent }) => {
      sound.reveal(true);
      showToast(`扩建好啦，现在是「${museumName}」，${slots} 个展台，花了 ${fmt(spent)} 金币`);
      setTab("museum");
    },
    onError,
    onSettled: invalidate,
  });
  const donate = useMutation({
    mutationFn: ({ amount, projectKey }: { amount: number; projectKey: string }) =>
      api.donate({ amount, projectKey }),
    onSuccess: ({ completed, newTitle }) => {
      // The ceremony overlay in Charity carries the thanks; here just
      // the sound — a bigger chime when a project opens or a title rises.
      sound.reveal(completed || newTitle);
    },
    onError,
    onSettled: invalidate,
  });
  const reset = useMutation({
    mutationFn: () => api.resetGame({}),
    onSuccess: () => {
      showToast("重新开始啦，祝这次开出帝王绿");
      setConfirmReset(false);
      setConfirmNextDay(false);
      setOfferId(null);
      setRawId(null);
      setCarvedResults([]);
      setConfirmSellAll(false);
      setDiscoveryQueue([]);
      setLearningCardId(null);
      celebratedRef.current.clear();
      setTab("open");
    },
    onError,
    onSettled: invalidate,
  });

  /* ---------- 博物馆 ---------- */
  const [albumView, setAlbumView] = useState<"atlas" | "finished">("atlas");
  const [atlasSection, setAtlasSection] = useState<AtlasSection>("overview");
  const [atlasDetail, setAtlasDetail] = useState<AtlasDetailState | null>(null);
  /* ---------- 每块石头的学习卡 ----------
     磨透（身份可知）后随时能打开重看：擦石页、仓库已磨透料子、
     图鉴新发现卡上都有入口。未磨透的石头永远打不开，不剧透。 */
  const [learningCardId, setLearningCardId] = useState<number | null>(null);
  const learningCardPiece =
    pieces.find((p) => p.id === learningCardId && p.identityRevealed) ?? null;
  const openAtlasItem = (item: DiscoveryItem) => {
    setTab("album");
    setAlbumView("atlas");
    if (item.kind !== "set") setAtlasSection(item.kind);
    else setAtlasSection("overview");
    const siblings =
      item.kind === "set"
        ? []
        : (data?.atlas.entries ?? [])
            .filter((e) => e.kind === item.kind)
            .map((e) => e.key);
    setAtlasDetail({
      kind: item.kind,
      key: item.key,
      siblings: siblings.includes(item.key) ? siblings : [item.key, ...siblings],
    });
  };
  const [pickerSlot, setPickerSlot] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const detailPiece = pieces.find((p) => p.id === detailId) ?? null;
  const firstEmptySlot = () => {
    const used = new Set(museumPieces.map((p) => p.slot));
    for (let i = 0; i < (data?.museumSlots ?? 24); i++) if (!used.has(i)) return i;
    return null;
  };
  const placeAuto = (piece: Piece) => {
    const slot = firstEmptySlot();
    if (slot === null) {
      showToast("博物馆摆满啦，先取下一件再放新的");
      return;
    }
    place.mutate({ pieceId: piece.id, slot });
    setTab("museum");
  };
  const placeFromResults = (piece: Piece) => {
    const slot = firstEmptySlot();
    if (slot === null) {
      showToast("博物馆摆满啦，先取下一件再放新的");
      return;
    }
    place.mutate({ pieceId: piece.id, slot });
  };
  const [placingAll, setPlacingAll] = useState(false);
  const placeAllResults = async () => {
    const used = new Set(museumPieces.map((p) => p.slot));
    const queue = [...carvedResults];
    let placedCount = 0;
    setPlacingAll(true);
    try {
      for (const piece of queue) {
        let slot: number | null = null;
        for (let i = 0; i < (data?.museumSlots ?? 24); i++) {
          if (!used.has(i)) {
            slot = i;
            break;
          }
        }
        if (slot === null) break;
        await api.placeInMuseum({ pieceId: piece.id, slot });
        used.add(slot);
        placedCount++;
        dropFromResults(piece.id);
      }
      if (placedCount > 0) {
        showToast(`摆好啦，${placedCount} 件都进博物馆了，游客会留金币`);
        setTab("museum");
      }
      if (placedCount < queue.length) {
        showToast("博物馆摆满啦，剩下的先收在仓库里");
      }
    } catch (e) {
      onError(e);
    } finally {
      setPlacingAll(false);
      invalidate();
    }
  };

  if (state.isPending) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--bg)] text-[var(--dim)]">
        <div
          aria-hidden
          className="h-11 w-11 animate-spin rounded-full border-4 border-[var(--border)] border-t-[var(--accent)] motion-reduce:animate-none"
        />
        正在布置切石台…
      </div>
    );
  }
  if (state.error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--bg)] px-6 text-center">
        <p className="text-[var(--text)]">切石台没布置好，稍后再试试。</p>
        <button
          type="button"
          onClick={() => state.refetch()}
          className="rounded-full bg-[var(--accent)] px-5 py-2 font-medium text-[var(--on-accent)]"
        >
          重新加载
        </button>
      </div>
    );
  }

  const hasFreeStone = remainingOffers.some((o) => o.isFree);
  const cheapestRemaining = remainingOffers.length
    ? Math.min(...remainingOffers.map((o) => o.price))
    : 500;
  const broke = !hasFreeStone && data.coins < cheapestRemaining;
  /* 本次刚雕出、还没处理的剩余成品总价（一键卖掉的件数和总价
     都按这个剩余列表算，单卖/摆走的已经不在里面了） */
  const carvedResultsTotal = carvedResults.reduce(
    (sum, p) => sum + p.value,
    0,
  );

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <div aria-hidden className="pt-safe bg-[var(--bg)]" />

      {/* 顶栏：金币 + 博物馆身价 */}
      <header className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-1.5 px-4 pt-3 sm:gap-2">
        <button
          type="button"
          key={data.coins}
          onClick={() => setTab("market")}
          aria-label={`${data.coins} 金币，去玉市花钱`}
          className="coin-pop flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1.5 shadow-sm ring-1 ring-[var(--border)] sm:gap-1.5 sm:px-3.5"
        >
          <Coins className="h-4.5 w-4.5 text-[var(--gold)]" aria-hidden />
          <span className="whitespace-nowrap font-semibold tabular-nums">{fmt(data.coins)}</span>
          <span className="hidden text-xs text-[var(--dim)] sm:inline">金币 · 去花</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("museum")}
          className="relative flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1.5 shadow-sm ring-1 ring-[var(--border)] sm:gap-1.5 sm:px-3.5"
          aria-label={
            !data.autoCollect && data.coinsPendingTotal >= 1
              ? `查看博物馆，有 ${Math.floor(data.coinsPendingTotal)} 金币待收`
              : "查看博物馆"
          }
        >
          <Landmark className="h-4.5 w-4.5 text-[var(--accent)]" aria-hidden />
          <span className="whitespace-nowrap text-sm tabular-nums">
            <span className="hidden sm:inline">馆藏 </span>
            {fmt(data.museumValue)}
          </span>
          {!data.autoCollect && data.coinsPendingTotal >= 1 && (
            <span className="flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-px text-[11px] font-bold text-amber-950">
              <Coins className="h-3 w-3" aria-hidden />+{fmt(Math.floor(data.coinsPendingTotal))}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab("open")}
          aria-label={`现在是第 ${data.gameDay} 天，去石摊`}
          className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1.5 shadow-sm ring-1 ring-[var(--border)] sm:gap-1.5 sm:px-3.5"
        >
          <Sunrise className="h-4.5 w-4.5 text-[var(--gold)]" aria-hidden />
          <span className="whitespace-nowrap text-sm font-medium">第 {data.gameDay} 天</span>
        </button>
        <button
          type="button"
          onClick={() => setShowGrowth(true)}
          aria-label={`鉴石等级 ${data.appraisal.level}，${data.appraisal.title}，经验 ${data.appraisal.xp}，查看成长`}
          className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1.5 shadow-sm ring-1 ring-[var(--border)] sm:gap-1.5 sm:px-3"
        >
          <ScanSearch className="h-4.5 w-4.5 text-[var(--accent)]" aria-hidden />
          <span className="flex flex-col items-start gap-0.5">
            <span className="whitespace-nowrap text-sm font-medium leading-none">
              鉴石 Lv{data.appraisal.level}
              <span className="hidden sm:inline"> {data.appraisal.title}</span>
            </span>
            <span
              className="h-1 w-14 overflow-hidden rounded-full bg-[var(--surface-2)]"
              aria-hidden
            >
              <span
                className="block h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400"
                style={{ width: `${Math.round(data.appraisal.progress * 100)}%` }}
              />
            </span>
          </span>
        </button>
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          aria-label={soundOn ? "关闭音效" : "打开音效"}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface)] shadow-sm ring-1 ring-[var(--border)]"
        >
          {soundOn ? <Volume2 className="h-4.5 w-4.5" /> : <VolumeX className="h-4.5 w-4.5" />}
        </button>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pb-64">
        <Suspense fallback={tabFallback}>
        {broke && (
          <div className="rise-in mt-4 flex items-center gap-3 rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
            <p className="flex-1 text-sm">金币花光啦？没事，这里没有广告也没有充值。</p>
            <button
              type="button"
              onClick={() => bailout.mutate()}
              disabled={bailout.isPending}
              className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--on-accent)] disabled:opacity-50"
            >
              找老乡借 1200
            </button>
          </div>
        )}

        {tab === "open" && (
          <section aria-label="石摊">
            <div className="relative mt-3 overflow-hidden rounded-[28px] bg-[var(--stage)] px-5 pb-3 pt-3 text-[var(--stage-text)] shadow-lg">
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-64"
                style={{
                  background:
                    "radial-gradient(ellipse 70% 90% at 50% 0%, rgba(255,214,140,.28), transparent 70%)",
                }}
                aria-hidden
              />
              <div className="relative flex items-baseline justify-between gap-2">
                <h2 className="shrink-0 whitespace-nowrap font-display text-xl font-semibold tracking-wide">
                  石摊 · 第 {data.gameDay} 天
                </h2>
                <span className="text-right text-xs text-emerald-100/70">
                  一批 5 块，其中一块免费
                </span>
              </div>
              <p className="relative mt-1 text-sm text-emerald-50/80">
                里面藏着什么谁也不知道：普通料和差料才是常态，好色好种水难得一见。
                买前先看皮壳、打灯、开窗掌掌眼，再亲手擦。弄完点「进入下一天」换一批。
              </p>

              {selectedOffer ? (
                <>
                  <div className="relative mx-auto mt-1 flex h-44 w-44 max-w-full items-center justify-center sm:h-64 sm:w-64">
                    <StoneArt
                      rich
                      field={fieldByKey(selectedOffer.fieldKey) ?? fieldByKey("mu-na")!}
                      seed={selectedOffer.seed}
                      grams={selectedOffer.grams}
                      skinSigns={selectedOffer.skinSigns}
                      className="floaty h-full w-full drop-shadow-2xl"
                    />
                    {selectedOffer.pieceId === null && (
                      <AppraisalOverlay
                        state={offerAppraisal}
                        records={recordsFor("offer", selectedOffer.id)}
                      />
                    )}
                    <div className="absolute -bottom-1 h-4 w-52 rounded-[50%] bg-black/45 blur-[3px]" aria-hidden />
                    {selectedOffer.isFree && selectedOffer.pieceId === null && (
                      <span className="absolute right-1 top-3 flex rotate-6 items-center gap-1 rounded-full bg-rose-500 px-3 py-1 text-sm font-bold text-white shadow-lg">
                        <Gift className="h-4 w-4" aria-hidden />
                        免费
                      </span>
                    )}
                  </div>
                  <div className="relative text-center">
                    <p className="font-display text-lg">
                      {(() => {
                        const f = fieldByKey(selectedOffer.fieldKey);
                        return f
                          ? `${fieldOriginLabel(f)} · ${f.kind} · ${f.skinDesc}`
                          : "";
                      })()}{" "}
                      · {selectedOffer.grams} 克
                    </p>
                    <p className="mt-0.5 text-sm text-emerald-50/75">
                      {(() => {
                        const f = fieldByKey(selectedOffer.fieldKey);
                        return f
                          ? `${fieldPlaceLabel(f)}。${f.specialty}。是宝是草，擦开才知道。`
                          : "";
                      })()}
                    </p>
                    {selectedOffer.pieceId !== null ? (
                      <button
                        type="button"
                        onClick={() => goGrind(selectedOffer.pieceId!)}
                        className="mt-3 rounded-full bg-[var(--accent)] px-8 py-3 text-lg font-bold text-white shadow-md transition active:scale-95"
                      >
                        这块已经是你的了，去擦石
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={buyOffer.isPending}
                        onClick={() => buyOffer.mutate(selectedOffer.id)}
                        className="mt-2 inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-8 py-2 text-lg font-bold text-amber-950 shadow-[0_10px_28px_rgba(245,180,60,.45)] transition active:scale-95 disabled:opacity-60"
                      >
                        <Hammer className="h-5 w-5" aria-hidden />
                        {selectedOffer.isFree
                          ? "免费领走这块"
                          : `买下这块 · ${fmt(selectedOffer.price)} 金币`}
                      </button>
                    )}
                    {selectedOffer.isFree && selectedOffer.pieceId === null && (
                      <p className="mt-1.5 text-xs text-emerald-50/65">
                        牌价 {fmt(selectedOffer.listPrice)} 金币，这一批不要钱
                      </p>
                    )}
                  </div>
                  {selectedOffer.pieceId === null && (
                    <div className="relative mx-auto mt-3 max-w-md text-left">
                      <AppraisalPanel
                        dark
                        progress={data.appraisal}
                        records={recordsFor("offer", selectedOffer.id)}
                        state={offerAppraisal}
                        stone={{
                          field:
                            fieldByKey(selectedOffer.fieldKey) ??
                            fieldByKey("mu-na")!,
                          seed: selectedOffer.seed,
                          grams: selectedOffer.grams,
                          skinSigns: selectedOffer.skinSigns,
                          label: `${fieldByKey(selectedOffer.fieldKey)?.name ?? ""}原石`,
                        }}
                        handlers={appraisalHandlers("offer", selectedOffer.id)}
                        windowCount={selectedOffer.windowCount}
                        fmt={fmt}
                        onGoGrowth={() => setShowGrowth(true)}
                      />
                    </div>
                  )}
                </>
              ) : (
                <p className="relative mt-6 text-center text-emerald-50/80">
                  石摊还没摆好，稍后再来看看。
                </p>
              )}
            </div>

            {/* 这一批的 5 块 */}
            <div className="mt-2.5 flex items-end justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold">这一批的 5 块原石</h3>
                <p className="mt-0.5 text-sm text-[var(--dim)]">
                  只买一块也行，全买也行；没买的进入下一天就换掉。
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                {remainingOffers.length > 1 && (
                  <button
                    type="button"
                    disabled={buyAll.isPending}
                    onClick={() => buyAll.mutate()}
                    className="rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50"
                  >
                    全部买下 · {fmt(buyAllTotal)} 金币
                  </button>
                )}
                {rawPieces.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab("workshop")}
                    aria-label={`有 ${rawPieces.length} 块原石等着擦，去擦石台看看`}
                    className="flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-3 py-1.5 text-xs font-medium ring-1 ring-[var(--border)]"
                  >
                    <Gem className="h-4 w-4 text-[var(--accent)]" aria-hidden />
                    {rawPieces.length} 块等着擦，去擦石台
                  </button>
                )}
              </div>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-2 sm:gap-3">
              {offers.map((o) => {
                const f = fieldByKey(o.fieldKey);
                const active = selectedOffer?.id === o.id;
                const bought = o.pieceId !== null;
                return (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${f ? fieldOriginLabel(f) : ""}原石，${o.grams}克，${
                      bought ? "已买下" : o.isFree ? "免费" : `${o.price}金币`
                    }`}
                    onClick={() => setOfferId(o.id)}
                    className={`relative rounded-2xl p-1.5 ring-2 transition sm:p-3 ${
                      active
                        ? "bg-[var(--surface)] ring-[var(--accent)]"
                        : "bg-[var(--surface)] ring-transparent hover:ring-[var(--border)]"
                    } ${bought ? "opacity-60" : ""}`}
                  >
                    {o.isFree && !bought && (
                      <span className="absolute -right-1 -top-1 z-10 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        免费
                      </span>
                    )}
                    <StoneArt
                      field={f ?? fieldByKey("mu-na")!}
                      seed={o.seed}
                      grams={o.grams}
                      skinSigns={o.skinSigns}
                      className="mx-auto aspect-square w-full"
                    />
                    <p className="mt-1 line-clamp-2 min-h-7 text-center font-display text-[12px] font-semibold leading-tight sm:min-h-0 sm:text-[13px]">
                      {f?.name}·{o.grams}克
                    </p>
                    <p
                      className={`text-center text-xs font-semibold leading-tight ${
                        bought
                          ? "text-[var(--dim)]"
                          : o.isFree
                            ? "text-rose-500"
                            : "text-[var(--gold)]"
                      }`}
                    >
                      {bought ? "已买下" : o.isFree ? "不要钱" : `${fmt(o.price)} 金币`}
                    </p>
                  </button>
                );
              })}
            </div>

            {remainingOffers.length === 0 ? (
              <div className="rise-in mt-2.5 rounded-2xl bg-[var(--surface)] p-3 text-center ring-1 ring-[var(--border)]">
                <p className="font-medium">这一批 5 块全买完啦</p>
                <p className="mt-0.5 text-sm text-[var(--dim)]">
                  先把手里的擦开，或者直接进入下一天，石摊马上换新的一批（还是有一块免费）。
                </p>
                <button
                  type="button"
                  disabled={nextDay.isPending}
                  onClick={() => nextDay.mutate()}
                  className="mt-2.5 inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-6 py-2.5 font-bold text-amber-950 shadow-md transition active:scale-95 disabled:opacity-50"
                >
                  <Sunrise className="h-5 w-5" aria-hidden />
                  {nextDay.isPending ? "天亮啦…" : `进入下一天（第 ${data.gameDay + 1} 天）`}
                </button>
              </div>
            ) : confirmNextDay ? (
              <div className="rise-in mt-4 rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
                <p className="text-sm">
                  石摊上还有 {remainingOffers.length} 块没买
                  {hasFreeStone ? "，包括那块免费的" : ""}。
                  进入下一天，它们就换成新的一批啦（已经买下的原石、成品和博物馆都不受影响）。
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={nextDay.isPending}
                    onClick={() => nextDay.mutate()}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-2.5 font-bold text-amber-950 disabled:opacity-50"
                  >
                    <Sunrise className="h-4.5 w-4.5" aria-hidden />
                    {nextDay.isPending ? "天亮啦…" : `进入第 ${data.gameDay + 1} 天`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmNextDay(false)}
                    className="flex-1 rounded-full bg-[var(--surface-2)] px-4 py-2.5 font-medium"
                  >
                    再挑挑
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmNextDay(true)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--surface)] px-4 py-2.5 font-semibold ring-1 ring-[var(--border)] transition active:scale-[0.99]"
              >
                <Sunrise className="h-5 w-5 text-[var(--gold)]" aria-hidden />
                这一天弄完了，进入下一天
                <span className="text-sm font-normal text-[var(--dim)]">
                  换一批新石头
                </span>
              </button>
            )}

          </section>
        )}

        {tab === "warehouse" && (
          <Warehouse
            rawPieces={rawPieces}
            carvedCount={carvedPieces.length}
            fmt={fmt}
            onGoGrind={goGrind}
            onGoStall={() => setTab("open")}
            onOpenLearningCard={openLearningCard}
          />
        )}

        {tab === "workshop" && (
          <section aria-label="擦石工坊">
            <h2 className="font-display mt-5 text-xl font-semibold">擦石工坊</h2>
            <p className="mt-0.5 text-sm text-[var(--dim)]">
              原石买回来时谁也不知道里面是什么。亲手一点点擦开，买家实时出价：
              擦出绿暴涨、擦出裂跳水。随时能卖；磨开的进度会一直保留，
              换一块石头再回来，还是它磨开后的样子，不会变回去。
              磨到 80% 就能看清里面，之后想磨还能继续把剩下的皮磨干净；
              也可以在一块料上放好几个造型、
              每个都能缩放，雕成多件成品（{SHAPES.length} 种造型全免费）。
            </p>

            {carvedResults.length > 0 ? (
              <div className="rise-in relative mt-4 overflow-hidden rounded-[28px] bg-[var(--stage)] px-5 pb-6 pt-6 text-center text-[var(--stage-text)]">
                <div
                  className="glow-pulse absolute left-1/2 top-10 h-44 w-44 -translate-x-1/2 rounded-full blur-2xl"
                  style={{
                    background: colorByKey(carvedResults[0]!.colorKey).stops[1],
                  }}
                  aria-hidden
                />
                <h3 className="font-display relative text-2xl font-bold">
                  雕好啦，一块料出了 {carvedResults.length} 件
                </h3>
                <p className="relative mt-1 text-sm text-emerald-50/80">
                  总估价{" "}
                  <span className="font-display text-xl font-bold text-amber-200">
                    {fmt(carvedResultsTotal)}
                  </span>{" "}
                  金币
                </p>
                <div
                  className={`relative mt-4 grid gap-3 ${
                    carvedResults.length === 1
                      ? "mx-auto max-w-[220px] grid-cols-1"
                      : "grid-cols-2 sm:grid-cols-3"
                  }`}
                >
                  {carvedResults.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-3xl bg-white/10 p-3 ring-1 ring-white/15"
                    >
                      <PieceArt
                        rich
                        colorKey={p.colorKey}
                        textureKey={p.textureKey}
                        flawKey={p.flawKey}
                        shapeKey={p.shapeKey}
                        seed={p.seed}
                        placeX={p.placeX}
                        placeY={p.placeY}
                        placeScale={p.placeScale}
                        placeRot={p.placeRot}
                        className="reveal-pop mx-auto h-32 w-32"
                      />
                      <p className="mt-1 truncate font-display text-base font-semibold">
                        {pieceName(p)}
                      </p>
                      <p className="text-xs text-emerald-50/75">
                        {p.grams} 克 · 工艺{" "}
                        {p.craft ? `${Math.round(p.craft * 100)} 分` : "—"} ·{" "}
                        <span className="font-semibold text-amber-200">
                          {fmt(p.value)}
                        </span>{" "}
                        金币
                      </p>
                      <div className="mt-2.5 flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => placeFromResults(p)}
                          disabled={
                            place.isPending ||
                            sell.isPending ||
                            sellAllResults.isPending ||
                            placingAll ||
                            confirmSellAll
                          }
                          className="flex-1 rounded-full bg-[var(--accent)] px-2 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          摆进博物馆
                        </button>
                        <button
                          type="button"
                          onClick={() => sell.mutate(p.id)}
                          disabled={
                            sell.isPending ||
                            place.isPending ||
                            sellAllResults.isPending ||
                            placingAll ||
                            confirmSellAll
                          }
                          className="flex-1 rounded-full bg-white/12 px-2 py-2 text-sm font-medium ring-1 ring-white/25 disabled:opacity-50"
                        >
                          卖掉
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="relative mt-4">
                  {confirmSellAll ? (
                    <div
                      className="rise-in rounded-3xl bg-white/10 px-4 py-4 ring-1 ring-amber-200/50"
                      role="alertdialog"
                      aria-label="确认一键卖掉本次成品"
                    >
                      <p className="font-display text-lg font-semibold">
                        确定一键卖掉这 {carvedResults.length} 件吗？
                      </p>
                      <p className="mt-1 text-sm text-emerald-50/85">
                        一共{" "}
                        <span className="font-display text-base font-bold text-amber-200">
                          {fmt(carvedResultsTotal)}
                        </span>{" "}
                        金币，一次到账。卖掉后不能再摆进博物馆；
                        博物馆里的馆藏和以前的成品不会动。
                      </p>
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-center">
                        <button
                          type="button"
                          onClick={() =>
                            sellAllResults.mutate(
                              carvedResults.map((p) => p.id),
                            )
                          }
                          disabled={sellAllResults.isPending}
                          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-amber-300 px-5 py-2.5 font-bold text-emerald-950 disabled:opacity-50"
                        >
                          <Coins className="h-5 w-5" aria-hidden />
                          {sellAllResults.isPending
                            ? "正在成交…"
                            : `确认卖掉这 ${carvedResults.length} 件 · +${fmt(carvedResultsTotal)} 金币`}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmSellAll(false)}
                          disabled={sellAllResults.isPending}
                          className="rounded-full bg-white/12 px-5 py-2.5 font-medium ring-1 ring-white/25 disabled:opacity-50"
                        >
                          取消，再挑挑
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
                      <button
                        type="button"
                        onClick={() => setConfirmSellAll(true)}
                        disabled={
                          sellAllResults.isPending ||
                          sell.isPending ||
                          place.isPending ||
                          placingAll
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-full bg-amber-300 px-5 py-2.5 font-bold text-emerald-950 disabled:opacity-50"
                      >
                        <Coins className="h-5 w-5" aria-hidden />
                        一键卖掉这 {carvedResults.length} 件 · +
                        {fmt(carvedResultsTotal)} 金币
                      </button>
                      {carvedResults.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void placeAllResults()}
                          disabled={
                            placingAll ||
                            sellAllResults.isPending ||
                            sell.isPending ||
                            place.isPending
                          }
                          className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-white disabled:opacity-50"
                        >
                          {placingAll ? "正在摆放…" : "全部摆进博物馆"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmSellAll(false);
                          setCarvedResults([]);
                        }}
                        disabled={placingAll || sellAllResults.isPending}
                        className="rounded-full bg-white/12 px-5 py-2.5 font-medium ring-1 ring-white/25 disabled:opacity-50"
                      >
                        先收下，继续擦石
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : rawPieces.length === 0 ? (
              <div className="mt-6 rounded-3xl bg-[var(--surface)] px-6 py-10 text-center ring-1 ring-[var(--border)]">
                <Gem className="mx-auto h-10 w-10 text-[var(--dim)]" aria-hidden />
                <p className="mt-3 font-medium">还没有原石</p>
                <p className="mt-1 text-sm text-[var(--dim)]">先去石摊挑一块，每批有一块免费。</p>
                <button
                  type="button"
                  onClick={() => setTab("open")}
                  className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-semibold text-[var(--on-accent)]"
                >
                  去石摊挑石头
                </button>
              </div>
            ) : (
              <>
                {/* 原石选择：只看得见皮壳和当前出价。没磨开的排
                    最前面方便点，其次磨开中的，已磨透的在后面。 */}
                <p className="mt-4 text-xs text-[var(--dim)]">
                  没磨开的在最前面，其次磨开中的，已磨透的在后面
                  （未开 {workshopStoneCounts.unopened} · 磨开中{" "}
                  {workshopStoneCounts.grinding} · 已磨透{" "}
                  {workshopStoneCounts.revealed}）
                </p>
                <div className="mt-2 flex gap-3 overflow-x-auto pb-2" role="listbox" aria-label="选择原石，没磨开的在最前面，其次磨开中的，已磨透的在后面">
                  {workshopRawPieces.map((p) => {
                    const active = selectedRaw?.id === p.id;
                    const f = fieldByKey(p.fieldKey);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        aria-label={
                          p.identityRevealed
                            ? `${pieceName(p)}，${f ? fieldOriginLabel(f) : ""}，${p.grams}克，已磨开${Math.round(p.revealCoverage * 100)}%，还能继续打磨剩下的皮，也可以去放造型或卖掉，买家出价${p.currentBid}金币`
                            : `原石 ${f ? fieldOriginLabel(f) : ""}，${p.grams}克，已磨开${Math.round(p.revealCoverage * 100)}%，买家出价${p.currentBid}金币`
                        }
                        onClick={() => setRawId(p.id)}
                        className={`w-24 shrink-0 rounded-2xl p-2.5 ring-2 transition ${
                          active ? "bg-[var(--surface)] ring-[var(--accent)]" : "bg-[var(--surface)] ring-transparent"
                        }`}
                      >
                        {p.revealCoverage > 0 ? (
                          /* ground at all — even past 80% — show the
                             exact window already ground and the skin
                             still left, exactly as it was left */
                          <GroundThumb piece={p} />
                        ) : (
                          <StoneArt
                            field={f ?? fieldByKey("mu-na")!}
                            seed={p.seed}
                            grams={p.grams}
                            skinSigns={p.skinSigns}
                            className="mx-auto h-14 w-14"
                          />
                        )}
                        <p className="mt-1 truncate text-center text-xs font-medium">
                          {p.identityRevealed ? pieceName(p) : `${f?.name}原石`}
                        </p>
                        <p className="text-center text-xs text-[var(--dim)]">
                          {p.grams}克 · 磨开{Math.round(p.revealCoverage * 100)}%
                        </p>
                        <p className="text-center text-xs font-semibold text-[var(--gold)]">
                          出价 {fmt(p.currentBid)}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {selectedRaw && (
                  <PolishStudio
                    key={selectedRaw.id}
                    piece={selectedRaw}
                    pieceName={pieceName(selectedRaw)}
                    carving={carve.isPending}
                    sellPending={sell.isPending}
                    onGrindSound={sound.grind}
                    onEventSound={sound.event}
                    onSellBid={() => sell.mutate(selectedRaw.id)}
                    onReveal={async (pieceId, cells) => {
                      /* Pin the stone being ground: the picker
                         re-sorts as it opens (unopened first), so
                         without this the default first stone would
                         steal the stage mid-grind once this one
                         moves behind the unopened ones. */
                      if (rawId !== pieceId) setRawId(pieceId);
                      const result = await reveal.mutateAsync({
                        pieceId,
                        cells,
                      });
                      return {
                        bid: result.bid,
                        bestBid: result.bestBid,
                        coverage: result.coverage,
                        events: result.events,
                        flags: result.piece.flags,
                        identityRevealed: result.piece.identityRevealed,
                        revealMask: result.piece.revealMask,
                      };
                    }}
                    onCarve={(req) => carve.mutate({ pieceId: selectedRaw.id, ...req })}
                    onOpenLearningCard={() => openLearningCard(selectedRaw.id)}
                    appraisalProgress={data.appraisal}
                    appraisalRecords={recordsFor("piece", selectedRaw.id, selectedRaw.id)}
                    appraisalHandlers={appraisalHandlers("piece", selectedRaw.id)}
                    onGoGrowth={() => setShowGrowth(true)}
                  />
                )}
              </>
            )}
          </section>
        )}

        {tab === "museum" && (
          <section aria-label="博物馆" className="mt-4">
            <MuseumScene
              museumPieces={museumPieces}
              museumValue={data.museumValue}
              dataUpdatedAt={state.dataUpdatedAt}
              fmt={fmt}
              pieceName={pieceName}
              onSelect={(p) => setDetailId(p.id)}
              onPlace={(slot) => setPickerSlot(slot)}
              onCollect={(pieceId) => collectOne.mutate(pieceId)}
              onCollectAll={() => collectAll.mutate()}
              collecting={collectOne.isPending || collectAll.isPending}
              collectFx={collectFx}
              autoCollect={data.autoCollect}
              onToggleAutoCollect={(enabled) => setAutoCollect.mutate(enabled)}
              museumLevel={data.museumLevel}
              slotCount={data.museumSlots}
              donorTitle={donorTitle(data.totalDonated)}
              totalDonated={data.totalDonated}
              reputation={data.reputation}
            />

            <h3 className="font-display mt-6 text-lg font-semibold">待展出的成品</h3>
            {carvedPieces.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--dim)]">
                还没有成品。买块原石擦透、雕成造型，就能摆进展位啦。
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {carvedPieces.map((p) => (
                  <div key={p.id} className="rounded-2xl bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
                    <button
                      type="button"
                      aria-label={`查看 ${pieceName(p)}`}
                      onClick={() => setDetailId(p.id)}
                      className="block w-full"
                    >
                      <PieceArt
                        colorKey={p.colorKey}
                        textureKey={p.textureKey}
                        flawKey={p.flawKey}
                        shapeKey={p.shapeKey}
                        seed={p.seed}
                        placeX={p.placeX}
                        placeY={p.placeY}
                        placeScale={p.placeScale}
                        placeRot={p.placeRot}
                        className="mx-auto h-20 w-20"
                      />
                      <p className="mt-1 truncate text-center text-sm font-medium">{pieceName(p)}</p>
                      <p className="text-center text-xs text-[var(--dim)]">{fmt(p.value)} 金币</p>
                    </button>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => placeAuto(p)}
                        className="flex-1 rounded-full bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-[var(--on-accent)]"
                      >
                        摆进展位
                      </button>
                      <button
                        type="button"
                        onClick={() => sell.mutate(p.id)}
                        disabled={sell.isPending}
                        className="flex-1 rounded-full bg-[var(--surface-2)] px-3 py-1.5 text-sm font-medium disabled:opacity-50"
                      >
                        卖掉
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "market" && (
          <Market
            coins={data.coins}
            gameDay={data.gameDay}
            auction={data.auction}
            museumLevel={data.museumLevel}
            totalDonated={data.totalDonated}
            totalSpent={data.totalSpent}
            charity={data.charity}
            fmt={fmt}
            bidding={auctionBid.isPending || auctionBuyout.isPending || auctionGiveUp.isPending}
            buyingBatch={buyBatch.isPending}
            upgrading={upgradeMuseum.isPending}
            donating={donate.isPending}
            onBid={(amount) => auctionBid.mutateAsync(amount)}
            onBuyout={() => auctionBuyout.mutateAsync()}
            onGiveUp={() => auctionGiveUp.mutateAsync()}
            onAuctionSound={(kind) => sound.auction(kind)}
            onBuyBatch={(fieldKey, mode) => buyBatch.mutate({ fieldKey, mode })}
            onUpgrade={() => upgradeMuseum.mutate()}
            onDonate={(amount, projectKey) => donate.mutateAsync({ amount, projectKey })}
            onGoGrind={goGrind}
            onGoMuseum={() => setTab("museum")}
            appraisalProgress={data.appraisal}
            appraisalRecords={recordsFor("auction", data.auction.id)}
            appraisalHandlers={appraisalHandlers("auction", data.auction.id)}
            onGoGrowth={() => setShowGrowth(true)}
          />
        )}

        {tab === "album" && (
          <section aria-label="图鉴与成品图册">
            <h2 className="font-display mt-5 text-xl font-semibold">
              {albumView === "finished" ? "成品图册" : "玉石图鉴"}
            </h2>
            <p className="mt-0.5 text-sm text-[var(--dim)]">
              {albumView === "finished"
                ? "这本图册只收你收藏在博物馆里的成品，一件一页册页：造型、颜色、种水、产地，配山水、题诗和印章。点开任意一页还能放大看细节；从展台取下或卖掉的，就不再收进图册啦。"
                : `八册共 ${data.atlas.total} 条：玉种、皮壳、产地、奇观、颜色、种水、内含、造型。每条都记首次收录、累计数量和最佳标本，集齐成套还有证书和印章。点开任意一条能放大看细节和识别要点。`}
            </p>
            <div
              className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-[var(--surface-2)] p-1 ring-1 ring-[var(--border)]"
              role="tablist"
              aria-label="图鉴或成品图册"
            >
              {(
                [
                  ["atlas", "玉石图鉴", BookOpen],
                  ["finished", "成品图册", ScrollText],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={albumView === key}
                  onClick={() => setAlbumView(key)}
                  className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-sm font-semibold transition ${
                    albumView === key
                      ? "bg-[var(--surface)] shadow-sm ring-1 ring-[var(--border)]"
                      : "text-[var(--dim)]"
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" aria-hidden />
                  {label}
                  {key === "finished" && data.albumPieces.length > 0 && (
                    <span className="rounded-full bg-[var(--accent)] px-1.5 py-px text-[11px] font-bold text-[var(--on-accent)]">
                      {data.albumPieces.length}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {albumView === "finished" ? (
              <FinishedAlbum
                pieces={data.albumPieces}
                fmt={fmt}
                busy={place.isPending || unplace.isPending || sell.isPending}
                onUnplace={(piece) => unplace.mutate(piece.id)}
                onSell={(piece) => sell.mutate(piece.id)}
              />
            ) : (
              <>
                <div className="mt-3 grid grid-cols-3 gap-2.5 text-center">
                  {[
                    { label: "买过原石", value: `${data.totalOpened}` },
                    { label: "累计收入", value: fmt(data.totalEarned) },
                    { label: "最贵单件", value: fmt(data.bestPieceValue) },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-2xl bg-[var(--surface)] px-2 py-3 ring-1 ring-[var(--border)]">
                      <p className="font-display text-lg font-bold tabular-nums">{stat.value}</p>
                      <p className="text-xs text-[var(--dim)]">{stat.label}</p>
                    </div>
                  ))}
                </div>
                <Atlas
                  atlas={data.atlas}
                  fmt={fmt}
                  section={atlasSection}
                  onSectionChange={setAtlasSection}
                  onOpenDetail={setAtlasDetail}
                />
              </>
            )}

            <div className="mt-8 rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
              <p className="text-sm font-medium">重新开始</p>
              <p className="mt-0.5 text-xs text-[var(--dim)]">清空金币、玉件和博物馆，回到最初的 3000 金币。</p>
              {confirmReset ? (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => reset.mutate()}
                    disabled={reset.isPending}
                    className="rounded-full bg-rose-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    确认清空，重新开始
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-full bg-[var(--surface-2)] px-4 py-2 text-sm font-medium"
                  >
                    算了，留着
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="mt-3 rounded-full bg-[var(--surface-2)] px-4 py-2 text-sm font-medium"
                >
                  重新开始游戏
                </button>
              )}
            </div>
          </section>
        )}
        </Suspense>
      </main>

      {/* 展位摆放选择 */}
      {pickerSlot !== null && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="选择要摆放的展品">
          <div className="rise-in max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-5 pb-safe sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">摆哪件进 {pickerSlot + 1} 号展位？</h3>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setPickerSlot(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {carvedPieces.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--dim)]">
                还没有打磨好的成品。先去石摊买块原石、擦透雕一件吧，展位一直免费给你留着。
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-3 gap-3">
                {carvedPieces.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-label={`摆放 ${pieceName(p)}`}
                    onClick={() => place.mutate({ pieceId: p.id, slot: pickerSlot })}
                    className="rounded-2xl bg-[var(--surface-2)] p-2.5 ring-1 ring-[var(--border)]"
                  >
                    <PieceArt
                      colorKey={p.colorKey}
                      textureKey={p.textureKey}
                      flawKey={p.flawKey}
                      shapeKey={p.shapeKey}
                      seed={p.seed}
                      placeX={p.placeX}
                      placeY={p.placeY}
                      placeScale={p.placeScale}
                      placeRot={p.placeRot}
                      className="mx-auto h-16 w-16"
                    />
                    <p className="mt-1 truncate text-center text-xs font-medium">{pieceName(p)}</p>
                    <p className="text-center text-xs text-[var(--dim)]">{fmt(p.value)} 金币</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 玉件详情 */}
      {detailPiece && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/55 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="玉件详情">
          <div className="rise-in w-full max-w-md rounded-t-3xl bg-[var(--stage)] p-6 pb-safe text-center text-[var(--stage-text)] sm:rounded-3xl">
            <div className="flex justify-end">
              <button
                type="button"
                aria-label="关闭详情"
                onClick={() => setDetailId(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/12"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <Suspense
              fallback={<div className="mx-auto h-64 max-w-[340px] rounded-3xl" />}
            >
            <Zoomable
              key={detailPiece.id}
              label={`${pieceName(detailPiece)}放大图`}
              className="mx-auto h-64 max-w-[340px] rounded-3xl"
            >
              <PieceArt
                rich
                colorKey={detailPiece.colorKey}
                textureKey={detailPiece.textureKey}
                flawKey={detailPiece.flawKey}
                shapeKey={detailPiece.shapeKey}
                seed={detailPiece.seed}
                placeX={detailPiece.placeX}
                placeY={detailPiece.placeY}
                placeScale={detailPiece.placeScale}
                placeRot={detailPiece.placeRot}
                className="h-60 w-60 drop-shadow-2xl"
              />
            </Zoomable>
            </Suspense>
            <h3 className="font-display mt-2 text-2xl font-bold">{pieceName(detailPiece)}</h3>
            <p className="mt-1 text-sm text-emerald-50/80">
              {(() => { const f = fieldByKey(detailPiece.fieldKey); return f ? `${fieldOriginLabel(f)}开出` : ""; })()} · {detailPiece.grams} 克 ·{" "}
              {flawByKey(detailPiece.flawKey).name}
              {detailPiece.craft ? ` · 工艺 ${Math.round(detailPiece.craft * 100)} 分` : ""}
            </p>
            <p className="mt-1 text-sm text-emerald-50/70">{colorByKey(detailPiece.colorKey).desc}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {featureTags(detailPiece.seed, detailPiece.colorKey, detailPiece.textureKey, detailPiece.flawKey).map(
                (t) => (
                  <span
                    key={t}
                    className="rounded-full bg-white/12 px-2.5 py-1 text-xs text-emerald-50 ring-1 ring-white/20"
                  >
                    {t}
                  </span>
                ),
              )}
            </div>
            <p className="mt-3">
              估价{" "}
              <span className="font-display text-3xl font-bold text-amber-200">{fmt(detailPiece.value)}</span>{" "}
              金币
            </p>
            {detailPiece.status === "museum" && (
              <p className="mt-1 text-sm text-amber-100/90">
                游客已在展台脚下留下 {fmt(Math.floor(detailPiece.coinsPending))} 金币
                {detailPiece.coinsPending >= detailPiece.coinCap
                  ? "，堆满啦，快收走"
                  : `（最多堆 ${fmt(detailPiece.coinCap)}）`}
              </p>
            )}
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {detailPiece.status === "museum" && detailPiece.coinsPending >= 1 && (
                <button
                  type="button"
                  onClick={() => collectOne.mutate(detailPiece.id)}
                  disabled={collectOne.isPending}
                  className="flex items-center gap-1.5 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-5 py-2.5 font-bold text-amber-950 disabled:opacity-50"
                >
                  <Coins className="h-4 w-4" aria-hidden />
                  收金币 +{fmt(Math.floor(detailPiece.coinsPending))}
                </button>
              )}
              {detailPiece.status === "museum" && (
                <button
                  type="button"
                  onClick={() => unplace.mutate(detailPiece.id)}
                  className="rounded-full bg-white/12 px-5 py-2.5 font-medium ring-1 ring-white/25"
                >
                  从展台取下
                </button>
              )}
              {detailPiece.status === "carved" && (
                <button
                  type="button"
                  onClick={() => placeAuto(detailPiece)}
                  className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-white"
                >
                  摆进博物馆
                </button>
              )}
              <button
                type="button"
                onClick={() => sell.mutate(detailPiece.id)}
                disabled={sell.isPending}
                className="rounded-full bg-amber-400 px-5 py-2.5 font-semibold text-amber-950 disabled:opacity-50"
              >
                卖掉 · +
                {fmt(
                  detailPiece.value +
                    (detailPiece.status === "museum"
                      ? Math.floor(detailPiece.coinsPending)
                      : 0),
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={overlayFallback}>
      {/* 图鉴新发现：排队展示，关掉一张才来下一张 */}
      {discoveryQueue[0] && (
        <DiscoveryCard
          key={discoveryQueue[0].id}
          batch={discoveryQueue[0]}
          queuedBehind={discoveryQueue.length - 1}
          onClose={dismissDiscovery}
          onOpenAtlas={(item) => {
            dismissDiscovery();
            openAtlasItem(item);
          }}
          onOpenLearningCard={
            discoveryQueue[0]!.pieceId !== null
              ? () => {
                  const pieceId = discoveryQueue[0]!.pieceId!;
                  dismissDiscovery();
                  openLearningCard(pieceId);
                }
              : undefined
          }
        />
      )}

      {/* 学习卡：磨透的石头专属，随时打开重看 */}
      {learningCardPiece && (
        <LearningCard
          piece={learningCardPiece}
          appraisalRecords={recordsFor("piece", learningCardPiece.id, learningCardPiece.id)}
          fmt={fmt}
          onClose={() => setLearningCardId(null)}
          onOpenAtlas={(item) => {
            setLearningCardId(null);
            openAtlasItem(item);
          }}
        />
      )}

      {/* 图鉴放大详情 */}
      {atlasDetail && (
        <AtlasDetailModal
          detail={atlasDetail}
          entry={data.atlas.entries.find(
            (e) => e.kind === atlasDetail.kind && e.key === atlasDetail.key,
          )}
          fmt={fmt}
          onClose={() => setAtlasDetail(null)}
          onNavigate={(key) => setAtlasDetail({ ...atlasDetail, key })}
        />
      )}

      {/* 鉴石成长面板：顶部徽标 / 各处「成长进度」点开，不占底部导航 */}
      {showGrowth && (
        <div
          className="fixed inset-0 z-40 overflow-y-auto bg-black/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="鉴石成长"
          onClick={() => setShowGrowth(false)}
        >
          <div
            className="rise-in mx-auto my-4 w-[min(94vw,42rem)] rounded-[28px] bg-[var(--bg)] px-4 pb-8 pt-3 shadow-2xl sm:my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-lg font-semibold">鉴石成长</p>
              <button
                type="button"
                onClick={() => setShowGrowth(false)}
                aria-label="关闭鉴石成长"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface)] ring-1 ring-[var(--border)]"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <Growth
              progress={data.appraisal}
              records={data.appraisalRecords}
              onGoStall={() => {
                setShowGrowth(false);
                setTab("open");
              }}
              onGoWorkshop={() => {
                setShowGrowth(false);
                setTab("workshop");
              }}
              onGoAtlas={() => {
                setShowGrowth(false);
                setTab("album");
                setAlbumView("atlas");
              }}
            />
          </div>
        </div>
      )}
      </Suspense>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="toast-in fixed inset-x-0 bottom-24 z-50 mx-auto w-fit max-w-[90vw] rounded-full bg-[var(--stage)] px-5 py-2.5 text-center text-sm font-medium text-[var(--stage-text)] shadow-xl ring-1 ring-white/20"
        >
          {toast}
        </div>
      )}

      {/* 底部导航 */}
      <nav
        aria-label="游戏导航"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 pb-safe backdrop-blur"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-6">
          {(
            [
              { key: "open", label: "石摊", icon: Store, badge: remainingOffers.length },
              {
                key: "warehouse",
                label: "仓库",
                icon: WarehouseIcon,
                badge: rawPieces.length,
              },
              { key: "workshop", label: "擦石", icon: Gem, badge: 0 },
              { key: "museum", label: "博物馆", icon: Landmark, badge: carvedPieces.length },
              {
                key: "market",
                label: "玉市",
                icon: Gavel,
                badge: data.auction.status === "open" ? 1 : 0,
              },
              { key: "album", label: "图鉴", icon: BookOpen, badge: 0 },
            ] as const
          ).map(({ key, label, icon: Icon, badge }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                aria-label={badge > 0 ? `${label}，有 ${badge} 件待处理` : label}
                onClick={() => setTab(key)}
                className={`relative flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
                  active ? "text-[var(--accent)]" : "text-[var(--dim)]"
                }`}
              >
                <Icon className="h-6 w-6" aria-hidden />
                {label}
                {badge > 0 && (
                  <span className="absolute right-[calc(50%-22px)] top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
