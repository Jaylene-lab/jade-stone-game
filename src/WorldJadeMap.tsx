import { useMemo, useState } from "react";
import { Crown, Gem, MapPin, PackageOpen } from "lucide-react";
import {
  FIELD_AREAS,
  FIELDS,
  colorByKey,
  fieldBatchOffer,
  fieldOriginLabel,
  fieldPlaceLabel,
  textureByKey,
  type FieldArea,
  type FieldBatchMode,
  type StoneField,
} from "./game/catalog";
import { StoneArt } from "./JadeArt";
import worldMapImage from "./assets/worldMapImage";

/** 世界玉石产地地图： every jade origin on Earth pinned on a real
 *  world map — Myanmar pits, China's famous jades, Guatemalan
 *  jadeite, Canadian nephrite, NZ pounamu… Tap a pin on the static world map to see what
 *  that origin is known for, then buy the whole place out:
 *  包场 5 块， or the owner's private stash. */

type AreaFilter = "全部产地" | FieldArea;

const AREA_FILTERS: AreaFilter[] = ["全部产地", ...FIELD_AREAS];

function qualityLabel(field: StoneField): string {
  if (field.quality >= 2.2) return "顶级名坑";
  if (field.quality >= 1.7) return "名产地";
  if (field.quality >= 1.35) return "出货不错";
  return "普通产地";
}

function qualityStars(field: StoneField): number {
  if (field.quality >= 2.2) return 5;
  if (field.quality >= 1.85) return 4;
  if (field.quality >= 1.5) return 3;
  if (field.quality >= 1.25) return 2;
  return 1;
}

/** Stable seed so each origin's sample stone always looks the same. */
function seedFor(key: string): number {
  let h = 7;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 1_000_000;
  return h;
}

/**
 * 静态世界地图上标注的位置。底图是 1440x860 的墨卡托投影世界图，
 * 36 处产地的标注已经画在图上；这里用同一套投影把可点的按钮
 * 对准图上的标注（横坐标随经度线性变化，纵坐标走墨卡托公式，
 * 常数按底图实际标注位置校准过）。
 */
function pinPosition(field: StoneField): { x: number; y: number } {
  const x = ((684.7 + 2.8444 * field.lng) / 1440) * 100;
  const merc = Math.log(
    Math.tan(Math.PI / 4 + (field.lat * Math.PI) / 360),
  );
  const y = ((529.1 - 162.97 * merc) / 860) * 100;
  return { x, y };
}

interface WorldJadeMapProps {
  coins: number;
  fmt: (n: number) => string;
  buyingBatch: boolean;
  onBuyBatch: (fieldKey: string, mode: FieldBatchMode) => void;
}

export function WorldJadeMap({
  coins,
  fmt,
  buyingBatch,
  onBuyBatch,
}: WorldJadeMapProps) {
  const [area, setArea] = useState<AreaFilter>("全部产地");
  const [selectedKey, setSelectedKey] = useState("pa-gan");
  const [confirmMode, setConfirmMode] = useState<FieldBatchMode | null>(null);

  const visibleFields = useMemo(
    () =>
      area === "全部产地"
        ? FIELDS
        : FIELDS.filter((f) => f.area === area),
    [area],
  );
  const selected =
    FIELDS.find((f) => f.key === selectedKey) ?? FIELDS[FIELDS.length - 1]!;

  const pickField = (field: StoneField) => {
    setSelectedKey(field.key);
    setConfirmMode(null);
  };

  /* 缅甸的场口和中国的名玉在世界图上挤成一团，标注几乎重叠。
     连点同一处就轮换到下一个产地，每个产地都点得到；
     键盘操作（回车）则精确选中聚焦的那个标注。 */
  const tapPin = (field: StoneField, fromPointer: boolean) => {
    if (fromPointer) {
      const pos = pinPosition(field);
      const cluster = visibleFields.filter((f) => {
        if (f.area !== field.area) return false;
        const other = pinPosition(f);
        return Math.abs(other.x - pos.x) < 0.9 && Math.abs(other.y - pos.y) < 1.6;
      });
      const currentIndex = cluster.findIndex((f) => f.key === selected.key);
      if (cluster.length > 1 && currentIndex >= 0) {
        const next = cluster[(currentIndex + 1) % cluster.length];
        if (next) {
          pickField(next);
          return;
        }
      }
    }
    pickField(field);
  };

  const pickArea = (next: AreaFilter) => {
    setArea(next);
    setConfirmMode(null);
    if (next !== "全部产地" && selected.area !== next) {
      const inArea = FIELDS.filter((f) => f.area === next);
      const first = inArea.find((f) => f.famous) ?? inArea[0];
      if (first) setSelectedKey(first.key);
    }
  };

  const offers = [
    fieldBatchOffer(selected, "bao-chang"),
    fieldBatchOffer(selected, "si-cang"),
  ] as const;

  return (
    <div>
      {/* area filters — tapping one shows only that part of the world */}
      <div
        className="mt-3 flex flex-wrap gap-1.5"
        role="tablist"
        aria-label="按地区看产地"
      >
        {AREA_FILTERS.map((a) => {
          const count =
            a === "全部产地"
              ? FIELDS.length
              : FIELDS.filter((f) => f.area === a).length;
          const active = area === a;
          return (
            <button
              key={a}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => pickArea(a)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ring-1 transition ${
                active
                  ? "bg-[var(--accent)] text-[var(--on-accent)] ring-[var(--accent)]"
                  : "bg-[var(--surface)] text-[var(--dim)] ring-[var(--border)]"
              }`}
            >
              {a} · {count}
            </button>
          );
        })}
      </div>

      {/* 世界地图：静态底图 + 可点的产地标注，点标注看详情 */}
      <div className="mt-2.5 rounded-[26px] bg-gradient-to-b from-[#16402e] to-[#0a241b] p-1.5 shadow-lg ring-1 ring-[#d9b26a]/50">
        <div className="relative overflow-hidden rounded-[20px]">
          <img
            src={worldMapImage}
            alt="世界地图，标注着全球玉石产地的位置"
            width={1440}
            height={860}
            className="block aspect-[1440/860] w-full"
            draggable={false}
          />
          {visibleFields.map((field) => {
            const pos = pinPosition(field);
            const isSelected = field.key === selected.key;
            const cls = [
              "jade-map-pin",
              field.famous ? "jade-map-pin--famous" : "",
              isSelected ? "jade-map-pin--selected" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={field.key}
                type="button"
                aria-label={`查看${fieldOriginLabel(field)}`}
                aria-pressed={isSelected}
                onClick={(e) => tapPin(field, e.detail > 0)}
                className={`${cls} absolute -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-200`}
                style={{
                  left: `${pos.x}%`,
                  top: `calc(${pos.y}% - 14px)`,
                  width: 36,
                  height: 36,
                  zIndex: isSelected ? 3 : field.famous ? 2 : 1,
                }}
              >
                {isSelected && (
                  <span
                    className="jade-map-pin-label"
                    style={{
                      transform: `translateX(${
                        pos.x > 86 ? "-82%" : pos.x < 14 ? "-18%" : "-50%"
                      })`,
                    }}
                  >
                    {field.name}
                  </span>
                )}
                <span className="jade-map-pin-dot" aria-hidden />
              </button>
            );
          })}
          <p className="pointer-events-none absolute left-2.5 top-2.5 z-[4] flex items-center gap-1 rounded-full bg-[#0a241b]/85 px-2.5 py-1 font-display text-[13px] font-bold tracking-wide text-amber-100 ring-1 ring-[#d9b26a]/60">
            <MapPin className="h-3.5 w-3.5 text-[#d9b26a]" aria-hidden />
            世界玉石产地 · {visibleFields.length} 处
          </p>
          <p className="absolute bottom-1.5 right-2 z-[4] text-[10px] leading-tight text-emerald-50/75 [text-shadow:0_1px_2px_rgba(0,0,0,0.8)]">
            <a
              href="https://www.facebook.com/maps/attribution_terms"
              target="_blank"
              rel="noopener"
              className="underline-offset-2 hover:underline"
            >
              © OpenStreetMap contributors, Map Data Legal Notices
            </a>
          </p>
        </div>
      </div>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--dim)]">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#17b57e] ring-2 ring-[#d9b26a]" />
          金圈是名产地
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#17b57e] ring-1 ring-white/70" />
          翠点是普通产地
        </span>
        <span>点标注看详情；缅甸和中国的产地挤在一起，连点同一处可以轮换。</span>
      </p>

      {/* selected origin detail + buyout options */}
      <div className="mt-3 rounded-3xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
        <div className="flex items-start gap-3">
          <div className="w-20 shrink-0 sm:w-24">
            <StoneArt
              field={selected}
              seed={seedFor(selected.key)}
              grams={600}
              rich
              className="aspect-square w-full drop-shadow-md"
            />
            <p className="mt-0.5 text-center text-[11px] text-[var(--dim)]">
              {selected.skinDesc}
            </p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-1.5">
              <span className="font-display text-xl font-bold">
                {fieldOriginLabel(selected)}
              </span>
              {selected.famous && (
                <span className="flex items-center gap-0.5 rounded-full bg-[#8e2f28] px-2 py-0.5 text-[11px] font-bold tracking-wider text-amber-100">
                  <Crown className="h-3 w-3" aria-hidden />
                  名产地
                </span>
              )}
              <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--dim)]">
                {qualityLabel(selected)}
              </span>
            </p>
            <p className="mt-0.5 text-[13px] font-medium text-[var(--accent-deep)]">
              {fieldPlaceLabel(selected)}
            </p>
            <p className="mt-1 text-sm leading-snug text-[var(--dim)]">
              {selected.specialty}。
            </p>
            <p
              className="mt-1 text-[13px] tracking-[0.2em] text-[var(--gold)]"
              aria-label={`出货档次 ${qualityStars(selected)} 星`}
            >
              {"★".repeat(qualityStars(selected))}
              <span className="text-[var(--border)]">
                {"★".repeat(5 - qualityStars(selected))}
              </span>
            </p>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-semibold text-[var(--dim)]">常出</span>
          {selected.favorColors.slice(0, 6).map((key) => {
            const color = colorByKey(key);
            return (
              <span
                key={key}
                className="flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2 py-0.5 font-medium"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
                  style={{ background: color.stops[1] }}
                />
                {color.name}
              </span>
            );
          })}
          {selected.favorTextures.slice(0, 3).map((key) => (
            <span
              key={key}
              className="rounded-full px-2 py-0.5 font-medium text-[var(--dim)] ring-1 ring-[var(--border)]"
            >
              {textureByKey(key).name}
            </span>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {offers.map((offer) => {
            const afford = coins >= offer.price;
            const confirming = confirmMode === offer.mode;
            const isStash = offer.mode === "si-cang";
            return (
              <div
                key={offer.mode}
                className={`rounded-2xl p-3 ring-1 ${
                  isStash
                    ? "bg-gradient-to-b from-amber-50 to-amber-100/60 ring-amber-300 dark:from-amber-950/40 dark:to-amber-900/20 dark:ring-amber-700/60"
                    : "bg-[var(--surface-2)]/60 ring-[var(--border)]"
                }`}
              >
                <p className="flex items-center gap-1 font-display text-[15px] font-bold">
                  {isStash ? (
                    <Gem className="h-4 w-4 text-[var(--gold)]" aria-hidden />
                  ) : (
                    <PackageOpen
                      className="h-4 w-4 text-[var(--accent)]"
                      aria-hidden
                    />
                  )}
                  {isStash ? "矿主私藏" : "整批包场"}
                </p>
                <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">
                  {offer.count} 块 · 每块 {offer.gramsMin}–{offer.gramsMax} 克
                  {isStash ? "，巨无霸" : ""}
                </p>
                <p className="mt-1">
                  <span className="font-display text-lg font-bold tabular-nums text-[var(--gold)]">
                    {fmt(offer.price)}
                  </span>
                  <span className="ml-1 text-xs text-[var(--dim)]">金币</span>
                </p>
                {confirming ? (
                  <div className="mt-2 space-y-1.5">
                    <p className="text-xs leading-snug">
                      花 {fmt(offer.price)} 金币
                      {isStash
                        ? `拿下${selected.name}矿主私藏？`
                        : `包下${fieldOriginLabel(selected)}？`}
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={buyingBatch}
                        onClick={() => {
                          setConfirmMode(null);
                          onBuyBatch(selected.key, offer.mode);
                        }}
                        className="flex-1 rounded-full bg-[var(--accent)] px-2 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
                      >
                        包了！
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmMode(null)}
                        className="flex-1 rounded-full bg-[var(--surface)] px-2 py-2 text-sm font-medium ring-1 ring-[var(--border)]"
                      >
                        算了
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!afford || buyingBatch}
                    onClick={() => setConfirmMode(offer.mode)}
                    className="mt-2 w-full rounded-full bg-[var(--accent)] px-2 py-2 text-sm font-semibold text-[var(--on-accent)] transition active:scale-[0.99] disabled:opacity-45"
                  >
                    {afford
                      ? isStash
                        ? "拿下私藏"
                        : `包下${selected.name}`
                      : `还差 ${fmt(offer.price - coins)}`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
