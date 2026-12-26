// 每块石头的专属学习卡：石头磨透（>=80%）、身份可知之后，
// 每次擦完都能打开重看——不只在图鉴新发现时出现。擦石页和
// 仓库的已磨透料子卡上都有入口；继续磨到 100% 入口也不会消失。
// 未磨透前绝不渲染这张卡（调用方按 identityRevealed 把关），
// 所以卡里可以放心写颜色/种水/内含的名字。
// 内容：产地、颜色、种水、内含/瑕疵、怎么认（jadeGuide）、
// 为什么买家出这个价（这块料子的真实数字），并可跳图鉴详情
// 放大对照。底部抽屉式，手机上完整可见、可滚动，不挡擦石拖动
// （打开时是模态，关掉就回到原样）。

import { useState } from "react";
import { BookOpen, Coins, GraduationCap, MapPin, X } from "lucide-react";
import { CutStoneArt } from "./JadeArt";
import { techniqueName, type AppraisalRecord } from "./Appraisal";
import { guideFor } from "./game/jadeGuide";
import { jadeKindForField } from "./game/atlas";
import {
  colorByKey,
  fieldByKey,
  fieldOriginLabel,
  fieldPlaceLabel,
  flawByKey,
  textureByKey,
} from "./game/catalog";

export interface LearningCardPiece {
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
  currentBid: number;
  bestBid: number;
}

type LearningKind = "jade" | "origin" | "color" | "texture" | "flaw";
const KIND_TABS: { kind: LearningKind; label: string }[] = [
  { kind: "jade", label: "玉种" },
  { kind: "origin", label: "产地" },
  { kind: "color", label: "颜色" },
  { kind: "texture", label: "种水" },
  { kind: "flaw", label: "内含" },
];

export function LearningCard({
  piece,
  fmt,
  onClose,
  onOpenAtlas,
  appraisalRecords,
}: {
  piece: LearningCardPiece;
  fmt: (n: number) => string;
  onClose: () => void;
  onOpenAtlas: (item: { kind: LearningKind; key: string }) => void;
  appraisalRecords?: AppraisalRecord[];
}) {
  const [kind, setKind] = useState<LearningKind>("color");
  const field = fieldByKey(piece.fieldKey);
  const color = colorByKey(piece.colorKey);
  const texture = textureByKey(piece.textureKey);
  const flaw = flawByKey(piece.flawKey);
  const jadeKind = field ? jadeKindForField(field) : null;
  const keyOf = (k: LearningKind) =>
    k === "jade"
      ? (jadeKind?.key ?? "fei-cui")
      : k === "origin"
        ? piece.fieldKey
        : k === "color"
          ? piece.colorKey
          : k === "texture"
            ? piece.textureKey
            : piece.flawKey;
  const nameOf = (k: LearningKind) =>
    k === "jade"
      ? (jadeKind?.name ?? "翡翠")
      : k === "origin"
        ? (field ? fieldOriginLabel(field) : "产地")
        : k === "color"
          ? color.name
          : k === "texture"
            ? texture.name
            : flaw.name;
  const guide = guideFor(kind, keyOf(kind));
  const coveragePct = Math.round(piece.revealCoverage * 100);
  const profit = piece.currentBid - piece.purchasePrice;
  const multiple =
    piece.listPrice > 0 ? piece.currentBid / piece.listPrice : 1;

  /* 为什么买家出这个价：只用这块料子的真实数字说话 */
  const bidLines: string[] = [
    `买家现在出 ${fmt(piece.currentBid)} 金币，是牌价 ${fmt(piece.listPrice)} 的 ${multiple.toFixed(1)} 倍` +
      (piece.purchasePrice === 0
        ? `；这块是免费领的，卖掉就是纯赚 ${fmt(profit)}。`
        : `；你买入花了 ${fmt(piece.purchasePrice)}，现在卖${profit >= 0 ? `净赚 ${fmt(profit)}` : `亏 ${fmt(-profit)}`}。`),
    `这块明料本身估价约 ${fmt(piece.rawValue)} 金币。买家出价看的是它雕成成品能卖多少，所以磨透之后，出价会围着明料估价上下走，好料能高出一截。`,
    `拆开看：颜色「${color.name}」价值约 ×${color.mult}，种水「${texture.name}」约 ×${texture.mult}，内含「${flaw.name}」约 ×${flaw.mult}，再乘上 ${piece.grams} 克的分量——这几样一起决定了它的身价。`,
  ];
  if (flaw.mult <= 0.72) {
    bidLines.push(
      `最压价的是「${flaw.name}」：买家得躲着它取料、成品率打折，所以出价被狠狠砍了一刀。磨得越透、证明能躲开的地方越多，出价越能往真实身价靠。`,
    );
  } else if (flaw.mult > 1) {
    bidLines.push(
      `「${flaw.name}」不但不压价反而是卖点，买家愿意为这份干净/意境多掏钱。`,
    );
  } else if (flaw.mult < 0.9) {
    bidLines.push(
      `「${flaw.name}」会小小压一点价，雕刻时躲开它，成品价还能找回来。`,
    );
  }
  if (color.mult >= 4 || texture.mult >= 4) {
    bidLines.push(
      `这块料子的${color.mult >= texture.mult ? `颜色「${color.name}」` : `种水「${texture.name}」`}是难得的高货，买家抢着要，出价自然被抬起来。`,
    );
  }
  if (piece.revealCoverage < 0.999) {
    bidLines.push(
      `现在磨开了 ${coveragePct}%，还剩一点皮没磨：没看清的部分买家会留余地。继续磨到 100%，出价就是它明料样子的真实身价，不再带赌性。`,
    );
  } else {
    bidLines.push(
      "皮已经磨干净了，这个出价就是它明料样子的真实身价，不再带赌性；想卖得更高，就靠放造型雕成成品。",
    );
  }
  if (piece.bestBid > piece.currentBid) {
    bidLines.push(
      `提醒一句：买家最高曾经出到 ${fmt(piece.bestBid)} 金币，现在的出价比最高点低了——擦石就是这样，见好就收也是一种本事。`,
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`学习卡：${texture.name}${color.name}明料`}
      onClick={onClose}
    >
      <div
        className="rise-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--stage)] p-5 pb-safe text-[var(--stage-text)] shadow-2xl ring-2 ring-amber-300/60 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头：这块料子是谁 */}
        <div className="flex items-start gap-3">
          <CutStoneArt
            colorKey={piece.colorKey}
            textureKey={piece.textureKey}
            flawKey={piece.flawKey}
            seed={piece.seed}
            textureSize={256}
            className="h-20 w-20 shrink-0 drop-shadow-xl"
          />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-amber-200">
              <GraduationCap className="h-4 w-4" aria-hidden />
              学习卡 · 这块石头
            </p>
            <h3 className="font-display mt-0.5 text-xl font-bold leading-snug">
              {texture.name}
              {color.name}明料
            </h3>
            <p className="mt-0.5 flex items-center gap-1 text-sm text-emerald-50/80">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {field
                ? `${fieldOriginLabel(field)} · ${field.kind}`
                : "产地不详"}
              {" · "}
              {piece.grams} 克 · 已磨开 {coveragePct}%
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭学习卡"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 transition active:scale-90"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        {field && (
          <p className="mt-3 rounded-2xl bg-white/8 px-3.5 py-2.5 text-sm leading-relaxed text-emerald-50/90 ring-1 ring-white/12">
            <span className="text-xs font-semibold text-amber-200">
              产地　{fieldPlaceLabel(field)}
            </span>
            <br />
            {field.specialty}。这块料子的皮壳是「{field.skinDesc}」，
            磨开里面是{color.name}配{texture.name}，
            {flaw.key === "perfect"
              ? "干干净净没有瑕疵"
              : `带${flaw.name}`}
            。
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="这块料子的特征">
          {[
            ...(jadeKind ? [`玉种 · ${jadeKind.name}`] : []),
            `颜色 · ${color.name}（${color.rarity}）`,
            `种水 · ${texture.name}`,
            `内含 · ${flaw.name}`,
          ].map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-emerald-50 ring-1 ring-white/20"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* 怎么认：玉种 / 产地 / 颜色 / 种水 / 内含 五个小签 */}
        <div
          className="mt-4 grid grid-cols-5 gap-1 rounded-full bg-black/25 p-1 ring-1 ring-white/15"
          role="tablist"
          aria-label="学习这块料子的玉种、产地、颜色、种水和内含"
        >
          {KIND_TABS.map(({ kind: k, label }) => {
            const active = kind === k;
            const name = nameOf(k);
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`怎么认${label}${name}`}
                onClick={() => setKind(k)}
                className={`truncate rounded-full px-2 py-2 text-sm font-semibold transition active:scale-95 ${
                  active
                    ? "bg-amber-300 text-amber-950"
                    : "text-emerald-50/85"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-2xl bg-white/8 p-3.5 ring-1 ring-white/12">
          <p className="text-sm font-semibold">
            {guide.name}
            <span className="ml-2 text-xs font-normal text-emerald-50/70">
              {guide.category}
            </span>
          </p>
          <p className="mt-1 text-sm leading-relaxed text-emerald-50/90">
            {guide.desc}
          </p>
          <p className="mt-2.5 text-xs font-semibold text-amber-200">怎么认</p>
          <ul className="mt-1 space-y-1.5 text-sm leading-relaxed text-emerald-50/90">
            {guide.recognize.map((line) => (
              <li key={line} className="flex gap-1.5">
                <span
                  aria-hidden
                  className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-amber-300"
                />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-sm leading-relaxed text-emerald-50/90">
            <span className="text-xs font-semibold text-amber-200">常出产地　</span>
            {guide.origins}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-emerald-50/90">
            <span className="text-xs font-semibold text-amber-200">对价格　</span>
            {guide.valueImpact}
          </p>
          <button
            type="button"
            onClick={() => onOpenAtlas({ kind, key: keyOf(kind) })}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-white/12 px-4 py-2.5 text-sm font-semibold ring-1 ring-white/25 transition active:scale-[0.98]"
          >
            <BookOpen className="h-4 w-4" aria-hidden />
            去图鉴放大看{guide.name}，和别的对照
          </button>
        </div>

        {/* 鉴定复盘：之前的判断对不对、为什么 */}
        <div className="mt-3 rounded-2xl bg-white/8 p-3.5 ring-1 ring-white/12">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-200">
            <GraduationCap className="h-4 w-4" aria-hidden />
            鉴定复盘
          </p>
          {!appraisalRecords || appraisalRecords.length === 0 ? (
            <p className="mt-1.5 text-sm leading-relaxed text-emerald-50/90">
              这块磨开前没鉴定过。下次买石前或擦石中先看皮壳、打灯、开窗，
              把判断记下来，磨透后这里会逐条复盘：哪条线索靠谱，哪条把你带偏了。
            </p>
          ) : (
            <div className="mt-2 space-y-2.5">
              <p className="text-sm text-emerald-50/85">
                真相：{texture.name} · {color.name} · {flaw.name}。下面是磨开前你的判断和复盘。
              </p>
              {appraisalRecords.map((r) => (
                <div key={r.id} className="rounded-2xl bg-black/25 p-3 ring-1 ring-white/10">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {techniqueName(r.technique)}
                    <span className="text-xs font-normal text-emerald-50/70">
                      当时把握 {r.confidence}%
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        !r.reviewed
                          ? "bg-white/15 text-emerald-50"
                          : r.correct
                            ? "bg-emerald-400 text-emerald-950"
                            : "bg-amber-300 text-amber-950"
                      }`}
                    >
                      {!r.reviewed
                        ? "等磨透复盘"
                        : r.correct
                          ? "判断对了"
                          : (r.reviewText ?? "").includes("判断接近")
                            ? "判断接近"
                            : "误判了"}
                    </span>
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-emerald-50/90">
                    当时判断：{r.judgment}
                  </p>
                  {r.reviewText && (
                    <p className="mt-1 text-sm leading-relaxed text-emerald-50/90">
                      复盘：{r.reviewText}
                    </p>
                  )}
                  <p className="mt-1 text-sm leading-relaxed text-amber-100/90">
                    下次注意：{r.nextTip}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 为什么买家出这个价 */}
        <div className="mt-3 rounded-2xl bg-black/25 p-3.5 ring-1 ring-amber-300/30">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-200">
            <Coins className="h-4 w-4" aria-hidden />
            为什么买家出 {fmt(piece.currentBid)} 金币
          </p>
          <div className="mt-1.5 space-y-1.5 text-sm leading-relaxed text-emerald-50/90">
            {bidLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-full bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-3 font-bold text-amber-950 transition active:scale-[0.98]"
        >
          学完了，回去继续
        </button>
        <p className="mt-2 text-center text-xs text-emerald-50/60">
          这张卡一直在这块石头身上：擦石页和仓库里随时能打开重看。
        </p>
      </div>
    </div>
  );
}
