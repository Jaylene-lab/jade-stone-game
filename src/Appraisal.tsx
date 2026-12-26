import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Droplets,
  Eye,
  Flashlight,
  GraduationCap,
  Hand,
  Lock,
  MapPin,
  Move,
  Rotate3d,
  RotateCcw,
  ScanSearch,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { ApiResponse } from "./api";
import { api } from "./api";
import {
  STONE_FACE_LABELS,
  StoneArt,
  stoneFaceCss,
  stoneFaceInverse,
  stoneFacePoint,
  type SkinSignsArt,
  type StoneFace,
} from "./JadeArt";
import type { StoneField } from "./game/catalog";
import {
  SKIN_MARK_LABELS,
  type SkinMarkKind,
} from "./game/skinLayout";

export type AppraisalProgress = ApiResponse<typeof api, "getState">["appraisal"];
export type AppraisalRecord = ApiResponse<
  typeof api,
  "getState"
>["appraisalRecords"][number];
export type AppraisalTechnique = "skin" | "torch" | "window" | "comprehensive";
export type AppraiseResult = ApiResponse<typeof api, "appraiseStone">;
export type TorchField = ApiResponse<typeof api, "prepareTorch">["torch"];
export type JudgeWindowResult = ApiResponse<typeof api, "judgeWindow">;

export interface PlayerJudgmentInput {
  marks?: { kind: string; x: number; y: number }[];
  color?: string;
  texture?: string;
  risk?: string;
  glow?: string;
  shadow?: string;
  grade?: string;
}

export interface AppraisalHandlers {
  appraise: (
    technique: AppraisalTechnique,
    pos?: { x: number; y: number },
    judgment?: PlayerJudgmentInput,
  ) => Promise<AppraiseResult>;
  prepareTorch: () => Promise<TorchField>;
  judgeWindow: (
    recordId: number,
    judgment: PlayerJudgmentInput,
  ) => Promise<JudgeWindowResult>;
}

export interface InspectStone {
  field: StoneField;
  seed: number;
  grams: number;
  skinSigns: SkinSignsArt;
  label: string;
}

export const TECHNIQUE_META: Record<
  AppraisalTechnique,
  { name: string; icon: typeof Eye; hint: string }
> = {
  skin: { name: "看皮壳", icon: Eye, hint: "放大标记特征" },
  torch: { name: "打灯", icon: Flashlight, hint: "亲手拖灯看" },
  window: { name: "开窗", icon: ScanSearch, hint: "放大选位置" },
  comprehensive: { name: "综合判断", icon: GraduationCap, hint: "自己先判档次" },
};

interface WindowVisual {
  stops: string[];
  clarity: number;
  greenRatio: number;
  whiteRatio: number;
  cottonRatio: number;
  crack: boolean;
}

function asTorchField(visual: unknown): TorchField | null {
  if (!visual || typeof visual !== "object") return null;
  const v = visual as Partial<TorchField>;
  if (
    typeof v.size !== "number" ||
    !Array.isArray(v.cells) ||
    !Array.isArray(v.cotton) ||
    !Array.isArray(v.lines)
  ) {
    return null;
  }
  return visual as TorchField;
}
function asWindowVisual(visual: unknown): WindowVisual | null {
  if (!visual || typeof visual !== "object") return null;
  const v = visual as { stops?: unknown };
  if (!Array.isArray(v.stops)) return null;
  return visual as WindowVisual;
}

export function techniqueName(technique: string): string {
  return TECHNIQUE_META[technique as AppraisalTechnique]?.name ?? technique;
}

/** Shared appraisal state for one stone: busy flag + latest teaching
 *  result shown under the panel after the player submits a judgment. */
export function useAppraisal(targetKey: string) {
  const [busy, setBusy] = useState<AppraisalTechnique | null>(null);
  const [last, setLast] = useState<{
    record: AppraisalRecord;
    xpGained: number;
    leveledUp: boolean;
    unlockedSkills: string[];
  } | null>(null);
  useEffect(() => {
    setBusy(null);
    setLast(null);
  }, [targetKey]);
  return { busy, setBusy, last, setLast };
}
export type AppraisalState = ReturnType<typeof useAppraisal>;

/* ------------------------------------------------------------------ */
/* Analysis — only ever rendered after the player made their own call  */
/* ------------------------------------------------------------------ */

function AnalysisCard({
  record,
  xpGained,
  leveledUp,
  unlockedSkills,
  progress,
  fmt,
  dark,
  onClose,
}: {
  record: AppraisalRecord;
  xpGained: number;
  leveledUp: boolean;
  unlockedSkills: string[];
  progress: AppraisalProgress;
  fmt: (n: number) => string;
  dark: boolean;
  onClose?: () => void;
}) {
  const dimCls = dark ? "text-emerald-50/70" : "text-[var(--dim)]";
  const score = record.prediction.playerScore;
  return (
    <div
      className={`rise-in rounded-2xl p-3 ring-1 ${
        dark
          ? "bg-black/25 ring-white/10 text-[var(--stage-text)]"
          : "bg-[var(--surface-2)] ring-[var(--border)]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-display font-semibold">
          {techniqueName(record.technique)}解析 · 把握 {record.confidence}%
          {score !== undefined && (
            <span className="ml-2 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-amber-950">
              你的观察 {score} 分
            </span>
          )}
          {xpGained > 0 && (
            <span className="ml-2 rounded-full bg-[var(--accent)] px-2 py-0.5 text-xs font-bold text-[var(--on-accent)]">
              鉴石经验 +{xpGained}
            </span>
          )}
        </p>
        {onClose && (
          <button
            type="button"
            aria-label="收起鉴定解析"
            onClick={onClose}
            className="shrink-0 rounded-full p-1 opacity-70"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      {leveledUp && (
        <p className="mt-1.5 rounded-xl bg-amber-400/25 px-3 py-2 text-sm font-semibold">
          升级啦！现在是 Lv{progress.level} {progress.title}
          {unlockedSkills.length > 0 &&
            `，解锁了「${unlockedSkills.join("、")}」`}
          。点顶部「鉴石」徽标看成长进度。
        </p>
      )}
      <p className="mt-2 text-sm font-semibold">复盘：你看到了什么</p>
      <ul className="mt-1 space-y-1 text-sm leading-relaxed">
        {record.observed.map((line, i) => (
          <li key={i} className="flex gap-1.5">
            <span aria-hidden className="text-[var(--gold)]">
              ·
            </span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2.5 text-sm font-semibold">行家判断</p>
      <p className="mt-1 text-sm leading-relaxed">{record.judgment}</p>
      {record.prediction.grade && (
        <p className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
          {[
            record.prediction.grade,
            record.prediction.colorTendency,
            record.prediction.textureBand,
            record.prediction.flawRisk
              ? `风险${record.prediction.flawRisk}`
              : undefined,
          ]
            .filter(Boolean)
            .map((tag) => (
              <span
                key={tag}
                className={`rounded-full px-2 py-0.5 ring-1 ${
                  dark
                    ? "bg-white/10 ring-white/15"
                    : "bg-[var(--surface)] ring-[var(--border)]"
                }`}
              >
                {tag}
              </span>
            ))}
          {record.prediction.suggestedMaxPrice !== undefined && (
            <span className="rounded-full bg-amber-400/30 px-2 py-0.5 font-semibold">
              出价上限 {fmt(record.prediction.suggestedMaxPrice)} 金币
            </span>
          )}
        </p>
      )}
      {(record.bidBefore !== null || record.priceBefore !== null) && (
        <p className="mt-1.5 text-sm font-medium">
          {record.bidBefore !== null &&
            `买家出价 ${fmt(record.bidBefore)} → ${fmt(record.bidAfter ?? record.bidBefore)} 金币`}
          {record.priceBefore !== null &&
            `摊主要价 ${fmt(record.priceBefore)} → ${fmt(record.priceAfter ?? record.priceBefore)} 金币`}
        </p>
      )}
      <p className="mt-2.5 text-sm font-semibold">行家会怎么判断</p>
      <p className="mt-1 text-sm leading-relaxed">{record.expertWay}</p>
      <p className="mt-2.5 text-sm font-semibold">下次注意</p>
      <p className="mt-1 text-sm leading-relaxed">{record.nextTip}</p>
      <p className={`mt-2 text-xs ${dimCls}`}>
        线索不是答案：把握再高也可能误判。磨透后打开学习卡，会复盘这次判断对不对、为什么。
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Panel: four technique buttons that open the inspection bench        */
/* ------------------------------------------------------------------ */

export function AppraisalPanel({
  progress,
  records,
  state,
  stone,
  handlers,
  windowCount,
  windowDisabledReason,
  onGoGrowth,
  fmt,
  dark = false,
}: {
  progress: AppraisalProgress;
  records: AppraisalRecord[];
  state: AppraisalState;
  stone: InspectStone;
  handlers: AppraisalHandlers;
  windowCount: number;
  windowDisabledReason?: string;
  onGoGrowth: () => void;
  fmt: (n: number) => string;
  dark?: boolean;
}) {
  const [open, setOpen] = useState<AppraisalTechnique | null>(null);
  const skillOf = (key: AppraisalTechnique) =>
    progress.skills.find((s) => s.key === key);
  const latestByTechnique = useMemo(() => {
    const map = new Map<string, AppraisalRecord>();
    for (const r of records) map.set(r.technique, r);
    return map;
  }, [records]);

  const press = (technique: AppraisalTechnique) => {
    // Even a locked / unavailable technique opens the bench: inside, its
    // tab explains the condition and the other tabs stay one tap away.
    setOpen(technique);
  };

  const panelCls = dark
    ? "bg-white/10 ring-white/15 text-[var(--stage-text)]"
    : "bg-[var(--surface)] ring-[var(--border)]";
  const dimCls = dark ? "text-emerald-50/70" : "text-[var(--dim)]";

  return (
    <div className={`rounded-3xl p-3.5 ring-1 ${panelCls}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 font-display text-base font-semibold">
          <Sparkles className="h-4.5 w-4.5 text-[var(--gold)]" aria-hidden />
          鉴石台
          <span className={`text-xs font-normal ${dimCls}`}>
            Lv{progress.level} {progress.title}
          </span>
        </p>
        <button
          type="button"
          onClick={onGoGrowth}
          className={`text-xs font-medium underline-offset-2 hover:underline ${dimCls}`}
        >
          成长进度
        </button>
      </div>
      <p className={`mt-1 text-xs ${dimCls}`}>
        点开自己放大看、标记、判断，提交后才出解析。鉴定台里可直接切换四项，不用退出重进。
      </p>
      <div className="mt-2.5 grid grid-cols-4 gap-1.5">
        {(Object.keys(TECHNIQUE_META) as AppraisalTechnique[]).map((key) => {
          const meta = TECHNIQUE_META[key];
          const skill = skillOf(key);
          const unlocked = skill?.unlocked ?? false;
          const done = latestByTechnique.has(key);
          const Icon = meta.icon;
          return (
            <button
              key={key}
              type="button"
              aria-label={
                key === "window" && windowDisabledReason
                  ? `${meta.name}：这里不能开窗，点开看原因，可切换其他鉴石功能`
                  : unlocked
                    ? `${meta.name}：${meta.hint}${done ? "，已经鉴定过，可以复看" : ""}`
                    : `${meta.name}未解锁，需要鉴石等级 ${skill?.requiredLevel ?? ""}，点开看解锁条件，可切换其他鉴石功能`
              }
              disabled={state.busy !== null}
              onClick={() => press(key)}
              className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-2 text-center ring-1 transition active:scale-95 disabled:opacity-60 ${
                dark
                  ? "bg-white/10 ring-white/15"
                  : "bg-[var(--surface-2)] ring-[var(--border)]"
              } ${unlocked ? "" : "opacity-55"}`}
            >
              {unlocked ? (
                <Icon className="h-5 w-5" aria-hidden />
              ) : (
                <Lock className="h-5 w-5" aria-hidden />
              )}
              <span className="text-[13px] font-semibold leading-tight">
                {meta.name}
              </span>
              <span className="text-[10px] leading-tight opacity-75">
                {key === "window" && windowDisabledReason
                  ? "这里不可开窗"
                  : unlocked
                    ? key === "window"
                      ? `已开 ${windowCount}/${progress.maxWindows} 窗`
                      : done
                        ? "已鉴定·复看"
                        : meta.hint
                    : `Lv${skill?.requiredLevel ?? "?"} 解锁`}
              </span>
            </button>
          );
        })}
      </div>
      {state.last && (
        <div className="mt-3">
          <AnalysisCard
            record={state.last.record}
            xpGained={state.last.xpGained}
            leveledUp={state.last.leveledUp}
            unlockedSkills={state.last.unlockedSkills}
            progress={progress}
            fmt={fmt}
            dark={dark}
            onClose={() => state.setLast(null)}
          />
        </div>
      )}
      {open && (
        <Inspector
          initialTechnique={open}
          windowDisabledReason={windowDisabledReason}
          stone={stone}
          records={records}
          progress={progress}
          handlers={handlers}
          windowCount={windowCount}
          fmt={fmt}
          onClose={() => setOpen(null)}
          onDone={(result) => state.setLast(result)}
          setBusy={state.setBusy}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Inspector: zoom / pan / pinch bench where the player does the work  */
/* ------------------------------------------------------------------ */

type Tool = "move" | "mark" | "torch" | "aim" | "rotate";
type Phase = "inspect" | "judge-window" | "analysis";

interface Mark {
  kind: string;
  x: number;
  y: number;
}

const TECHNIQUE_ORDER: AppraisalTechnique[] = [
  "skin",
  "torch",
  "window",
  "comprehensive",
];

/** Everything one technique tab is holding, so switching tabs inside the
 *  bench never loses marks, draft judgments, or a finished analysis. */
interface TechniqueSession {
  phase: Phase;
  record: AppraisalRecord | null;
  xpInfo: { xpGained: number; leveledUp: boolean; unlockedSkills: string[] };
  marks: Mark[];
  answers: Record<string, string>;
  candidate: { x: number; y: number };
  strongLight: boolean;
  markKind: SkinMarkKind;
  view: { s: number; tx: number; ty: number };
  scaleLabel: number;
}

const MARK_KINDS = Object.keys(SKIN_MARK_LABELS) as SkinMarkKind[];
const MARK_HINTS: Record<SkinMarkKind, string> = {
  mangDai: "皮上隆起、蜿蜒的一条带，常带绿意",
  songHua: "橄榄绿小点成簇，像松花撒在皮上",
  xian: "黑褐色粗糙斑块，看边上泛不泛绿",
  piLie: "皮上细裂纹，看走向和张不张口",
  sand: "沙粒细而紧、或脱沙露肉的光滑区",
  mist: "皮薄处透出的雾色：白雾/红雾/黄雾/黑雾",
};
const COLOR_OPTIONS = ["偏绿", "偏晴水蓝", "偏紫", "偏红黄", "偏白", "偏暗墨", "多彩", "说不准"];
const TEXTURE_OPTIONS = ["干豆底", "糯化底", "冰感底", "玻璃感底", "说不准"];
const RISK_OPTIONS = ["低", "中", "高", "说不准"];
const GLOW_OPTIONS = ["几乎透不进", "只透一小圈", "能扩开一圈", "扩得很开", "说不准"];
const SHADOW_OPTIONS = ["没看到暗影", "有棉雾团", "有暗线像裂", "有黑团", "说不准"];
const GRADE_OPTIONS = ["差料", "普通料", "中上料", "好料", "高货", "说不准"];

function ChoiceGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset className="mt-3">
      <legend className="text-sm font-semibold text-[var(--stage-text)]">
        {label}
      </legend>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={`rounded-full px-3 py-1.5 text-sm ring-1 transition active:scale-95 ${
              value === option
                ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
                : "bg-white/10 text-[var(--stage-text)] ring-white/15"
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function WindowPatch({ record }: { record: AppraisalRecord }) {
  const visual = asWindowVisual(record.visual);
  if (record.windowX === null || record.windowY === null || !visual) return null;
  const d = (record.windowRadius ?? 9) * 2;
  // deterministic玉肉纹理 inside the window: colour pooling, cotton
  // wisps and crystal grain scaled by clarity
  let seed = record.id * 2654435761;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pools = Array.from({ length: 7 }, () => ({
    cx: 18 + rand() * 64,
    cy: 18 + rand() * 64,
    r: 9 + rand() * 20,
    o: 0.12 + rand() * 0.3,
    deep: rand() > 0.45,
  }));
  const grains = Array.from({ length: 46 }, () => ({
    cx: 8 + rand() * 84,
    cy: 8 + rand() * 84,
    r: 0.7 + rand() * 1.8,
    o: (0.08 + rand() * 0.22) * (1.15 - visual.clarity),
  }));
  return (
    <div
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 overflow-hidden ring-2 ring-amber-200/90"
      style={{
        left: `${record.windowX}%`,
        top: `${record.windowY}%`,
        width: `${d}%`,
        height: `${d}%`,
        background: `radial-gradient(circle at 38% 34%, ${visual.stops[0] ?? "#cfe8d8"}, ${visual.stops[1] ?? "#7fb894"} 55%, ${visual.stops[2] ?? "#3d7a58"})`,
        borderRadius: "47% 53% 51% 49% / 52% 47% 53% 48%",
        boxShadow:
          "inset 0 0 16px rgba(4,20,12,.62), inset 0 2px 5px rgba(4,20,12,.55), inset 0 -3px 7px rgba(4,20,12,.4), 0 0 0 2px rgba(46,36,22,.55), 0 1px 8px rgba(0,0,0,.45)",
      }}
      aria-hidden
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <filter id={`win-soft-${record.id}`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
        <g filter={`url(#win-soft-${record.id})`}>
          {pools.map((pool, i) => (
            <ellipse
              key={i}
              cx={pool.cx}
              cy={pool.cy}
              rx={pool.r}
              ry={pool.r * 0.72}
              fill={pool.deep ? (visual.stops[2] ?? "#3d7a58") : (visual.stops[0] ?? "#cfe8d8")}
              opacity={pool.o}
            />
          ))}
          {visual.whiteRatio > 0.25 && (
            <ellipse cx={68} cy={30} rx={26} ry={17} fill="#f4f7ec" opacity={visual.whiteRatio * 0.55} />
          )}
        </g>
        {grains.map((g, i) => (
          <circle key={`g${i}`} cx={g.cx} cy={g.cy} r={g.r}
            fill={visual.stops[0] ?? "#cfe8d8"} opacity={g.o} />
        ))}
        {/* colour rooting into the window from one side, and the
            wet sheen of freshly ground flesh — tinted, never white */}
        <ellipse cx={30} cy={72} rx={30} ry={18}
          fill={visual.stops[2] ?? "#3d7a58"} opacity={0.28} />
        <polygon points="24,100 58,0 78,0 44,100"
          fill={visual.stops[0] ?? "#cfe8d8"} opacity={0.1 + visual.clarity * 0.12} />
      </svg>
      {visual.cottonRatio > 0.18 && (
        <span
          className="absolute inset-[18%] rounded-full bg-[#f2f0e2]/35 blur-[3px]"
          aria-hidden
        />
      )}
      {visual.crack && (
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
          <path
            d="M16 20 L44 48 L38 66 L74 86"
            stroke="rgba(238,234,216,.5)"
            strokeWidth="6"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M16 20 L44 48 L38 66 L74 86"
            stroke="rgba(16,20,14,.85)"
            strokeWidth="2.4"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
}

function Inspector({
  initialTechnique,
  windowDisabledReason,
  stone,
  records,
  progress,
  handlers,
  windowCount,
  fmt,
  onClose,
  onDone,
  setBusy,
}: {
  initialTechnique: AppraisalTechnique;
  windowDisabledReason?: string;
  stone: InspectStone;
  records: AppraisalRecord[];
  progress: AppraisalProgress;
  handlers: AppraisalHandlers;
  windowCount: number;
  fmt: (n: number) => string;
  onClose: () => void;
  onDone: (result: {
    record: AppraisalRecord;
    xpGained: number;
    leveledUp: boolean;
    unlockedSkills: string[];
  }) => void;
  setBusy: (t: AppraisalTechnique | null) => void;
}) {
  const [technique, setTechnique] =
    useState<AppraisalTechnique>(initialTechnique);

  /** Fresh session for a tab never visited in this bench visit, derived
   *  from any record already on file for this stone. */
  const deriveSession = (target: AppraisalTechnique): TechniqueSession => {
    const existing = [...records]
      .reverse()
      .find((r) => r.technique === target);
    const unjudgedWindow =
      target === "window" &&
      existing &&
      existing.prediction.playerGrade === undefined
        ? existing
        : null;
    const alreadyDone =
      target !== "window"
        ? Boolean(existing)
        : Boolean(
            existing && !unjudgedWindow && windowCount >= progress.maxWindows,
          );
    return {
      phase: unjudgedWindow
        ? "judge-window"
        : alreadyDone
          ? "analysis"
          : "inspect",
      record: unjudgedWindow ?? (alreadyDone ? (existing ?? null) : null),
      xpInfo: { xpGained: 0, leveledUp: false, unlockedSkills: [] },
      marks: [],
      answers: {},
      candidate: { x: 50, y: 42 },
      strongLight: false,
      markKind: "songHua",
      view: { s: 1, tx: 0, ty: 0 },
      scaleLabel: 1,
    };
  };

  const [initialSession] = useState<TechniqueSession>(() =>
    deriveSession(initialTechnique),
  );
  const sessionsRef = useRef(new Map<AppraisalTechnique, TechniqueSession>());
  const [phase, setPhase] = useState<Phase>(initialSession.phase);
  const [record, setRecord] = useState<AppraisalRecord | null>(
    initialSession.record,
  );
  const [xpInfo, setXpInfo] = useState(initialSession.xpInfo);
  const [tool, setTool] = useState<Tool>(
    initialSession.phase !== "inspect"
      ? "move"
      : initialTechnique === "torch"
        ? "torch"
        : initialTechnique === "window"
          ? "aim"
          : "mark",
  );
  const [markKind, setMarkKind] = useState<SkinMarkKind>(
    initialSession.markKind,
  );
  const [marks, setMarks] = useState<Mark[]>(initialSession.marks);
  const [answers, setAnswers] = useState<Record<string, string>>(
    initialSession.answers,
  );
  const [candidate, setCandidate] = useState(initialSession.candidate);
  const [torchField, setTorchField] = useState<TorchField | null>(() =>
    initialTechnique === "torch"
      ? asTorchField(initialSession.record?.visual)
      : null,
  );
  const [torchLoading, setTorchLoading] = useState(false);
  const [strongLight, setStrongLight] = useState(initialSession.strongLight);
  /* the same stone, turned over and wetted — kept across technique
     tabs, because it is one stone in the player's hand */
  const [face, setFace] = useState<StoneFace>(0);
  const [wet, setWet] = useState(false);
  const flipRef = useRef<HTMLDivElement>(null);
  const rotateDragRef = useRef<{ startX: number; dx: number } | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [scaleLabel, setScaleLabel] = useState(1);
  const scrollRef = useRef<HTMLDivElement>(null);

  const skill = progress.skills.find((sk) => sk.key === technique);
  const unlocked = skill?.unlocked ?? false;
  const blockedReason =
    technique === "window" && windowDisabledReason
      ? windowDisabledReason
      : !unlocked
        ? `「${skill?.name ?? TECHNIQUE_META[technique].name}」要鉴石 Lv${skill?.requiredLevel ?? "?"} 才解锁，你现在 Lv${progress.level}（${progress.title}）。擦石、收图鉴、看学习卡和做其他鉴定都能涨经验；没解锁不挡其他功能，点上面的标签就能换一项。`
        : null;
  const blocked = blockedReason !== null;

  /* ---- zoom / pan (direct DOM writes, no re-render per move) ---- */
  const stageRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef({ s: 1, tx: 0, ty: 0 });
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    startTx: number;
    startTy: number;
    moved: number;
    pinchDist: number;
    pinchMid: { x: number; y: number };
    lastTapAt: number;
  }>({
    startX: 0,
    startY: 0,
    startTx: 0,
    startTy: 0,
    moved: 0,
    pinchDist: 0,
    pinchMid: { x: 0, y: 0 },
    lastTapAt: 0,
  });

  const applyView = useCallback(() => {
    const inner = innerRef.current;
    const stage = stageRef.current;
    if (!inner || !stage) return;
    const rect = stage.getBoundingClientRect();
    const view = viewRef.current;
    view.s = Math.max(1, Math.min(4, view.s));
    const minTx = rect.width - rect.width * view.s;
    const minTy = rect.height - rect.height * view.s;
    view.tx = Math.max(minTx, Math.min(0, view.tx));
    view.ty = Math.max(minTy, Math.min(0, view.ty));
    inner.style.transform = `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`;
  }, []);

  const zoomAt = useCallback(
    (clientX: number, clientY: number, factor: number) => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const view = viewRef.current;
      const next = Math.max(1, Math.min(4, view.s * factor));
      const ratio = next / view.s;
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      view.tx = px - (px - view.tx) * ratio;
      view.ty = py - (py - view.ty) * ratio;
      view.s = next;
      applyView();
      setScaleLabel(Math.round(next * 10) / 10);
    },
    [applyView],
  );

  const zoomButton = (factor: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
  };
  const resetView = () => {
    viewRef.current = { s: 1, tx: 0, ty: 0 };
    applyView();
    setScaleLabel(1);
  };

  const toStone = useCallback((clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return { x: 50, y: 50 };
    const rect = stage.getBoundingClientRect();
    const view = viewRef.current;
    const x = (((clientX - rect.left - view.tx) / view.s) / rect.width) * 100;
    const y = (((clientY - rect.top - view.ty) / view.s) / rect.height) * 100;
    return {
      x: Math.max(2, Math.min(98, x)),
      y: Math.max(2, Math.min(98, y)),
    };
  }, []);

  /** Pointer position in front-face stone space, whatever face is
   *  showing — marks, window aim and torch sampling all live there. */
  const toStoneFront = useCallback(
    (clientX: number, clientY: number) => {
      const p = toStone(clientX, clientY);
      const f = stoneFaceInverse(face, p.x, p.y);
      return {
        x: Math.max(2, Math.min(98, f.x)),
        y: Math.max(2, Math.min(98, f.y)),
      };
    },
    [toStone, face],
  );

  /* ---- switching technique tabs without leaving the bench ---- */
  const switchTechnique = (target: AppraisalTechnique) => {
    if (target === technique || submitting) return;
    // park everything the current tab is holding
    sessionsRef.current.set(technique, {
      phase,
      record,
      xpInfo,
      marks,
      answers,
      candidate,
      strongLight,
      markKind,
      view: { ...viewRef.current },
      scaleLabel,
    });
    const session = sessionsRef.current.get(target) ?? deriveSession(target);
    setTechnique(target);
    setPhase(session.phase);
    setRecord(session.record);
    setXpInfo(session.xpInfo);
    setMarks(session.marks);
    setAnswers(session.answers);
    setCandidate(session.candidate);
    setStrongLight(session.strongLight);
    setMarkKind(session.markKind);
    setError("");
    setTool(
      session.phase !== "inspect"
        ? "move"
        : target === "torch"
          ? "torch"
          : target === "window"
            ? "aim"
            : "mark",
    );
    viewRef.current = { ...session.view };
    setScaleLabel(session.scaleLabel);
    requestAnimationFrame(() => {
      applyView();
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    });
    if (target === "torch") {
      setTorchField((prev) => prev ?? asTorchField(session.record?.visual));
    }
  };

  const techniqueIndex = TECHNIQUE_ORDER.indexOf(technique);
  const prevTechnique =
    techniqueIndex > 0 ? TECHNIQUE_ORDER[techniqueIndex - 1] : undefined;
  const nextTechnique =
    techniqueIndex < TECHNIQUE_ORDER.length - 1
      ? TECHNIQUE_ORDER[techniqueIndex + 1]
      : undefined;
  const nextSuffix = (target: AppraisalTechnique) => {
    if (target === "window" && windowDisabledReason) return "（这里不可开窗）";
    const sk = progress.skills.find((x) => x.key === target);
    return sk && !sk.unlocked ? `（Lv${sk.requiredLevel} 解锁）` : "";
  };

  /* ---- torch light (direct DOM writes at finger speed) ---- */
  const glowRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<HTMLDivElement>(null);
  const shadowLayerRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef({ x: 50, y: 46 });

  const sampleTorch = useCallback(
    (x: number, y: number) => {
      if (!torchField) return null;
      const size = torchField.size;
      const fx = Math.max(0, Math.min(size - 1.001, (x / 100) * (size - 1)));
      const fy = Math.max(0, Math.min(size - 1.001, (y / 100) * (size - 1)));
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = fx - x0;
      const ty = fy - y0;
      const at = (cx: number, cy: number) =>
        torchField.cells[
          Math.min(size - 1, cy) * size + Math.min(size - 1, cx)
        ]!;
      const mix = (a: number, b: number, c: number, d: number) =>
        a * (1 - tx) * (1 - ty) +
        b * tx * (1 - ty) +
        c * (1 - tx) * ty +
        d * tx * ty;
      const c00 = at(x0, y0);
      const c10 = at(x0 + 1, y0);
      const c01 = at(x0, y0 + 1);
      const c11 = at(x0 + 1, y0 + 1);
      return {
        glow: mix(c00.glow, c10.glow, c01.glow, c11.glow),
        radius: mix(c00.radius, c10.radius, c01.radius, c11.radius),
        shadow: mix(c00.shadow, c10.shadow, c01.shadow, c11.shadow),
        color: c00.color,
      };
    },
    [torchField],
  );

  const moveLight = useCallback(
    (x: number, y: number) => {
      lightRef.current = { x, y };
      const cell = sampleTorch(x, y);
      const glow = glowRef.current;
      const core = coreRef.current;
      const layer = shadowLayerRef.current;
      const boost = (strongLight ? 1.35 : 1) * (wet ? 1.12 : 1);
      const disp = stoneFacePoint(face, x, y);
      if (glow && cell) {
        const d = cell.radius * 3.1 * boost;
        glow.style.left = `${disp.x}%`;
        glow.style.top = `${disp.y}%`;
        glow.style.width = `${d}%`;
        glow.style.height = `${d}%`;
        glow.style.opacity = `${Math.min(1, (0.22 + cell.glow * 0.78) * (strongLight ? 1.12 : 1) * (wet ? 1.1 : 1))}`;
        glow.style.background = `radial-gradient(circle, ${cell.color} 0%, ${cell.color}66 34%, ${cell.color}22 58%, transparent 72%)`;
        glow.style.filter =
          cell.shadow > 0.45 ? "saturate(.55) brightness(.78)" : "";
      }
      if (core) {
        core.style.left = `${disp.x}%`;
        core.style.top = `${disp.y}%`;
        core.style.opacity = cell ? `${0.4 + cell.glow * 0.6}` : "0.7";
      }
      if (layer && cell) {
        const r = cell.radius * 1.55 * boost;
        const mask = `radial-gradient(circle at ${disp.x}% ${disp.y}%, black 0%, black ${r * 0.62}%, transparent ${r}%)`;
        layer.style.maskImage = mask;
        layer.style.webkitMaskImage = mask;
        // cotton and crack shadows fall away from the light
        layer.style.transform = `${stoneFaceCss(face)} translate(${((50 - x) * 0.035).toFixed(2)}%, ${((50 - y) * 0.035).toFixed(2)}%)`;
      }
    },
    [sampleTorch, strongLight, face, wet],
  );

  useEffect(() => {
    if (technique === "torch" && !blocked)
      moveLight(lightRef.current.x, lightRef.current.y);
  }, [technique, torchField, moveLight, blocked]);

  useEffect(() => {
    if (technique !== "torch" || torchField || blocked) return;
    let cancelled = false;
    setTorchLoading(true);
    handlers
      .prepareTorch()
      .then((field) => {
        if (!cancelled) setTorchField(field);
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "手电没准备好，再试一次");
      })
      .finally(() => {
        if (!cancelled) setTorchLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // handlers identity changes per render in some hosts; fetch once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [technique, blocked]);

  /* ---- pointer gestures ---- */
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gestureRef.current;
    g.startX = e.clientX;
    g.startY = e.clientY;
    g.startTx = viewRef.current.tx;
    g.startTy = viewRef.current.ty;
    g.moved = 0;
    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      g.pinchDist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      g.pinchMid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
    }
    if (tool === "rotate") {
      rotateDragRef.current = { startX: e.clientX, dx: 0 };
      const flip = flipRef.current;
      if (flip) flip.style.transition = "none";
      return;
    }
    const pos = toStoneFront(e.clientX, e.clientY);
    if (!blocked && tool === "torch" && technique === "torch")
      moveLight(pos.x, pos.y);
    if (!blocked && tool === "aim" && technique === "window" && phase === "inspect") {
      setCandidate({
        x: Math.max(10, Math.min(90, pos.x)),
        y: Math.max(10, Math.min(90, pos.y)),
      });
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current;
    if (!pointers.has(e.pointerId)) {
      // desktop hover drives the torch without pressing
      if (!blocked && tool === "torch" && technique === "torch" && e.pointerType === "mouse") {
        const pos = toStoneFront(e.clientX, e.clientY);
        moveLight(pos.x, pos.y);
      }
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gestureRef.current;
    g.moved = Math.max(
      g.moved,
      Math.hypot(e.clientX - g.startX, e.clientY - g.startY),
    );
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
      if (g.pinchDist > 0) {
        zoomAt(mid.x, mid.y, dist / g.pinchDist);
        viewRef.current.tx += mid.x - g.pinchMid.x;
        viewRef.current.ty += mid.y - g.pinchMid.y;
        applyView();
      }
      g.pinchDist = dist;
      g.pinchMid = mid;
      return;
    }
    if (tool === "rotate" && rotateDragRef.current) {
      const dx = e.clientX - rotateDragRef.current.startX;
      rotateDragRef.current.dx = dx;
      const flip = flipRef.current;
      if (flip) {
        const turn = Math.max(-58, Math.min(58, dx * 0.45));
        flip.style.transform = `perspective(720px) rotateY(${turn}deg) scaleX(${1 - Math.min(0.22, Math.abs(dx) / 900)})`;
      }
      return;
    }
    if (!blocked && tool === "torch" && technique === "torch") {
      const pos = toStoneFront(e.clientX, e.clientY);
      moveLight(pos.x, pos.y);
      return;
    }
    if (!blocked && tool === "aim" && technique === "window" && phase === "inspect") {
      const pos = toStoneFront(e.clientX, e.clientY);
      setCandidate({
        x: Math.max(10, Math.min(90, pos.x)),
        y: Math.max(10, Math.min(90, pos.y)),
      });
      return;
    }
    // move / mark: drag pans the zoomed stone
    if (viewRef.current.s > 1) {
      viewRef.current.tx = g.startTx + (e.clientX - g.startX);
      viewRef.current.ty = g.startTy + (e.clientY - g.startY);
      applyView();
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const wasSingle = pointersRef.current.size === 1;
    pointersRef.current.delete(e.pointerId);
    const g = gestureRef.current;
    if (tool === "rotate" && rotateDragRef.current) {
      const dx = rotateDragRef.current.dx;
      rotateDragRef.current = null;
      const flip = flipRef.current;
      if (flip) {
        flip.style.transition = "transform .28s cubic-bezier(.2,.9,.3,1)";
        flip.style.transform = "perspective(720px) rotateY(0deg)";
      }
      if (Math.abs(dx) > 52) {
        setFace((f) =>
          dx < 0
            ? (((f + 1) % 4) as StoneFace)
            : (((f + 3) % 4) as StoneFace),
        );
        setError("");
      }
      return;
    }
    if (!wasSingle || g.moved > 9) return;
    const now = Date.now();
    const pos = toStoneFront(e.clientX, e.clientY);
    if (tool === "move" && now - g.lastTapAt < 340) {
      zoomAt(e.clientX, e.clientY, viewRef.current.s > 1.4 ? 0.45 : 2.2);
      g.lastTapAt = 0;
      return;
    }
    g.lastTapAt = now;
    if (!blocked && tool === "mark" && phase === "inspect" && technique !== "torch") {
      if (face !== 0) {
        setError("这一面先看莽带和裂的走向，落标记请回正面——评分按正面特征算，别白标。");
        return;
      }
      if (marks.length >= 12) {
        setError("标得够多了，删掉几个不确定的再标。");
        return;
      }
      setError("");
      setMarks((m) => [...m, { kind: markKind, x: pos.x, y: pos.y }]);
    }
  };

  /* ---- submit flows ---- */
  const finish = (
    rec: AppraisalRecord,
    xpGained: number,
    leveledUp: boolean,
    unlockedSkills: string[],
  ) => {
    setRecord(rec);
    setXpInfo({ xpGained, leveledUp, unlockedSkills });
    setPhase("analysis");
    onDone({ record: rec, xpGained, leveledUp, unlockedSkills });
  };

  const submitJudgment = async () => {
    if (blocked) return;
    setError("");
    if (technique === "skin") {
      if (marks.length === 0) {
        setError("先在石头上标出你看到的特征（选好特征，点石头落标记），再提交判断。");
        return;
      }
      if (!answers.color || !answers.texture || !answers.risk) {
        setError("颜色、种水、风险三样都选一下，拿不准就选「说不准」。");
        return;
      }
    }
    if (technique === "torch" && (!answers.glow || !answers.texture || !answers.shadow)) {
      setError("透光、种水、棉裂三样都选一下，拿不准就选「说不准」。");
      return;
    }
    if (technique === "comprehensive" && (!answers.grade || !answers.risk)) {
      setError("先给整块定个档次和风险，拿不准就选「说不准」。");
      return;
    }
    setSubmitting(true);
    setBusy(technique);
    try {
      const result = await handlers.appraise(technique, undefined, {
        marks,
        color: answers.color,
        texture: answers.texture,
        risk: answers.risk,
        glow: answers.glow,
        shadow: answers.shadow,
        grade: answers.grade,
      });
      finish(result.record, result.xpGained, result.leveledUp, result.unlockedSkills);
    } catch (e) {
      setError(e instanceof Error ? e.message : "鉴定没成，再试一次");
    } finally {
      setSubmitting(false);
      setBusy(null);
    }
  };

  const openWindow = async () => {
    if (blocked) return;
    setError("");
    setSubmitting(true);
    setBusy("window");
    try {
      const result = await handlers.appraise("window", candidate);
      setRecord(result.record);
      setXpInfo({
        xpGained: result.xpGained,
        leveledUp: result.leveledUp,
        unlockedSkills: result.unlockedSkills,
      });
      setPhase("judge-window");
      resetView();
      // zoom into the fresh window so the player studies the corner
      requestAnimationFrame(() => {
        const stage = stageRef.current;
        if (!stage) return;
        const rect = stage.getBoundingClientRect();
        zoomAt(
          rect.left + (candidate.x / 100) * rect.width,
          rect.top + (candidate.y / 100) * rect.height,
          2.4,
        );
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "开窗没成，换个位置试试");
    } finally {
      setSubmitting(false);
      setBusy(null);
    }
  };

  const submitWindowJudgment = async () => {
    if (!record || blocked) return;
    if (!answers.grade || !answers.risk) {
      setError("先判断整块的档次和风险，拿不准就选「说不准」。");
      return;
    }
    setError("");
    setSubmitting(true);
    setBusy("window");
    try {
      const result = await handlers.judgeWindow(record.id, {
        grade: answers.grade,
        risk: answers.risk,
      });
      finish(
        result.record,
        xpInfo.xpGained + result.xpGained,
        xpInfo.leveledUp || result.leveledUp,
        [...xpInfo.unlockedSkills, ...result.unlockedSkills],
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "判断没提交上，再试一次");
    } finally {
      setSubmitting(false);
      setBusy(null);
    }
  };

  const meta = TECHNIQUE_META[technique];
  const windowRecords = records.filter((r) => r.technique === "window");
  const canOpenAnotherWindow =
    !blocked &&
    technique === "window" &&
    phase === "analysis" &&
    windowCount < progress.maxWindows;

  const stageHint = blocked
    ? "这一项暂时用不了，点标签换其他功能"
    : phase === "analysis"
      ? "解析在下面，石头还能放大复看"
      : technique === "skin"
        ? "双指捏合或点 + 放大，拖动平移；选好特征，点石头落标记"
        : technique === "torch"
          ? "按住拖动手电扫遍整块：看光晕扩散、颜色晕染和暗影形状"
          : technique === "window" && phase === "inspect"
            ? "放大拖动选开窗位置，圆圈就是要开的那一小窗"
            : technique === "window"
              ? "窗口开好了，放大仔细看这一角，再判断整块"
              : "放大看皮，结合之前的线索，自己先定档次";

  // Portal to body: hosts sit inside overflow-hidden / animated cards,
  // and the bench must always cover the full screen and stay tappable.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${meta.name}鉴定台`}
      className="fixed inset-0 z-50 flex flex-col bg-[#07130d] text-[var(--stage-text)]"
    >
      <header className="flex items-center gap-2 px-4 pb-2 pt-safe">
        <div className="min-w-0 flex-1 pt-2">
          <h2 className="font-display text-lg font-semibold leading-tight">
            鉴石台 · {stone.label}
          </h2>
          <p className="text-[11px] leading-snug text-emerald-50/65">
            {stone.field.skinDesc} · {stone.grams} 克 · {stageHint}
          </p>
        </div>
        <button
          type="button"
          aria-label="关闭鉴定台"
          disabled={submitting}
          onClick={onClose}
          className="mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 active:scale-95"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </header>

      {/* technique tabs: switch without leaving the bench */}
      <nav aria-label="鉴石功能切换" className="px-4 pb-2">
        <div className="mx-auto grid max-w-[520px] grid-cols-4 gap-1.5">
          {TECHNIQUE_ORDER.map((key) => {
            const tabMeta = TECHNIQUE_META[key];
            const tabSkill = progress.skills.find((sk) => sk.key === key);
            const tabLocked = !(tabSkill?.unlocked ?? false);
            const tabDisabled = key === "window" && Boolean(windowDisabledReason);
            const parked = sessionsRef.current.get(key);
            const tabDone =
              records.some((r) => r.technique === key) ||
              parked?.phase === "analysis" ||
              (key === technique && phase === "analysis");
            const tabInProgress =
              !tabDone &&
              (parked
                ? parked.marks.length > 0 ||
                  Object.keys(parked.answers).length > 0 ||
                  parked.phase === "judge-window"
                : key === technique &&
                  (marks.length > 0 ||
                    Object.keys(answers).length > 0 ||
                    phase === "judge-window"));
            const status = tabDisabled
              ? "不可开窗"
              : tabLocked
                ? `Lv${tabSkill?.requiredLevel ?? "?"} 解锁`
                : key === "window" && windowCount > 0
                  ? `已开 ${windowCount}/${progress.maxWindows} 窗`
                  : tabDone
                    ? "已完成"
                    : tabInProgress
                      ? "进行中"
                      : "待鉴定";
            const TabIcon = tabLocked || tabDisabled ? Lock : tabMeta.icon;
            const active = key === technique;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                aria-label={`切换到${tabMeta.name}，${status}${active ? "，当前功能" : ""}`}
                disabled={submitting}
                onClick={() => switchTechnique(key)}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-center ring-1 transition active:scale-95 disabled:opacity-60 ${
                  active
                    ? "bg-amber-400 font-bold text-amber-950 ring-amber-300"
                    : "bg-white/10 text-[var(--stage-text)] ring-white/15"
                } ${tabLocked || tabDisabled ? (active ? "" : "opacity-60") : ""}`}
              >
                <span className="flex items-center gap-1 text-sm font-bold leading-tight">
                  <TabIcon className="h-4 w-4 shrink-0" aria-hidden />
                  {tabMeta.name}
                  {tabDone && !tabLocked && !tabDisabled && (
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  )}
                </span>
                <span className="text-[10px] leading-tight opacity-80">
                  {status}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* stage */}
      <div className="relative px-4">
        <div
          ref={stageRef}
          role="application"
          aria-label={`${meta.name}操作区：${stageHint}`}
          className="relative mx-auto aspect-square touch-none select-none overflow-hidden rounded-[26px] bg-[radial-gradient(ellipse_80%_70%_at_50%_38%,#173a2a,#0a241b_62%,#06150e)] ring-1 ring-white/10"
          style={{ width: "min(100%, 42dvh)" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={(e) => pointersRef.current.delete(e.pointerId)}
          onWheel={(e) => zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 0.89)}
        >
          <div
            ref={innerRef}
            className="absolute inset-0 will-change-transform"
            style={{ transformOrigin: "0 0" }}
          >
           <div ref={flipRef} className="absolute inset-0 will-change-transform">
            <StoneArt
              rich
              field={stone.field}
              seed={stone.seed}
              grams={stone.grams}
              skinSigns={stone.skinSigns}
              face={face}
              wet={wet}
              className="h-full w-full"
            />
            {technique === "window" && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{ transform: stoneFaceCss(face), transformOrigin: "center" }}
                aria-hidden
              >
                {windowRecords.map((r) => (
                  <WindowPatch key={r.id} record={r} />
                ))}
                {phase === "judge-window" &&
                  record &&
                  !windowRecords.some((r) => r.id === record.id) && (
                    <WindowPatch record={record} />
                  )}
              </div>
            )}

            {technique === "torch" && !blocked && (
              <>
                <div className="pointer-events-none absolute inset-0 bg-black/55" aria-hidden />
                {/* shadow structures revealed inside the light */}
                <div
                  ref={shadowLayerRef}
                  className="pointer-events-none absolute inset-0"
                  style={{ transform: stoneFaceCss(face), transformOrigin: "center" }}
                  aria-hidden
                >
                  <svg viewBox="0 0 100 100" className="h-full w-full">
                    <defs>
                      <filter id="torch-soft" x="-40%" y="-40%" width="180%" height="180%">
                        <feGaussianBlur stdDeviation="1.6" />
                      </filter>
                    </defs>
                    <g filter="url(#torch-soft)">
                      {torchField?.washes.map((w, i) => (
                        <ellipse
                          key={`wash${i}`}
                          cx={w.cx}
                          cy={w.cy}
                          rx={w.r}
                          ry={w.r * 0.78}
                          fill={w.color}
                          opacity={w.o * 0.5}
                        />
                      ))}
                      {torchField?.cotton.map((c, i) => (
                        <ellipse
                          key={`cot${i}`}
                          cx={c.cx}
                          cy={c.cy}
                          rx={c.r}
                          ry={c.r * 0.72}
                          fill="#ece5d2"
                          opacity={c.o * 0.55}
                        />
                      ))}
                      {torchField?.dark.map((c, i) => (
                        <ellipse
                          key={`dark${i}`}
                          cx={c.cx}
                          cy={c.cy}
                          rx={c.r}
                          ry={c.r * 0.8}
                          fill="#100c07"
                          opacity={c.o * 0.8}
                        />
                      ))}
                    </g>
                    {torchField?.lines.map((line, i) => (
                      <path
                        key={`line${i}`}
                        d={line.points
                          .map((p, j) => `${j === 0 ? "M" : "L"}${p.x} ${p.y}`)
                          .join(" ")}
                        fill="none"
                        stroke="rgba(12,10,6,.9)"
                        strokeWidth={line.crack ? 1.15 : 0.65}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={line.o}
                      />
                    ))}
                  </svg>
                </div>
                <div
                  ref={glowRef}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full mix-blend-screen"
                  style={{ left: "50%", top: "46%", width: "64%", height: "64%", opacity: 0.7 }}
                  aria-hidden
                />
                <div
                  ref={coreRef}
                  className="pointer-events-none absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-amber-100/90 shadow-[0_0_20px_9px_rgba(255,214,140,.8)] ring-2 ring-white/80"
                  style={{ left: "50%", top: "46%" }}
                  aria-hidden
                >
                  <Flashlight className="h-4 w-4 text-amber-800" aria-hidden />
                </div>
              </>
            )}

            {/* player marks (stored in front-face space, shown on
                whichever face is turned toward the player) */}
            {marks.map((mark, i) => {
              const disp = stoneFacePoint(face, mark.x, mark.y);
              return (
              <span
                key={i}
                className="pointer-events-none absolute flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-[11px] font-bold text-white shadow-lg ring-2 ring-white/85"
                style={{
                  left: `${disp.x}%`,
                  top: `${disp.y}%`,
                  transform: `translate(-50%, -100%) scale(${1 / scaleLabel})`,
                }}
                aria-hidden
              >
                {mark.kind === "shadow"
                  ? "暗"
                  : (SKIN_MARK_LABELS[mark.kind as SkinMarkKind]?.[0] ?? "·")}
              </span>
              );
            })}

            {technique === "window" && !blocked && phase === "inspect" && (
              <div
                className="pointer-events-none absolute h-[19%] w-[19%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-amber-200 bg-amber-200/15 shadow-[0_0_0_999px_rgba(0,0,0,.3)]"
                style={{
                  left: `${stoneFacePoint(face, candidate.x, candidate.y).x}%`,
                  top: `${stoneFacePoint(face, candidate.x, candidate.y).y}%`,
                }}
                aria-hidden
              >
                <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-100" />
              </div>
            )}
           </div>
          </div>

          {torchLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/45 text-sm font-medium text-amber-100">
              正在备手电…
            </div>
          )}
          <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-emerald-50/90">
            {scaleLabel.toFixed(1)}× · {STONE_FACE_LABELS[face]}
            {wet ? " · 湿润" : " · 干放"}
          </span>
        </div>

        {/* zoom + tool controls */}
        <div className="mx-auto mt-2 flex max-w-[520px] items-center gap-1.5">
          <button
            type="button"
            aria-label="缩小"
            onClick={() => zoomButton(0.72)}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 active:scale-95"
          >
            <ZoomOut className="h-5 w-5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="放大仔细看"
            onClick={() => zoomButton(1.45)}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 active:scale-95"
          >
            <ZoomIn className="h-5 w-5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="还原大小和位置"
            onClick={resetView}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 active:scale-95"
          >
            <RotateCcw className="h-4.5 w-4.5" aria-hidden />
          </button>
          <div className="flex-1" />
          {(
            [
              ["move", "拖动", Move],
              ["rotate", "翻面", Rotate3d],
              ...(blocked
                ? []
                : technique === "torch"
                  ? [["torch", "打灯", Flashlight] as const]
                  : technique === "window" && phase === "inspect"
                    ? [["aim", "选点", ScanSearch] as const]
                    : phase === "inspect"
                      ? [["mark", "标记", MapPin] as const]
                      : []),
            ] as [Tool, string, typeof Move][]
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              aria-pressed={tool === key}
              onClick={() => setTool(key)}
              className={`flex items-center gap-1 rounded-full px-3 py-2 text-sm ring-1 transition active:scale-95 ${
                tool === key
                  ? "bg-[var(--accent)] font-bold text-[var(--on-accent)] ring-[var(--accent)]"
                  : "bg-white/10 ring-white/15"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>

        {/* turn the stone over / wet it — same stone, other faces:
            莽带 wraps round, 裂看穿不穿透，喷水后色和沙都更真 */}
        <div className="mx-auto mt-2 flex w-full max-w-[552px] items-center gap-1.5 px-4">
          <div
            role="group"
            aria-label="翻面看石头"
            className="flex flex-1 overflow-hidden rounded-full ring-1 ring-white/15"
          >
            {STONE_FACE_LABELS.map((label, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={face === i}
                aria-label={`看石头的${label}`}
                onClick={() => {
                  setFace(i as StoneFace);
                  setError("");
                }}
                className={`flex-1 px-2 py-2 text-sm transition active:scale-95 ${
                  face === i
                    ? "bg-amber-400 font-bold text-amber-950"
                    : "bg-white/10 text-[var(--stage-text)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={wet}
            aria-label={wet ? "擦干石头，干放看" : "喷水看石头，湿润状态"}
            onClick={() => setWet((w) => !w)}
            className={`flex items-center gap-1 rounded-full px-3 py-2 text-sm ring-1 transition active:scale-95 ${
              wet
                ? "bg-sky-400 font-bold text-sky-950 ring-sky-300"
                : "bg-white/10 ring-white/15"
            }`}
          >
            <Droplets className="h-4 w-4" aria-hidden />
            {wet ? "湿润中" : "喷水"}
          </button>
        </div>
        <p className="mx-auto mt-1.5 max-w-[552px] px-4 text-center text-[11px] leading-snug text-emerald-50/55">
          点「翻面」后左右拖动石头能转着看；莽带、松花、癣、裂在各面延续对应。
          喷水后皮色变深、绿意更明显，干放则发粉——行家看石都先喷水。
        </p>

      {/* controls / judgment / analysis */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4">
        <div className="mx-auto max-w-[520px] pb-6">
          {error && (
            <p
              role="alert"
              className="mt-3 rounded-2xl bg-rose-500/20 px-3 py-2 text-sm text-rose-100"
            >
              {error}
            </p>
          )}

          {blocked && (
            <div className="mt-3 rounded-2xl bg-white/10 px-4 py-4 text-center ring-1 ring-white/15">
              <Lock className="mx-auto h-7 w-7 text-[var(--gold)]" aria-hidden />
              <p className="mt-2 font-display text-base font-semibold">
                {meta.name}暂时用不了
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-emerald-50/80">
                {blockedReason}
              </p>
              {nextTechnique && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => switchTechnique(nextTechnique)}
                  className="mt-3 w-full rounded-full bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] active:scale-95 disabled:opacity-60"
                >
                  先去下一项：{TECHNIQUE_META[nextTechnique].name}
                  {nextSuffix(nextTechnique)}
                </button>
              )}
            </div>
          )}

          {!blocked && phase === "inspect" && technique === "skin" && (
            <>
              <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold">
                <Hand className="h-4 w-4 text-[var(--gold)]" aria-hidden />
                先标记你发现的特征
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {MARK_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={markKind === kind}
                    onClick={() => {
                      setMarkKind(kind);
                      setTool("mark");
                    }}
                    className={`rounded-full px-3 py-1.5 text-sm ring-1 transition active:scale-95 ${
                      markKind === kind
                        ? "bg-amber-400 font-bold text-amber-950 ring-amber-300"
                        : "bg-white/10 ring-white/15"
                    }`}
                  >
                    {SKIN_MARK_LABELS[kind]}
                    {marks.some((m) => m.kind === kind) && (
                      <Check className="ml-1 inline h-3.5 w-3.5" aria-hidden />
                    )}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-emerald-50/65">
                {SKIN_MARK_LABELS[markKind]}：{MARK_HINTS[markKind]}。选好后点石头落标记，标对标错提交后复盘。
              </p>
              <MarkList marks={marks} onRemove={(i) => setMarks(marks.filter((_, j) => j !== i))} />
              <ChoiceGroup
                label="你判断里面颜色偏向？"
                options={COLOR_OPTIONS}
                value={answers.color ?? ""}
                onChange={(v) => setAnswers({ ...answers, color: v })}
              />
              <ChoiceGroup
                label="种水大概到哪一档？"
                options={TEXTURE_OPTIONS}
                value={answers.texture ?? ""}
                onChange={(v) => setAnswers({ ...answers, texture: v })}
              />
              <ChoiceGroup
                label="棉裂瑕疵风险？"
                options={RISK_OPTIONS}
                value={answers.risk ?? ""}
                onChange={(v) => setAnswers({ ...answers, risk: v })}
              />
              <SubmitButton
                label={submitting ? "正在复盘…" : "提交我的判断，看解析"}
                disabled={submitting}
                onClick={() => void submitJudgment()}
              />
            </>
          )}

          {!blocked && phase === "inspect" && technique === "torch" && (
            <>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={!strongLight}
                  onClick={() => setStrongLight(false)}
                  className={`rounded-full px-3 py-1.5 text-sm ring-1 active:scale-95 ${
                    !strongLight
                      ? "bg-amber-400 font-bold text-amber-950 ring-amber-300"
                      : "bg-white/10 ring-white/15"
                  }`}
                >
                  弱光看棉裂
                </button>
                <button
                  type="button"
                  aria-pressed={strongLight}
                  onClick={() => setStrongLight(true)}
                  className={`rounded-full px-3 py-1.5 text-sm ring-1 active:scale-95 ${
                    strongLight
                      ? "bg-amber-400 font-bold text-amber-950 ring-amber-300"
                      : "bg-white/10 ring-white/15"
                  }`}
                >
                  强光看水头
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (marks.length >= 8) {
                      setError("暗影标得够多了。");
                      return;
                    }
                    setError("");
                    setMarks([
                      ...marks,
                      { kind: "shadow", x: lightRef.current.x, y: lightRef.current.y },
                    ]);
                  }}
                  className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-sm ring-1 ring-white/15 active:scale-95"
                >
                  <MapPin className="h-4 w-4" aria-hidden />
                  标记当前暗影
                </button>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-emerald-50/65">
                拖灯扫遍整块：光晕扩得越开水头越足；颜色晕染看色根在哪；暗影分形状——细暗线多半是裂，发雾的团是棉，黑团是癣。在暗处停下点「标记当前暗影」。
              </p>
              <MarkList marks={marks} onRemove={(i) => setMarks(marks.filter((_, j) => j !== i))} />
              <ChoiceGroup
                label="整块透光程度？"
                options={GLOW_OPTIONS}
                value={answers.glow ?? ""}
                onChange={(v) => setAnswers({ ...answers, glow: v })}
              />
              <ChoiceGroup
                label="种水大概到哪一档？"
                options={TEXTURE_OPTIONS}
                value={answers.texture ?? ""}
                onChange={(v) => setAnswers({ ...answers, texture: v })}
              />
              <ChoiceGroup
                label="灯下棉裂情况？"
                options={SHADOW_OPTIONS}
                value={answers.shadow ?? ""}
                onChange={(v) => setAnswers({ ...answers, shadow: v })}
              />
              <SubmitButton
                label={submitting ? "正在复盘…" : "提交我的判断，看解析"}
                disabled={submitting || torchLoading}
                onClick={() => void submitJudgment()}
              />
            </>
          )}

          {!blocked && phase === "inspect" && technique === "comprehensive" && (
            <>
              <p className="mt-3 text-sm leading-relaxed text-emerald-50/80">
                {records.length === 0
                  ? "还没看皮、没打灯、没开窗——先放大看看皮壳，凭产地和皮相硬判一回，把握最低。"
                  : `已经有 ${records.length} 条线索在手。放大复看皮壳，把线索叠起来，自己先定档次。`}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {MARK_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={markKind === kind}
                    onClick={() => {
                      setMarkKind(kind);
                      setTool("mark");
                    }}
                    className={`rounded-full px-3 py-1.5 text-sm ring-1 active:scale-95 ${
                      markKind === kind
                        ? "bg-amber-400 font-bold text-amber-950 ring-amber-300"
                        : "bg-white/10 ring-white/15"
                    }`}
                  >
                    标{SKIN_MARK_LABELS[kind]}
                  </button>
                ))}
              </div>
              <MarkList marks={marks} onRemove={(i) => setMarks(marks.filter((_, j) => j !== i))} />
              <ChoiceGroup
                label="整块定什么档次？"
                options={GRADE_OPTIONS}
                value={answers.grade ?? ""}
                onChange={(v) => setAnswers({ ...answers, grade: v })}
              />
              <ChoiceGroup
                label="瑕疵风险？"
                options={RISK_OPTIONS}
                value={answers.risk ?? ""}
                onChange={(v) => setAnswers({ ...answers, risk: v })}
              />
              <SubmitButton
                label={submitting ? "正在复盘…" : "提交我的判断，看解析"}
                disabled={submitting}
                onClick={() => void submitJudgment()}
              />
            </>
          )}

          {!blocked && phase === "inspect" && technique === "window" && (
            <>
              <p className="mt-3 text-sm leading-relaxed text-emerald-50/80">
                放大看清皮壳再选点：莽带松花集中的地方信息量最大，避开皮裂正前方。窗口开下去就收不回了，买家和摊主都会看见这一角，价格跟着涨跌。
              </p>
              <p className="mt-1.5 text-xs text-emerald-50/65">
                已开 {windowCount}/{progress.maxWindows} 窗
                {progress.maxWindows > 1 && "（老行家能开第二窗验证）"}
              </p>
              <SubmitButton
                label={submitting ? "开窗中…" : "就在这里开窗"}
                disabled={submitting}
                onClick={() => void openWindow()}
              />
              <button
                type="button"
                onClick={onClose}
                className="mt-2 w-full rounded-full bg-white/10 px-4 py-2.5 font-medium ring-1 ring-white/15 active:scale-95"
              >
                先不开，回去再想想
              </button>
            </>
          )}

          {!blocked && phase === "judge-window" && record && (
            <>
              <p className="mt-3 text-sm leading-relaxed text-emerald-50/85">
                窗口这一角露出来了。放大看：见色多少、白肉多少、有没有棉和裂、底子清不清。看完先自己判断整块，再看解析。
                {record.bidBefore !== null &&
                  ` 买家出价已经 ${fmt(record.bidBefore)} → ${fmt(record.bidAfter ?? record.bidBefore)} 金币。`}
                {record.priceBefore !== null &&
                  ` 摊主要价已经 ${fmt(record.priceBefore)} → ${fmt(record.priceAfter ?? record.priceBefore)} 金币。`}
              </p>
              <ChoiceGroup
                label="整块你定什么档次？"
                options={GRADE_OPTIONS}
                value={answers.grade ?? ""}
                onChange={(v) => setAnswers({ ...answers, grade: v })}
              />
              <ChoiceGroup
                label="整块瑕疵风险？"
                options={RISK_OPTIONS}
                value={answers.risk ?? ""}
                onChange={(v) => setAnswers({ ...answers, risk: v })}
              />
              <SubmitButton
                label={submitting ? "正在复盘…" : "提交我的判断，看解析"}
                disabled={submitting}
                onClick={() => void submitWindowJudgment()}
              />
            </>
          )}

          {!blocked && phase === "analysis" && record && (
            <div className="mt-3">
              <AnalysisCard
                record={record}
                xpGained={xpInfo.xpGained}
                leveledUp={xpInfo.leveledUp}
                unlockedSkills={xpInfo.unlockedSkills}
                progress={progress}
                fmt={fmt}
                dark
              />
              {canOpenAnotherWindow && (
                <SubmitButton
                  label="再开一窗验证"
                  disabled={false}
                  onClick={() => {
                    setAnswers({});
                    setPhase("inspect");
                    setTool("aim");
                    resetView();
                  }}
                />
              )}
              {nextTechnique ? (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => switchTechnique(nextTechnique)}
                    className="mt-3 w-full rounded-full bg-[var(--accent)] px-4 py-3.5 text-base font-bold text-[var(--on-accent)] shadow-[0_10px_28px_rgba(14,159,110,.35)] active:scale-95 disabled:opacity-60"
                  >
                    进入下一项：{TECHNIQUE_META[nextTechnique].name}
                    {nextSuffix(nextTechnique)}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-2 w-full rounded-full bg-white/10 px-4 py-2.5 font-medium ring-1 ring-white/15 active:scale-95"
                  >
                    先看到这，回去
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-3 w-full rounded-full bg-[var(--accent)] px-4 py-3.5 text-base font-bold text-[var(--on-accent)] active:scale-95"
                >
                  四项看完了，回去
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* prev / next: move between techniques without exiting */}
      <footer className="border-t border-white/10 bg-[#07130d]/95 px-4 pb-safe">
        <div className="mx-auto flex max-w-[520px] items-center gap-2 py-2.5">
          <button
            type="button"
            disabled={!prevTechnique || submitting}
            aria-label={
              prevTechnique
                ? `上一项：${TECHNIQUE_META[prevTechnique].name}`
                : "已经是第一项"
            }
            onClick={() => prevTechnique && switchTechnique(prevTechnique)}
            className="shrink-0 rounded-full bg-white/10 px-4 py-3 text-sm font-medium ring-1 ring-white/15 active:scale-95 disabled:opacity-35"
          >
            上一项
          </button>
          {nextTechnique ? (
            <button
              type="button"
              disabled={submitting}
              aria-label={`下一项：${TECHNIQUE_META[nextTechnique].name}${nextSuffix(nextTechnique)}`}
              onClick={() => switchTechnique(nextTechnique)}
              className="min-w-0 flex-1 rounded-full bg-[var(--accent)] px-4 py-3 text-base font-bold text-[var(--on-accent)] active:scale-95 disabled:opacity-60"
            >
              {phase === "analysis" ? "进入下一项：" : "下一项："}
              {TECHNIQUE_META[nextTechnique].name}
              {nextSuffix(nextTechnique)}
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-w-0 flex-1 rounded-full bg-[var(--accent)] px-4 py-3 text-base font-bold text-[var(--on-accent)] active:scale-95 disabled:opacity-60"
            >
              完成鉴定，回去
            </button>
          )}
        </div>
      </footer>
    </div>,
    document.body,
  );
}

function MarkList({
  marks,
  onRemove,
}: {
  marks: Mark[];
  onRemove: (index: number) => void;
}) {
  if (marks.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="已标记的特征">
      {marks.map((mark, i) => (
        <li
          key={i}
          className="flex items-center gap-1 rounded-full bg-rose-500/25 py-1 pl-2.5 pr-1 text-xs font-medium text-rose-100 ring-1 ring-rose-300/40"
        >
          {mark.kind === "shadow"
            ? "暗影"
            : SKIN_MARK_LABELS[mark.kind as SkinMarkKind]}
          <button
            type="button"
            aria-label={`删除第 ${i + 1} 个标记`}
            onClick={() => onRemove(i)}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 active:scale-90"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

function SubmitButton({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="mt-4 w-full rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-3 text-base font-bold text-amber-950 shadow-[0_10px_28px_rgba(245,180,60,.35)] transition active:scale-95 disabled:opacity-50"
    >
      {label}
    </button>
  );
}

/** Window patches on the host stone stage (the inspector handles all
 *  interaction now; this just shows opened windows in place). */
export function AppraisalOverlay({
  records,
  showWindowPatches = true,
}: {
  state?: AppraisalState;
  records: AppraisalRecord[];
  showWindowPatches?: boolean;
}) {
  const windowRecords = records.filter((r) => r.technique === "window");
  if (!showWindowPatches || windowRecords.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-20" aria-hidden>
      {windowRecords.map((r) => (
        <WindowPatch key={r.id} record={r} />
      ))}
    </div>
  );
}
