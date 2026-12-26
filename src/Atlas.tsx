// 图鉴：八册（玉种/皮壳/产地/奇观/颜色/种水/内含/造型）+ 成套证书。
// 每条记录首次收录日期、累计数量和最佳标本；未收录的颜色/种水/内含
// 不露名字，皮壳/奇观只露名字和解锁方法，绝不剧透未磨开的石头内部。

import { useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Gem,
  Landmark,
  Layers,
  MapPin,
  Palette,
  Search,
  Shapes,
  Sparkles,
  Stamp,
  X,
  ZoomIn,
} from "lucide-react";
import type { ApiResponse } from "./api";
import type { api } from "./api";
import { CutStoneArt, PieceArt, StoneArt } from "./JadeArt";
import { Zoomable } from "./FinishedAlbum";
import {
  COLOR_FAMILIES,
  COLORS,
  FIELDS,
  FIELD_AREAS,
  FLAWS,
  SHAPE_CATEGORIES,
  SHAPES,
  TEXTURE_GROUPS,
  TEXTURES,
  colorByKey,
  fieldByKey,
  fieldOriginLabel,
  fieldPlaceLabel,
  flawByKey,
  shapeByKey,
  textureByKey,
} from "./game/catalog";
import {
  COLLECTION_LABEL,
  COLLECTION_TOTALS,
  JADE_KINDS,
  SKIN_ENTRIES,
  WONDERS,
  jadeKindByKey,
  skinEntryByKey,
  wonderByKey,
  type CollectionKind,
} from "./game/atlas";
import { guideFor, type DiscoveryKind } from "./game/jadeGuide";

export type AtlasData = ApiResponse<typeof api, "getState">["atlas"];
export type AtlasEntry = AtlasData["entries"][number];
export type AtlasSection = "overview" | CollectionKind;

export interface AtlasDetailState {
  kind: DiscoveryKind;
  key: string;
  siblings: string[];
}

const SECTION_META: {
  key: AtlasSection;
  label: string;
  short: string;
  icon: typeof BookOpen;
  blurb: string;
}[] = [
  { key: "overview", label: "总览·成套", short: "总览", icon: Award, blurb: "证书、印章和收藏家称号" },
  { key: "jade", label: "玉种册", short: "玉种册", icon: Gem, blurb: "翡翠、和田、岫玉、独山……每种玉的质感光泽" },
  { key: "skin", label: "皮壳图鉴", short: "皮壳", icon: Layers, blurb: "亲手标记命中才解锁，练眼力" },
  { key: "origin", label: "产地图鉴", short: "产地", icon: MapPin, blurb: "36 个产地，集齐招牌货盖印" },
  { key: "wonder", label: "奇观册", short: "奇观册", icon: Sparkles, blurb: "猫眼、起荧、起胶、雪花棉……" },
  { key: "color", label: "颜色", short: "颜色", icon: Palette, blurb: `${COLORS.length} 种颜色，擦出来才露名字` },
  { key: "texture", label: "种水", short: "种水", icon: Droplets, blurb: `${TEXTURES.length} 种种水，从干白到龙石` },
  { key: "flaw", label: "内含", short: "内含", icon: BookOpen, blurb: `${FLAWS.length} 种内含与瑕疵` },
  { key: "shape", label: "造型册", short: "造型册", icon: Shapes, blurb: `${SHAPES.length} 种造型，亲手雕出才收录` },
];

function entryMap(atlas: AtlasData): Map<string, AtlasEntry> {
  return new Map(atlas.entries.map((e) => [`${e.kind}:${e.key}`, e]));
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function specimenLabel(entry: AtlasEntry, fmt: (n: number) => string): string {
  const b = entry.best;
  if (entry.kind === "skin") return b.label ?? "观察到的原石";
  const field = fieldByKey(b.fieldKey);
  const parts = [
    field ? fieldOriginLabel(field) : "",
    b.textureKey ? textureByKey(b.textureKey).name : "",
    b.colorKey ? colorByKey(b.colorKey).name : "",
    b.shapeKey ? (shapeByKey(b.shapeKey)?.name ?? "") : "",
    b.flawKey ? flawByKey(b.flawKey).name : "",
    `${b.grams}克`,
    b.value ? `约 ${fmt(b.value)} 金币` : "",
    b.craft ? `雕工 ${(b.craft * 100).toFixed(0)}` : "",
  ].filter(Boolean);
  return parts.join(" · ");
}

function hashSeed(text: string): number {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 100000;
  return h;
}

/** Art for one atlas entry: the player's best specimen when collected,
 *  otherwise a labelled exemplar (public books) or a locked silhouette. */
export function AtlasEntryArt({
  kind,
  entryKey,
  entry,
  size = 160,
  className = "h-16 w-16",
  wet = false,
}: {
  kind: CollectionKind;
  entryKey: string;
  entry?: AtlasEntry;
  size?: number;
  className?: string;
  wet?: boolean;
}) {
  const best = entry?.best;
  const locked = !entry;
  if (kind === "skin") {
    const skin = skinEntryByKey(entryKey);
    const field =
      fieldByKey(best?.fieldKey ?? skin?.fieldKey ?? "mu-na") ?? FIELDS[0]!;
    return (
      <StoneArt
        field={field}
        seed={best?.seed ?? skin?.seed ?? 9101}
        grams={best?.grams}
        skinSigns={best?.skinSigns ?? skin?.signs}
        rich={size >= 384}
        wet={wet}
        className={`${className} ${locked ? "opacity-45 grayscale" : ""}`}
      />
    );
  }
  if (kind === "shape") {
    return (
      <PieceArt
        colorKey={best?.colorKey ?? "yang-green"}
        textureKey={best?.textureKey ?? "ice"}
        flawKey={best?.flawKey ?? "perfect"}
        shapeKey={entryKey}
        seed={best?.seed ?? hashSeed(entryKey)}
        rich={size >= 384}
        wet={wet}
        className={`${className} ${locked ? "opacity-45 grayscale" : ""}`}
      />
    );
  }
  let colorKey = best?.colorKey ?? "yang-green";
  let textureKey = best?.textureKey ?? "ice";
  let flawKey = best?.flawKey ?? "perfect";
  let seed = best?.seed ?? hashSeed(entryKey);
  if (!best) {
    if (kind === "color") {
      colorKey = entryKey;
      textureKey = "ice";
      flawKey = "perfect";
      seed = COLORS.findIndex((c) => c.key === entryKey) * 137 + 41;
    } else if (kind === "texture") {
      colorKey = "yang-green";
      textureKey = entryKey;
      flawKey = "perfect";
      seed = TEXTURES.findIndex((t) => t.key === entryKey) * 89 + 13;
    } else if (kind === "flaw") {
      colorKey = "yang-green";
      textureKey = "ice";
      flawKey = entryKey;
      seed = FLAWS.findIndex((f) => f.key === entryKey) * 211 + 7;
    } else if (kind === "jade") {
      const jade = jadeKindByKey(entryKey);
      if (jade) {
        colorKey = jade.colorKey;
        textureKey = jade.textureKey;
        flawKey = jade.flawKey;
        seed = jade.seed;
      }
    } else if (kind === "wonder") {
      const wonder = wonderByKey(entryKey);
      if (wonder) {
        colorKey = wonder.colorKey;
        textureKey = wonder.textureKey;
        flawKey = wonder.flawKey;
        seed = wonder.seed;
      }
    } else if (kind === "origin") {
      const field = fieldByKey(entryKey);
      if (field) {
        colorKey = field.favorColors[0] ?? "yang-green";
        textureKey = field.favorTextures[0] ?? "nuo-ice";
        flawKey = "perfect";
        seed = hashSeed(entryKey) + 5000;
      }
    }
  }
  const hideIdentity =
    locked && (kind === "color" || kind === "texture" || kind === "flaw");
  if (hideIdentity && kind !== "texture") {
    return (
      <div
        className={`mx-auto flex items-center justify-center rounded-full bg-[var(--border)] font-display text-xl text-[var(--dim)] ${className}`}
        aria-hidden
      >
        ?
      </div>
    );
  }
  return (
    <CutStoneArt
      colorKey={colorKey}
      textureKey={textureKey}
      flawKey={flawKey}
      seed={seed}
      textureSize={size}
      wet={wet}
      className={`${className} ${locked ? "opacity-45 grayscale" : ""}`}
    />
  );
}

function RecordLine({
  entry,
  fmt,
}: {
  entry?: AtlasEntry;
  fmt: (n: number) => string;
}) {
  if (!entry) return null;
  return (
    <p className="mt-1 text-[11px] leading-snug text-[var(--dim)]">
      已收 {entry.count} 次 · 首次 {fmtDate(entry.firstSeenAt)}
      {entry.firstGameDay ? `（第 ${entry.firstGameDay} 天）` : ""}
      <br />
      最佳标本：{specimenLabel(entry, fmt)}
    </p>
  );
}

function SealStamp({ text, small = false }: { text: string; small?: boolean }) {
  return (
    <span
      className={`seal-stamp inline-flex shrink-0 rotate-[-4deg] items-center justify-center rounded-md bg-[#a52f21] font-display font-bold text-[#f9ecdc] shadow ${
        small ? "h-7 min-w-7 px-1 text-xs" : "h-10 min-w-10 px-1.5 text-base"
      }`}
      aria-label={`印章 ${text}`}
    >
      {text}
    </span>
  );
}

export function Atlas({
  atlas,
  fmt,
  section,
  onSectionChange,
  onOpenDetail,
}: {
  atlas: AtlasData;
  fmt: (n: number) => string;
  section: AtlasSection;
  onSectionChange: (section: AtlasSection) => void;
  onOpenDetail: (detail: AtlasDetailState) => void;
}) {
  const entries = useMemo(() => entryMap(atlas), [atlas]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "found" | "missing">("all");
  const q = query.trim();
  const match = (visibleName: string, found: boolean) => {
    if (filter === "found" && !found) return false;
    if (filter === "missing" && found) return false;
    if (q && !visibleName.includes(q)) return false;
    return true;
  };
  const open = (kind: CollectionKind, key: string, siblings: string[]) =>
    onOpenDetail({ kind, key, siblings });
  const foundSiblings = (kind: CollectionKind, keys: string[]) =>
    keys.filter((k) => entries.has(`${kind}:${k}`));

  const pct = Math.round((atlas.found / Math.max(1, atlas.total)) * 100);

  return (
    <div>
      {/* 总览头：完成度、印章、称号 */}
      <div className="mt-3 rounded-3xl bg-[var(--stage)] p-4 text-[var(--stage-text)] shadow-lg">
        <div className="flex items-center gap-3">
          <div
            className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full"
            style={{
              background: `conic-gradient(#d9b26a ${pct * 3.6}deg, rgba(255,255,255,.14) 0deg)`,
            }}
            role="img"
            aria-label={`图鉴完成度 ${pct}%`}
          >
            <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-[var(--stage)]">
              <span className="font-display text-lg font-bold leading-none">{pct}%</span>
              <span className="mt-0.5 text-[10px] text-emerald-50/70">完成度</span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-bold">
              {atlas.title}
              <span className="ml-2 text-sm font-medium text-amber-200">
                {atlas.found}/{atlas.total} 条
              </span>
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-emerald-50/85">
              <Stamp className="h-4 w-4 text-amber-300" aria-hidden />
              成套印章 {atlas.seals} 枚 · 证书 {atlas.sets.filter((s) => s.complete).length} 张
            </p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-50/70">
              擦石磨透收颜色、种水、内含、玉种、产地、奇观；看皮壳亲手标记收皮壳；亲手雕刻收造型。重复开到更好的，最佳标本自动换新。
            </p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {(Object.keys(COLLECTION_TOTALS) as CollectionKind[]).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => onSectionChange(kind)}
              aria-label={`看${COLLECTION_LABEL[kind]}册，${atlas.counts[kind]}/${COLLECTION_TOTALS[kind]}`}
              className="rounded-2xl bg-white/8 px-2 py-2 text-center ring-1 ring-white/12 transition active:scale-95"
            >
              <span className="block font-display text-base font-bold tabular-nums">
                {atlas.counts[kind]}
                <span className="text-xs font-medium text-emerald-50/60">
                  /{COLLECTION_TOTALS[kind]}
                </span>
              </span>
              <span className="text-[11px] text-emerald-50/75">
                {COLLECTION_LABEL[kind]}
              </span>
              <span className="mt-1 block h-1 overflow-hidden rounded-full bg-white/15">
                <span
                  className="block h-full rounded-full bg-amber-300"
                  style={{
                    width: `${Math.round((atlas.counts[kind] / COLLECTION_TOTALS[kind]) * 100)}%`,
                  }}
                />
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 分册导航 */}
      <div
        className="mt-3 grid grid-cols-3 gap-1.5"
        role="tablist"
        aria-label="图鉴分册"
      >
        {SECTION_META.map(({ key, label, short, icon: Icon }) => {
          const active = section === key;
          const count =
            key === "overview"
              ? `${atlas.seals} 印`
              : `${atlas.counts[key]}/${COLLECTION_TOTALS[key]}`;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`${label}，${count}`}
              onClick={() => onSectionChange(key)}
              className={`flex items-center justify-center gap-1 rounded-full px-1.5 py-2 text-[13px] font-semibold ring-1 transition active:scale-95 ${
                active
                  ? "bg-[var(--accent)] text-[var(--on-accent)] ring-[var(--accent)]"
                  : "bg-[var(--surface)] text-[var(--dim)] ring-[var(--border)]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">{short}</span>
              <span className="shrink-0 text-[11px] tabular-nums opacity-80">
                {count}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-sm text-[var(--dim)]">
        {SECTION_META.find((s) => s.key === section)?.blurb}
      </p>

      {section !== "overview" && (
        <div className="mt-3 flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">搜索图鉴</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dim)]"
              aria-hidden
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索已露名字的条目"
              className="w-full rounded-full bg-[var(--surface)] py-2.5 pl-9 pr-3 text-sm ring-1 ring-[var(--border)] outline-none focus:ring-[var(--accent)]"
            />
          </label>
          <div
            className="flex shrink-0 rounded-full bg-[var(--surface-2)] p-1 ring-1 ring-[var(--border)]"
            role="group"
            aria-label="筛选收录状态"
          >
            {(
              [
                ["all", "全部"],
                ["found", "已收"],
                ["missing", "未收"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                  filter === key
                    ? "bg-[var(--surface)] shadow-sm"
                    : "text-[var(--dim)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {section === "overview" && (
        <OverviewSets atlas={atlas} />
      )}

      {section === "jade" && (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {JADE_KINDS.filter((j) =>
            match(j.name, entries.has(`jade:${j.key}`)),
          ).map((jade) => {
            const entry = entries.get(`jade:${jade.key}`);
            return (
              <button
                key={jade.key}
                type="button"
                aria-label={`查看${jade.name}详情${entry ? "，已收录" : "，未收录"}`}
                onClick={() =>
                  open("jade", jade.key, foundSiblings("jade", JADE_KINDS.map((j) => j.key)))
                }
                className={`flex gap-3 rounded-3xl p-3.5 text-left ring-1 ring-[var(--border)] transition active:scale-[0.99] ${
                  entry ? "bg-[var(--surface)]" : "bg-[var(--surface-2)]"
                }`}
              >
                <AtlasEntryArt
                  kind="jade"
                  entryKey={jade.key}
                  entry={entry}
                  className="h-20 w-20 shrink-0"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="font-display text-base font-bold">{jade.name}</span>
                    <span
                      className={`rounded-full px-2 py-px text-[11px] font-semibold ${
                        entry
                          ? "bg-[var(--accent)] text-[var(--on-accent)]"
                          : "bg-[var(--border)] text-[var(--dim)]"
                      }`}
                    >
                      {entry ? `已收 ${entry.count} 次` : "未收录"}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-[var(--dim)]">
                    {jade.mineral}
                    <br />
                    质感：{jade.textureFeel}
                    <br />
                    光泽：{jade.luster}
                    <br />
                    常见色：{jade.commonColors.map((c) => colorByKey(c).name).join("、")}
                  </span>
                  <RecordLine entry={entry} fmt={fmt} />
                </span>
                <ZoomIn className="h-4 w-4 shrink-0 text-[var(--dim)]" aria-hidden />
              </button>
            );
          })}
        </div>
      )}

      {section === "skin" &&
        (["皮壳类型", "皮壳特征"] as const).map((group) => (
          <div key={group} className="mt-5">
            <div className="flex items-baseline gap-2">
              <h4 className="font-display text-base font-semibold">{group}</h4>
              <span className="text-xs tabular-nums text-[var(--dim)]">
                {SKIN_ENTRIES.filter((s) => s.group === group && entries.has(`skin:${s.key}`)).length}
                /{SKIN_ENTRIES.filter((s) => s.group === group).length}
              </span>
              <span className="h-px flex-1 bg-[var(--border)]" />
            </div>
            <p className="mt-1 text-xs text-[var(--dim)]">
              {group === "皮壳类型"
                ? "提交一次看皮壳鉴定，就收录你亲手看过的那种皮。"
                : "必须在鉴定台放大观察、选对标记并标中，才收录——猜中不算，标错不算。"}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {SKIN_ENTRIES.filter(
                (s) => s.group === group && match(s.name, entries.has(`skin:${s.key}`)),
              ).map((skin) => {
                const entry = entries.get(`skin:${skin.key}`);
                return (
                  <button
                    key={skin.key}
                    type="button"
                    aria-label={`查看${skin.name}详情${entry ? "，已收录" : "，未收录"}`}
                    onClick={() =>
                      open("skin", skin.key, foundSiblings("skin", SKIN_ENTRIES.map((s) => s.key)))
                    }
                    className={`relative rounded-2xl p-3 text-center ring-1 ring-[var(--border)] transition active:scale-[0.98] ${
                      entry ? "bg-[var(--surface)]" : "bg-[var(--surface-2)]"
                    }`}
                  >
                    <AtlasEntryArt
                      kind="skin"
                      entryKey={skin.key}
                      entry={entry}
                      className="mx-auto h-20 w-20"
                    />
                    <p className="mt-1 text-sm font-semibold">
                      {skin.name}
                      {!entry && <span className="ml-1 text-xs font-medium text-[var(--dim)]">未解锁</span>}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--dim)]">
                      {entry ? skin.meaning : skin.unlockHint}
                    </p>
                    <RecordLine entry={entry} fmt={fmt} />
                  </button>
                );
              })}
            </div>
          </div>
        ))}

      {section === "origin" &&
        FIELD_AREAS.map((area) => {
          const fields = FIELDS.filter(
            (f) => f.area === area && match(f.name, entries.has(`origin:${f.key}`)),
          );
          if (fields.length === 0) return null;
          return (
            <div key={area} className="mt-5">
              <div className="flex items-baseline gap-2">
                <h4 className="font-display text-base font-semibold">{area}</h4>
                <span className="text-xs tabular-nums text-[var(--dim)]">
                  {FIELDS.filter((f) => f.area === area && entries.has(`origin:${f.key}`)).length}
                  /{FIELDS.filter((f) => f.area === area).length}
                </span>
                <span className="h-px flex-1 bg-[var(--border)]" />
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {fields.map((field) => {
                  const entry = entries.get(`origin:${field.key}`);
                  const sig = atlas.originSignatures.find(
                    (s) => s.fieldKey === field.key,
                  );
                  return (
                    <button
                      key={field.key}
                      type="button"
                      aria-label={`查看${fieldOriginLabel(field)}详情${entry ? "，已收录" : "，未收录"}${sig?.complete ? "，招牌印已集齐" : ""}`}
                      onClick={() =>
                        open("origin", field.key, foundSiblings("origin", FIELDS.map((f) => f.key)))
                      }
                      className={`relative flex gap-3 rounded-3xl p-3.5 text-left ring-1 ring-[var(--border)] transition active:scale-[0.99] ${
                        entry ? "bg-[var(--surface)]" : "bg-[var(--surface-2)]"
                      }`}
                    >
                      <AtlasEntryArt
                        kind="origin"
                        entryKey={field.key}
                        entry={entry}
                        className="h-20 w-20 shrink-0"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="font-display text-base font-bold">
                            {fieldOriginLabel(field)}
                          </span>
                          {field.famous && (
                            <span className="rounded-full bg-amber-400/25 px-2 py-px text-[11px] font-semibold text-[var(--gold)] ring-1 ring-amber-400/50">
                              名产地
                            </span>
                          )}
                          {sig?.complete && <SealStamp text={field.name.slice(0, 2)} small />}
                        </span>
                        <span className="mt-0.5 block text-xs text-[var(--dim)]">
                          {fieldPlaceLabel(field)} · {field.skinDesc}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-[var(--dim)]">
                          {field.specialty}
                        </span>
                        {sig && (
                          <span className="mt-2 block text-xs leading-relaxed">
                            <span className="font-semibold text-[var(--gold)]">
                              招牌色 {Math.min(sig.colorKeys.length, sig.colorGoal)}/{sig.colorGoal}
                            </span>
                            <span className="text-[var(--dim)]">
                              {sig.colorKeys.length
                                ? ` 已收 ${sig.colorKeys.map((c) => colorByKey(c).name).join("、")}`
                                : ` 常出 ${field.favorColors.slice(0, 3).map((c) => colorByKey(c).name).join("、")}`}
                            </span>
                            <br />
                            <span className="font-semibold text-[var(--gold)]">
                              招牌种水 {Math.min(sig.textureKeys.length, sig.textureGoal)}/{sig.textureGoal}
                            </span>
                            <span className="text-[var(--dim)]">
                              {sig.textureKeys.length
                                ? ` 已收 ${sig.textureKeys.map((t) => textureByKey(t).name).join("、")}`
                                : ` 常出 ${field.favorTextures.slice(0, 2).map((t) => textureByKey(t).name).join("、")}`}
                            </span>
                            {sig.complete && (
                              <span className="mt-0.5 block font-semibold text-[#a52f21]">
                                招牌货集齐，产地印章已盖上证书
                              </span>
                            )}
                          </span>
                        )}
                        <RecordLine entry={entry} fmt={fmt} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

      {section === "wonder" && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {WONDERS.filter((w) => match(w.name, entries.has(`wonder:${w.key}`))).map(
            (wonder) => {
              const entry = entries.get(`wonder:${wonder.key}`);
              return (
                <button
                  key={wonder.key}
                  type="button"
                  aria-label={`查看${wonder.name}详情${entry ? "，已收录" : "，未收录"}`}
                  onClick={() =>
                    open("wonder", wonder.key, foundSiblings("wonder", WONDERS.map((w) => w.key)))
                  }
                  className={`relative rounded-2xl p-3 text-center ring-1 ring-[var(--border)] transition active:scale-[0.98] ${
                    entry ? "bg-[var(--surface)]" : "bg-[var(--surface-2)]"
                  }`}
                >
                  <AtlasEntryArt
                    kind="wonder"
                    entryKey={wonder.key}
                    entry={entry}
                    className="mx-auto h-20 w-20"
                  />
                  <p className="mt-1 text-sm font-semibold">
                    {wonder.name}
                    {!entry && <span className="ml-1 text-xs font-medium text-[var(--dim)]">未遇见</span>}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--dim)]">
                    {entry ? wonder.desc : wonder.unlockHint}
                  </p>
                  <RecordLine entry={entry} fmt={fmt} />
                </button>
              );
            },
          )}
        </div>
      )}

      {section === "color" &&
        COLOR_FAMILIES.map((family) => {
          const familyColors = COLORS.filter((c) => c.family === family)
            .sort((a, b) => a.mult - b.mult)
            .filter((c) =>
              match(
                entries.has(`color:${c.key}`) ? c.name : "未发现",
                entries.has(`color:${c.key}`),
              ),
            );
          if (familyColors.length === 0) return null;
          const allFamily = COLORS.filter((c) => c.family === family);
          return (
            <div key={family} className="mt-5">
              <div className="flex items-baseline gap-2">
                <h4 className="font-display text-base font-semibold">{family}</h4>
                <span className="text-xs tabular-nums text-[var(--dim)]">
                  {allFamily.filter((c) => entries.has(`color:${c.key}`)).length}/{allFamily.length}
                </span>
                <span className="h-px flex-1 bg-[var(--border)]" />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
                {familyColors.map((c) => {
                  const entry = entries.get(`color:${c.key}`);
                  return (
                    <button
                      key={c.key}
                      type="button"
                      aria-label={entry ? `放大查看${c.name}的细节` : "未发现的颜色"}
                      onClick={() =>
                        open("color", c.key, foundSiblings("color", allFamily.map((x) => x.key)))
                      }
                      className={`relative rounded-2xl p-3 text-center ring-1 ring-[var(--border)] transition active:scale-[0.98] ${
                        entry ? "bg-[var(--surface)]" : "bg-[var(--surface-2)] opacity-80"
                      }`}
                    >
                      <AtlasEntryArt kind="color" entryKey={c.key} entry={entry} className="mx-auto h-16 w-16" />
                      <p className="mt-1 text-sm font-medium">{entry ? c.name : "未发现"}</p>
                      <p className="text-[11px] text-[var(--dim)]">{c.rarity}</p>
                      {entry && (
                        <p className="mt-1 text-[11px] leading-snug text-[var(--dim)]">
                          已收 {entry.count} 次
                          <br />
                          首次 {fmtDate(entry.firstSeenAt)}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

      {section === "texture" &&
        TEXTURE_GROUPS.map((group) => {
          const groupTextures = TEXTURES.filter((t) => t.group === group)
            .sort((a, b) => b.mult - a.mult)
            .filter((t) =>
              match(
                entries.has(`texture:${t.key}`) ? t.name : "未发现",
                entries.has(`texture:${t.key}`),
              ),
            );
          if (groupTextures.length === 0) return null;
          const allGroup = TEXTURES.filter((t) => t.group === group);
          return (
            <div key={group} className="mt-5">
              <div className="flex items-baseline gap-2">
                <h4 className="font-display text-base font-semibold">{group}</h4>
                <span className="text-xs tabular-nums text-[var(--dim)]">
                  {allGroup.filter((t) => entries.has(`texture:${t.key}`)).length}/{allGroup.length}
                </span>
                <span className="h-px flex-1 bg-[var(--border)]" />
              </div>
              <div className="mt-3 overflow-hidden rounded-2xl bg-[var(--surface)] ring-1 ring-[var(--border)]">
                {groupTextures.map((t) => {
                  const entry = entries.get(`texture:${t.key}`);
                  return (
                    <button
                      key={t.key}
                      type="button"
                      aria-label={entry ? `放大查看${t.name}的细节` : "未发现的种水"}
                      onClick={() =>
                        open("texture", t.key, foundSiblings("texture", allGroup.map((x) => x.key)))
                      }
                      className="flex w-full items-center gap-3 border-b border-[var(--border)] px-4 py-3 text-left transition last:border-b-0 active:bg-[var(--surface-2)]"
                    >
                      <AtlasEntryArt kind="texture" entryKey={t.key} entry={entry} className="h-11 w-11 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{entry ? t.name : "？？种"}</span>
                        <span className="block text-xs leading-relaxed text-[var(--dim)]">
                          {entry
                            ? `${t.desc} · 已收 ${entry.count} 次 · 首次 ${fmtDate(entry.firstSeenAt)}`
                            : "还没磨出来过，继续擦石吧"}
                        </span>
                        <span className="mt-1.5 block h-1.5 w-full max-w-40 overflow-hidden rounded-full bg-[var(--surface-2)]">
                          <span
                            className="block h-full rounded-full bg-[var(--accent)]"
                            style={{ width: `${Math.max(4, Math.round(t.clarity * 100))}%` }}
                          />
                        </span>
                      </span>
                      <span className="shrink-0 text-sm tabular-nums text-[var(--gold)]">
                        ×{t.mult}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

      {section === "flaw" && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[...FLAWS]
            .sort((a, b) => b.mult - a.mult)
            .filter((f) =>
              match(
                entries.has(`flaw:${f.key}`) ? f.name : "未发现",
                entries.has(`flaw:${f.key}`),
              ),
            )
            .map((f) => {
              const entry = entries.get(`flaw:${f.key}`);
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-label={entry ? `放大查看${f.name}的细节` : "未发现的内含"}
                  onClick={() =>
                    open("flaw", f.key, foundSiblings("flaw", FLAWS.map((x) => x.key)))
                  }
                  className={`relative rounded-2xl p-3 text-center ring-1 ring-[var(--border)] transition active:scale-[0.98] ${
                    entry ? "bg-[var(--surface)]" : "bg-[var(--surface-2)] opacity-80"
                  }`}
                >
                  <AtlasEntryArt kind="flaw" entryKey={f.key} entry={entry} className="mx-auto h-16 w-16" />
                  <p className="mt-1 text-sm font-medium">{entry ? f.name : "未发现"}</p>
                  {entry && (
                    <>
                      <p className="mt-1 text-[11px] leading-snug text-[var(--dim)]">{f.desc}</p>
                      <RecordLine entry={entry} fmt={fmt} />
                    </>
                  )}
                </button>
              );
            })}
        </div>
      )}

      {section === "shape" &&
        SHAPE_CATEGORIES.map((cat) => {
          const shapes = SHAPES.filter(
            (s) => s.cat === cat && match(s.name, entries.has(`shape:${s.key}`)),
          );
          if (shapes.length === 0) return null;
          const allCat = SHAPES.filter((s) => s.cat === cat);
          return (
            <div key={cat} className="mt-5">
              <div className="flex items-baseline gap-2">
                <h4 className="font-display text-base font-semibold">{cat}</h4>
                <span className="text-xs tabular-nums text-[var(--dim)]">
                  {allCat.filter((s) => entries.has(`shape:${s.key}`)).length}/{allCat.length}
                </span>
                <span className="h-px flex-1 bg-[var(--border)]" />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
                {shapes.map((shape) => {
                  const entry = entries.get(`shape:${shape.key}`);
                  return (
                    <button
                      key={shape.key}
                      type="button"
                      aria-label={`查看${shape.name}详情${entry ? "，已雕过" : "，还没雕过"}`}
                      onClick={() =>
                        open("shape", shape.key, foundSiblings("shape", allCat.map((x) => x.key)))
                      }
                      className={`relative rounded-2xl p-3 text-center ring-1 ring-[var(--border)] transition active:scale-[0.98] ${
                        entry ? "bg-[var(--surface)]" : "bg-[var(--surface-2)]"
                      }`}
                    >
                      <AtlasEntryArt kind="shape" entryKey={shape.key} entry={entry} className="mx-auto h-16 w-16" />
                      <p className="mt-1 text-sm font-medium">{shape.name}</p>
                      <p className="text-[11px] leading-snug text-[var(--dim)]">
                        {entry ? `已雕 ${entry.count} 件` : shape.desc}
                      </p>
                      {entry && (
                        <p className="mt-0.5 text-[11px] text-[var(--dim)]">
                          首次 {fmtDate(entry.firstSeenAt)}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

      {section !== "overview" &&
        ((section === "jade" && JADE_KINDS.every((j) => !match(j.name, entries.has(`jade:${j.key}`)))) ||
          (section === "skin" && SKIN_ENTRIES.every((x) => !match(x.name, entries.has(`skin:${x.key}`)))) ||
          (section === "origin" && FIELDS.every((f) => !match(fieldOriginLabel(f), entries.has(`origin:${f.key}`)))) ||
          (section === "wonder" && WONDERS.every((w) => !match(w.name, entries.has(`wonder:${w.key}`)))) ||
          (section === "color" && COLORS.every((c) => !match(entries.has(`color:${c.key}`) ? c.name : "未发现", entries.has(`color:${c.key}`)))) ||
          (section === "texture" && TEXTURES.every((t) => !match(entries.has(`texture:${t.key}`) ? t.name : "？？种", entries.has(`texture:${t.key}`)))) ||
          (section === "flaw" && FLAWS.every((f) => !match(entries.has(`flaw:${f.key}`) ? f.name : "未发现", entries.has(`flaw:${f.key}`)))) ||
          (section === "shape" && SHAPES.every((x) => !match(x.name, entries.has(`shape:${x.key}`))))) && (
          <p className="mt-6 text-center text-sm text-[var(--dim)]">
            没有符合的条目，换个搜索词试试。
          </p>
        )}
    </div>
  );
}

function OverviewSets({ atlas }: { atlas: AtlasData }) {
  const mainSets = atlas.sets.filter((s) => !s.originFieldKey);
  const originSets = atlas.sets.filter((s) => s.originFieldKey);
  const completedOrigin = originSets.filter((s) => s.complete);
  const nextOrigin = [...originSets]
    .filter((s) => !s.complete)
    .sort((a, b) => b.found / b.total - a.found / a.total)
    .slice(0, 6);
  return (
    <div className="mt-4">
      <div className="flex items-center gap-2">
        <Landmark className="h-5 w-5 text-[var(--gold)]" aria-hidden />
        <h3 className="font-display text-lg font-semibold">成套证书墙</h3>
        <span className="text-xs text-[var(--dim)]">
          集齐一套，证书 + 印章 + 称号进阶
        </span>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {[...mainSets]
          .sort(
            (a, b) =>
              Number(b.complete) - Number(a.complete) ||
              b.found / b.total - a.found / a.total,
          )
          .map((set) => (
            <div
              key={set.key}
              className={`relative overflow-hidden rounded-2xl p-3.5 ring-1 ${
                set.complete
                  ? "bg-[#f7efdb] text-[#4a3418] ring-amber-400/70"
                  : "bg-[var(--surface)] ring-[var(--border)]"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-bold">
                    {set.name}
                    <span className="ml-2 text-sm font-semibold tabular-nums opacity-75">
                      {set.found}/{set.total}
                    </span>
                  </p>
                  <p className={`mt-0.5 text-xs leading-relaxed ${set.complete ? "text-[#7a5c2e]" : "text-[var(--dim)]"}`}>
                    {set.desc}
                    <br />
                    奖励：{set.reward}
                  </p>
                  <div
                    className={`mt-2 h-2 overflow-hidden rounded-full ${set.complete ? "bg-amber-900/15" : "bg-[var(--surface-2)]"}`}
                    role="img"
                    aria-label={`${set.name}进度 ${set.found}/${set.total}`}
                  >
                    <div
                      className={`h-full rounded-full ${set.complete ? "bg-[#a52f21]" : "bg-[var(--accent)]"}`}
                      style={{ width: `${Math.round((set.found / Math.max(1, set.total)) * 100)}%` }}
                    />
                  </div>
                </div>
                {set.complete ? (
                  <SealStamp text={set.seal} />
                ) : (
                  <span className="flex h-10 min-w-10 shrink-0 items-center justify-center rounded-md border-2 border-dashed border-[var(--border)] px-1 font-display text-sm text-[var(--dim)]">
                    {set.seal}
                  </span>
                )}
              </div>
              {set.complete && (
                <p className="mt-2 text-xs font-semibold text-[#a52f21]">
                  证书已颁发 · 印章「{set.seal}」已盖上
                </p>
              )}
            </div>
          ))}
      </div>

      <h3 className="font-display mt-6 text-lg font-semibold">
        产地招牌印（{completedOrigin.length}/{originSets.length}）
      </h3>
      <p className="mt-0.5 text-sm text-[var(--dim)]">
        每个产地集齐 3 种招牌色 + 2 种招牌种水，就盖一枚产地印。去产地图鉴看每个产地还差什么。
      </p>
      {completedOrigin.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {completedOrigin.map((set) => (
            <span
              key={set.key}
              className="flex items-center gap-2 rounded-full bg-[#f7efdb] py-1 pl-1 pr-3 text-sm font-semibold text-[#4a3418] ring-1 ring-amber-400/70"
            >
              <SealStamp text={set.seal} small />
              {set.name}
            </span>
          ))}
        </div>
      )}
      {nextOrigin.length > 0 && (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {nextOrigin.map((set) => (
            <div
              key={set.key}
              className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] px-3.5 py-2.5 ring-1 ring-[var(--border)]"
            >
              <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-md border-2 border-dashed border-[var(--border)] px-1 font-display text-xs text-[var(--dim)]">
                {set.seal}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{set.name}</span>
                <span className="block text-xs text-[var(--dim)]">
                  招牌货 {set.found}/{set.total}，还差 {set.total - set.found} 样
                </span>
              </span>
              <span className="h-2 w-16 shrink-0 overflow-hidden rounded-full bg-[var(--surface-2)]">
                <span
                  className="block h-full rounded-full bg-[var(--accent)]"
                  style={{ width: `${Math.round((set.found / set.total) * 100)}%` }}
                />
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ================= 图鉴详情 ================= */

export function AtlasDetailModal({
  detail,
  entry,
  fmt,
  onClose,
  onNavigate,
}: {
  detail: AtlasDetailState;
  entry?: AtlasEntry;
  fmt: (n: number) => string;
  onClose: () => void;
  onNavigate: (key: string) => void;
}) {
  const [wet, setWet] = useState(false);
  const kind = detail.kind;
  const isSet = kind === "set";
  const guide = guideFor(kind, detail.key);
  const lockedSecret =
    !entry && (kind === "color" || kind === "texture" || kind === "flaw");
  const lockedGuide = !entry && (kind === "skin" || kind === "wonder");
  const idx = detail.siblings.indexOf(detail.key);
  const prev = idx > 0 ? detail.siblings[idx - 1] : undefined;
  const next =
    idx >= 0 && idx < detail.siblings.length - 1
      ? detail.siblings[idx + 1]
      : undefined;
  const name = lockedSecret ? "未发现" : guide.name;
  const unlockHint =
    kind === "skin"
      ? skinEntryByKey(detail.key)?.unlockHint
      : kind === "wonder"
        ? wonderByKey(detail.key)?.unlockHint
        : lockedSecret
          ? "擦石磨透到 80% 以上，擦出这种类就会收进图鉴并跳出新发现提示。未磨开之前，名字先保密。"
          : undefined;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${name}详情`}
      onClick={onClose}
    >
      <div
        className="rise-in max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--stage)] pb-safe text-[var(--stage-text)] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-5 pt-4">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="shrink-0 whitespace-nowrap font-display text-2xl font-bold">{name}</h3>
            <span className="min-w-0 truncate rounded-full bg-white/12 px-2.5 py-0.5 text-xs ring-1 ring-white/20">
              {lockedSecret ? "图鉴未收录" : guide.category}
            </span>
            {entry && (
              <span className="shrink-0 rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-bold text-amber-950">
                已收 {entry.count} 次
              </span>
            )}
          </div>
          <button
            type="button"
            aria-label="关闭详情"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative mx-4 mt-3 rounded-3xl bg-black/25">
          {isSet ? (
            <div className="flex h-[240px] flex-col items-center justify-center gap-3 rounded-3xl bg-[#f7efdb] text-[#4a3418]">
              <SealStamp text={guide.seal ?? guide.name.slice(0, 2)} />
              <p className="font-display text-xl font-bold">{guide.name}</p>
              <p className="px-6 text-center text-sm text-[#7a5c2e]">{guide.desc}</p>
            </div>
          ) : (
            <Zoomable
              key={`${kind}:${detail.key}`}
              label={`${name}放大图${entry ? "，最佳标本" : ""}`}
              className="h-[340px] rounded-3xl sm:h-[400px]"
            >
              <AtlasEntryArt
                kind={kind as CollectionKind}
                entryKey={detail.key}
                entry={entry}
                size={512}
                wet={wet}
                className="h-[320px] w-[320px] drop-shadow-2xl sm:h-[380px] sm:w-[380px]"
              />
            </Zoomable>
          )}
          {!isSet && kind !== "skin" && (
            <button
              type="button"
              aria-pressed={wet}
              aria-label={wet ? "擦干，干放看玉肉" : "喷水看玉肉，湿润状态"}
              onClick={() => setWet((w) => !w)}
              className={`absolute left-3 top-3 z-10 flex items-center gap-1 rounded-full px-3 py-1.5 text-sm ring-1 transition active:scale-95 ${
                wet
                  ? "bg-sky-400 font-bold text-sky-950 ring-sky-300"
                  : "bg-black/45 text-white ring-white/25 backdrop-blur"
              }`}
            >
              <Droplets className="h-4 w-4" aria-hidden />
              {wet ? "湿润中" : "喷水看"}
            </button>
          )}
          {kind === "skin" && (
            <button
              type="button"
              aria-pressed={wet}
              aria-label={wet ? "擦干皮壳" : "喷水看皮壳，湿润状态"}
              onClick={() => setWet((w) => !w)}
              className={`absolute left-3 top-3 z-10 flex items-center gap-1 rounded-full px-3 py-1.5 text-sm ring-1 transition active:scale-95 ${
                wet
                  ? "bg-sky-400 font-bold text-sky-950 ring-sky-300"
                  : "bg-black/45 text-white ring-white/25 backdrop-blur"
              }`}
            >
              <Droplets className="h-4 w-4" aria-hidden />
              {wet ? "湿润中" : "喷水看"}
            </button>
          )}
          {prev && (
            <button
              type="button"
              aria-label="上一个"
              onClick={() => onNavigate(prev)}
              className="absolute left-2 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition active:scale-90"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
          )}
          {next && (
            <button
              type="button"
              aria-label="下一个"
              onClick={() => onNavigate(next)}
              className="absolute right-2 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition active:scale-90"
            >
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          )}
        </div>

        <div className="px-5 pb-6 pt-4">
          {entry && (
            <div className="mb-3 rounded-2xl bg-amber-300/15 p-3.5 ring-1 ring-amber-300/40">
              <p className="text-xs font-semibold tracking-wide text-amber-200">
                你的收藏记录
              </p>
              <p className="mt-1 text-sm leading-relaxed text-emerald-50/92">
                累计收录 {entry.count} 次 · 首次 {fmtDate(entry.firstSeenAt)}
                {entry.firstGameDay ? `（游戏第 ${entry.firstGameDay} 天）` : "（图鉴扩册前已收录，追溯计入）"}
                <br />
                上图是最佳标本：{specimenLabel(entry, fmt)}。以后开到更好的，会自动换成新的最佳标本。
              </p>
            </div>
          )}
          {!entry && !isSet && (
            <div className="mb-3 rounded-2xl bg-white/8 p-3.5 ring-1 ring-white/12">
              <p className="text-xs font-semibold tracking-wide text-amber-200">
                还没收录
              </p>
              <p className="mt-1 text-sm leading-relaxed text-emerald-50/92">
                {unlockHint ??
                  (kind === "jade" || kind === "origin"
                    ? "擦透一块这个来源的料子，就会收录并留下最佳标本。"
                    : kind === "shape"
                      ? "在擦石台亲手雕出这个造型，就会收录；卖掉成品记录也保留。"
                      : "继续玩，遇见它就会收录。")}
              </p>
            </div>
          )}

          {!lockedSecret && !lockedGuide && (
            <>
              <p className="text-[15px] leading-relaxed text-emerald-50/90">
                {guide.desc}
              </p>
              <div className="mt-4 rounded-2xl bg-white/8 p-3.5 ring-1 ring-white/12">
                <p className="text-xs font-semibold tracking-wide text-amber-200">
                  怎么认{name}
                </p>
                <ul className="mt-1.5 space-y-1.5 text-sm leading-relaxed text-emerald-50/92">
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
                <p className="mt-2.5 text-sm leading-relaxed text-emerald-50/92">
                  <span className="text-xs font-semibold text-amber-200">
                    {kind === "skin" ? "典型产地　" : kind === "wonder" ? "怎么遇见　" : kind === "shape" ? "怎么收录　" : kind === "set" ? "集齐方式　" : kind === "origin" ? "所在地　" : kind === "jade" ? "代表产地　" : "常出产地　"}
                  </span>
                  {guide.origins}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-emerald-50/92">
                  <span className="text-xs font-semibold text-amber-200">
                    {kind === "skin" ? "预示含义　" : kind === "wonder" ? "为什么难得　" : kind === "set" ? "奖励　" : kind === "origin" ? "印章目标　" : "对价格　"}
                  </span>
                  {guide.valueImpact}
                </p>
              </div>
            </>
          )}
          {(lockedSecret || lockedGuide) && (
            <p className="text-sm leading-relaxed text-emerald-50/75">
              {lockedGuide
                ? "详细长相和预示含义，等你亲手观察/遇见它之后再揭晓——图鉴的乐趣就是自己发现。"
                : "名字和长相等你擦出来再揭晓。"}
            </p>
          )}
          {detail.siblings.length > 1 && idx >= 0 && (
            <p className="mt-4 text-center text-xs text-emerald-50/55">
              已收集的同册条目里第 {idx + 1}/{detail.siblings.length} 个，左右箭头切换对照
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
