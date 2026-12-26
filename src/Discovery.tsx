// 图鉴新发现提示：擦石真正磨透（>=80%）、首次解锁图鉴时跳出来。
// 设计约束（用户定的规矩）：
//   - 未磨开前绝不出现，不剧透颜色/种水/内含；
//   - 同一新种类只庆祝一次（服务器只报一次，这里再按 kind+key 去重）；
//   - 一块石头同时擦出几样新东西，合并成一张卡，用小签切换看；
//   - 多块石头接连有新发现，排队一张张来，不叠屏；
//   - 卡片固定在底部导航上方，不占布局、不挡擦石的拖动区域，
//     拖动中出现也不会让石头跳位；可关闭，可跳图鉴详情。
// 卡片带学习内容：怎么认、常出产地、对价格的影响（jadeGuide）。

import { useState } from "react";
import { BookOpen, GraduationCap, Sparkles, X } from "lucide-react";
import { CutStoneArt, PieceArt, StoneArt } from "./JadeArt";
import {
  ATLAS_KIND_LABEL,
  ATLAS_TOTALS,
  guideFor,
  type DiscoveryKind,
} from "./game/jadeGuide";
import { fieldByKey, fieldOriginLabel } from "./game/catalog";
import type { AtlasSpecimen } from "./game/atlas";

export interface DiscoveryItem {
  kind: DiscoveryKind;
  key: string;
}

export interface DiscoveryBatch {
  /** unique per batch (piece + timestamp) */
  id: string;
  /** revealed/carved stone, when there is one (skin batches have none) */
  pieceId: number | null;
  fieldKey: string;
  seed: number;
  colorKey: string;
  textureKey: string;
  flawKey: string;
  shapeKey?: string | null;
  /** skin observation specimen (no interior — stone may be unopened) */
  specimen?: AtlasSpecimen | null;
  items: DiscoveryItem[];
  counts: Record<DiscoveryKind, number>;
}

export function DiscoveryCard({
  batch,
  queuedBehind,
  onClose,
  onOpenAtlas,
  onOpenLearningCard,
}: {
  batch: DiscoveryBatch;
  /** how many more batches are waiting behind this one */
  queuedBehind: number;
  onClose: () => void;
  onOpenAtlas: (item: DiscoveryItem) => void;
  /** open this stone's own 学习卡 (it stays available afterwards) */
  onOpenLearningCard?: () => void;
}) {
  const [selected, setSelected] = useState(0);
  const item = batch.items[Math.min(selected, batch.items.length - 1)] ??
    batch.items[0]!;
  const guide = guideFor(item.kind, item.key);
  const field = fieldByKey(batch.fieldKey);
  const progress = batch.items
    .map(
      (it) =>
        `${ATLAS_KIND_LABEL[it.kind].slice(1)} ${batch.counts[it.kind]}/${ATLAS_TOTALS[it.kind]}`,
    )
    .join(" · ");

  return (
    <div
      role="status"
      aria-label={`图鉴新发现：${batch.items.map((it) => guideFor(it.kind, it.key).name).join("、")}`}
      className="rise-in fixed inset-x-3 bottom-24 z-50 mx-auto max-h-[64vh] max-w-md overflow-y-auto rounded-3xl bg-[var(--stage)] p-4 text-[var(--stage-text)] shadow-2xl ring-2 ring-amber-300/70 sm:inset-x-0"
    >
      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          {item.kind === "skin" && field ? (
            <StoneArt
              field={field}
              seed={batch.seed}
              grams={batch.specimen?.grams}
              skinSigns={batch.specimen?.skinSigns}
              rich
              className="h-16 w-16 drop-shadow-xl"
            />
          ) : item.kind === "shape" && batch.shapeKey ? (
            <PieceArt
              colorKey={batch.colorKey}
              textureKey={batch.textureKey}
              flawKey={batch.flawKey}
              shapeKey={item.key}
              seed={batch.seed}
              className="h-16 w-16 drop-shadow-xl"
            />
          ) : item.kind === "set" ? (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f3ead8] font-display text-xl font-bold text-[#a52f21] ring-2 ring-amber-300">
              {guide.seal ?? guide.name.slice(0, 2)}
            </div>
          ) : (
            <CutStoneArt
              colorKey={batch.colorKey}
              textureKey={batch.textureKey}
              flawKey={batch.flawKey}
              seed={batch.seed}
              textureSize={192}
              className="h-16 w-16 drop-shadow-xl"
            />
          )}
          <span className="seal-stamp absolute -right-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-md bg-[#a52f21] font-display text-sm font-bold text-[#f9ecdc] shadow">
            新
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-amber-200">
            <Sparkles className="h-4 w-4" aria-hidden />
            图鉴新发现
            {queuedBehind > 0 && (
              <span className="rounded-full bg-white/12 px-2 py-px text-[11px] font-medium text-emerald-50/85 ring-1 ring-white/20">
                后面还有 {queuedBehind} 批
              </span>
            )}
          </p>
          <p className="font-display mt-0.5 text-lg font-bold leading-snug">
            {batch.items.some((it) => it.kind === "set")
              ? "成套集齐啦："
              : batch.items.every((it) => it.kind === "skin")
                ? "亲手观察到新皮壳："
                : batch.items.every((it) => it.kind === "shape")
                  ? "亲手雕出新造型："
                  : `擦出${batch.items.length > 1 ? ` ${batch.items.length} 样新东西` : "新图鉴"}：`}
            {batch.items.map((it) => guideFor(it.kind, it.key).name).join("、")}
          </p>
          <p className="mt-0.5 text-xs text-emerald-50/75">
            {batch.specimen?.label
              ? `在${batch.specimen.label}上观察到的`
              : field
                ? `这块${fieldOriginLabel(field)}的料子`
                : "这块料子"}
            {" · "}
            {progress}
          </p>
        </div>
        <button
          type="button"
          aria-label="关闭新发现提示"
          onClick={onClose}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 transition active:scale-90"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {batch.items.length > 1 && (
        <div
          className="mt-3 flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="这次擦出的新图鉴"
        >
          {batch.items.map((it, i) => {
            const g = guideFor(it.kind, it.key);
            const active = i === selected;
            return (
              <button
                key={`${it.kind}-${it.key}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`看${ATLAS_KIND_LABEL[it.kind]}${g.name}怎么认`}
                onClick={() => setSelected(i)}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold transition active:scale-95 ${
                  active
                    ? "bg-amber-300 text-amber-950"
                    : "bg-white/12 text-emerald-50 ring-1 ring-white/20"
                }`}
              >
                {ATLAS_KIND_LABEL[it.kind]} · {g.name}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-3 rounded-2xl bg-white/8 p-3 ring-1 ring-white/12">
        <p className="text-sm font-semibold">
          {guide.name}
          <span className="ml-2 text-xs font-normal text-emerald-50/70">
            {guide.category}
          </span>
        </p>
        <p className="mt-1 text-sm leading-relaxed text-emerald-50/90">
          {guide.desc}
        </p>
        <p className="mt-2 text-xs font-semibold text-amber-200">怎么认</p>
        <ul className="mt-0.5 space-y-1 text-sm leading-relaxed text-emerald-50/90">
          {guide.recognize.slice(0, 3).map((line) => (
            <li key={line} className="flex gap-1.5">
              <span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-amber-300" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm leading-relaxed text-emerald-50/90">
          <span className="text-xs font-semibold text-amber-200">{item.kind === "skin" ? "典型产地　" : item.kind === "wonder" ? "怎么遇见　" : item.kind === "shape" ? "怎么收录　" : item.kind === "set" ? "集齐方式　" : item.kind === "origin" ? "所在地　" : item.kind === "jade" ? "代表产地　" : "常出产地　"}</span>
          {guide.origins}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-emerald-50/90">
          <span className="text-xs font-semibold text-amber-200">{item.kind === "skin" ? "预示含义　" : item.kind === "wonder" ? "为什么难得　" : item.kind === "set" ? "奖励　" : item.kind === "origin" ? "印章目标　" : "对价格　"}</span>
          {guide.valueImpact}
        </p>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => onOpenAtlas(item)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-2.5 font-bold text-amber-950 transition active:scale-95"
        >
          <BookOpen className="h-4.5 w-4.5" aria-hidden />
          去图鉴放大看{guide.name}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-white/12 px-5 py-2.5 font-semibold ring-1 ring-white/25 transition active:scale-95"
        >
          {queuedBehind > 0 ? "看下一批" : "继续玩"}
        </button>
      </div>
      {onOpenLearningCard && (
        <button
          type="button"
          onClick={onOpenLearningCard}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full bg-white/12 px-4 py-2.5 text-sm font-semibold ring-1 ring-white/25 transition active:scale-[0.98]"
        >
          <GraduationCap className="h-4 w-4" aria-hidden />
          看这块石头的学习卡（之后随时能重看）
        </button>
      )}
    </div>
  );
}
