import { useEffect, useId, useMemo, useState, type CSSProperties } from "react";
import { Check, Coins, HandHeart, Sparkles, Users, X } from "lucide-react";
import type { ApiResponse } from "./api";
import type { api } from "./api";
import {
  CHARITY_PROJECTS,
  donorTipMultiplier,
  donorTitle,
  nextDonorTitle,
  type CharityProject,
  type CharityScene,
} from "./game/catalog";

type DonateResult = ApiResponse<typeof api, "donate">;
export interface CharityRow {
  projectKey: string;
  funded: number;
  completedDay: number | null;
}

interface CharityProps {
  coins: number;
  totalDonated: number;
  charity: CharityRow[];
  fmt: (n: number) => string;
  donating: boolean;
  onDonate: (amount: number, projectKey: string) => Promise<DonateResult>;
}

/* ---------------- scene illustration ----------------
 * One warm little landscape per project. The unbuilt part renders in
 * grey; the funded share is revealed in colour left-to-right, so every
 * donation visibly "builds" more of the scene. */

function People({ count, y = 128 }: { count: number; y?: number }) {
  const spots = [28, 58, 92, 128, 162];
  const coats = ["#c2452d", "#2e7d6b", "#d9a441", "#4a6fa5", "#8e4a7a"];
  return (
    <g>
      {spots.slice(0, count).map((x, i) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle cx="0" cy="-13" r="4.6" fill="#f2c79b" />
          <path
            d="M-4.6 0c0-6 2-9.5 4.6-9.5S4.6-6 4.6 0Z"
            fill={coats[i % coats.length]}
          />
        </g>
      ))}
    </g>
  );
}

function House({
  x,
  y,
  w,
  h,
  wall,
  roof,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  wall: string;
  roof: string;
}) {
  return (
    <g>
      <rect x={x} y={y - h} width={w} height={h} rx="2" fill={wall} />
      <path
        d={`M${x - 6} ${y - h} L${x + w / 2} ${y - h - 20} L${x + w + 6} ${y - h} Z`}
        fill={roof}
      />
      <rect x={x + w / 2 - 7} y={y - 24} width="14" height="24" rx="6" fill="#6b4226" />
      <rect x={x + 9} y={y - h + 12} width="15" height="15" rx="2" fill="#ffe9a8" stroke="#b98a4a" strokeWidth="1.6" />
      <rect x={x + w - 24} y={y - h + 12} width="15" height="15" rx="2" fill="#ffe9a8" stroke="#b98a4a" strokeWidth="1.6" />
    </g>
  );
}

function SceneArt({ scene, people }: { scene: CharityScene; people: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg viewBox="0 0 200 150" className="h-full w-full" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#bfe6f2" />
          <stop offset="70%" stopColor="#fdf3d8" />
        </linearGradient>
      </defs>
      <rect width="200" height="150" fill={`url(#sky-${uid})`} />
      <circle cx="168" cy="26" r="13" fill="#ffd95e" />
      <circle cx="168" cy="26" r="19" fill="#ffd95e" opacity="0.3" />
      <ellipse cx="42" cy="26" rx="20" ry="7" fill="#ffffff" opacity="0.85" />
      <ellipse cx="110" cy="17" rx="15" ry="5.5" fill="#ffffff" opacity="0.7" />
      <path d="M0 96 Q45 66 92 90 T200 84 V150 H0 Z" fill="#9ccb8e" />
      <path d="M0 116 Q60 96 120 112 T200 108 V150 H0 Z" fill="#6fae63" />
      {/* trees */}
      <g>
        <rect x="14" y="104" width="4" height="14" fill="#7a4a21" />
        <circle cx="16" cy="98" r="12" fill="#3f8f57" />
        <rect x="182" y="100" width="4" height="14" fill="#7a4a21" />
        <circle cx="184" cy="94" r="11" fill="#35794a" />
      </g>

      {scene === "library" && (
        <g>
          <House x={58} y={128} w={84} h={52} wall="#fff6e0" roof="#c2452d" />
          <rect x="84" y="66" width="32" height="13" rx="2" fill="#8e2f28" />
          <text x="100" y="76" textAnchor="middle" fontSize="9" fill="#ffe9a8" fontWeight="bold">图书角</text>
          <g>
            <rect x="66" y="98" width="5" height="14" fill="#c2452d" />
            <rect x="72" y="96" width="5" height="16" fill="#2e7d6b" />
            <rect x="78" y="99" width="5" height="13" fill="#d9a441" />
          </g>
        </g>
      )}
      {scene === "school" && (
        <g>
          <House x={46} y={128} w={108} h={56} wall="#fff2d9" roof="#a83a2a" />
          <rect x="97" y="34" width="3" height="34" fill="#8a8a8a" />
          <path d="M100 35 L122 40 L100 47 Z" fill="#d63a2f" />
          <rect x="76" y="60" width="48" height="13" rx="2" fill="#8e2f28" />
          <text x="100" y="70" textAnchor="middle" fontSize="9" fill="#ffe9a8" fontWeight="bold">希望小学</text>
        </g>
      )}
      {scene === "bridge" && (
        <g>
          <path d="M0 122 Q50 114 100 122 T200 122 V150 H0 Z" fill="#5fb6c9" />
          <path d="M6 118 Q100 84 194 118 L194 128 Q100 96 6 128 Z" fill="#b9b3a4" />
          <path d="M52 128 a16 13 0 0 1 32 0 Z" fill="#4a9db3" />
          <path d="M116 128 a16 13 0 0 1 32 0 Z" fill="#4a9db3" />
          <path d="M10 112 Q100 80 190 112" fill="none" stroke="#8e2f28" strokeWidth="3.5" />
          {[30, 60, 90, 120, 150, 176].map((x) => (
            <rect key={x} x={x} y={x < 100 ? 118 - x * 0.22 : 96 + (x - 100) * 0.22} width="3.5" height="11" fill="#8e2f28" />
          ))}
          <rect x="88" y="82" width="24" height="11" rx="2" fill="#6b4226" />
          <text x="100" y="90.5" textAnchor="middle" fontSize="8" fill="#ffe9a8" fontWeight="bold">积善桥</text>
        </g>
      )}
      {scene === "clinic" && (
        <g>
          <House x={56} y={128} w={88} h={54} wall="#ffffff" roof="#2e7d6b" />
          <circle cx="100" cy="64" r="11" fill="#ffffff" stroke="#d63a2f" strokeWidth="2" />
          <path d="M97 57h6v4h4v6h-4v4h-6v-4h-4v-6h4Z" fill="#d63a2f" />
          <rect x="78" y="80" width="44" height="12" rx="2" fill="#2e7d6b" />
          <text x="100" y="89.5" textAnchor="middle" fontSize="8.5" fill="#ffffff" fontWeight="bold">卫生站</text>
        </g>
      )}
      {scene === "canteen" && (
        <g>
          <House x={54} y={128} w={92} h={50} wall="#ffe8d2" roof="#b45a2d" />
          <rect x="126" y="52" width="9" height="20" fill="#9a8f80" />
          <circle cx="131" cy="44" r="5" fill="#ffffff" opacity="0.8" />
          <circle cx="136" cy="35" r="6.5" fill="#ffffff" opacity="0.6" />
          <circle cx="62" cy="84" r="6" fill="#d63a2f" />
          <circle cx="138" cy="84" r="6" fill="#d63a2f" />
          <rect x="76" y="66" width="48" height="13" rx="2" fill="#8e2f28" />
          <text x="100" y="76" textAnchor="middle" fontSize="9" fill="#ffe9a8" fontWeight="bold">暖心食堂</text>
        </g>
      )}
      {scene === "workshop" && (
        <g>
          <House x={52} y={128} w={96} h={52} wall="#e8f2e4" roof="#1f5c46" />
          <circle cx="100" cy="66" r="12" fill="#17b57e" stroke="#0a6e4c" strokeWidth="2.5" />
          <circle cx="100" cy="66" r="4.5" fill="#e8f2e4" />
          <rect x="72" y="84" width="56" height="12" rx="2" fill="#1f5c46" />
          <text x="100" y="93.5" textAnchor="middle" fontSize="8.5" fill="#ffe9a8" fontWeight="bold">玉雕传习所</text>
          <path d="M34 128 l8-12 10 4 2 8Z" fill="#7fb069" />
          <path d="M152 128 l7-10 9 3 2 7Z" fill="#5d9c6e" />
        </g>
      )}
      {scene === "scholarship" && (
        <g>
          <rect x="52" y="66" width="96" height="10" fill="#8e2f28" />
          <path d="M44 66 L100 46 L156 66 Z" fill="#a83a2a" />
          {[60, 82, 112, 134].map((x) => (
            <rect key={x} x={x} y="76" width="7" height="44" fill="#f3ead8" stroke="#cbb98a" />
          ))}
          <rect x="46" y="120" width="108" height="8" fill="#b9b3a4" />
          <rect x="80" y="54" width="40" height="11" rx="2" fill="#6b4226" />
          <text x="100" y="62.5" textAnchor="middle" fontSize="8.5" fill="#ffe9a8" fontWeight="bold">奖学金</text>
          {[72, 100, 128].map((x) => (
            <path key={x} d={`M${x - 9} 104 L${x} 99 L${x + 9} 104 L${x} 109 Z`} fill="#263238" />
          ))}
        </g>
      )}
      {scene === "foundation" && (
        <g>
          <rect x="70" y="40" width="60" height="88" rx="3" fill="#fdf6e3" stroke="#d9b26a" strokeWidth="2" />
          <path d="M62 42 L100 24 L138 42 Z" fill="#8e2f28" />
          {[52, 68, 84, 100].map((y) => (
            <g key={y}>
              <rect x="79" y={y} width="13" height="11" rx="1.5" fill="#ffe9a8" stroke="#b98a4a" />
              <rect x="108" y={y} width="13" height="11" rx="1.5" fill="#ffe9a8" stroke="#b98a4a" />
            </g>
          ))}
          <rect x="92" y="106" width="16" height="22" rx="7" fill="#6b4226" />
          <rect x="76" y="44" width="48" height="13" rx="2" fill="#8e2f28" />
          <text x="100" y="54" textAnchor="middle" fontSize="9" fill="#ffe9a8" fontWeight="bold">慈善基金会</text>
          <path d="M52 128 V96 M148 128 V96" stroke="#8a8a8a" strokeWidth="2.5" />
          <path d="M52 96 l14 4 -14 5Z" fill="#d63a2f" />
          <path d="M148 96 l-14 4 14 5Z" fill="#d63a2f" />
        </g>
      )}
      <People count={people} y={scene === "bridge" ? 116 : 140} />
    </svg>
  );
}

/** Scene with the funded share revealed in colour over a grey draft. */
function ProjectScene({
  project,
  funded,
  className = "",
}: {
  project: CharityProject;
  funded: number;
  className?: string;
}) {
  const pct = Math.min(100, (funded / project.goal) * 100);
  const people = Math.round((pct / 100) * 5);
  return (
    <div className={`relative overflow-hidden ${className}`} aria-hidden="true">
      <div className="absolute inset-0 opacity-60 [filter:grayscale(1)]">
        <SceneArt scene={project.scene} people={0} />
      </div>
      <div
        className="absolute inset-0 transition-[clip-path] duration-1000 ease-out"
        style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}
      >
        <SceneArt scene={project.scene} people={people} />
      </div>
      {pct > 0 && pct < 100 && (
        <div
          className="absolute inset-y-0 w-0.5 bg-[repeating-linear-gradient(to_bottom,#d9a441_0_5px,transparent_5px_10px)] transition-[left] duration-1000 ease-out"
          style={{ left: `${pct}%` }}
        />
      )}
    </div>
  );
}

/* ---------------- main section ---------------- */

const AMOUNT_CHIPS = [500, 2_000, 10_000, 50_000];

export function Charity({
  coins,
  totalDonated,
  charity,
  fmt,
  donating,
  onDonate,
}: CharityProps) {
  const fundedOf = useMemo(() => {
    const map = new Map(charity.map((r) => [r.projectKey, r]));
    return (key: string) => map.get(key);
  }, [charity]);

  const firstOpen =
    CHARITY_PROJECTS.find((p) => (fundedOf(p.key)?.funded ?? 0) < p.goal) ??
    CHARITY_PROJECTS[CHARITY_PROJECTS.length - 1]!;
  const [selectedKey, setSelectedKey] = useState(firstOpen.key);
  const selected =
    CHARITY_PROJECTS.find((p) => p.key === selectedKey) ?? firstOpen;
  const selectedRow = fundedOf(selected.key);
  const selectedFunded = selectedRow?.funded ?? 0;
  const remaining = Math.max(0, selected.goal - selectedFunded);
  const selectedDone = remaining <= 0;

  const [amount, setAmount] = useState(2_000);
  useEffect(() => {
    setAmount(Math.min(2_000, Math.max(remaining, 1)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey]);

  const [ceremony, setCeremony] = useState<{
    result: DonateResult;
    project: CharityProject;
  } | null>(null);

  const title = donorTitle(totalDonated);
  const nextTitle = nextDonorTitle(totalDonated);
  const tipBonusPct = Math.round((donorTipMultiplier(totalDonated) - 1) * 100);
  const completedCount = CHARITY_PROJECTS.filter(
    (p) => (fundedOf(p.key)?.funded ?? 0) >= p.goal,
  ).length;
  const allDone = completedCount === CHARITY_PROJECTS.length;

  const effective = Math.min(amount, remaining);
  const pctBefore = Math.floor((selectedFunded / selected.goal) * 100);
  const pctAfter = Math.floor(((selectedFunded + effective) / selected.goal) * 100);
  const peopleBefore = Math.floor(
    (selected.impactTotal * selectedFunded) / selected.goal,
  );
  const peopleAfter = Math.floor(
    (selected.impactTotal * (selectedFunded + effective)) / selected.goal,
  );
  const finishes = effective >= remaining && remaining > 0;
  const affordable = coins >= effective && effective > 0;

  async function handleDonate() {
    try {
      const result = await onDonate(amount, selected.key);
      setCeremony({ result, project: selected });
    } catch {
      // App's mutation onError already surfaces the message.
    }
  }

  return (
    <div>
      <h3 className="font-display mt-6 flex items-center gap-1.5 text-lg font-semibold">
        <HandHeart className="h-5 w-5 text-[var(--accent)]" aria-hidden />
        善行长廊 · 捐钱做慈善
      </h3>
      <p className="mt-0.5 text-sm text-[var(--dim)]">
        钱捐出去不是消失，是变成一间教室、一座桥。挑一件善事捐，亲眼看着它一点点建起来、落成挂牌。
      </p>

      {/* ---------- 功德碑 ---------- */}
      <div className="relative mt-3 overflow-hidden rounded-3xl bg-gradient-to-b from-[#5d1f1a] to-[#3d130f] p-4 text-amber-50 shadow-md ring-1 ring-amber-900/60">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 0%, #ffd95e 0, transparent 45%), radial-gradient(circle at 85% 110%, #ffd95e 0, transparent 40%)",
          }}
          aria-hidden
        />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.35em] text-amber-200/80">功 德 碑</p>
            <p className="font-display mt-1 text-2xl font-bold tracking-wider text-amber-100">
              {title ?? "尚未立碑"}
            </p>
            <p className="mt-1 text-sm text-amber-100/85">
              累计捐赠{" "}
              <span className="font-display text-lg font-bold tabular-nums text-amber-200">
                {fmt(totalDonated)}
              </span>{" "}
              金币 · 已落成 {completedCount}/{CHARITY_PROJECTS.length} 件善事
            </p>
          </div>
          <div className="shrink-0 rounded-2xl bg-amber-400/15 px-3 py-2 text-center ring-1 ring-amber-300/40">
            <p className="text-[11px] text-amber-200/90">游客慕名而来</p>
            <p className="font-display text-lg font-bold leading-tight text-amber-200">
              博物馆金币 +{tipBonusPct}%
            </p>
          </div>
        </div>
        {nextTitle ? (
          <div className="relative mt-3">
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-black/40"
              role="progressbar"
              aria-valuenow={totalDonated}
              aria-valuemax={nextTitle.threshold}
              aria-label={`距离「${nextTitle.title}」还差 ${nextTitle.threshold - totalDonated} 金币`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-300 to-amber-500 transition-all duration-700"
                style={{
                  width: `${Math.min(100, (totalDonated / nextTitle.threshold) * 100)}%`,
                }}
              />
            </div>
            <p className="mt-1.5 text-xs text-amber-100/85">
              再捐 {fmt(nextTitle.threshold - totalDonated)} 金币，晋升「{nextTitle.title}」，
              博物馆金币加成涨到 +{Math.round(nextTitle.tipBonus * 100)}%
            </p>
          </div>
        ) : (
          <p className="relative mt-2 flex items-center gap-1.5 text-xs text-amber-100/90">
            <Sparkles className="h-4 w-4 text-amber-300" aria-hidden />
            玉界首善，名垂青史——游客都是冲着你的善名来的。
          </p>
        )}
      </div>

      {/* ---------- 工程长廊 ---------- */}
      <div className="mt-3 grid grid-cols-2 gap-2.5" role="listbox" aria-label="慈善工程">
        {CHARITY_PROJECTS.map((project) => {
          const row = fundedOf(project.key);
          const funded = row?.funded ?? 0;
          const done = funded >= project.goal;
          const pct = Math.min(100, Math.floor((funded / project.goal) * 100));
          const isSelected = project.key === selectedKey;
          return (
            <button
              key={project.key}
              type="button"
              role="option"
              aria-selected={isSelected}
              aria-label={`${project.name}，${done ? "已落成" : `已筹 ${pct}%`}`}
              onClick={() => setSelectedKey(project.key)}
              className={`overflow-hidden rounded-3xl bg-[var(--surface)] text-left ring-2 transition active:scale-[0.99] ${
                isSelected
                  ? "ring-[var(--accent)]"
                  : done
                    ? "ring-amber-400/70"
                    : "ring-[var(--border)]"
              }`}
            >
              <div className="relative">
                <ProjectScene project={project} funded={funded} className="aspect-[4/3] w-full" />
                {done ? (
                  <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-amber-950 shadow">
                    <Check className="h-3 w-3" aria-hidden />
                    已落成
                  </span>
                ) : funded > 0 ? (
                  <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                    {pct}%
                  </span>
                ) : null}
              </div>
              <div className="p-2.5">
                <p className="font-display text-[15px] font-bold leading-tight">
                  {done ? project.plaque : project.name}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-[var(--dim)]">
                  {done && row?.completedDay
                    ? `第 ${row.completedDay} 天落成 · ${project.place}`
                    : project.place}
                </p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      done
                        ? "bg-gradient-to-r from-amber-300 to-amber-500"
                        : "bg-[var(--accent)]"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] tabular-nums text-[var(--dim)]">
                  {done
                    ? project.impactText.replace("{n}", fmt(project.impactTotal))
                    : `${fmt(funded)} / ${fmt(project.goal)} 金币`}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* ---------- 捐赠面板 ---------- */}
      {allDone ? (
        <div className="mt-3 rounded-3xl bg-[var(--surface)] p-4 text-center ring-1 ring-amber-400/60">
          <Sparkles className="mx-auto h-6 w-6 text-[var(--gold)]" aria-hidden />
          <p className="font-display mt-1.5 text-lg font-bold">八件善事，件件落成</p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            从山村图书角到以你名字命名的基金会，这条善行长廊就是你在这个游戏里留下的碑。
          </p>
        </div>
      ) : (
        <div className="mt-3 rounded-3xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-display text-lg font-bold">
              {selectedDone ? selected.plaque : selected.name}
            </p>
            <p className="shrink-0 text-xs text-[var(--dim)]">{selected.place}</p>
          </div>
          <p className="mt-1 text-sm leading-snug text-[var(--dim)]">{selected.desc}</p>

          {selectedDone ? (
            <p className="mt-3 flex items-center gap-1.5 rounded-2xl bg-amber-400/15 px-3 py-2.5 text-sm font-medium text-[var(--text)] ring-1 ring-amber-400/50">
              <Check className="h-4 w-4 shrink-0 text-[var(--gold)]" aria-hidden />
              {selectedRow?.completedDay
                ? `第 ${selectedRow.completedDay} 天落成，牌匾上刻着你的善人称号。`
                : "已经落成啦，牌匾上刻着你的善人称号。"}
              {selected.impactText.replace("{n}", fmt(selected.impactTotal))}。
            </p>
          ) : (
            <>
              <p className="mt-2.5 flex items-start gap-1.5 text-sm leading-snug">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden />
                <span>
                  {peopleBefore > 0
                    ? selected.impactText.replace("{n}", fmt(peopleBefore))
                    : `建成后，${selected.impactText.replace("{n}", fmt(selected.impactTotal))}`}
                  <span className="text-[var(--dim)]">
                    {" "}· 还差 {fmt(remaining)} 金币落成
                  </span>
                </span>
              </p>
              <div
                className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]"
                role="progressbar"
                aria-valuenow={selectedFunded}
                aria-valuemax={selected.goal}
                aria-label={`${selected.name}进度 ${pctBefore}%`}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-[var(--accent)] transition-all duration-700"
                  style={{ width: `${pctBefore}%` }}
                />
              </div>

              <div className="mt-3 grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="捐赠金额">
                {AMOUNT_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    role="radio"
                    aria-checked={amount === chip}
                    onClick={() => setAmount(chip)}
                    className={`rounded-2xl px-1 py-2.5 text-[13px] font-semibold tabular-nums ring-2 transition ${
                      amount === chip
                        ? "bg-[var(--surface-2)] ring-[var(--accent)]"
                        : "bg-[var(--surface-2)]/60 text-[var(--dim)] ring-transparent"
                    }`}
                  >
                    {fmt(chip)}
                  </button>
                ))}
                <button
                  type="button"
                  role="radio"
                  aria-checked={amount === remaining}
                  aria-label={`一笔补齐，还差 ${fmt(remaining)} 金币`}
                  onClick={() => setAmount(remaining)}
                  className={`rounded-2xl px-1 py-2.5 text-[13px] font-bold ring-2 transition ${
                    amount === remaining
                      ? "bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 ring-amber-500"
                      : "bg-amber-400/20 text-[var(--text)] ring-transparent"
                  }`}
                >
                  补齐落成
                </button>
              </div>

              <p className="mt-2 text-center text-xs text-[var(--dim)]" aria-live="polite">
                {finishes
                  ? `这一笔捐下去，「${selected.plaque}」当场落成挂牌！`
                  : `捐后进度 ${pctBefore}% → ${pctAfter}%${
                      peopleAfter > peopleBefore
                        ? `，多帮 ${fmt(peopleAfter - peopleBefore)} 个人`
                        : ""
                    }`}
              </p>
              <button
                type="button"
                disabled={!affordable || donating}
                onClick={handleDonate}
                className="mt-2 w-full rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-3 font-bold text-amber-950 shadow-md transition active:scale-[0.99] disabled:opacity-45 disabled:shadow-none"
              >
                {donating
                  ? "善款送达中…"
                  : affordable
                    ? finishes
                      ? `捐出 ${fmt(effective)} 金币，让它落成！`
                      : `捐出 ${fmt(effective)} 金币`
                    : `金币不够，还差 ${fmt(effective - coins)}`}
              </button>
            </>
          )}
        </div>
      )}

      {/* ---------- 捐赠仪式 ---------- */}
      {ceremony && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 pb-safe sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="捐赠感谢"
          onClick={() => setCeremony(null)}
        >
          <div
            className="rise-in relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-[var(--surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {ceremony.result.completed &&
              Array.from({ length: 26 }).map((_, i) => (
                <span
                  key={i}
                  aria-hidden
                  className="confetti-fall pointer-events-none absolute top-0 z-10 h-2.5 w-1.5 rounded-[2px]"
                  style={{
                    left: `${(i * 37) % 100}%`,
                    backgroundColor: ["#d9a441", "#17b57e", "#c2452d", "#f3ead8"][i % 4],
                    animationDelay: `${(i % 9) * 0.14}s`,
                  }}
                />
              ))}
            <div className="relative">
              <ProjectScene
                project={ceremony.project}
                funded={ceremony.result.funded}
                className="aspect-[16/9] w-full"
              />
              {/* falling coins */}
              {Array.from({ length: 9 }).map((_, i) => (
                <span
                  key={i}
                  aria-hidden
                  className="coin-drop pointer-events-none absolute top-[38%] h-4 w-4 rounded-full shadow"
                  style={
                    {
                      left: `${18 + i * 8}%`,
                      background:
                        "radial-gradient(circle at 35% 30%, #ffe9a8, #d9a441 65%, #a97e2f)",
                      animationDelay: `${i * 0.09}s`,
                      "--dx": `${(i % 3) - 1}0px`,
                    } as CSSProperties
                  }
                />
              ))}
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setCeremony(null)}
                className="absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
              <span className="seal-stamp absolute bottom-3 right-3 flex h-16 w-16 rotate-[-4deg] items-center justify-center rounded-lg bg-[#b3352b]/95 p-1 text-center font-display text-[15px] font-bold leading-tight tracking-widest text-red-50 shadow-lg ring-2 ring-red-200/60">
                {ceremony.result.completed ? "落成大吉" : "善有善报"}
              </span>
            </div>
            <div className="p-4">
              <p className="font-display text-xl font-bold">
                {ceremony.result.completed
                  ? `「${ceremony.project.plaque}」落成啦！`
                  : `善款送到「${ceremony.project.name}」`}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-[var(--dim)]">
                <span className="flex items-center gap-1 tabular-nums">
                  <Coins className="h-4 w-4 text-[var(--gold)]" aria-hidden />
                  捐出 {fmt(ceremony.result.donated)} 金币
                </span>
                <span className="tabular-nums">
                  工程进度 {Math.floor((ceremony.result.funded / ceremony.result.goal) * 100)}%
                </span>
                <span className="tabular-nums">
                  累计捐赠 {fmt(ceremony.result.totalDonated)}
                </span>
              </p>

              <div className="relative mt-3 rounded-2xl bg-[#fdf6e3] p-3.5 text-[#5a4632] ring-1 ring-amber-200 dark:bg-[#2a2118] dark:text-amber-100 dark:ring-amber-900">
                <p className="text-[11px] tracking-[0.3em] text-[#a97e2f]">感谢信</p>
                <p className="font-display mt-1.5 text-[15px] leading-relaxed">
                  {ceremony.result.letter}
                </p>
              </div>

              {ceremony.result.newTitle && ceremony.result.title && (
                <p className="mt-3 rounded-2xl bg-[#8e2f28] px-3.5 py-2.5 text-center font-display text-[15px] font-bold tracking-wider text-amber-100">
                  功德碑晋升「{ceremony.result.title}」· 博物馆金币加成涨到 +
                  {Math.round((donorTipMultiplier(ceremony.result.totalDonated) - 1) * 100)}%
                </p>
              )}

              <button
                type="button"
                onClick={() => setCeremony(null)}
                className="mt-4 w-full rounded-full bg-[var(--accent)] px-4 py-3 font-bold text-[var(--on-accent)] transition active:scale-[0.99]"
              >
                {ceremony.result.completed ? "收下这份荣誉" : "收下感谢，继续行善"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
