import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Copy,
  Droplets,
  Hand,
  RotateCw,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import {
  AppraisalOverlay,
  AppraisalPanel,
  useAppraisal,
  type AppraisalHandlers,
  type AppraisalProgress,
  type AppraisalRecord,
} from "./Appraisal";
import {
  PieceArt,
  ShapeSilhouette,
  SlabArt,
  featureTags,
  jadeFeatures,
  type JadeFeatures,
} from "./JadeArt";
import {
  MATERIAL_VALUE_FACTOR,
  MAX_TEMPLATES,
  SHAPE_CATEGORIES,
  SHAPES,
  SLAB_MARGIN,
  clampTemplateSpot,
  colorByKey,
  fieldByKey,
  flawByKey,
  maxTemplateRot,
  maxTemplateScale,
  shapeByKey,
  shapeFitBonus,
  templateArea,
  templateOutlineExtents,
  templateFitsSlab,
  templatesOverlap,
  textureByKey,
} from "./game/catalog";
import { skinTextureUrl } from "./skinTexture";
import { depthDirection } from "./jadeTexture";

export interface StudioFlags {
  green: boolean;
  crack: boolean;
  cotton: boolean;
  white: boolean;
  rareHint: boolean;
  fineTexture: boolean;
  snow: boolean;
}

export interface StudioPiece {
  id: number;
  fieldKey: string;
  colorKey: string;
  textureKey: string;
  flawKey: string;
  grams: number;
  seed: number;
  rawValue: number;
  purchasePrice: number;
  listPrice: number;
  revealCoverage: number;
  revealMask: number[];
  currentBid: number;
  bestBid: number;
  identityRevealed: boolean;
  flags: StudioFlags;
  generation?: number;
  skinSigns?: {
    mangDai: number;
    songHua: number;
    xian: number;
    piLie: number;
    sand: number;
    skinTight: number;
    mist?: number;
    mistKind?: number;
  };
  windowCount?: number;
}

export interface TemplateRequest {
  shapeKey: string;
  polishScore: number;
  placeX: number;
  placeY: number;
  placeScale: number;
  placeRot: number;
}

export interface CarveRequest {
  templates: TemplateRequest[];
}

/** One shape template laid on the slab; several can share a slab. */
interface PlacedTemplate {
  id: number;
  shapeKey: string;
  x: number;
  y: number;
  scale: number;
  rot: number;
}

export interface RevealResult {
  bid: number;
  bestBid: number;
  coverage: number;
  events: { kind: string; text: string }[];
  flags: StudioFlags;
  identityRevealed: boolean;
  /** the server's full ground mask — the stone's permanent state */
  revealMask: number[];
}

function fmt(n: number): string {
  if (n >= 100_000) return `${(n / 10_000).toFixed(1)}万`;
  return n.toLocaleString("zh-CN");
}

const BUYERS = ["陈老板", "翠姐", "老王", "阿强", "玉商老李", "小凤"];

/* ---------------- placement scoring ---------------- */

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
  const cx = a.x + t * dx;
  const cy = a.y + t * dy;
  return Math.hypot(px - cx, py - cy);
}

export interface PlacementEval {
  score: number;
  hints: string[];
  crackInside: boolean;
}

export function evaluatePlacement(
  features: JadeFeatures,
  colorKey: string,
  cx: number,
  cy: number,
  scale: number,
  rot: number,
): PlacementEval {
  const rad = (rot * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const half = scale * 50;
  const crackLines = [features.crack, features.crackBranch].filter(
    (l): l is { x: number; y: number }[] => !!l,
  );
  const drifts = features.drifts.map((d) => ({
    ...d,
    denom: 2 * (d.rx * 0.8) ** 2,
  }));
  const whites = features.whitePatches.map((w) => ({
    ...w,
    denom: 2 * (w.rx * 0.85) ** 2,
  }));
  let driftSum = 0;
  let whiteSum = 0;
  let cottonSum = 0;
  let crackMin = Infinity;
  let n = 0;
  for (let gx = -0.85; gx <= 0.851; gx += 0.17) {
    for (let gy = -0.85; gy <= 0.851; gy += 0.17) {
      if (gx * gx + gy * gy > 0.92) continue;
      const lx = gx * half;
      const ly = gy * half;
      const px = cx + lx * cos - ly * sin;
      const py = cy + lx * sin + ly * cos;
      n++;
      let drift = 0;
      for (const d of drifts) {
        const dist2 = (px - d.cx) ** 2 + (py - d.cy) ** 2;
        drift = Math.max(drift, d.o * Math.exp(-dist2 / d.denom));
      }
      driftSum += drift;
      let white = 0;
      for (const w of whites) {
        const dist2 = (px - w.cx) ** 2 + (py - w.cy) ** 2;
        white = Math.max(white, w.o * Math.exp(-dist2 / w.denom));
      }
      whiteSum += white;
      let cotton = 0;
      for (const c of features.cotton) {
        const dx = px - c.cx;
        if (dx > 8 || dx < -8) continue;
        const dy = py - c.cy;
        if (dy > 8 || dy < -8) continue;
        const dist2 = dx * dx + dy * dy;
        if (dist2 < 64) cotton += (1 - Math.sqrt(dist2) / 8) * c.o;
      }
      cottonSum += Math.min(1, cotton);
      for (const line of crackLines) {
        for (let i = 0; i + 1 < line.length; i++) {
          const a = line[i];
          const b = line[i + 1];
          if (a && b) crackMin = Math.min(crackMin, distToSegment(px, py, a, b));
        }
      }
    }
  }
  const driftAvg = driftSum / Math.max(1, n);
  const whiteAvg = whiteSum / Math.max(1, n);
  const cottonAvg = cottonSum / Math.max(1, n);
  const crackInside = crackMin < 2.2;
  const crackNear = !crackInside && crackMin < 6;
  // Pale-ground colours （白底青/飘花/晴水/洒金…) are supposed to have
  // white flesh — don't penalise the placement for it.
  const whiteBase = ["white-base", "drift", "patch", "ink", "gilded", "gradient", "speckled", "veined"].includes(
    colorByKey(colorKey).pattern,
  );

  let score =
    56 +
    driftAvg * 52 +
    (scale - 0.55) * 16 -
    whiteAvg * (whiteBase ? 8 : 26) -
    cottonAvg * 20 -
    (crackInside ? 30 : crackNear ? 9 : 0);
  score = Math.round(Math.max(15, Math.min(98, score)));

  const hints: string[] = [];
  if (crackInside) hints.push("裂被圈进造型里了，成品上会留下一道裂——往旁边挪一挪");
  else if (crackNear) hints.push("离裂有点近，小心一点");
  if (driftAvg > 0.34) hints.push("把最活的飘绿圈进来了，颜色会很出彩");
  else if (driftAvg > 0.2) hints.push("圈到了一点飘绿");
  if (!whiteBase && whiteAvg > 0.34) hints.push("这块白肉比较多，雕出来颜色会偏淡");
  if (cottonAvg > 0.4) hints.push("棉有点多，成品会带点雾感");
  if (hints.length === 0) hints.push("位置不错，颜色均匀又干净");
  return { score, hints, crackInside };
}

/* ---------------- studio ---------------- */

const CANVAS = 360;
const GRID = 20;

export function PolishStudio({
  piece,
  pieceName,
  carving,
  sellPending,
  onCarve,
  onSellBid,
  onReveal,
  onGrindSound,
  onEventSound,
  onOpenLearningCard,
  appraisalProgress,
  appraisalRecords,
  appraisalHandlers,
  onGoGrowth,
}: {
  piece: StudioPiece;
  /** only meaningful once identityRevealed */
  pieceName: string;
  carving: boolean;
  sellPending: boolean;
  onCarve: (req: CarveRequest) => void;
  onSellBid: () => void;
  onReveal: (pieceId: number, cells: number[]) => Promise<RevealResult>;
  onGrindSound: () => void;
  onEventSound: (kind: string) => void;
  /** open this stone's 学习卡 — only offered once it is ground through */
  onOpenLearningCard?: () => void;
  appraisalProgress?: AppraisalProgress;
  appraisalRecords?: AppraisalRecord[];
  appraisalHandlers?: AppraisalHandlers;
  onGoGrowth?: () => void;
}) {
  const appraisal = useAppraisal(`piece-${piece.id}`);
  const field = fieldByKey(piece.fieldKey);
  // Coming back to a stone lands on the grinding step showing it
  // exactly as left — even past 80% the remaining skin can still be
  // ground. Only a fully ground stone (nothing left to grind) opens
  // straight on template placement.
  const [step, setStep] = useState<"grind" | "place">(
    piece.revealCoverage >= 0.999 ? "place" : "grind",
  );
  const [brush, setBrush] = useState<"coarse" | "fine">("coarse");
  const [slabWet, setSlabWet] = useState(false);
  const [templates, setTemplates] = useState<PlacedTemplate[]>([]);
  const [selectedTplId, setSelectedTplId] = useState<number | null>(null);
  const [autoNote, setAutoNote] = useState<string | null>(null);
  const [autoBusy, setAutoBusy] = useState(false);
  const tplIdRef = useRef(1);
  const [droplets, setDroplets] = useState<
    { id: number; x: number; y: number; dx: number; dy: number }[]
  >([]);
  const grindGlowRef = useRef<HTMLDivElement | null>(null);
  const lastCoverageAtRef = useRef(0);
  const lastDropletAtRef = useRef(0);
  const [coverage, setCoverage] = useState(piece.revealCoverage);
  const [bid, setBid] = useState(piece.currentBid);
  const [bestBid, setBestBid] = useState(piece.bestBid);
  const [flags, setFlags] = useState<StudioFlags>(piece.flags);
  const [identity, setIdentity] = useState(piece.identityRevealed);
  /** 80% （磨透） only reveals what the stone is and unlocks template
   *  placement — it never locks grinding. The remaining skin can be
   *  ground away too, and bids keep following what shows. */
  const revealed = identity || coverage >= 0.8;
  const [history, setHistory] = useState<number[]>([piece.currentBid]);
  const [feed, setFeed] = useState<{ id: number; kind: string; text: string }[]>([]);
  const [confirmSell, setConfirmSell] = useState(false);
  const [sending, setSending] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const grindingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastSoundRef = useRef(0);
  const maskRef = useRef<Set<number>>(new Set(piece.revealMask));
  const sendTimer = useRef<number | undefined>(undefined);
  /** Grinding is permanent: once a cell is ground it stays ground,
   *  across switching stones, tabs, or closing the game. These refs
   *  track what the server already knows so leaving this stone always
   *  saves the latest strokes, and coming back always restores the
   *  exact ground state — never the untouched skin again. */
  const sentMaskSizeRef = useRef(piece.revealMask.length);
  const onRevealRef = useRef(onReveal);
  onRevealRef.current = onReveal;
  const flushChainRef = useRef<Promise<void>>(Promise.resolve());
  const autoTimer = useRef<number | undefined>(undefined);
  const autoPoint = useRef({ x: 20, y: 20, vx: 2.4, vy: 1.7 });
  const [autoOn, setAutoOn] = useState(false);

  const features = useMemo(
    () => jadeFeatures(piece.seed, piece.colorKey, piece.textureKey, piece.flawKey),
    [piece.seed, piece.colorKey, piece.textureKey, piece.flawKey],
  );
  const tags = useMemo(
    () => featureTags(piece.seed, piece.colorKey, piece.textureKey, piece.flawKey),
    [piece.seed, piece.colorKey, piece.textureKey, piece.flawKey],
  );
  /* --- several templates share the slab; each claims scale² of it ---
     Dragging must stay at finger speed: the urgent `templates` state
     only moves the overlays (transform-only). Everything expensive —
     placement scoring, the strip/preview jade art, usage readouts —
     reads `settledTemplates`, which React updates in the background
     once the finger pauses, so it never blocks a drag frame. */
  const settledTemplates = useDeferredValue(templates);
  const templatesRef = useRef(templates);
  templatesRef.current = templates;
  const usedArea = templates.reduce((sum, t) => sum + templateArea(t.scale), 0);
  const remainingArea = Math.max(0, 1 - usedArea);
  const remainingGrams = Math.floor(piece.grams * remainingArea);
  const settledUsedArea = settledTemplates.reduce(
    (sum, t) => sum + templateArea(t.scale),
    0,
  );
  const settledRemainingGrams = Math.floor(
    piece.grams * Math.max(0, 1 - settledUsedArea),
  );
  const evaluations = useMemo(
    () =>
      new Map(
        settledTemplates.map((t) => [
          t.id,
          evaluatePlacement(features, piece.colorKey, t.x, t.y, t.scale, t.rot),
        ]),
      ),
    [features, piece.colorKey, settledTemplates],
  );
  const overlappingIds = useMemo(() => {
    const ids = new Set<number>();
    for (let i = 0; i < templates.length; i++) {
      for (let j = i + 1; j < templates.length; j++) {
        const a = templates[i]!;
        const b = templates[j]!;
        if (templatesOverlap(a, b)) {
          ids.add(a.id);
          ids.add(b.id);
        }
      }
    }
    return ids;
  }, [templates]);
  const selectedTpl =
    templates.find((t) => t.id === selectedTplId) ??
    templates[templates.length - 1] ??
    null;
  const settledSelectedTpl =
    settledTemplates.find((t) => t.id === selectedTpl?.id) ?? selectedTpl;
  const selectedShape = selectedTpl ? shapeByKey(selectedTpl.shapeKey) : undefined;
  const selectedEval = selectedTpl ? evaluations.get(selectedTpl.id) : undefined;
  /** How far the selected template may turn before it would poke past
   *  the stone, and whether it is already touching the slab edge. */
  const selectedRotLimit = selectedTpl
    ? Math.floor(maxTemplateRot(selectedTpl.shapeKey, selectedTpl.scale))
    : 45;
  const selectedAtEdge = selectedTpl
    ? (() => {
        const e = templateOutlineExtents(
          selectedTpl.shapeKey,
          selectedTpl.scale,
          selectedTpl.rot,
        );
        return (
          selectedTpl.x + e.minX <= SLAB_MARGIN + 0.6 ||
          selectedTpl.x + e.maxX >= 100 - SLAB_MARGIN - 0.6 ||
          selectedTpl.y + e.minY <= SLAB_MARGIN + 0.6 ||
          selectedTpl.y + e.maxY >= 100 - SLAB_MARGIN - 0.6
        );
      })()
    : false;

  const minScaleFor = (shapeKey: string) =>
    Math.max(
      0.16,
      Math.sqrt((shapeByKey(shapeKey)?.minGrams ?? 10) / Math.max(1, piece.grams)),
    );
  const maxScaleFor = (t: PlacedTemplate) =>
    Math.max(
      minScaleFor(t.shapeKey),
      Math.min(
        0.95,
        Math.sqrt(remainingArea + templateArea(t.scale)),
        // a turned piece needs more room: cap it so the piece's own
        // outline stays on the slab (its dashed box may hang past)
        maxTemplateScale(t.shapeKey, t.rot),
      ),
    );
  /** Pieces whose own outline pokes past the slab edge — should be
   *  impossible now that every gesture stops the outline at the
   *  edge; kept as a guard so such a layout can never be carved.
   *  A dashed box hanging past the stone does not count. */
  const outsideIds = useMemo(
    () =>
      new Set(
        templates
          .filter((t) => !templateFitsSlab(t.shapeKey, t.x, t.y, t.scale, t.rot))
          .map((t) => t.id),
      ),
    [templates],
  );
  const estimateValue = (t: PlacedTemplate) => {
    const shape = shapeByKey(t.shapeKey);
    if (!shape) return 0;
    const grindScore = Math.min(100, (coverage / 0.95) * 100);
    const polish = Math.round(grindScore * 0.4 + (evaluations.get(t.id)?.score ?? 70) * 0.6);
    const craft = 0.95 + (polish / 100) * 0.4;
    return Math.round(
      piece.rawValue *
        templateArea(t.scale) *
        shape.mult *
        craft *
        shapeFitBonus(t.shapeKey, piece.colorKey, piece.textureKey, piece.flawKey) *
        MATERIAL_VALUE_FACTOR,
    );
  };
  const estimatedTotal = settledTemplates.reduce((sum, t) => sum + estimateValue(t), 0);

  /* --- auto-placement: search position + angle (and, for the whole
     slab, sizes) for the layout with the highest estimated price.
     The objective is the same estimate the player sees, so "best"
     means: circle the liveliest green, dodge cracks/cotton/white
     flesh, never overlap another template. --- */
  interface AutoSpot {
    x: number;
    y: number;
    rot: number;
    scale: number;
    score: number;
    value: number;
    objective: number;
  }
  const estimateFor = (shapeKey: string, scale: number, score: number): number => {
    const shape = shapeByKey(shapeKey);
    if (!shape) return 0;
    const grindScore = Math.min(100, (coverage / 0.95) * 100);
    const polish = Math.round(grindScore * 0.4 + score * 0.6);
    const craft = 0.95 + (polish / 100) * 0.4;
    return Math.round(
      piece.rawValue *
        templateArea(scale) *
        shape.mult *
        craft *
        shapeFitBonus(shapeKey, piece.colorKey, piece.textureKey, piece.flawKey) *
        MATERIAL_VALUE_FACTOR,
    );
  };
  const optimizeSpot = (
    shapeKey: string,
    scale: number,
    others: PlacedTemplate[],
    fine: boolean,
    cache?: Map<string, PlacementEval>,
  ): AutoSpot | null => {
    // The piece's own outline must lie on the slab (its dashed box
    // may hang past the stone): a scale whose outline cannot fit
    // even upright has no spot at all, and the centre range is set
    // by how far the outline reaches, not by the dashed box.
    if (scale > maxTemplateScale(shapeKey, 0)) return null;
    const upright = templateOutlineExtents(shapeKey, scale, 0);
    const loX = SLAB_MARGIN - upright.minX;
    const hiX = 100 - SLAB_MARGIN - upright.maxX;
    const loY = SLAB_MARGIN - upright.minY;
    const hiY = 100 - SLAB_MARGIN - upright.maxY;
    let best: AutoSpot | null = null;
    const consider = (rawX: number, rawY: number, rawRot: number) => {
      const rot = Math.max(-45, Math.min(45, Math.round(rawRot)));
      if (scale > maxTemplateScale(shapeKey, rot)) return;
      const spot = clampTemplateSpot(shapeKey, rawX, rawY, scale, rot);
      const x = spot.x;
      const y = spot.y;
      if (others.some((t) => templatesOverlap({ x, y, scale }, t))) return;
      const cacheKey = `${scale.toFixed(3)}|${x.toFixed(1)}|${y.toFixed(1)}|${rot}`;
      let ev = cache?.get(cacheKey);
      if (!ev) {
        ev = evaluatePlacement(features, piece.colorKey, x, y, scale, rot);
        cache?.set(cacheKey, ev);
      }
      const value = estimateFor(shapeKey, scale, ev.score);
      // A crack inside the outline hurts beyond its score penalty;
      // a whisper of preference for upright keeps round shapes sane.
      const objective =
        value * (ev.crackInside ? 0.8 : 1) - Math.abs(rot) * value * 0.0015;
      if (!best || objective > best.objective) {
        best = { x, y, rot, scale, score: ev.score, value, objective };
      }
    };
    const divisions = fine ? 12 : 8;
    const rots = fine ? [-30, -15, 0, 15, 30] : [-20, 0, 20];
    for (let i = 0; i <= divisions; i++) {
      for (let j = 0; j <= divisions; j++) {
        const x = loX + ((hiX - loX) * i) / divisions;
        const y = loY + ((hiY - loY) * j) / divisions;
        for (const rot of rots) consider(x, y, rot);
      }
    }
    if (!best) return null;
    // Two refinement passes around the coarse winner.
    for (const [step, rotStep] of [
      [3.5, 8],
      [1.4, 4],
    ] as const) {
      const center: AutoSpot = best;
      for (const dx of [-step, 0, step]) {
        for (const dy of [-step, 0, step]) {
          for (const dr of [-rotStep, 0, rotStep]) {
            consider(center.x + dx, center.y + dy, center.rot + dr);
          }
        }
      }
    }
    return best;
  };

  /** Place a set of templates greedily (biggest first), improve each
   *  in turn, then grow them into leftover material. Null if they
   *  cannot fit without overlapping. */
  const placeGreedy = (
    items: { id: number; shapeKey: string; scale: number }[],
    cache: Map<string, PlacementEval>,
  ): PlacedTemplate[] | null => {
    const placed: PlacedTemplate[] = [];
    const order = [...items].sort((a, b) => b.scale - a.scale);
    for (const item of order) {
      let scale = item.scale;
      let spot = optimizeSpot(item.shapeKey, scale, placed, false, cache);
      while (!spot && scale > minScaleFor(item.shapeKey)) {
        scale = Math.max(minScaleFor(item.shapeKey), scale * 0.92);
        spot = optimizeSpot(item.shapeKey, scale, placed, false, cache);
      }
      if (!spot) return null;
      placed.push({
        id: item.id,
        shapeKey: item.shapeKey,
        x: spot.x,
        y: spot.y,
        scale,
        rot: spot.rot,
      });
    }
    // One improvement pass: re-seat each template given the others.
    for (const tpl of placed) {
      const others = placed.filter((t) => t.id !== tpl.id);
      const spot = optimizeSpot(tpl.shapeKey, tpl.scale, others, false, cache);
      if (spot) {
        tpl.x = spot.x;
        tpl.y = spot.y;
        tpl.rot = spot.rot;
      }
    }
    // Grow into leftover material, most valuable shape first — unused
    // jade is money left on the table.
    const density = (t: PlacedTemplate) =>
      (shapeByKey(t.shapeKey)?.mult ?? 1) *
      shapeFitBonus(t.shapeKey, piece.colorKey, piece.textureKey, piece.flawKey);
    for (const tpl of [...placed].sort((a, b) => density(b) - density(a))) {
      for (;;) {
        // Growing stops at the slab edge too: at a turned angle the
        // piece caps smaller, and its centre slides inward so its
        // outline never hangs past the stone.
        const nextScale = Math.min(
          0.95,
          maxTemplateScale(tpl.shapeKey, tpl.rot),
          tpl.scale * 1.05,
        );
        if (nextScale <= tpl.scale + 0.001) break;
        const used = placed.reduce((sum, t) => sum + templateArea(t.scale), 0);
        if (used - templateArea(tpl.scale) + templateArea(nextScale) > 0.99) break;
        const spot = clampTemplateSpot(tpl.shapeKey, tpl.x, tpl.y, nextScale, tpl.rot);
        const others = placed.filter((t) => t.id !== tpl.id);
        if (
          others.some((t) =>
            templatesOverlap({ x: spot.x, y: spot.y, scale: nextScale }, t),
          )
        ) {
          break;
        }
        const before = evaluatePlacement(
          features,
          piece.colorKey,
          tpl.x,
          tpl.y,
          tpl.scale,
          tpl.rot,
        );
        const after = evaluatePlacement(
          features,
          piece.colorKey,
          spot.x,
          spot.y,
          nextScale,
          tpl.rot,
        );
        if (after.crackInside && !before.crackInside) break;
        if (
          estimateFor(tpl.shapeKey, nextScale, after.score) <=
          estimateFor(tpl.shapeKey, tpl.scale, before.score)
        ) {
          break;
        }
        tpl.x = spot.x;
        tpl.y = spot.y;
        tpl.scale = nextScale;
      }
    }
    const originalOrder = new Map(items.map((item, i) => [item.id, i]));
    return placed.sort(
      (a, b) => (originalOrder.get(a.id) ?? 0) - (originalOrder.get(b.id) ?? 0),
    );
  };

  const layoutTotal = (layout: PlacedTemplate[]): number =>
    layout.reduce(
      (sum, t) =>
        sum +
        estimateFor(
          t.shapeKey,
          t.scale,
          evaluatePlacement(features, piece.colorKey, t.x, t.y, t.scale, t.rot).score,
        ),
      0,
    );

  /** 一键自动摆放： try keeping current sizes and re-allocating the
   *  material toward the most valuable shapes; keep whichever layout
   *  estimates highest. */
  const autoArrangeAll = () => {
    if (templates.length === 0 || autoBusy) return;
    setAutoBusy(true);
    // Let the button paint its busy state before the search runs.
    window.setTimeout(() => {
      try {
        const cache = new Map<string, PlacementEval>();
        const currentTotal =
          overlappingIds.size > 0 || outsideIds.size > 0
            ? 0
            : layoutTotal(templates);
        const used = templates.reduce((sum, t) => sum + templateArea(t.scale), 0);
        const strategies: { id: number; shapeKey: string; scale: number }[][] = [
          templates.map((t) => ({ id: t.id, shapeKey: t.shapeKey, scale: t.scale })),
        ];
        if (used < 0.97) {
          const extra = 0.98 - used;
          const weights = templates.map(
            (t) =>
              (shapeByKey(t.shapeKey)?.mult ?? 1) *
              shapeFitBonus(
                t.shapeKey,
                piece.colorKey,
                piece.textureKey,
                piece.flawKey,
              ),
          );
          const weightSum = weights.reduce((a, b) => a + b, 0) || 1;
          strategies.push(
            templates.map((t, i) => ({
              id: t.id,
              shapeKey: t.shapeKey,
              scale: Math.min(
                0.95,
                Math.sqrt(
                  templateArea(t.scale) + (extra * (weights[i] ?? 1)) / weightSum,
                ),
              ),
            })),
          );
        }
        let bestLayout: PlacedTemplate[] | null = null;
        let bestTotal = -1;
        for (const strategy of strategies) {
          const layout = placeGreedy(strategy, cache);
          if (!layout) continue;
          const total = layoutTotal(layout);
          if (total > bestTotal) {
            bestTotal = total;
            bestLayout = layout;
          }
        }
        if (!bestLayout) {
          setAutoNote("料子太挤啦，自动摆放排不开——拿掉一个造型再试试。");
          return;
        }
        const layoutUsed = Math.round(
          bestLayout.reduce((sum, t) => sum + templateArea(t.scale), 0) * 100,
        );
        if (currentTotal > 0 && bestTotal <= currentTotal) {
          // Never trade the player's layout for a cheaper one.
          const currentUsed = Math.round(used * 100);
          setAutoNote(
            `现在这样已经是最划算的排法啦，预计约 ${fmt(currentTotal)} 金币，料子用了 ${currentUsed}%，不用动它。`,
          );
          return;
        }
        setTemplates(bestLayout);
        setAutoNote(
          `自动摆放好啦：每个造型都圈住了好色、躲开了裂，预计总价约 ${fmt(bestTotal)} 金币${
            currentTotal > 0 ? `（比刚才多约 ${fmt(bestTotal - currentTotal)}）` : ""
          }，料子用了 ${layoutUsed}%。不满意还能自己拖。`,
        );
      } finally {
        setAutoBusy(false);
      }
    }, 30);
  };

  const updateTemplate = (id: number, patch: Partial<PlacedTemplate>) =>
    setTemplates((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const addTemplate = (shapeKey: string) => {
    const shape = shapeByKey(shapeKey);
    if (!shape || templates.length >= MAX_TEMPLATES) return;
    if (remainingGrams < shape.minGrams) return;
    const minScale = minScaleFor(shapeKey);
    let targetArea = (shape.minGrams * 1.8) / Math.max(1, piece.grams);
    if (templates.length === 0) targetArea = Math.max(targetArea, 0.55);
    targetArea = Math.min(targetArea, remainingArea);
    const scale = Math.max(
      minScale,
      Math.min(0.95, Math.sqrt(Math.max(targetArea, minScale * minScale))),
    );
    // Auto-place it: search every position and angle for the spot
    // with the highest estimated price — circling the green, dodging
    // the crack — so the player never has to hunt by hand. If the
    // slab is crowded, shrink a little until it fits.
    let placedScale = scale;
    let spot = optimizeSpot(shapeKey, placedScale, templates, true);
    while (!spot && placedScale > minScale) {
      placedScale = Math.max(minScale, placedScale * 0.92);
      spot = optimizeSpot(shapeKey, placedScale, templates, true);
    }
    const tpl: PlacedTemplate = {
      id: tplIdRef.current++,
      shapeKey,
      x: spot?.x ?? 50,
      y: spot?.y ?? 50,
      // even the crowded fallback keeps its outline on the slab
      scale: Math.min(placedScale, maxTemplateScale(shapeKey, spot?.rot ?? 0)),
      rot: spot?.rot ?? 0,
    };
    setTemplates((ts) => [...ts, tpl]);
    setSelectedTplId(tpl.id);
    setAutoNote(
      spot
        ? `已把「${shape.name}」自动摆到预计价最高的位置：圈色评分 ${spot.score} 分，预计约 ${fmt(spot.value)} 金币。想再放几个就继续点造型，最后点「一键自动摆放」把整块料排满。`
        : `「${shape.name}」放上啦，不过料子有点挤，和别的造型叠在一起了——点「一键自动摆放」让它重新排。`,
    );
  };

  const addTemplateRef = useRef(addTemplate);
  addTemplateRef.current = addTemplate;
  const handleAddTemplate = useCallback((shapeKey: string) => {
    addTemplateRef.current(shapeKey);
  }, []);

  const removeTemplate = (id: number) => {
    setTemplates((ts) => {
      const next = ts.filter((t) => t.id !== id);
      if (selectedTplId === id) {
        setSelectedTplId(next[next.length - 1]?.id ?? null);
      }
      return next;
    });
  };

  const blobRadius = useMemo(() => {
    let s = piece.seed * 17 + 5;
    const rand = () => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return s / 2147483648;
    };
    const r = () => `${38 + Math.round(rand() * 22)}%`;
    return `${r()} ${r()} ${r()} ${r()} / ${r()} ${r()} ${r()} ${r()}`;
  }, [piece.seed]);

  /* The opaque rough skin, wet from the wheel. Nothing of the inside
     shows through — the player only learns what grinding reveals.
     Painted from the same pixel skin texture the appraisal bench
     shows (skinTexture: 莽带/松花/癣/皮裂/雾层位置一一对应）, so
     what the player studied is what the wheel meets. Saved progress
     is punched back out of the skin. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    const signs = piece.skinSigns ?? {
      mangDai: 1,
      songHua: 1,
      xian: 0,
      piLie: 0,
      sand: 1,
      skinTight: 1,
      mist: 1,
      mistKind: 0,
    };
    const url = skinTextureUrl(
      piece.seed,
      field ?? fieldByKey("mu-na")!,
      signs,
      0,
      true,
      448,
    );
    const img = new Image();
    img.onload = () => {
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(img, 0, 0, CANVAS, CANVAS);
      // punch out previously ground cells
      ctx.globalCompositeOperation = "destination-out";
      for (const idx of maskRef.current) {
        const cx = ((idx % GRID) + 0.5) * (CANVAS / GRID);
        const cy = (Math.floor(idx / GRID) + 0.5) * (CANVAS / GRID);
        ctx.beginPath();
        ctx.arc(cx, cy, (CANVAS / GRID) * 0.78, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    };
    img.src = url;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [piece.id, step]);

  /** Punch ground cells out of the skin canvas (used when the
   *  server's mask turns out to be ahead of what this mount knew). */
  const punchCells = (cells: number[]) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || cells.length === 0) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.globalCompositeOperation = "destination-out";
    for (const idx of cells) {
      const cx = ((idx % GRID) + 0.5) * (CANVAS / GRID);
      const cy = (Math.floor(idx / GRID) + 0.5) * (CANVAS / GRID);
      ctx.beginPath();
      ctx.arc(cx, cy, (CANVAS / GRID) * 0.78, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  };

  /** Merge ground cells learned from the server into this mount.
   *  The mask only ever grows — ground-off skin never grows back —
   *  so a stone switched away from and back to shows exactly how
   *  far it was ground, and grinding can continue from there. */
  const mergeServerMask = (cells: number[]) => {
    const added: number[] = [];
    for (const idx of cells) {
      if (!maskRef.current.has(idx)) {
        maskRef.current.add(idx);
        added.push(idx);
      }
    }
    if (added.length > 0) punchCells(added);
    sentMaskSizeRef.current = Math.max(sentMaskSizeRef.current, cells.length);
    return added.length;
  };

  const doFlushReveal = async () => {
    window.clearTimeout(sendTimer.current);
    sendTimer.current = undefined;
    // Nothing new ground since the last save: the server already
    // holds this exact state.
    if (maskRef.current.size <= sentMaskSizeRef.current) return;
    const cells = [...maskRef.current];
    setSending(true);
    try {
      const result = await onRevealRef.current(piece.id, cells);
      sentMaskSizeRef.current = Math.max(sentMaskSizeRef.current, cells.length);
      mergeServerMask(result.revealMask);
      setBid(result.bid);
      setBestBid(result.bestBid);
      setCoverage((c) =>
        Math.max(c, result.coverage, maskRef.current.size / (GRID * GRID)),
      );
      setFlags(result.flags);
      if (result.identityRevealed) setIdentity(true);
      setHistory((h) => {
        const last = h[h.length - 1] ?? result.bid;
        if (Math.abs(result.bid - last) / Math.max(1, last) < 0.004) return h;
        return [...h.slice(-39), result.bid];
      });
      if (result.events.length > 0) {
        setFeed((f) =>
          [
            ...result.events.map((e, i) => ({
              id: Date.now() + i,
              kind: e.kind,
              text: e.text,
            })),
            ...f,
          ].slice(0, 4),
        );
        for (const e of result.events) onEventSound(e.kind);
      }
    } catch {
      /* parent shows the error toast; the next flush retries the save */
    } finally {
      setSending(false);
    }
  };

  /** Saves run one at a time, in order, each carrying the latest
   *  mask — a slow save can never land after a newer one and roll
   *  the stone back to an earlier state. */
  const flushReveal = (): Promise<void> => {
    const run = flushChainRef.current.then(doFlushReveal, doFlushReveal);
    flushChainRef.current = run;
    return run;
  };

  // Throttle, not debounce: bids must update *while* grinding, so a
  // pending send is never pushed back by continued grinding.
  const scheduleReveal = () => {
    if (sendTimer.current !== undefined) return;
    sendTimer.current = window.setTimeout(() => void flushReveal(), 450);
  };

  /* Coming back to a stone must show it exactly as it was left.
     This mount may have started from a snapshot taken before the
     last save landed (switch away, switch back quickly), so whenever
     fresher server state arrives, merge it in: ground cells are
     punched back out of the skin and coverage only ever moves
     forward, never back to the untouched stone. */
  useEffect(() => {
    const localCoverage = maskRef.current.size / (GRID * GRID);
    mergeServerMask(piece.revealMask);
    if (piece.identityRevealed) setIdentity(true);
    setCoverage((c) =>
      Math.max(c, piece.revealCoverage, maskRef.current.size / (GRID * GRID)),
    );
    // Adopt the server's bid/flags only when it is at least as far
    // ground as this mount; while actively grinding the local mask
    // is ahead and the fresher bid arrives with the next save.
    if (piece.revealCoverage >= localCoverage) {
      setBid(piece.currentBid);
      setBestBid((b) => Math.max(b, piece.bestBid));
      setFlags(piece.flags);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    piece.revealMask,
    piece.revealCoverage,
    piece.identityRevealed,
    piece.currentBid,
    piece.bestBid,
    piece.flags,
  ]);

  /* Leaving this stone — switching to the next one, changing tab —
     saves any strokes the throttle had not sent yet, so the ground
     state is waiting exactly as left when the player comes back. */
  useEffect(() => {
    const pieceId = piece.id;
    return () => {
      window.clearInterval(autoTimer.current);
      window.clearTimeout(sendTimer.current);
      if (maskRef.current.size > sentMaskSizeRef.current) {
        void onRevealRef
          .current(pieceId, [...maskRef.current])
          .catch(() => undefined);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markCells = (xPct: number, yPct: number, radiusPct: number) => {
    const cell = 100 / GRID;
    const minGx = Math.max(0, Math.floor((xPct - radiusPct) / cell));
    const maxGx = Math.min(GRID - 1, Math.floor((xPct + radiusPct) / cell));
    const minGy = Math.max(0, Math.floor((yPct - radiusPct) / cell));
    const maxGy = Math.min(GRID - 1, Math.floor((yPct + radiusPct) / cell));
    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        const cx = (gx + 0.5) * cell;
        const cy = (gy + 0.5) * cell;
        if (Math.hypot(cx - xPct, cy - yPct) <= radiusPct) {
          maskRef.current.add(gy * GRID + gx);
        }
      }
    }
    // progress state at most ~8x/sec: the canvas erase is the feedback,
    // a full re-render per pointer move is what made grinding feel heavy
    const nowMs = Date.now();
    if (nowMs - lastCoverageAtRef.current > 120) {
      lastCoverageAtRef.current = nowMs;
      setCoverage(maskRef.current.size / (GRID * GRID));
    }
  };

  const eraseAt = (xPct: number, yPct: number, from: { x: number; y: number } | null) => {
    // No stop at 80%: strokes (and the auto wheel) keep grinding the
    // remaining skin until the stone is fully ground open.
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const radius = brush === "coarse" ? 10 : 5.5;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = ((radius * 2) / 100) * CANVAS;
    ctx.strokeStyle = "rgba(0,0,0,1)";
    ctx.beginPath();
    const x = (xPct / 100) * CANVAS;
    const y = (yPct / 100) * CANVAS;
    if (from) ctx.moveTo((from.x / 100) * CANVAS, (from.y / 100) * CANVAS);
    else ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y + 0.01);
    ctx.stroke();
    // mark cells along the stroke
    const steps = from
      ? Math.max(1, Math.ceil(Math.hypot(xPct - from.x, yPct - from.y) / 3))
      : 1;
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      markCells(
        from ? from.x + (xPct - from.x) * t : xPct,
        from ? from.y + (yPct - from.y) * t : yPct,
        radius,
      );
    }
    const now = Date.now();
    if (now - lastSoundRef.current > 140) {
      lastSoundRef.current = now;
      onGrindSound();
    }
    scheduleReveal();
  };

  const spawnDroplet = (x: number, y: number) => {
    const nowMs = Date.now();
    if (nowMs - lastDropletAtRef.current < 110) return;
    lastDropletAtRef.current = nowMs;
    const id = nowMs + Math.random();
    setDroplets((d) => [
      ...d.slice(-7),
      { id, x, y, dx: (Math.random() - 0.5) * 90, dy: -24 - Math.random() * 46 },
    ]);
    window.setTimeout(() => setDroplets((d) => d.filter((v) => v.id !== id)), 750);
  };

  const pointerPct = (e: React.PointerEvent) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return {
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  };

  const moveGrindGlow = (p: { x: number; y: number } | null) => {
    const el = grindGlowRef.current;
    if (!el) return;
    if (!p) {
      el.style.opacity = "0";
      return;
    }
    el.style.opacity = "1";
    el.style.left = `${p.x}%`;
    el.style.top = `${p.y}%`;
  };
  const onGrindDown = (e: React.PointerEvent) => {
    const p = pointerPct(e);
    if (!p) return;
    grindingRef.current = true;
    moveGrindGlow(p);
    lastPointRef.current = p;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    eraseAt(p.x, p.y, null);
    spawnDroplet(p.x, p.y);
  };
  const onGrindMove = (e: React.PointerEvent) => {
    if (!grindingRef.current) return;
    const p = pointerPct(e);
    if (!p) return;
    eraseAt(p.x, p.y, lastPointRef.current);
    moveGrindGlow(p);
    spawnDroplet(p.x, p.y);
    lastPointRef.current = p;
  };
  const onGrindUp = () => {
    grindingRef.current = false;
    moveGrindGlow(null);
    setCoverage(maskRef.current.size / (GRID * GRID));
    lastPointRef.current = null;
    void flushReveal();
  };

  const stopAuto = () => {
    window.clearInterval(autoTimer.current);
    setAutoOn(false);
    void flushReveal();
  };
  const toggleAuto = () => {
    if (autoOn) {
      stopAuto();
      return;
    }
    setAutoOn(true);
    window.clearInterval(autoTimer.current);
    autoTimer.current = window.setInterval(() => {
      const a = autoPoint.current;
      a.x += a.vx;
      a.y += a.vy;
      if (a.x < 10 || a.x > 90) a.vx *= -1;
      if (a.y < 10 || a.y > 90) a.vy *= -1;
      a.vx += (Math.random() - 0.5) * 0.7;
      a.vy += (Math.random() - 0.5) * 0.7;
      const sp = Math.hypot(a.vx, a.vy) || 1;
      a.vx = (a.vx / sp) * 2.6;
      a.vy = (a.vy / sp) * 2.6;
      eraseAt(a.x, a.y, null);
    }, 40);
  };
  useEffect(() => () => window.clearInterval(autoTimer.current), []);
  useEffect(() => {
    // the wheel only stops when there is no skin left to grind
    if (autoOn && coverage >= 0.999) stopAuto();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOn, coverage]);
  useEffect(() => {
    if (step === "place" && autoOn) stopAuto();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, autoOn]);

  /* Dragging templates — the smoothness fix. A pointer move writes
     ONE transform straight to the dragged template's element and
     nothing else: no React state, no re-render, no layout reads (the
     slab rect is cached at gesture start), and the slab underneath is
     a plain texture image the compositor moves for free. State is
     committed once, when the finger lifts. Overlap / crack warnings
     still update live by writing the border colour directly. */
  const placeWrapRef = useRef<HTMLDivElement | null>(null);
  const placeRectRef = useRef<DOMRect | null>(null);
  const pointersRef = useRef(new Map<number, { cx: number; cy: number }>());
  const tplElsRef = useRef(new Map<number, HTMLDivElement>());
  const tplBorderElsRef = useRef(new Map<number, HTMLDivElement>());
  const dragRef = useRef<{
    id: number;
    shapeKey: string;
    startCx: number;
    startCy: number;
    startX: number;
    startY: number;
    scale: number;
    rot: number;
    liveX: number;
    liveY: number;
  } | null>(null);
  const pinchRef = useRef<{
    id: number;
    shapeKey: string;
    startDist: number;
    startScale: number;
    rot: number;
    liveScale: number;
    liveX: number;
    liveY: number;
  } | null>(null);

  const registerTplEl = (id: number) => (el: HTMLDivElement | null) => {
    if (el) tplElsRef.current.set(id, el);
    else tplElsRef.current.delete(id);
  };
  const registerTplBorderEl = (id: number) => (el: HTMLDivElement | null) => {
    if (el) tplBorderElsRef.current.set(id, el);
    else tplBorderElsRef.current.delete(id);
  };
  const tplTransform = (rot: number) => `translate(-50%, -50%) rotate(${rot}deg)`;
  /** The piece stops at the slab edge: its own outline stays on the
   *  stone (the dashed box around it may hang past), so no part of
   *  the finished piece can hang past the material it is carved from. */
  const clampSpot = clampTemplateSpot;
  /** Live warning colour while dragging, written straight to the DOM. */
  const paintDragWarning = (
    id: number,
    spot: { x: number; y: number; scale: number },
  ) => {
    const border = tplBorderElsRef.current.get(id);
    if (!border) return;
    const overlaps = templatesRef.current.some(
      (t) => t.id !== id && templatesOverlap(spot, t),
    );
    let crackNear = false;
    const crackLines = [features.crack, features.crackBranch].filter(
      (l): l is { x: number; y: number }[] => !!l,
    );
    for (const line of crackLines) {
      for (let i = 0; i + 1 < line.length; i++) {
        const a = line[i];
        const b = line[i + 1];
        if (a && b && distToSegment(spot.x, spot.y, a, b) < spot.scale * 42) {
          crackNear = true;
        }
      }
    }
    if (overlaps || crackNear) {
      border.style.borderColor = "#fda4af";
      border.style.backgroundColor = "rgba(255,120,120,.14)";
    } else {
      border.style.borderColor = "";
      border.style.backgroundColor = "";
    }
  };
  const applyDragMove = () => {
    const rect = placeRectRef.current;
    if (!rect) return;
    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const [a, b] = [...pointersRef.current.values()];
      const pinch = pinchRef.current;
      const tpl = templatesRef.current.find((t) => t.id === pinch.id);
      const el = tplElsRef.current.get(pinch.id);
      if (!a || !b || !tpl || !el) return;
      const dist = Math.hypot(a.cx - b.cx, a.cy - b.cy) || 1;
      const live = Math.max(
        minScaleFor(tpl.shapeKey),
        Math.min(maxScaleFor(tpl), pinch.startScale * (dist / pinch.startDist)),
      );
      pinch.liveScale = live;
      // growing slides the centre inward so the piece's outline
      // stops at the slab edge instead of poking past the stone
      const spot = clampSpot(tpl.shapeKey, tpl.x, tpl.y, live, pinch.rot);
      pinch.liveX = spot.x;
      pinch.liveY = spot.y;
      const dxPx = ((spot.x - tpl.x) / 100) * rect.width;
      const dyPx = ((spot.y - tpl.y) / 100) * rect.height;
      el.style.transform =
        `translate(-50%, -50%) translate3d(${dxPx}px, ${dyPx}px, 0) rotate(${pinch.rot}deg) scale(${live / pinch.startScale})`;
      paintDragWarning(pinch.id, { x: spot.x, y: spot.y, scale: live });
      return;
    }
    const drag = dragRef.current;
    if (!drag) return;
    const p = [...pointersRef.current.values()][0];
    const el = tplElsRef.current.get(drag.id);
    if (!p || !el) return;
    const spot = clampSpot(
      drag.shapeKey,
      drag.startX + ((p.cx - drag.startCx) / rect.width) * 100,
      drag.startY + ((p.cy - drag.startCy) / rect.height) * 100,
      drag.scale,
      drag.rot,
    );
    drag.liveX = spot.x;
    drag.liveY = spot.y;
    const dxPx = ((spot.x - drag.startX) / 100) * rect.width;
    const dyPx = ((spot.y - drag.startY) / 100) * rect.height;
    el.style.transform =
      `translate(-50%, -50%) translate3d(${dxPx}px, ${dyPx}px, 0) rotate(${drag.rot}deg)`;
    paintDragWarning(drag.id, { x: spot.x, y: spot.y, scale: drag.scale });
  };
  const onPlaceDown = (e: React.PointerEvent) => {
    const rect = placeWrapRef.current?.getBoundingClientRect() ?? null;
    placeRectRef.current = rect;
    if (!rect) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pointersRef.current.set(e.pointerId, { cx: e.clientX, cy: e.clientY });
    if (pointersRef.current.size === 2 && selectedTpl) {
      const [a, b] = [...pointersRef.current.values()];
      if (a && b) {
        pinchRef.current = {
          id: selectedTpl.id,
          shapeKey: selectedTpl.shapeKey,
          startDist: Math.hypot(a.cx - b.cx, a.cy - b.cy) || 1,
          startScale: selectedTpl.scale,
          rot: selectedTpl.rot,
          liveScale: selectedTpl.scale,
          liveX: selectedTpl.x,
          liveY: selectedTpl.y,
        };
      }
      // commit any in-flight drag before switching to pinch
      if (dragRef.current) {
        const drag = dragRef.current;
        updateTemplate(drag.id, { x: drag.liveX, y: drag.liveY });
        dragRef.current = null;
      }
      return;
    }
    const p = {
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    };
    let picked: PlacedTemplate | null = null;
    let bestDist = Infinity;
    for (const t of templatesRef.current) {
      const d = Math.hypot(p.x - t.x, p.y - t.y);
      if (d <= Math.max(t.scale * 50, 13) && d < bestDist) {
        bestDist = d;
        picked = t;
      }
    }
    if (picked) {
      setSelectedTplId(picked.id);
      dragRef.current = {
        id: picked.id,
        shapeKey: picked.shapeKey,
        startCx: e.clientX,
        startCy: e.clientY,
        startX: picked.x,
        startY: picked.y,
        scale: picked.scale,
        rot: picked.rot,
        liveX: picked.x,
        liveY: picked.y,
      };
      const el = tplElsRef.current.get(picked.id);
      if (el) el.style.willChange = "transform";
    }
  };
  const onPlaceMove = (e: React.PointerEvent) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { cx: e.clientX, cy: e.clientY });
    applyDragMove();
  };
  const onPlaceUp = (e: React.PointerEvent) => {
    if (e.type === "pointerup" && pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { cx: e.clientX, cy: e.clientY });
      applyDragMove();
    }
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2 && pinchRef.current) {
      const pinch = pinchRef.current;
      pinchRef.current = null;
      const el = tplElsRef.current.get(pinch.id);
      const tpl = templatesRef.current.find((t) => t.id === pinch.id);
      if (el && tpl) {
        // land exactly on the committed transform; React may skip the
        // style write if the value string is unchanged, so set it here
        el.style.transform = tplTransform(tpl.rot);
        el.style.willChange = "";
      }
      const border = tplBorderElsRef.current.get(pinch.id);
      if (border) {
        border.style.borderColor = "";
        border.style.backgroundColor = "";
      }
      if (
        tpl &&
        (pinch.liveScale !== tpl.scale ||
          pinch.liveX !== tpl.x ||
          pinch.liveY !== tpl.y)
      ) {
        const spot = clampSpot(pinch.shapeKey, pinch.liveX, pinch.liveY, pinch.liveScale, pinch.rot);
        updateTemplate(pinch.id, { scale: pinch.liveScale, x: spot.x, y: spot.y });
      }
    }
    if (pointersRef.current.size === 0 && dragRef.current) {
      const drag = dragRef.current;
      dragRef.current = null;
      const el = tplElsRef.current.get(drag.id);
      if (el) {
        el.style.transform = tplTransform(drag.rot);
        el.style.willChange = "";
      }
      const border = tplBorderElsRef.current.get(drag.id);
      if (border) {
        border.style.borderColor = "";
        border.style.backgroundColor = "";
      }
      if (drag.liveX !== drag.startX || drag.liveY !== drag.startY) {
        updateTemplate(drag.id, { x: drag.liveX, y: drag.liveY });
      }
    }
    if (pointersRef.current.size === 0) placeRectRef.current = null;
  };

  const coveragePct = Math.round(coverage * 100);
  const grindReady = coverage >= 0.8;
  const profit = bid - piece.purchasePrice;
  const multiple = piece.listPrice > 0 ? bid / piece.listPrice : 1;
  const topBuyer = BUYERS[piece.id % BUYERS.length] ?? BUYERS[0]!;
  const otherBuyers = [1, 2].map((offset) => ({
    name: BUYERS[(piece.id + offset) % BUYERS.length] ?? BUYERS[0]!,
    bid: Math.round(bid * (offset === 1 ? 0.96 : 0.91)),
  }));
  const prevBid = history.length > 1 ? history[history.length - 2]! : bid;
  const trendUp = bid >= prevBid;

  const shout = flags.crack
    ? "裂都露出来了，我只能出这个数，爱卖不卖"
    : coverage >= 0.999
      ? "皮都磨干净了，这个价就是它现在的样子，卖不卖你定"
    : revealed
      ? "都磨透了还磨？行，剩下的皮磨开什么样，我出价就跟到什么样"
    : flags.rareHint
      ? "这颜色我志在必得，再磨我可要加价了！"
      : flags.snow
        ? "雪花棉飘起来了，这块我志在必得！"
        : flags.fineTexture
          ? "种水这么好，再擦我可要抢了！"
        : flags.green && multiple >= 2
          ? "窗口见色没见裂，这块我赌了！"
        : flags.cotton || flags.white
          ? "棉多色淡……这个价已经很给面子了"
          : coverage < 0.03
            ? "还没擦开呢，先擦个窗口看看色"
            : "继续擦，擦出色来我立马加价";

  const flagChips: { text: string; bad?: boolean }[] = [];
  if (flags.green) flagChips.push({ text: "擦口见色" });
  if (flags.rareHint) flagChips.push({ text: "疑似稀有高货" });
  if (flags.fineTexture) flagChips.push({ text: "种水起光" });
  if (flags.snow) flagChips.push({ text: "雪花棉飘着" });
  if (flags.crack) flagChips.push({ text: "已擦出裂", bad: true });
  if (flags.cotton) flagChips.push({ text: "棉和杂质多", bad: true });
  if (flags.white) flagChips.push({ text: "白肉多", bad: true });

  const sparkPoints = useMemo(() => {
    if (history.length < 2) return "";
    const min = Math.min(...history);
    const max = Math.max(...history);
    const span = Math.max(1, max - min);
    return history
      .map((v, i) => {
        const x = (i / (history.length - 1)) * 100;
        const y = 26 - ((v - min) / span) * 22;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [history]);

  const handleSell = async () => {
    window.clearInterval(autoTimer.current);
    setAutoOn(false);
    await flushReveal();
    onSellBid();
  };

  const confirmCarve = () => {
    if (
      templates.length === 0 ||
      overlappingIds.size > 0 ||
      outsideIds.size > 0
    ) {
      return;
    }
    window.clearInterval(autoTimer.current);
    window.clearTimeout(sendTimer.current);
    setAutoOn(false);
    const grindScore = Math.min(100, (coverage / 0.95) * 100);
    onCarve({
      templates: templates.map((t) => {
        const placeScale = Math.round(t.scale * 1000) / 1000;
        const placeRot = Math.round(t.rot);
        // rounding the angle can grow the rotated outline a hair,
        // so re-clamp the centre: the submitted piece's outline is
        // still wholly on the slab
        const spot = clampTemplateSpot(t.shapeKey, t.x, t.y, placeScale, placeRot);
        return {
          shapeKey: t.shapeKey,
          polishScore: Math.round(
            grindScore * 0.4 +
              (evaluations.get(t.id)?.score ??
                evaluatePlacement(features, piece.colorKey, t.x, t.y, t.scale, t.rot)
                  .score) *
                0.6,
          ),
          placeX: Math.round(spot.x * 10) / 10,
          placeY: Math.round(spot.y * 10) / 10,
          placeScale,
          placeRot,
        };
      }),
    });
  };

  return (
    <div>
      {/* step indicator */}
      <div className="mt-4 flex items-center gap-2 text-sm" aria-label="擦石步骤">
        {(
          [
            { key: "grind", label: "① 擦石看价" },
            { key: "place", label: "② 放造型雕刻" },
          ] as const
        ).map((s) => (
          <button
            key={s.key}
            type="button"
            aria-pressed={step === s.key}
            disabled={s.key === "place" && !grindReady}
            onClick={() => setStep(s.key)}
            className={`whitespace-nowrap rounded-full px-3.5 py-2 font-medium ring-1 transition ${
              step === s.key
                ? "bg-[var(--accent)] text-[var(--on-accent)] ring-transparent"
                : "bg-[var(--surface)] ring-[var(--border)] disabled:opacity-45"
            }`}
          >
            {s.label}
          </button>
        ))}
        <span className="ml-auto text-right text-xs leading-snug text-[var(--dim)]">
          {field?.name}原石 · {piece.grams} 克 ·{" "}
          {piece.purchasePrice === 0 ? "免费领的" : `买入 ${fmt(piece.purchasePrice)}`}
        </span>
      </div>

      {/* 学习卡入口：磨透后常驻，继续磨到 100%、切到放造型都还在，
          在拖动区域之外，不挡擦石 */}
      {revealed && onOpenLearningCard && (
        <button
          type="button"
          onClick={onOpenLearningCard}
          aria-label={`查看这块石头的学习卡：${pieceName}怎么认、为什么买家出这个价`}
          className="rise-in mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--stage)] px-4 py-3 font-semibold text-amber-200 ring-1 ring-amber-300/50 transition active:scale-[0.99]"
        >
          <BookOpen className="h-5 w-5" aria-hidden />
          查看这块石头的学习卡
          <span className="text-xs font-normal text-emerald-50/75">
            怎么认 · 为什么值这个价
          </span>
        </button>
      )}

      {/* ---------- step 1: grind & live bidding ---------- */}
      {step === "grind" && (
      <div>
        <div className="relative mt-3 overflow-hidden rounded-[28px] bg-[var(--stage)] px-5 pb-6 pt-5 text-center text-[var(--stage-text)]">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-52"
            style={{
              background:
                "radial-gradient(ellipse 70% 90% at 50% 0%, rgba(255,214,140,.25), transparent 70%)",
            }}
            aria-hidden
          />
          {revealed ? (
            <>
              <p className="relative font-display text-xl font-bold">
                磨透啦，是{pieceName}！
              </p>
              <p className="relative mt-0.5 text-sm text-emerald-50/80">
                {colorByKey(piece.colorKey).rarity} · {flawByKey(piece.flawKey).name} ·{" "}
                {textureByKey(piece.textureKey).desc} 明料估价 {fmt(piece.rawValue)} 金币。
                {coverage >= 0.999
                  ? "皮已经磨干净了，下面就是它磨开后的样子。"
                  : "已经能放造型雕刻了；想磨还能继续，把剩下的皮一点点磨掉，买家出价跟着变。"}
              </p>
              <div className="relative mt-2 flex flex-wrap justify-center gap-1.5">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-white/12 px-2.5 py-1 text-xs text-emerald-50 ring-1 ring-white/20"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="relative font-display text-lg font-semibold">
                里面是什么？磨开才知道
              </p>
              <p className="relative mt-0.5 text-sm text-emerald-50/80">
                手指按住来回蹭，先擦个窗口。擦出色价格暴涨，擦出裂价格跳水——
                随时可以按买家的出价卖掉。磨到 80% 就能看清里面、放造型雕成品，
                之后想磨还能继续磨，把剩下的皮磨干净。
              </p>
            </>
          )}

          <div
            ref={wrapRef}
            role="application"
            aria-label={
              coverage >= 0.999
                ? "已经全部磨开的石头，展现的是磨开后的样子"
                : revealed
                  ? "已经磨透的石头，还能继续用手指或鼠标按住来回蹭，把剩下的皮壳磨掉"
                  : "擦石，用手指或鼠标按住原石来回蹭，磨开皮壳"
            }
            className="relative mx-auto mt-4 aspect-square w-full max-w-[330px] touch-none select-none overflow-hidden shadow-2xl ring-1 ring-white/20"
            style={{ borderRadius: blobRadius }}
            onPointerDown={onGrindDown}
            onPointerMove={onGrindMove}
            onPointerUp={onGrindUp}
            onPointerCancel={onGrindUp}
            onContextMenu={(e) => e.preventDefault()}
          >
            <SlabArt
              colorKey={piece.colorKey}
              textureKey={piece.textureKey}
              flawKey={piece.flawKey}
              seed={piece.seed}
              wet
              depth={0.35}
              className="absolute inset-0 h-full w-full"
              style={{
                // grinding deeper: this stone's colour浓 or淡 as the
                // wheel goes in — direction is the stone's own secret,
                // revealed a little more with every pass
                filter: `saturate(${(1 + depthDirection(piece.seed) * coverage * 0.3).toFixed(3)}) contrast(${(1 + coverage * 0.05).toFixed(3)}) brightness(${(1 - depthDirection(piece.seed) * coverage * 0.035).toFixed(3)})`,
              }}
            />
            {/* the rough skin stays until it is all ground away —
                past 80% the remaining patches are still grindable */}
            <canvas
              ref={canvasRef}
              width={CANVAS * 2}
              height={CANVAS * 2}
              className="absolute inset-0 h-full w-full"
              aria-hidden
            />
            {/* volume: rim falloff + wet sheen over the whole stone,
                tinted — the ground window sits in a real mass */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse 88% 84% at 42% 36%, transparent 52%, rgba(4,16,10,.34) 100%), linear-gradient(135deg, rgba(232,242,220,.1), transparent 42%, rgba(4,16,10,.18))",
                boxShadow: "inset 0 0 44px rgba(4,16,10,.42)",
              }}
              aria-hidden
            />
            <div
              ref={grindGlowRef}
              className="pointer-events-none absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: "50%",
                top: "50%",
                opacity: 0,
                background:
                  "radial-gradient(circle, rgba(220,245,232,.16) 0%, rgba(210,240,225,.07) 45%, transparent 70%)",
              }}
              aria-hidden
            />
            {coverage < 0.02 && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-amber-50/95">
                <Hand className="floaty h-9 w-9 drop-shadow" aria-hidden />
                <span className="text-sm font-medium drop-shadow">按住，来回蹭</span>
                <span className="text-xs drop-shadow">皮壳底下藏着什么，谁也不知道</span>
              </div>
            )}
            {droplets.map((d) => (
              <Droplets
                key={d.id}
                className="sparkle-fly pointer-events-none absolute h-4 w-4 text-sky-100"
                style={
                  {
                    left: `${d.x}%`,
                    top: `${d.y}%`,
                    "--dx": `${d.dx}px`,
                    "--dy": `${d.dy}px`,
                  } as React.CSSProperties
                }
                aria-hidden
              />
            ))}
            {!revealed && appraisalProgress && appraisalHandlers && (
              <AppraisalOverlay
                state={appraisal}
                records={appraisalRecords ?? []}
                showWindowPatches={false}
              />
            )}
          </div>

          {!revealed && appraisalProgress && appraisalHandlers && onGoGrowth && field && piece.skinSigns && (
            <div className="relative mx-auto mt-4 max-w-md text-left">
              <AppraisalPanel
                dark
                progress={appraisalProgress}
                records={appraisalRecords ?? []}
                state={appraisal}
                stone={{
                  field,
                  seed: piece.seed,
                  grams: piece.grams,
                  skinSigns: piece.skinSigns,
                  label: `${field.name}原石`,
                }}
                windowCount={piece.windowCount ?? 0}
                fmt={fmt}
                onGoGrowth={onGoGrowth}
                handlers={{
                  ...appraisalHandlers,
                  appraise: async (technique, pos, judgment) => {
                    const result = await appraisalHandlers.appraise(
                      technique,
                      pos,
                      judgment,
                    );
                  if (result.piece) {
                    mergeServerMask(result.piece.revealMask);
                    setCoverage((c) => Math.max(c, result.piece!.revealCoverage));
                    setBid(result.piece.currentBid);
                    setBestBid((b) => Math.max(b, result.piece!.bestBid));
                    setHistory((h) => [...h.slice(-39), result.piece!.currentBid]);
                    if (result.record.bidBefore !== null && result.record.bidAfter !== null) {
                      setFeed((f) =>
                        [
                          {
                            id: Date.now(),
                            kind: result.record.bidAfter! >= result.record.bidBefore! ? "rare" : "crack",
                            text: `开窗后买家出价 ${fmt(result.record.bidBefore!)} → ${fmt(result.record.bidAfter!)} 金币`,
                          },
                          ...f,
                        ].slice(0, 4),
                      );
                    }
                  }
                    return result;
                  },
                }}
              />
            </div>
          )}

          <div
            className="relative mx-auto mt-4 h-3.5 w-full max-w-xs overflow-hidden rounded-full bg-white/15"
            role="progressbar"
            aria-valuenow={coveragePct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="磨开进度"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-amber-300 transition-[width] duration-150"
              style={{ width: `${coveragePct}%` }}
            />
          </div>
          <p className="relative mt-1.5 text-sm text-emerald-50/85">
            已磨开 {coveragePct}%
            {coverage >= 0.999
              ? "，皮磨干净啦——按出价卖掉，或者去放造型雕刻"
              : revealed
                ? "，已经磨透能放造型了，想磨还能继续磨剩下的皮"
                : "，磨到 80% 就能看清里面、放造型雕刻，之后也能继续磨"}
          </p>

          {flagChips.length > 0 && (
            <div className="relative mt-2.5 flex flex-wrap justify-center gap-1.5">
              {flagChips.map((chip) => (
                <span
                  key={chip.text}
                  className={`rounded-full px-2.5 py-1 text-xs ring-1 ${
                    chip.bad
                      ? "bg-rose-500/25 text-rose-100 ring-rose-300/40"
                      : "bg-emerald-400/20 text-emerald-50 ring-emerald-200/40"
                  }`}
                >
                  {chip.text}
                </span>
              ))}
            </div>
          )}

          {/* live buyer bidding */}
          <div className="relative mx-auto mt-4 max-w-sm rounded-3xl bg-white/10 p-4 text-left ring-1 ring-white/15">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs text-emerald-50/70">买家最高出价</p>
                <p
                  key={bid}
                  className="coin-pop whitespace-nowrap font-display text-3xl font-bold leading-tight text-amber-200"
                >
                  {fmt(bid)}
                  <span className="ml-1 text-sm font-medium text-amber-100/80">金币</span>
                </p>
              </div>
              <div className="text-right">
                <p
                  className={`flex items-center justify-end gap-1 text-sm font-semibold ${
                    profit >= 0 ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {trendUp ? (
                    <TrendingUp className="h-4 w-4" aria-hidden />
                  ) : (
                    <TrendingDown className="h-4 w-4" aria-hidden />
                  )}
                  {piece.purchasePrice === 0
                    ? `纯赚 ${fmt(profit)}`
                    : profit >= 0
                      ? `净赚 ${fmt(profit)}`
                      : `亏 ${fmt(-profit)}`}
                </p>
                <p className="mt-0.5 text-xs text-emerald-50/70">
                  是牌价的 {multiple.toFixed(1)} 倍
                  {bestBid > bid ? ` · 最高曾出到 ${fmt(bestBid)}` : ""}
                </p>
              </div>
            </div>

            {sparkPoints && (
              <svg
                viewBox="0 0 100 30"
                className="mt-2 h-8 w-full"
                role="img"
                aria-label="出价走势"
                preserveAspectRatio="none"
              >
                <polyline
                  points={sparkPoints}
                  fill="none"
                  stroke={trendUp ? "#6ee7b7" : "#fda4af"}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
            )}

            <ul className="mt-2 space-y-1.5 text-sm">
              <li className="flex items-center gap-2">
                <span className="rounded-full bg-amber-300 px-2 py-0.5 text-xs font-bold text-amber-950">
                  最高
                </span>
                <span className="font-medium">{topBuyer}</span>
                <span className="ml-auto font-semibold tabular-nums text-amber-200">
                  {fmt(bid)}
                </span>
              </li>
              {otherBuyers.map((b) => (
                <li key={b.name} className="flex items-center gap-2 text-emerald-50/75">
                  <span className="rounded-full bg-white/12 px-2 py-0.5 text-xs">出价</span>
                  <span>{b.name}</span>
                  <span className="ml-auto tabular-nums">{fmt(b.bid)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2.5 rounded-2xl bg-black/25 px-3 py-2 text-sm text-emerald-50/90">
              {topBuyer}：「{shout}」
            </p>

            {feed.length > 0 && (
              <ul className="mt-2.5 space-y-1" aria-label="擦石动态">
                {feed.map((f) => (
                  <li
                    key={f.id}
                    className={`rise-in flex items-start gap-1.5 text-xs leading-snug ${
                      f.kind === "crack" || f.kind === "cotton" || f.kind === "white"
                        ? "text-rose-200"
                        : "text-emerald-200"
                    }`}
                  >
                    {f.kind === "crack" && (
                      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    )}
                    {f.text}
                  </li>
                ))}
              </ul>
            )}

            {confirmSell ? (
              <div className="mt-3.5 rounded-2xl bg-black/30 p-3">
                <p className="text-sm">
                  真卖给{topBuyer}？成交价 {fmt(bid)} 金币，卖了就不能再磨、不能雕成品了。
                  {flags.crack
                    ? "裂已经露了，现在卖是止损。"
                    : coverage < 0.8
                      ? "还没磨透，里面可能藏着裂，也可能藏着宝贝。"
                      : ""}
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    disabled={sellPending || sending}
                    onClick={() => void handleSell()}
                    className="flex-1 rounded-full bg-amber-400 px-4 py-2.5 font-bold text-amber-950 disabled:opacity-50"
                  >
                    {sellPending ? "成交中…" : `成交，卖 ${fmt(bid)}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmSell(false)}
                    className="flex-1 rounded-full bg-white/12 px-4 py-2.5 font-medium ring-1 ring-white/25"
                  >
                    {coverage >= 0.999 ? "先不卖了" : "再磨磨看"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={sellPending}
                onClick={() => setConfirmSell(true)}
                className="mt-3.5 w-full rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-6 py-3 text-base font-bold text-amber-950 shadow-md transition active:scale-[0.98] disabled:opacity-50"
              >
                按 {fmt(bid)} 金币卖给{topBuyer}
              </button>
            )}
            <p className="mt-2 text-center text-xs text-emerald-50/60">
              也可以不卖：磨透后一块料能放好几个造型、雕成多件成品，往往比卖明料更值钱，还能摆进博物馆收门票。
            </p>
          </div>

          <div className="relative mt-4 flex flex-wrap items-center justify-center gap-2">
            {/* grinding controls stay available past 80% too */}
            <div
              className="flex overflow-hidden rounded-full ring-1 ring-white/25"
              role="group"
              aria-label="砂轮粗细"
            >
              {(
                [
                  { key: "coarse", label: "粗磨" },
                  { key: "fine", label: "细磨" },
                ] as const
              ).map((b) => (
                <button
                  key={b.key}
                  type="button"
                  aria-pressed={brush === b.key}
                  onClick={() => setBrush(b.key)}
                  className={`px-4 py-2 text-sm font-medium ${
                    brush === b.key ? "bg-amber-300 text-amber-950" : "bg-white/10 text-emerald-50"
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={autoOn}
              aria-label={autoOn ? "停下砂轮" : "打开砂轮帮我磨"}
              onClick={toggleAuto}
              className={`rounded-full px-4 py-2 text-sm font-medium ring-1 ring-white/25 ${
                autoOn ? "bg-amber-300 text-amber-950" : "bg-white/12"
              }`}
            >
              {autoOn ? "砂轮转着呢，点一下停下" : "手酸了？点一下砂轮帮我磨"}
            </button>
            <button
              type="button"
              disabled={!grindReady}
              onClick={() => setStep("place")}
              className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-white shadow-md transition active:scale-95 disabled:opacity-40"
            >
              {grindReady ? "去放造型雕刻 →" : "磨到 80% 后去放造型 →"}
            </button>
          </div>
          <p className="relative mt-3 text-xs leading-relaxed text-emerald-50/60">
            小知识：翡翠很少满色。绿一缕缕飘着的叫「飘花」，最深的那团叫「色根」，白白絮絮的是「棉」，
            像雪花一样飘着的棉反而值钱，黑点是「癣」，愈合的细线是「石纹」，真裂是深色锯齿线。
            磨的时候记住它们在哪儿，放造型时躲开裂和癣、圈住绿。
          </p>
        </div>
      </div>
      )}

      {/* ---------- step 2: place several shape templates ---------- */}
      {step === "place" && (
      <div>
        <div className="relative mt-3 overflow-hidden rounded-[28px] bg-[var(--stage)] px-5 pb-6 pt-5 text-center text-[var(--stage-text)]">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-52"
            style={{
              background:
                "radial-gradient(ellipse 70% 90% at 50% 0%, rgba(255,214,140,.25), transparent 70%)",
            }}
            aria-hidden
          />
          <p className="relative font-display text-lg font-semibold">
            {templates.length === 0
              ? "在下面挑造型，往料子上放"
              : `料子上放了 ${templates.length} 个造型`}
          </p>
          <p className="relative mt-0.5 flex items-center justify-center gap-1 text-sm text-emerald-50/80">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden />
            点下面的造型，它会自动摆到最合适、预计价最高的位置；也可以自己拖动微调
          </p>
          <p className="relative mt-0.5 text-xs text-emerald-50/60">
            按成品自己的轮廓算边界：外面那圈虚线框探出料子没关系，
            但成品轮廓不能超出石头——超出的部分没有玉、雕不出来，
            所以拖到轮廓贴边就会自动停住。
          </p>
          <div className="relative mt-2 flex items-center justify-center gap-1.5">
            <button
              type="button"
              aria-pressed={!slabWet}
              onClick={() => setSlabWet(false)}
              className={`rounded-full px-3.5 py-1.5 text-sm ring-1 transition active:scale-95 ${
                !slabWet
                  ? "bg-amber-400 font-bold text-amber-950 ring-amber-300"
                  : "bg-white/10 ring-white/15"
              }`}
            >
              干放看色
            </button>
            <button
              type="button"
              aria-pressed={slabWet}
              aria-label="喷水看板料颜色，湿润状态"
              onClick={() => setSlabWet(true)}
              className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-sm ring-1 transition active:scale-95 ${
                slabWet
                  ? "bg-sky-400 font-bold text-sky-950 ring-sky-300"
                  : "bg-white/10 ring-white/15"
              }`}
            >
              <Droplets className="h-4 w-4" aria-hidden />
              喷水看色
            </button>
            <span className="text-[11px] text-emerald-50/60">
              {slabWet ? "湿润时色更浓、棉更藏" : "干放时发粉、棉更显"}
            </span>
          </div>

          {/* The wrap itself does not clip: a template's dashed box may
              hang past the stone — only the piece's own outline has to
              stay on the slab. The slab layer underneath keeps its
              rounded corners. */}
          <div
            ref={placeWrapRef}
            role="application"
            aria-label="摆放造型模板，拖动移动造型，双指捏合缩放选中的造型。虚线框可以探出料子，成品轮廓不能超出石头"
            className="relative mx-auto mt-4 aspect-square w-full max-w-[340px] touch-none select-none"
            onPointerDown={onPlaceDown}
            onPointerMove={onPlaceMove}
            onPointerUp={onPlaceUp}
            onPointerCancel={onPlaceUp}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div
              className="absolute inset-0 overflow-hidden rounded-[26px] shadow-2xl ring-1 ring-white/20"
              aria-hidden
            >
              <SlabArt
                colorKey={piece.colorKey}
                textureKey={piece.textureKey}
                flawKey={piece.flawKey}
                seed={piece.seed}
                wet={slabWet}
                depth={0.8}
                className="absolute inset-0 h-full w-full"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse 92% 90% at 44% 38%, transparent 58%, rgba(4,16,10,.3) 100%)",
                  boxShadow: "inset 0 0 36px rgba(4,16,10,.38)",
                }}
                aria-hidden
              />
            </div>
            {templates.map((t) => {
                const isSelected = t.id === selectedTpl?.id;
                const isOverlapping = overlappingIds.has(t.id);
                const crackInside = evaluations.get(t.id)?.crackInside ?? false;
                const warn = isOverlapping || crackInside || outsideIds.has(t.id);
                return (
                  <div
                    key={t.id}
                    ref={registerTplEl(t.id)}
                    className="pointer-events-none absolute"
                    style={{
                      left: `${t.x}%`,
                      top: `${t.y}%`,
                      width: `${t.scale * 100}%`,
                      height: `${t.scale * 100}%`,
                      transform: tplTransform(t.rot),
                      zIndex: isSelected ? 2 : 1,
                    }}
                    aria-hidden
                  >
                    <div
                      ref={registerTplBorderEl(t.id)}
                      className={`absolute inset-0 rounded-[9%] border-2 border-dashed ${
                        warn
                          ? "border-rose-300 bg-rose-300/10"
                          : isSelected
                            ? "border-amber-200 bg-amber-200/10"
                            : "border-white/55"
                      }`}
                    />
                    <ShapeSilhouette
                      shapeKey={t.shapeKey}
                      fill={
                        warn
                          ? "rgba(255,150,150,0.32)"
                          : isSelected
                            ? "rgba(255,214,130,0.34)"
                            : "rgba(255,235,190,0.20)"
                      }
                      className="absolute inset-0 h-full w-full"
                    />
                    {isSelected && (
                      <>
                        <div className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-200 ring-2 ring-amber-950/40" />
                        <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-[calc(100%+4px)] whitespace-nowrap rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-950 shadow">
                          {shapeByKey(t.shapeKey)?.name}
                        </span>
                      </>
                    )}
                  </div>
                );
              })}
            {templates.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6">
                <span className="rounded-full bg-black/45 px-4 py-2 text-center text-sm font-medium text-amber-50">
                  ↓ 点下面的造型，它会自动摆到最佳位置
                </span>
              </div>
            )}
          </div>

          {/* material usage */}
          <div className="relative mx-auto mt-4 max-w-sm text-left">
            <div className="flex items-baseline justify-between text-xs text-emerald-50/75">
              <span>料子用了 {Math.round(settledUsedArea * 100)}%</span>
              <span>
                还剩约 {settledRemainingGrams} 克
                {1 - settledUsedArea > 0.35
                  ? "，再放几个造型更划算"
                  : 1 - settledUsedArea > 0.08
                    ? "，还能塞个小造型"
                    : templates.length > 0
                      ? "，基本用满啦"
                      : ""}
              </span>
            </div>
            <div
              className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/15"
              role="progressbar"
              aria-valuenow={Math.round(settledUsedArea * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="料子使用比例"
            >
              <div
                className={`h-full rounded-full transition-[width] duration-200 ${
                  overlappingIds.size > 0
                    ? "bg-rose-400"
                    : "bg-gradient-to-r from-emerald-300 to-amber-300"
                }`}
                style={{ width: `${Math.min(100, settledUsedArea * 100)}%` }}
              />
            </div>
            {overlappingIds.size > 0 && (
              <p className="mt-1.5 flex items-start gap-1 text-xs text-rose-200">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                有造型叠在一起了，点下面的「一键自动摆放」就能排开。
              </p>
            )}
            {outsideIds.size > 0 && (
              <p className="mt-1.5 flex items-start gap-1 text-xs text-rose-200">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                有成品的轮廓超出料子了，超出的部分雕不出来——点下面的「一键自动摆放」把它挪回料子里面。
              </p>
            )}
          </div>

          {templates.length > 0 && (
            <div className="relative mx-auto mt-3 max-w-sm">
              <button
                type="button"
                disabled={autoBusy}
                onClick={autoArrangeAll}
                aria-label="一键自动摆放，把所有造型排成预计总价最高的位置和大小"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-300 to-emerald-500 px-6 py-3 text-base font-bold text-emerald-950 shadow-md transition active:scale-[0.98] disabled:opacity-60"
              >
                <Sparkles className="h-5 w-5" aria-hidden />
                {autoBusy
                  ? "正在算最划算的排法…"
                  : templates.length === 1
                    ? "一键自动摆放 · 摆到最高价"
                    : `一键自动摆放这 ${templates.length} 个 · 排成最高总价`}
              </button>
              {autoNote && (
                <p
                  role="status"
                  className="mt-2 rounded-2xl bg-emerald-400/15 px-3.5 py-2.5 text-left text-xs leading-relaxed text-emerald-50 ring-1 ring-emerald-200/30"
                >
                  {autoNote}
                </p>
              )}
            </div>
          )}

          {/* placed templates strip */}
          {settledTemplates.length > 0 && (
            <div
              className="relative mx-auto mt-3 flex max-w-sm gap-2 overflow-x-auto pb-1"
              role="listbox"
              aria-label="已放的造型，点一个选中它"
            >
              {settledTemplates.map((t) => {
                const shape = shapeByKey(t.shapeKey);
                const isSelected = t.id === selectedTpl?.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    aria-label={`造型 ${shape?.name}，圈色评分${evaluations.get(t.id)?.score ?? ""}分，预计${fmt(estimateValue(t))}金币`}
                    onClick={() => setSelectedTplId(t.id)}
                    className={`w-[74px] shrink-0 rounded-2xl px-1.5 py-2 ring-2 transition ${
                      isSelected
                        ? "bg-amber-300/20 ring-amber-200"
                        : "bg-white/10 ring-transparent"
                    } ${overlappingIds.has(t.id) ? "ring-rose-300" : ""}`}
                  >
                    <PieceArt
                      colorKey={piece.colorKey}
                      textureKey={piece.textureKey}
                      flawKey={piece.flawKey}
                      shapeKey={t.shapeKey}
                      seed={piece.seed}
                      placeX={t.x}
                      placeY={t.y}
                      placeScale={t.scale}
                      placeRot={t.rot}
                      className="mx-auto h-11 w-11"
                    />
                    <p className="mt-0.5 truncate text-center text-[11px] font-medium leading-tight">
                      {shape?.name}
                    </p>
                    <p className="text-center text-[11px] leading-tight text-emerald-50/70">
                      {evaluations.get(t.id)?.score}分 · 约{fmt(estimateValue(t))}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {selectedTpl && selectedShape && selectedEval && (
            <>
              <div className="relative mx-auto mt-3 grid max-w-sm grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 text-left text-sm">
                <label htmlFor="shape-size" className="text-emerald-50/85">
                  大小
                </label>
                <input
                  id="shape-size"
                  type="range"
                  min={Math.round(minScaleFor(selectedTpl.shapeKey) * 100)}
                  max={Math.round(maxScaleFor(selectedTpl) * 100)}
                  value={Math.round(selectedTpl.scale * 100)}
                  aria-label={`${selectedShape.name}的大小`}
                  onChange={(e) => {
                    const scale = Number(e.target.value) / 100;
                    // growing slides the centre inward so the piece's
                    // own outline stops at the slab edge (the dashed
                    // box may hang past the stone, the piece may not)
                    const spot = clampTemplateSpot(
                      selectedTpl.shapeKey,
                      selectedTpl.x,
                      selectedTpl.y,
                      scale,
                      selectedTpl.rot,
                    );
                    updateTemplate(selectedTpl.id, {
                      scale,
                      x: spot.x,
                      y: spot.y,
                    });
                  }}
                  className="w-full accent-amber-300"
                />
                <span className="whitespace-nowrap tabular-nums text-emerald-50/70">
                  用料约{Math.round(piece.grams * templateArea(selectedTpl.scale))}克
                </span>
                <label htmlFor="shape-rot" className="flex items-center gap-1 text-emerald-50/85">
                  <RotateCw className="h-3.5 w-3.5" aria-hidden />
                  角度
                </label>
                <input
                  id="shape-rot"
                  type="range"
                  min={-selectedRotLimit}
                  max={selectedRotLimit}
                  value={Math.round(selectedTpl.rot)}
                  aria-label={`${selectedShape.name}的角度`}
                  onChange={(e) => {
                    const rot = Math.max(
                      -selectedRotLimit,
                      Math.min(selectedRotLimit, Number(e.target.value)),
                    );
                    const spot = clampTemplateSpot(
                      selectedTpl.shapeKey,
                      selectedTpl.x,
                      selectedTpl.y,
                      selectedTpl.scale,
                      rot,
                    );
                    updateTemplate(selectedTpl.id, {
                      rot,
                      x: spot.x,
                      y: spot.y,
                    });
                  }}
                  className="w-full accent-amber-300"
                />
                <span className="tabular-nums text-emerald-50/70">
                  {Math.round(selectedTpl.rot)}°
                </span>
              </div>
              {(selectedAtEdge ||
                Math.abs(selectedTpl.rot) >= selectedRotLimit - 0.5) && (
                <p className="relative mx-auto mt-1.5 max-w-sm text-left text-xs leading-relaxed text-amber-100/85">
                  这个成品的轮廓已经贴到料子边啦，再放大或再转，
                  轮廓就会超出石头、雕不出来，所以自动停在这里。
                  外面那圈虚线框探出料子没关系，看的是成品自己的边界。
                  {selectedTpl.rot !== 0
                    ? "想放得更大，先把角度转正。"
                    : "想换个位置，往中间拖一拖。"}
                </p>
              )}

              <div className="relative mx-auto mt-3 flex max-w-sm items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 text-left ring-1 ring-white/15">
                <PieceArt
                  rich
                  colorKey={piece.colorKey}
                  textureKey={piece.textureKey}
                  flawKey={piece.flawKey}
                  shapeKey={selectedShape.key}
                  seed={piece.seed}
                  placeX={settledSelectedTpl?.x}
                  placeY={settledSelectedTpl?.y}
                  placeScale={settledSelectedTpl?.scale}
                  placeRot={settledSelectedTpl?.rot}
                  className="h-16 w-16 shrink-0 drop-shadow-xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {selectedShape.name} · 圈色评分{" "}
                    <span
                      className={`font-display text-xl font-bold ${
                        selectedEval.crackInside
                          ? "text-rose-300"
                          : selectedEval.score >= 75
                            ? "text-emerald-300"
                            : "text-amber-200"
                      }`}
                    >
                      {selectedEval.score}
                    </span>{" "}
                    分 · 预计约 {fmt(estimateValue(selectedTpl))} 金币
                  </p>
                  {selectedEval.hints.map((h) => (
                    <p
                      key={h}
                      className="mt-0.5 flex items-start gap-1 text-xs leading-snug text-emerald-50/80"
                    >
                      {h.includes("裂被圈") && (
                        <TriangleAlert
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300"
                          aria-hidden
                        />
                      )}
                      {h}
                    </p>
                  ))}
                </div>
              </div>

              <div className="relative mx-auto mt-3 flex max-w-sm gap-2">
                <button
                  type="button"
                  disabled={
                    templates.length >= MAX_TEMPLATES ||
                    remainingGrams < selectedShape.minGrams
                  }
                  onClick={() => addTemplate(selectedTpl.shapeKey)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white/12 px-4 py-2.5 text-sm font-medium ring-1 ring-white/25 disabled:opacity-40"
                >
                  <Copy className="h-4 w-4" aria-hidden />
                  再自动放一个{selectedShape.name}
                </button>
                <button
                  type="button"
                  onClick={() => removeTemplate(selectedTpl.id)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white/12 px-4 py-2.5 text-sm font-medium ring-1 ring-white/25"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  拿掉这个造型
                </button>
              </div>
            </>
          )}

          {templates.length > 0 && (
            <>
              <button
                type="button"
                disabled={
                  carving || overlappingIds.size > 0 || outsideIds.size > 0
                }
                onClick={confirmCarve}
                className="relative mt-4 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-8 py-3.5 text-lg font-bold text-amber-950 shadow-[0_10px_28px_rgba(245,180,60,.45)] transition active:scale-95 disabled:opacity-50"
              >
                {carving
                  ? "正在雕刻…"
                  : outsideIds.size > 0
                    ? "有成品轮廓超出料子了，挪进来再雕"
                    : overlappingIds.size > 0
                      ? "造型叠在一起了，挪开再雕"
                      : `雕刻这 ${templates.length} 件成品 · 预计约 ${fmt(estimatedTotal)} 金币`}
              </button>
              <p className="relative mt-2 text-xs text-emerald-50/60">
                造型放得越大成品越大越值钱；料子用得越满越不浪费，边角还能塞戒面、耳坠。
              </p>
            </>
          )}
          <button
            type="button"
            onClick={() => setStep("grind")}
            className="relative mt-3 text-sm text-emerald-50/75 underline underline-offset-4"
          >
            回去看看磨开的样子，或者按买家出价 {fmt(bid)} 卖掉
          </button>
        </div>

        {/* shape picker: tap to add another template */}
        <h3 className="mt-4 font-display text-base font-semibold">
          点你想要的成品造型（共 {SHAPES.length} 种）
          <span className="ml-2 text-sm font-normal text-[var(--dim)]">
            点了就自动摆到最合适、预计价最高的位置，可以放多个（最多 {MAX_TEMPLATES} 个）
          </span>
        </h3>
        <ShapePicker
          colorKey={piece.colorKey}
          textureKey={piece.textureKey}
          seed={piece.seed}
          settledTemplates={settledTemplates}
          settledRemainingGrams={settledRemainingGrams}
          onAdd={handleAddTemplate}
        />
        {templates.length >= MAX_TEMPLATES ? (
          <p className="mt-3 text-center text-sm text-[var(--dim)]">
            已经放满 {MAX_TEMPLATES} 个造型啦，拿掉一个才能再放新的。
          </p>
        ) : selectedShape ? (
          <p className="mt-3 text-center text-sm text-[var(--dim)]">
            {selectedShape.name}：{selectedShape.desc} · 造型加成 ×{selectedShape.mult}
          </p>
        ) : null}
      </div>
      )}
    </div>
  );
}

/** The shape picker (38 shapes in five categories). Memoised with settled (deferred) inputs so it
 *  never re-renders while a template is being dragged or scaled — it
 *  only catches up once the finger pauses. */
const ShapePicker = memo(function ShapePicker({
  colorKey,
  textureKey,
  seed,
  settledTemplates,
  settledRemainingGrams,
  onAdd,
}: {
  colorKey: string;
  textureKey: string;
  seed: number;
  settledTemplates: PlacedTemplate[];
  settledRemainingGrams: number;
  onAdd: (shapeKey: string) => void;
}) {
  const [category, setCategory] = useState<string>("全部");
  const visible =
    category === "全部" ? SHAPES : SHAPES.filter((s) => s.cat === category);
  return (
    <div>
      <div
        className="mt-2.5 flex flex-wrap gap-1.5"
        role="tablist"
        aria-label="造型分类"
      >
        {["全部", ...SHAPE_CATEGORIES].map((c) => {
          const n =
            c === "全部" ? SHAPES.length : SHAPES.filter((s) => s.cat === c).length;
          const active = category === c;
          return (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`只看${c}造型，共${n}种`}
              onClick={() => setCategory(c)}
              className={`rounded-full px-3 py-1.5 text-sm transition ${
                active
                  ? "bg-[var(--accent)] font-semibold text-white"
                  : "bg-[var(--surface)] text-[var(--dim)] ring-1 ring-[var(--border)]"
              }`}
            >
              {c} {n}
            </button>
          );
        })}
      </div>
      <div className="mt-2.5 grid grid-cols-4 gap-2.5 sm:grid-cols-5">
        {visible.map((s) => {
          const enough = settledRemainingGrams >= s.minGrams;
          const full = settledTemplates.length >= MAX_TEMPLATES;
          const count = settledTemplates.filter((t) => t.shapeKey === s.key).length;
          return (
            <button
              key={s.key}
              type="button"
              disabled={!enough || full}
              aria-label={`放一个${s.name}造型并自动摆到最佳位置，加成${s.mult}倍，至少需要${s.minGrams}克料${count > 0 ? `，已经放了${count}个` : ""}${enough ? "" : "，剩下的料子不够"}`}
              onClick={() => onAdd(s.key)}
              className={`relative rounded-2xl bg-[var(--surface)] p-2 ring-2 transition ${
                count > 0 ? "ring-[var(--accent)]" : "ring-transparent"
              } ${enough && !full ? "" : "opacity-40"}`}
            >
              {count > 0 && (
                <span className="absolute -right-1 -top-1 z-10 rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[11px] font-bold text-white">
                  ×{count}
                </span>
              )}
              <PieceArt
                colorKey={colorKey}
                textureKey={textureKey}
                flawKey="perfect"
                shapeKey={s.key}
                seed={seed}
                className="mx-auto h-12 w-12"
              />
              <p className="mt-0.5 text-center text-xs font-medium leading-tight">{s.name}</p>
              <p className="text-center text-[11px] text-[var(--dim)]">
                ×{s.mult} · 需{s.minGrams}克料
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
});
