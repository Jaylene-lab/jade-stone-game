import { BookOpen, CheckCircle2, Gem, Lock, Store } from "lucide-react";
import type { AppraisalProgress, AppraisalRecord } from "./Appraisal";
import { techniqueName } from "./Appraisal";

export function Growth({
  progress,
  records,
  onGoStall,
  onGoWorkshop,
  onGoAtlas,
}: {
  progress: AppraisalProgress;
  records: AppraisalRecord[];
  onGoStall: () => void;
  onGoWorkshop: () => void;
  onGoAtlas: () => void;
}) {
  const recent = [...records].slice(-12).reverse();
  return (
    <section aria-label="鉴石成长" className="mt-4">
      <div className="relative overflow-hidden rounded-[28px] bg-[var(--stage)] px-5 py-5 text-[var(--stage-text)] shadow-lg">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-48"
          style={{
            background:
              "radial-gradient(ellipse 70% 90% at 50% 0%, rgba(255,214,140,.26), transparent 70%)",
          }}
          aria-hidden
        />
        <p className="relative text-sm text-emerald-50/75">鉴石成长</p>
        <h2 className="font-display relative mt-1 text-3xl font-bold">
          Lv{progress.level} · {progress.title}
        </h2>
        <p className="relative mt-1.5 text-sm leading-relaxed text-emerald-50/85">
          {progress.nextLevel
            ? `再攒 ${progress.nextLevelXp! - progress.xp} 点经验升到 Lv${progress.nextLevel}（${progress.nextTitle}），${progress.nextUnlock}。`
            : "已经是玉界宗师了，线索最准，但赌石永远没有百分之百。"}
        </p>
        <div
          className="relative mt-3 h-3 overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          aria-label="鉴石经验进度"
          aria-valuenow={progress.xp}
          aria-valuemin={progress.levelXp}
          aria-valuemax={progress.nextLevelXp ?? progress.xp}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-amber-300 transition-all"
            style={{ width: `${Math.round(progress.progress * 100)}%` }}
          />
        </div>
        <p className="relative mt-1.5 text-xs text-emerald-50/70">
          经验 {progress.xp}
          {progress.nextLevelXp ? ` / ${progress.nextLevelXp}` : ""} · 今日鉴定练习{" "}
          {progress.practiceXpToday}/{progress.practiceXpCap}
        </p>
        <div className="relative mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            ["鉴定次数", progress.stats.appraisals],
            ["已复盘", progress.stats.reviewed],
            ["判断对了", progress.stats.correct],
            ["判断接近", progress.stats.close],
            ["学习卡", progress.stats.learningCardsRead],
            ["图鉴发现", progress.stats.discoveries],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-white/10 px-2 py-2.5 ring-1 ring-white/10">
              <p className="font-display text-xl font-bold tabular-nums">{value}</p>
              <p className="text-xs text-emerald-50/70">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <h3 className="font-display mt-6 text-lg font-semibold">鉴定技巧</h3>
      <p className="mt-0.5 text-sm text-[var(--dim)]">
        技巧在石摊买石前、擦石中、标王拍卖前都能用。没解锁也不耽误正常买石擦石；
        等级越高，线索越准，但永远可能误判，磨透后学习卡会复盘。
      </p>
      <div className="mt-3 space-y-2.5">
        {progress.skills.map((skill) => (
          <div
            key={skill.key}
            className={`rounded-3xl p-4 ring-1 ${
              skill.unlocked
                ? "bg-[var(--surface)] ring-[var(--border)]"
                : "bg-[var(--surface)] opacity-70 ring-[var(--border)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-display text-base font-semibold">
                {skill.unlocked ? (
                  <CheckCircle2 className="h-5 w-5 text-[var(--accent)]" aria-hidden />
                ) : (
                  <Lock className="h-5 w-5 text-[var(--dim)]" aria-hidden />
                )}
                {skill.name}
              </p>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  skill.unlocked
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--surface-2)] text-[var(--dim)]"
                }`}
              >
                {skill.unlocked
                  ? skill.accuracy
                    ? `已解锁 · 准头约 ${skill.accuracy}%`
                    : "已解锁"
                  : `Lv${skill.requiredLevel} 解锁`}
              </span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed">{skill.desc}</p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{skill.learn}</p>
          </div>
        ))}
      </div>

      <h3 className="font-display mt-6 text-lg font-semibold">经验怎么攒</h3>
      <div className="mt-2 rounded-3xl bg-[var(--surface)] p-4 text-sm leading-relaxed ring-1 ring-[var(--border)]">
        <ul className="space-y-1.5">
          <li>· 擦石：磨到 5% / 20% / 50% / 80% / 100% 分段给经验，一块最多 38 点。</li>
          <li>· 图鉴新发现：擦出没收过的颜色、种水或内含，每样 +18。</li>
          <li>· 学习卡：第一次读一块磨透石头的学习卡 +8（有总上限）。</li>
          <li>· 鉴定练习：看皮 +4、打灯 +5、开窗 +8、综合判断 +6，每天最多 40。</li>
          <li>· 鉴定复盘：磨透后核对之前的判断，判断对 +10、接近 +7、误判也有 +5，错了更要学。</li>
        </ul>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button type="button" onClick={onGoStall} className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-2.5 text-sm font-semibold text-[var(--on-accent)]">
            <Store className="h-4 w-4" aria-hidden /> 去石摊
          </button>
          <button type="button" onClick={onGoWorkshop} className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface-2)] px-3 py-2.5 text-sm font-semibold ring-1 ring-[var(--border)]">
            <Gem className="h-4 w-4" aria-hidden /> 去擦石
          </button>
          <button type="button" onClick={onGoAtlas} className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface-2)] px-3 py-2.5 text-sm font-semibold ring-1 ring-[var(--border)]">
            <BookOpen className="h-4 w-4" aria-hidden /> 看图鉴
          </button>
        </div>
      </div>

      <h3 className="font-display mt-6 text-lg font-semibold">最近的鉴定</h3>
      {recent.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--dim)]">
          还没鉴定过。升到 Lv2 解锁看皮壳后，在石摊点一块石头就能试；先擦石攒经验最快。
        </p>
      ) : (
        <div className="mt-2 space-y-2">
          {recent.map((r) => (
            <div key={r.id} className="rounded-2xl bg-[var(--surface)] p-3.5 ring-1 ring-[var(--border)]">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                {techniqueName(r.technique)}
                <span className="font-normal text-[var(--dim)]">{r.targetLabel}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    !r.reviewed
                      ? "bg-[var(--surface-2)] text-[var(--dim)]"
                      : r.correct
                        ? "bg-[var(--accent)] text-[var(--on-accent)]"
                        : "bg-amber-400/35 text-amber-900 dark:text-amber-100"
                  }`}
                >
                  {!r.reviewed ? "等磨透复盘" : r.correct ? "判断对了" : "复盘看看"}
                </span>
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                {r.reviewed && r.reviewText ? r.reviewText : r.judgment}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
