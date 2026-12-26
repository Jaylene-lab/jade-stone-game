import { defineAction, z, type ActionsModule, type Ctx } from "./runtime";
import { and, asc, eq, inArray, isNull } from "./db";
import * as schema from "./schema";
import {
  AUCTION_BIDDERS,
  CHARITY_PROJECTS,
  AUCTION_FIELD_KEYS,
  COLORS,
  FIELDS,
  FLAWS,
  MATERIAL_VALUE_FACTOR,
  MAX_MUSEUM_LEVEL,
  MAX_TEMPLATES,
  OFFLINE_GRACE_MINUTES,
  START_COINS,
  TEXTURES,
  auctionMinIncrement,
  charityProjectByKey,
  coinCap,
  coinRatePerMinute,
  donorTitle,
  fieldBatchOffer,
  fieldByKey,
  fieldOriginLabel,
  museumLevelInfo,
  museumSlots,
  offlineCoinCap,
  pendingCoins,
  privateBatchByKey,
  shapeByKey,
  shapeFitBonus,
  templateArea,
  templateFitsSlab,
  templatesOverlap,
  type StoneField,
} from "./catalog";
import {
  buildAppraisal,
  reviewAppraisal,
  scoreGradeJudgment,
  skinSignsFor,
  torchFieldFor,
  windowCells,
  type AppraisalPrediction,
  type StoneInterior,
} from "./appraisal";
import {
  APPRAISAL_LEVELS,
  APPRAISAL_SKILLS,
  appraisalAccuracy,
  appraisalLevelForXp,
  maxWindowsForLevel,
  nextAppraisalLevel,
  skillRequiredLevel,
} from "./appraisalCatalog";
import {
  GRID,
  bidEvents,
  computeBid,
  initialBid,
  parseMask,
  revealStats,
} from "./bidding";
import {
  COLLECTION_KINDS,
  COLLECTION_TOTAL,
  SKIN_TYPE_ENTRY,
  collectorTitle,
  jadeKindForField,
  originSignature,
  setProgress,
  skinFeatureEntry,
  specimenScore,
  wondersForStone,
  type AtlasEntryStat,
  type AtlasSpecimen,
  type CollectionKind,
  type DiscoveryKind,
  type OriginSignature,
} from "./atlas";
import { markHitsFeature, skinLayoutFor, type SkinMarkKind } from "./skinLayout";

const skinSignsSchema = z.object({
  mangDai: z.number(),
  songHua: z.number(),
  xian: z.number(),
  piLie: z.number(),
  sand: z.number(),
  skinTight: z.number(),
  mist: z.number(),
  mistKind: z.number(),
});

const playerJudgmentSchema = z.object({
  marks: z
    .array(
      z.object({
        kind: z.string().min(1).max(16),
        x: z.number().min(0).max(100),
        y: z.number().min(0).max(100),
      }),
    )
    .max(24)
    .optional(),
  color: z.string().max(16).optional(),
  texture: z.string().max(16).optional(),
  risk: z.string().max(8).optional(),
  glow: z.string().max(16).optional(),
  shadow: z.string().max(16).optional(),
  grade: z.string().max(16).optional(),
});

const torchFieldSchema = z.object({
  size: z.number(),
  cells: z.array(
    z.object({
      glow: z.number(),
      radius: z.number(),
      color: z.string(),
      shadow: z.number(),
      shadowKind: z.number(),
    }),
  ),
  cotton: z.array(
    z.object({ cx: z.number(), cy: z.number(), r: z.number(), o: z.number() }),
  ),
  dark: z.array(
    z.object({ cx: z.number(), cy: z.number(), r: z.number(), o: z.number() }),
  ),
  lines: z.array(
    z.object({
      points: z.array(z.object({ x: z.number(), y: z.number() })),
      o: z.number(),
      crack: z.boolean(),
    }),
  ),
  washes: z.array(
    z.object({
      cx: z.number(),
      cy: z.number(),
      r: z.number(),
      color: z.string(),
      o: z.number(),
    }),
  ),
});

const appraisalPredictionSchema = z.object({
  grade: z.string().optional(),
  colorTendency: z.string().optional(),
  textureBand: z.string().optional(),
  flawRisk: z.string().optional(),
  suggestedMaxPrice: z.number().optional(),
  valueLow: z.number().optional(),
  valueHigh: z.number().optional(),
  localGreenRatio: z.number().optional(),
  localWhiteRatio: z.number().optional(),
  localCottonRatio: z.number().optional(),
  localCrack: z.boolean().optional(),
  playerScore: z.number().optional(),
  playerGrade: z.string().optional(),
  playerRisk: z.string().optional(),
});

const appraisalRecordSchema = z.object({
  id: z.number(),
  targetType: z.enum(["offer", "piece", "auction"]),
  targetId: z.number(),
  pieceId: z.number().nullable(),
  targetLabel: z.string(),
  technique: z.enum(["skin", "torch", "window", "comprehensive"]),
  levelAtTime: z.number(),
  confidence: z.number(),
  prediction: appraisalPredictionSchema,
  observed: z.array(z.string()),
  judgment: z.string(),
  expertWay: z.string(),
  nextTip: z.string(),
  visual: z.unknown().nullable(),
  windowX: z.number().nullable(),
  windowY: z.number().nullable(),
  windowRadius: z.number().nullable(),
  bidBefore: z.number().nullable(),
  bidAfter: z.number().nullable(),
  priceBefore: z.number().nullable(),
  priceAfter: z.number().nullable(),
  xpGained: z.number(),
  reviewed: z.boolean(),
  correct: z.boolean().nullable(),
  reviewText: z.string().nullable(),
  createdAt: z.string(),
});

const appraisalProgressSchema = z.object({
  xp: z.number(),
  level: z.number(),
  title: z.string(),
  levelXp: z.number(),
  nextLevel: z.number().nullable(),
  nextTitle: z.string().nullable(),
  nextLevelXp: z.number().nullable(),
  nextUnlock: z.string().nullable(),
  progress: z.number(),
  maxWindows: z.number(),
  practiceXpToday: z.number(),
  practiceXpCap: z.number(),
  skills: z.array(
    z.object({
      key: z.string(),
      name: z.string(),
      requiredLevel: z.number(),
      desc: z.string(),
      learn: z.string(),
      unlocked: z.boolean(),
      accuracy: z.number().nullable(),
    }),
  ),
  stats: z.object({
    appraisals: z.number(),
    reviewed: z.number(),
    correct: z.number(),
    close: z.number(),
    learningCardsRead: z.number(),
    discoveries: z.number(),
  }),
});

const flagsSchema = z.object({
  green: z.boolean(),
  crack: z.boolean(),
  cotton: z.boolean(),
  white: z.boolean(),
  rareHint: z.boolean(),
  fineTexture: z.boolean(),
  snow: z.boolean(),
});

const pieceSchema = z.object({
  id: z.number(),
  fieldKey: z.string(),
  colorKey: z.string(),
  textureKey: z.string(),
  flawKey: z.string(),
  grams: z.number(),
  seed: z.number(),
  rawValue: z.number(),
  value: z.number(),
  shapeKey: z.string().nullable(),
  craft: z.number().nullable(),
  placeX: z.number().nullable(),
  placeY: z.number().nullable(),
  placeScale: z.number().nullable(),
  placeRot: z.number().nullable(),
  status: z.enum(["raw", "carved", "museum", "sold"]),
  slot: z.number().nullable(),
  purchasePrice: z.number(),
  listPrice: z.number(),
  revealCoverage: z.number(),
  revealMask: z.array(z.number()),
  currentBid: z.number(),
  bestBid: z.number(),
  /** visitor coins waiting in the pile at this exhibit's pedestal (exact, fractional) */
  coinsPending: z.number(),
  coinCap: z.number(),
  /** true once ground open enough (>=80%) or carved: identity may be shown */
  identityRevealed: z.boolean(),
  flags: flagsSchema,
  createdAt: z.string(),
  generation: z.number(),
  skinSigns: skinSignsSchema,
  windowCount: z.number(),
  learningCardRead: z.boolean(),
});

const atlasSpecimenSchema = z.object({
  pieceId: z.number().optional(),
  fieldKey: z.string(),
  seed: z.number(),
  grams: z.number(),
  colorKey: z.string().optional(),
  textureKey: z.string().optional(),
  flawKey: z.string().optional(),
  shapeKey: z.string().optional(),
  value: z.number().optional(),
  craft: z.number().optional(),
  skinSigns: skinSignsSchema.optional(),
  label: z.string().optional(),
});

const atlasEntrySchema = z.object({
  kind: z.enum(["color", "texture", "flaw", "jade", "skin", "origin", "wonder", "shape"]),
  key: z.string(),
  count: z.number(),
  firstSeenAt: z.string(),
  firstGameDay: z.number().nullable(),
  bestScore: z.number(),
  best: atlasSpecimenSchema,
});

const atlasStateSchema = z.object({
  entries: z.array(atlasEntrySchema),
  originSignatures: z.array(
    z.object({
      fieldKey: z.string(),
      colorKeys: z.array(z.string()),
      textureKeys: z.array(z.string()),
      colorGoal: z.number(),
      textureGoal: z.number(),
      complete: z.boolean(),
    }),
  ),
  sets: z.array(
    z.object({
      key: z.string(),
      name: z.string(),
      desc: z.string(),
      seal: z.string(),
      reward: z.string(),
      found: z.number(),
      total: z.number(),
      complete: z.boolean(),
      originFieldKey: z.string().optional(),
    }),
  ),
  found: z.number(),
  total: z.number(),
  seals: z.number(),
  title: z.string(),
  counts: z.object({
    color: z.number(), texture: z.number(), flaw: z.number(),
    jade: z.number(), skin: z.number(), origin: z.number(),
    wonder: z.number(), shape: z.number(), set: z.number(),
  }),
});

const discoveryItemSchema = z.object({
  kind: z.enum([
    "color", "texture", "flaw", "jade", "skin", "origin", "wonder", "shape", "set",
  ]),
  key: z.string(),
});

const discoveryCountsSchema = atlasStateSchema.shape.counts;

const offerSchema = z.object({
  id: z.number(),
  slot: z.number(),
  fieldKey: z.string(),
  grams: z.number(),
  seed: z.number(),
  listPrice: z.number(),
  price: z.number(),
  isFree: z.boolean(),
  pieceId: z.number().nullable(),
  generation: z.number(),
  skinSigns: skinSignsSchema,
  windowMask: z.array(z.number()),
  windowCount: z.number(),
});

type PlayerRow = typeof schema.player.$inferSelect;
type PieceRow = typeof schema.pieces.$inferSelect;
type OfferRow = typeof schema.dailyOffers.$inferSelect;
type AuctionRow = typeof schema.auctions.$inferSelect;
type AppraisalRecordRow = typeof schema.appraisalRecords.$inferSelect;

const auctionSchema = z.object({
  id: z.number(),
  gameDay: z.number(),
  fieldKey: z.string(),
  grams: z.number(),
  seed: z.number(),
  startPrice: z.number(),
  buyoutPrice: z.number(),
  currentBid: z.number(),
  leaderName: z.string(),
  status: z.enum(["open", "won", "lost"]),
  finalPrice: z.number().nullable(),
  pieceId: z.number().nullable(),
  minIncrement: z.number(),
  /** rival collectors still in the bidding (names only, limits hidden) */
  rivalsIn: z.array(z.string()),
  rivalsOut: z.array(z.string()),
  generation: z.number(),
  skinSigns: skinSignsSchema,
});

interface NpcCap {
  name: string;
  cap: number;
  out: boolean;
}

function parseNpcCaps(raw: string): NpcCap[] {
  try {
    const parsed = JSON.parse(raw) as NpcCap[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** One beat of auction-hall theatre. The client plays these back in
 *  sequence — paddles rise, rivals hesitate and fold, the auctioneer
 *  calls 一次/两次 and brings the gavel down — so the kinds are stage
 *  directions, not just log lines:
 *  player-bid | call （拍卖师喊价） | hesitate | fold | rival-bid |
 *  warn （一次/两次） | won | lost （落槌成交）. */
const auctionEventSchema = z.object({
  kind: z.string(),
  who: z.string(),
  amount: z.number(),
  text: z.string(),
});
type AuctionEvent = z.infer<typeof auctionEventSchema>;

function pickLine(lines: string[]): string {
  return lines[Math.floor(Math.random() * lines.length)] ?? lines[0] ?? "";
}

function foldLine(name: string): string {
  return pickLine([
    `${name}盯着台上的标王看了几秒，摇摇头，放下了号牌`,
    `${name}和身旁的人低声商量了两句，摆了摆手，退出竞价`,
    `${name}叹了口气，把号牌扣在了桌上`,
    `${name}苦笑着摇头——这个价，超了`,
    `${name}抱起胳膊靠回椅背，不再跟了`,
  ]);
}

function interiorOf(row: {
  fieldKey: string;
  colorKey: string;
  textureKey: string;
  flawKey: string;
  seed: number;
  grams: number;
  listPrice?: number;
  startPrice?: number;
}): StoneInterior {
  return {
    field: fieldByKey(row.fieldKey) ?? FIELDS[0]!,
    colorKey: row.colorKey,
    textureKey: row.textureKey,
    flawKey: row.flawKey,
    seed: row.seed,
    grams: row.grams,
    listPrice: row.listPrice ?? row.startPrice ?? 300,
  };
}

function toAuction(row: AuctionRow): z.infer<typeof auctionSchema> {
  const caps = parseNpcCaps(row.npcCaps);
  return {
    id: row.id,
    gameDay: row.gameDay,
    fieldKey: row.fieldKey,
    grams: row.grams,
    seed: row.seed,
    startPrice: row.startPrice,
    buyoutPrice: row.buyoutPrice,
    currentBid: row.currentBid,
    leaderName: row.leaderName,
    status: row.status,
    finalPrice: row.finalPrice,
    pieceId: row.pieceId,
    minIncrement: auctionMinIncrement(row.currentBid),
    rivalsIn: caps.filter((c) => !c.out).map((c) => c.name),
    rivalsOut: caps.filter((c) => c.out).map((c) => c.name),
    generation: row.generation,
    skinSigns: skinSignsFor(interiorOf(row)),
  };
}

function bidBase(row: PieceRow): number {
  return row.listPrice || row.purchasePrice || fieldByKey(row.fieldKey)?.price || 300;
}

/** Coins waiting at an exhibit's pedestal. Pieces displayed before coin
 *  piles existed have no lastCollectedAt; their pile has been growing
 *  since the player's last ticket claim, so use that as the start. */
function piecePending(
  row: PieceRow,
  fallbackStartMs: number,
  museumLevel = 0,
  nowMs = Date.now(),
  totalDonated = 0,
  reputation = 0,
): number {
  if (row.status !== "museum") return 0;
  const since = row.lastCollectedAt?.getTime() ?? fallbackStartMs;
  return pendingCoins(row.value, since, nowMs, museumLevel, totalDonated, reputation);
}

function toPiece(row: PieceRow, fallbackStartMs = 0, museumLevel = 0, totalDonated = 0, reputation = 0): z.infer<typeof pieceSchema> {
  const mask = parseMask(row.revealMask);
  const identityRevealed = row.status !== "raw" || row.revealCoverage >= 0.8;
  const flags =
    row.status === "raw"
      ? revealStats(row.seed, row.colorKey, row.textureKey, row.flawKey, mask).flags
      : {
          green: false,
          crack: false,
          cotton: false,
          white: false,
          rareHint: false,
          fineTexture: false,
          snow: false,
        };
  const fallbackBid = initialBid(bidBase(row), row.generation);
  return {
    id: row.id,
    fieldKey: row.fieldKey,
    colorKey: row.colorKey,
    textureKey: row.textureKey,
    flawKey: row.flawKey,
    grams: row.grams,
    seed: row.seed,
    rawValue: row.rawValue,
    value: row.value,
    shapeKey: row.shapeKey,
    craft: row.craft,
    placeX: row.placeX,
    placeY: row.placeY,
    placeScale: row.placeScale,
    placeRot: row.placeRot,
    status: row.status,
    slot: row.slot,
    purchasePrice: row.purchasePrice,
    listPrice: bidBase(row),
    revealCoverage: row.revealCoverage,
    revealMask: [...mask],
    currentBid: row.currentBid || fallbackBid,
    bestBid: Math.max(row.bestBid, row.currentBid || fallbackBid),
    coinsPending: piecePending(row, fallbackStartMs, museumLevel, Date.now(), totalDonated, reputation),
    coinCap: coinCap(row.value),
    identityRevealed,
    flags,
    createdAt: row.createdAt.toISOString(),
    generation: row.generation,
    skinSigns: skinSignsFor(interiorOf({ ...row, listPrice: bidBase(row) })),
    windowCount: row.windowCount,
    learningCardRead: row.learningCardRead,
  };
}

function toOffer(row: OfferRow): z.infer<typeof offerSchema> {
  return {
    id: row.id,
    slot: row.slot,
    fieldKey: row.fieldKey,
    grams: row.grams,
    seed: row.seed,
    listPrice: row.listPrice,
    price: row.price,
    isFree: row.isFree,
    pieceId: row.pieceId,
    generation: row.generation,
    skinSigns: skinSignsFor(interiorOf(row)),
    windowMask: [...parseMask(row.windowMask)],
    windowCount: row.windowCount,
  };
}

/** 在线持续收钱，离线封顶： while the player is in the game (heartbeat
 *  or any action keeps lastSeenAt fresh) museum piles grow without a
 *  time limit. When they come back after being away longer than the
 *  grace period, each pile is frozen at what it had earned by
 *  lastSeenAt + grace — and the whole offline take is scaled down to
 *  offlineCoinCap() if it exceeds it — by shifting lastCollectedAt
 *  forward, so the capped amount is what waits at the pedestal and
 *  accrual resumes from there while they stay online. Freezing (rather
 *  than only capping at collect time) means waiting around after
 *  returning can never re-count the offline hours. */
async function settleOffline(ctx: Ctx, player: PlayerRow): Promise<PlayerRow> {
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  const graceMs = OFFLINE_GRACE_MINUTES * 60_000;
  let lastSeenMs = player.lastSeenAt?.getTime() ?? null;
  if (lastSeenMs !== null && now - lastSeenMs <= graceMs) {
    // Still online (or only briefly away): piles keep growing as-is.
    // Refresh the seen stamp at most every 20s to avoid a write per read.
    if (now - lastSeenMs < 20_000) return player;
    await db
      .update(schema.player)
      .set({ lastSeenAt: new Date(now) })
      .where(eq(schema.player.id, 1));
    return { ...player, lastSeenAt: new Date(now) };
  }
  const pieces = await allPieces(ctx);
  if (lastSeenMs === null) {
    // Player from before the offline cap existed: the last time a pile
    // was collected is the best guess for when they were last here, so
    // the pile that grew overnight gets capped on first open instead of
    // paying out in full one last time.
    const collected = pieces
      .filter((p) => p.status === "museum" && p.lastCollectedAt !== null)
      .map((p) => p.lastCollectedAt!.getTime());
    lastSeenMs = collected.length
      ? Math.max(...collected)
      : player.lastClaimAt.getTime();
    if (now - lastSeenMs <= graceMs) {
      await db
        .update(schema.player)
        .set({ lastSeenAt: new Date(now) })
        .where(eq(schema.player.id, 1));
      return { ...player, lastSeenAt: new Date(now) };
    }
  }
  const accrualEnd = Math.min(now, lastSeenMs + graceMs);
  const exhibits = pieces.filter((p) => p.status === "museum");
  // Coins already piled up while the player was online are theirs in
  // full; only the part that accrued after they left is capped.
  const basePending = exhibits.map((p) =>
    piecePending(p, player.lastClaimAt.getTime(), player.museumLevel, lastSeenMs, player.totalDonated, player.reputation),
  );
  const rawPending = exhibits.map((p) =>
    piecePending(p, player.lastClaimAt.getTime(), player.museumLevel, accrualEnd, player.totalDonated, player.reputation),
  );
  const offlineGain = rawPending.reduce(
    (sum, n, i) => sum + Math.max(0, n - (basePending[i] ?? 0)),
    0,
  );
  const cap = offlineCoinCap(museumValue(pieces));
  const scale = offlineGain > cap ? cap / offlineGain : 1;
  for (let i = 0; i < exhibits.length; i++) {
    const piece = exhibits[i]!;
    const base = basePending[i] ?? 0;
    const capped = base + Math.max(0, (rawPending[i] ?? 0) - base) * scale;
    const rate = coinRatePerMinute(piece.value, player.museumLevel, player.totalDonated, player.reputation);
    // Back-date the collection stamp so the pile now holds exactly the
    // capped amount and grows from there. Conditional on the stamp we
    // read, so a racing collect in another tab is never overwritten.
    await db
      .update(schema.pieces)
      .set({ lastCollectedAt: new Date(now - (capped / rate) * 60_000) })
      .where(
        and(
          eq(schema.pieces.id, piece.id),
          piece.lastCollectedAt === null
            ? isNull(schema.pieces.lastCollectedAt)
            : eq(schema.pieces.lastCollectedAt, piece.lastCollectedAt),
        ),
      );
  }
  await db
    .update(schema.player)
    .set({ lastSeenAt: new Date(now) })
    .where(eq(schema.player.id, 1));
  return { ...player, lastSeenAt: new Date(now) };
}

async function ensurePlayer(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.player).where(eq(schema.player.id, 1));
  const existing = rows[0];
  if (existing) return settleOffline(ctx, existing);
  const [created] = await db
    .insert(schema.player)
    .values({ id: 1, coins: START_COINS, lastSeenAt: new Date() })
    .returning();
  if (!created) throw new Error("初始化失败，请重试");
  return created;
}

type CharityRow = typeof schema.charityProjects.$inferSelect;

/** 善行长廊 rows. Donations made before projects existed are poured
 *  into the ladder in order on first read, so past generosity already
 *  shows as built (or partly built) projects instead of vanishing. */
async function ensureCharity(
  ctx: Ctx,
  player: { totalDonated: number; gameDay: number },
): Promise<CharityRow[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.charityProjects);
  if (rows.length > 0 || player.totalDonated <= 0) return rows;
  let remaining = player.totalDonated;
  const seeded: CharityRow[] = [];
  for (const project of CHARITY_PROJECTS) {
    if (remaining <= 0) break;
    const funded = Math.min(remaining, project.goal);
    remaining -= funded;
    const row: CharityRow = {
      projectKey: project.key,
      funded,
      completedDay: funded >= project.goal ? player.gameDay : null,
    };
    await db.insert(schema.charityProjects).values(row);
    seeded.push(row);
  }
  return seeded;
}

async function allPieces(ctx: Ctx): Promise<PieceRow[]> {
  return ctx
    .db<typeof schema>()
    .select()
    .from(schema.pieces)
    .orderBy(asc(schema.pieces.id));
}

function museumValue(pieces: PieceRow[]): number {
  return pieces
    .filter((p) => p.status === "museum")
    .reduce((sum, p) => sum + p.value, 0);
}

/* ---------------- 图鉴收集 ----------------
   Membership rules, pinned down:
   - colour/texture/flaw/jade/origin/wonder: a rough stone counts once,
     when first ground through (>=80%) or carved from such a stone.
     Sold, warehoused and museum pieces all keep their record; an
     unopened stone contributes nothing (no spoilers).
   - skin: only from a submitted 看皮壳 appraisal — the skin type the
     player actually looked at, plus each feature they marked and hit.
   - shape: each finished piece actually carved counts once; selling
     or displaying it never removes the record.
   Observations are deduped by sourceKey, so backfilling old play and
   recording new play can never double-count the same stone. */

type AtlasObservationRow = typeof schema.atlasObservations.$inferSelect;

interface AtlasObservationInput {
  kind: CollectionKind;
  key: string;
  sourceKey: string;
  observedAt: Date;
  gameDay: number | null;
  score: number;
  specimen: AtlasSpecimen;
}

function seenStoneGroups(pieces: PieceRow[]): PieceRow[][] {
  const groups = new Map<string, PieceRow[]>();
  for (const piece of pieces) {
    if (piece.shapeKey === null && piece.revealCoverage < 0.8) continue;
    const key = `${piece.seed}:${piece.fieldKey}:${piece.colorKey}:${piece.textureKey}:${piece.flawKey}`;
    const group = groups.get(key) ?? [];
    group.push(piece);
    groups.set(key, group);
  }
  return [...groups.values()];
}

function stoneSpecimen(piece: PieceRow): AtlasSpecimen {
  return {
    pieceId: piece.id,
    fieldKey: piece.fieldKey,
    seed: piece.seed,
    grams: piece.grams,
    colorKey: piece.colorKey,
    textureKey: piece.textureKey,
    flawKey: piece.flawKey,
    shapeKey: piece.shapeKey ?? undefined,
    value: piece.shapeKey ? piece.value : piece.rawValue,
    craft: piece.craft ?? undefined,
  };
}

function stoneAtlasInputs(
  piece: PieceRow,
  observedAt: Date,
  gameDay: number | null,
  sourceId: number = piece.id,
): AtlasObservationInput[] {
  const field = fieldByKey(piece.fieldKey) ?? FIELDS[0]!;
  const specimen = stoneSpecimen(piece);
  const score = specimenScore({
    colorKey: piece.colorKey,
    textureKey: piece.textureKey,
    flawKey: piece.flawKey,
    grams: piece.grams,
  });
  const base = { observedAt, gameDay, score, specimen };
  const inputs: AtlasObservationInput[] = [
    { kind: "color", key: piece.colorKey, sourceKey: `seen:${sourceId}:color:${piece.colorKey}`, ...base },
    { kind: "texture", key: piece.textureKey, sourceKey: `seen:${sourceId}:texture:${piece.textureKey}`, ...base },
    { kind: "flaw", key: piece.flawKey, sourceKey: `seen:${sourceId}:flaw:${piece.flawKey}`, ...base },
    { kind: "jade", key: jadeKindForField(field).key, sourceKey: `seen:${sourceId}:jade:${jadeKindForField(field).key}`, ...base },
    { kind: "origin", key: piece.fieldKey, sourceKey: `seen:${sourceId}:origin:${piece.fieldKey}`, ...base },
  ];
  for (const wonderKey of wondersForStone(piece)) {
    inputs.push({
      kind: "wonder", key: wonderKey,
      sourceKey: `seen:${sourceId}:wonder:${wonderKey}`, ...base,
    });
  }
  return inputs;
}

function shapeAtlasInput(
  piece: PieceRow,
  observedAt: Date,
  gameDay: number | null,
): AtlasObservationInput | null {
  if (!piece.shapeKey) return null;
  return {
    kind: "shape",
    key: piece.shapeKey,
    sourceKey: `shape:${piece.id}:${piece.shapeKey}`,
    observedAt,
    gameDay,
    score: specimenScore({
      colorKey: piece.colorKey,
      textureKey: piece.textureKey,
      flawKey: piece.flawKey,
      grams: piece.grams,
      craft: piece.craft,
    }),
    specimen: stoneSpecimen(piece),
  };
}

function skinAtlasInputs(
  recordId: number,
  interior: StoneInterior,
  hitMarkKinds: string[],
  observedAt: Date,
  gameDay: number | null,
): AtlasObservationInput[] {
  const signs = skinSignsFor(interior);
  const specimen: AtlasSpecimen = {
    fieldKey: interior.field.key,
    seed: interior.seed,
    grams: interior.grams,
    skinSigns: signs,
    label: `${interior.field.name}原石 · ${interior.grams}克`,
  };
  const typeKey = SKIN_TYPE_ENTRY[interior.field.skinType];
  const inputs: AtlasObservationInput[] = [
    {
      kind: "skin", key: typeKey,
      sourceKey: `skin:${recordId}:${typeKey}`,
      observedAt, gameDay,
      score: signs.sand + signs.skinTight,
      specimen,
    },
  ];
  const strengthOf = (markKind: string): number => {
    switch (markKind) {
      case "mangDai": return signs.mangDai;
      case "songHua": return signs.songHua;
      case "xian": return signs.xian;
      case "piLie": return signs.piLie;
      case "sand": return signs.sand;
      case "mist": return signs.mist;
      default: return 1;
    }
  };
  for (const markKind of [...new Set(hitMarkKinds)]) {
    const entryKey = skinFeatureEntry(markKind, signs.mistKind);
    if (!entryKey) continue;
    inputs.push({
      kind: "skin", key: entryKey,
      sourceKey: `skin:${recordId}:${entryKey}`,
      observedAt, gameDay,
      score: 2 + strengthOf(markKind),
      specimen,
    });
  }
  return inputs;
}

async function insertAtlasObservations(
  ctx: Ctx,
  inputs: AtlasObservationInput[],
): Promise<void> {
  if (inputs.length === 0) return;
  const db = ctx.db<typeof schema>();
  for (let i = 0; i < inputs.length; i += 200) {
    await db
      .insert(schema.atlasObservations)
      .values(
        inputs.slice(i, i + 200).map((input) => ({
          kind: input.kind,
          entryKey: input.key,
          sourceKey: input.sourceKey,
          observedAt: input.observedAt,
          gameDay: input.gameDay,
          score: input.score,
          specimen: JSON.stringify(input.specimen),
        })),
      )
      .onConflictDoNothing({ target: schema.atlasObservations.sourceKey });
  }
}

function aggregateAtlasEntries(
  rows: AtlasObservationRow[],
): AtlasEntryStat[] {
  const byEntry = new Map<string, AtlasObservationRow[]>();
  for (const row of rows) {
    const key = `${row.kind}:${row.entryKey}`;
    const list = byEntry.get(key) ?? [];
    list.push(row);
    byEntry.set(key, list);
  }
  const entries: AtlasEntryStat[] = [];
  for (const list of byEntry.values()) {
    const sorted = [...list].sort(
      (a, b) => a.observedAt.getTime() - b.observedAt.getTime() || a.id - b.id,
    );
    const first = sorted[0]!;
    const best = [...list].sort(
      (a, b) => b.score - a.score || a.observedAt.getTime() - b.observedAt.getTime(),
    )[0]!;
    entries.push({
      kind: first.kind as CollectionKind,
      key: first.entryKey,
      count: list.length,
      firstSeenAt: first.observedAt.toISOString(),
      firstGameDay: first.gameDay,
      bestScore: best.score,
      best: parseJson<AtlasSpecimen>(best.specimen, {
        fieldKey: "pa-gan", seed: 1, grams: 100,
      }),
    });
  }
  return entries.sort(
    (a, b) =>
      COLLECTION_KINDS.indexOf(a.kind) - COLLECTION_KINDS.indexOf(b.kind) ||
      a.key.localeCompare(b.key),
  );
}

async function loadAtlasState(
  ctx: Ctx,
  seenOverride?: { fieldKey: string; colorKey: string; textureKey: string }[],
): Promise<z.infer<typeof atlasStateSchema>> {
  const rows = await ctx
    .db<typeof schema>()
    .select()
    .from(schema.atlasObservations)
    .orderBy(asc(schema.atlasObservations.id));
  const entries = aggregateAtlasEntries(rows);
  const seen =
    seenOverride ??
    seenStoneGroups(await allPieces(ctx)).map((group) => group[0]!);
  const signatures: OriginSignature[] = FIELDS.map((field) =>
    originSignature(field, seen),
  );
  const sets = setProgress(entries, signatures);
  const counts = {
    color: 0, texture: 0, flaw: 0, jade: 0,
    skin: 0, origin: 0, wonder: 0, shape: 0,
    set: sets.filter((s) => s.complete).length,
  };
  for (const entry of entries) counts[entry.kind]++;
  const seals = counts.set;
  return {
    entries,
    originSignatures: signatures,
    sets,
    found: entries.length,
    total: COLLECTION_TOTAL,
    seals,
    title: collectorTitle(seals),
    counts,
  };
}

/** Record observations and report what is genuinely new: first-time
 *  entries plus any set whose certificate completes with this action.
 *  `seenBefore` lets a reveal compute origin signatures as they were
 *  before this stone was ground through. */
async function recordAtlasObservations(
  ctx: Ctx,
  inputs: AtlasObservationInput[],
  seenBefore?: { fieldKey: string; colorKey: string; textureKey: string }[],
): Promise<{
  discoveries: { kind: DiscoveryKind; key: string }[];
  counts: z.infer<typeof discoveryCountsSchema>;
  atlas: z.infer<typeof atlasStateSchema>;
}> {
  const before = await loadAtlasState(ctx, seenBefore);
  await insertAtlasObservations(ctx, inputs);
  const atlas = await loadAtlasState(ctx);
  const known = new Set(before.entries.map((e) => `${e.kind}:${e.key}`));
  const discoveries: { kind: DiscoveryKind; key: string }[] = [];
  const seenInput = new Set<string>();
  for (const input of inputs) {
    const id = `${input.kind}:${input.key}`;
    if (seenInput.has(id)) continue;
    seenInput.add(id);
    if (!known.has(id)) discoveries.push({ kind: input.kind, key: input.key });
  }
  const completedBefore = new Set(
    before.sets.filter((s) => s.complete).map((s) => s.key),
  );
  for (const set of atlas.sets) {
    if (set.complete && !completedBefore.has(set.key)) {
      discoveries.push({ kind: "set", key: set.key });
    }
  }
  return { discoveries, counts: atlas.counts, atlas };
}

const SKIN_LABEL_TO_MARK: Record<string, string> = {
  "莽带": "mangDai",
  "松花": "songHua",
  "癣": "xian",
  "皮裂": "piLie",
  "细沙脱沙": "sand",
  "雾层": "mist",
};

/** Credit everything the player had already collected before the atlas
 *  expansion: seen stones, carved shapes, and skin features they had
 *  genuinely marked and hit. Runs once; sourceKey dedupe makes it
 *  idempotent, and nothing already earned is ever taken away. */
async function ensureAtlasBackfill(
  ctx: Ctx,
  player: PlayerRow,
): Promise<PlayerRow> {
  if (player.atlasBackfilled) return player;
  const db = ctx.db<typeof schema>();
  const pieces = await allPieces(ctx);
  const inputs: AtlasObservationInput[] = [];
  for (const group of seenStoneGroups(pieces)) {
    const representative = [...group].sort((a, b) => a.id - b.id)[0]!;
    const earliest = [...group].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    )[0]!;
    const bestPiece = [...group].sort(
      (a, b) =>
        specimenScore({ colorKey: b.colorKey, textureKey: b.textureKey, flawKey: b.flawKey, grams: b.grams }) -
        specimenScore({ colorKey: a.colorKey, textureKey: a.textureKey, flawKey: a.flawKey, grams: a.grams }),
    )[0]!;
    inputs.push(
      ...stoneAtlasInputs(bestPiece, earliest.createdAt, null, representative.id),
    );
  }
  for (const piece of pieces) {
    const shapeInput = shapeAtlasInput(piece, piece.createdAt, null);
    if (shapeInput) inputs.push(shapeInput);
  }
  const records = await db
    .select()
    .from(schema.appraisalRecords)
    .where(eq(schema.appraisalRecords.technique, "skin"))
    .orderBy(asc(schema.appraisalRecords.id));
  if (records.length > 0) {
    const offers = await db.select().from(schema.dailyOffers);
    const auctions = await db.select().from(schema.auctions);
    const pieceById = new Map(pieces.map((p) => [p.id, p]));
    const offerById = new Map(offers.map((o) => [o.id, o]));
    const auctionById = new Map(auctions.map((a) => [a.id, a]));
    for (const record of records) {
      let interior: StoneInterior | null = null;
      const pieceId =
        record.pieceId ??
        (record.targetType === "piece" ? record.targetId : null);
      if (pieceId !== null && pieceById.has(pieceId)) {
        const piece = pieceById.get(pieceId)!;
        interior = interiorOf({ ...piece, listPrice: bidBase(piece) });
      } else if (record.targetType === "offer" && offerById.has(record.targetId)) {
        interior = interiorOf(offerById.get(record.targetId)!);
      } else if (record.targetType === "auction" && auctionById.has(record.targetId)) {
        interior = interiorOf(auctionById.get(record.targetId)!);
      }
      if (!interior) continue;
      const observed = parseJson<string[]>(record.observed, []);
      const hitLabels = new Set<string>();
      for (const line of observed) {
        const match = line.match(/标对\s*\d+\s*处（([^）]+)）/);
        if (match?.[1]) {
          for (const label of match[1].split("、")) hitLabels.add(label.trim());
        }
      }
      const hitMarkKinds = [...hitLabels]
        .map((label) => SKIN_LABEL_TO_MARK[label])
        .filter((kind): kind is string => Boolean(kind));
      inputs.push(
        ...skinAtlasInputs(record.id, interior, hitMarkKinds, record.createdAt, null),
      );
    }
  }
  await insertAtlasObservations(ctx, inputs);
  await db
    .update(schema.player)
    .set({ atlasBackfilled: true })
    .where(eq(schema.player.id, 1));
  return { ...player, atlasBackfilled: true };
}

/* ---------------- 鉴石成长 ---------------- */

const PRACTICE_XP_CAP = 40;
const LEARNING_XP_CAP = 160;

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function toAppraisalRecord(row: AppraisalRecordRow): z.infer<typeof appraisalRecordSchema> {
  return {
    id: row.id,
    targetType: row.targetType,
    targetId: row.targetId,
    pieceId: row.pieceId,
    targetLabel: row.targetLabel,
    technique: row.technique,
    levelAtTime: row.levelAtTime,
    confidence: row.confidence,
    prediction: parseJson<AppraisalPrediction>(row.prediction, {}),
    observed: parseJson<string[]>(row.observed, []),
    judgment: row.judgment,
    expertWay: row.expertWay,
    nextTip: row.nextTip,
    visual: parseJson<unknown>(row.visual, null),
    windowX: row.windowX,
    windowY: row.windowY,
    windowRadius: row.windowRadius,
    bidBefore: row.bidBefore,
    bidAfter: row.bidAfter,
    priceBefore: row.priceBefore,
    priceAfter: row.priceAfter,
    xpGained: row.xpGained,
    reviewed: row.reviewed,
    correct: row.correct,
    reviewText: row.reviewText,
    createdAt: row.createdAt.toISOString(),
  };
}

function appraisalProgress(
  player: PlayerRow,
  records: AppraisalRecordRow[],
  pieces: PieceRow[],
  discoveries: number,
): z.infer<typeof appraisalProgressSchema> {
  const level = appraisalLevelForXp(player.appraisalXp);
  const next = nextAppraisalLevel(player.appraisalXp);
  const reviewed = records.filter((r) => r.reviewed);
  return {
    xp: player.appraisalXp,
    level: level.level,
    title: level.title,
    levelXp: level.xp,
    nextLevel: next?.level ?? null,
    nextTitle: next?.title ?? null,
    nextLevelXp: next?.xp ?? null,
    nextUnlock: next?.unlock ?? null,
    progress: next
      ? Math.max(0, Math.min(1, (player.appraisalXp - level.xp) / (next.xp - level.xp)))
      : 1,
    maxWindows: maxWindowsForLevel(level.level),
    practiceXpToday:
      player.appraisalXpGameDay === player.gameDay ? player.appraisalXpToday : 0,
    practiceXpCap: PRACTICE_XP_CAP,
    skills: APPRAISAL_SKILLS.map((skill) => ({
      key: skill.key,
      name: skill.name,
      requiredLevel: skill.requiredLevel,
      desc: skill.desc,
      learn: skill.learn,
      unlocked: level.level >= skill.requiredLevel,
      accuracy:
        skill.key === "skin" ||
        skill.key === "torch" ||
        skill.key === "window" ||
        skill.key === "comprehensive"
          ? Math.round(appraisalAccuracy(skill.key, level.level) * 100)
          : null,
    })),
    stats: {
      appraisals: records.length,
      reviewed: reviewed.length,
      correct: reviewed.filter((r) => r.correct).length,
      close: reviewed.filter((r) => !r.correct && (r.reviewText ?? "").includes("判断接近")).length,
      learningCardsRead: pieces.filter((piece) => piece.learningCardRead).length,
      discoveries,
    },
  };
}

async function loadAppraisalProgress(
  ctx: Ctx,
  player: PlayerRow,
): Promise<z.infer<typeof appraisalProgressSchema>> {
  const records = await ctx.db<typeof schema>().select().from(schema.appraisalRecords);
  const pieces = await allPieces(ctx);
  const atlas = await loadAtlasState(ctx);
  return appraisalProgress(player, records, pieces, atlas.found);
}

/** Players who were already grinding before 鉴石成长 existed should
 *  not start as 学徒: convert a capped slice of their history into
 *  starter XP once — enough to look at skin and use a torch, with
 *  开窗 and 综合判断 still ahead of them as goals. */
async function ensureAppraisalSeed(ctx: Ctx, player: PlayerRow): Promise<PlayerRow> {
  if (player.appraisalSeeded) return player;
  const pieces = await allPieces(ctx);
  const seen = pieces.filter((piece) => piece.shapeKey !== null || piece.revealCoverage >= 0.8);
  const kinds =
    new Set(seen.map((piece) => piece.colorKey)).size +
    new Set(seen.map((piece) => piece.textureKey)).size +
    new Set(seen.map((piece) => piece.flawKey)).size;
  const finished = pieces.filter((piece) => piece.status === "carved" || piece.status === "museum").length;
  const seededXp = Math.min(
    240,
    seen.length * 6 + kinds * 4 + finished * 3 + Math.min(60, player.totalOpened * 2),
  );
  const appraisalXp = Math.max(player.appraisalXp, seededXp);
  await ctx
    .db<typeof schema>()
    .update(schema.player)
    .set({ appraisalXp, appraisalSeeded: true })
    .where(eq(schema.player.id, 1));
  return { ...player, appraisalXp, appraisalSeeded: true };
}

interface XpAward {
  player: PlayerRow;
  xpGained: number;
  leveledUp: boolean;
  unlockedSkills: string[];
}

async function awardAppraisalXp(
  ctx: Ctx,
  player: PlayerRow,
  amount: number,
): Promise<XpAward> {
  const before = appraisalLevelForXp(player.appraisalXp);
  const xpGained = Math.max(0, Math.round(amount));
  const appraisalXp = player.appraisalXp + xpGained;
  const after = appraisalLevelForXp(appraisalXp);
  if (xpGained > 0) {
    await ctx
      .db<typeof schema>()
      .update(schema.player)
      .set({ appraisalXp })
      .where(eq(schema.player.id, 1));
  }
  return {
    player: { ...player, appraisalXp },
    xpGained,
    leveledUp: after.level > before.level,
    unlockedSkills: APPRAISAL_SKILLS.filter(
      (skill) => skill.requiredLevel > before.level && skill.requiredLevel <= after.level,
    ).map((skill) => skill.name),
  };
}

/** Appraisal practice XP is capped per game day so clicking through
 *  every stone on the stall cannot farm levels; grinding, discoveries,
 *  learning cards and reviews are the real teachers. */
async function awardPracticeXp(
  ctx: Ctx,
  player: PlayerRow,
  requested: number,
): Promise<XpAward> {
  const today = player.appraisalXpGameDay === player.gameDay ? player.appraisalXpToday : 0;
  const allowed = Math.max(0, Math.min(requested, PRACTICE_XP_CAP - today));
  const award = await awardAppraisalXp(ctx, player, allowed);
  await ctx
    .db<typeof schema>()
    .update(schema.player)
    .set({
      appraisalXpGameDay: player.gameDay,
      appraisalXpToday: today + allowed,
    })
    .where(eq(schema.player.id, 1));
  return {
    ...award,
    player: {
      ...award.player,
      appraisalXpGameDay: player.gameDay,
      appraisalXpToday: today + allowed,
    },
  };
}


/** Total visitor coins waiting across every pedestal in the museum. */
function totalPending(
  player: { lastClaimAt: Date; museumLevel: number; totalDonated: number; reputation: number },
  pieces: PieceRow[],
): number {
  const now = Date.now();
  return pieces.reduce(
    (sum, p) =>
      sum +
      piecePending(p, player.lastClaimAt.getTime(), player.museumLevel, now, player.totalDonated, player.reputation),
    0,
  );
}

/** Collect one exhibit's coin pile: credit the whole coins, keep the
 *  fractional remainder growing by back-dating the collection time.
 *  The update only lands if the pile is still in the state we read,
 *  so two tabs (or an auto-collect racing a manual tap) can never
 *  credit the same coins twice. */
async function collectPile(
  ctx: Ctx,
  piece: PieceRow,
  fallbackStartMs: number,
  museumLevel = 0,
  totalDonated = 0,
  reputation = 0,
): Promise<number> {
  const now = Date.now();
  const pending = piecePending(piece, fallbackStartMs, museumLevel, now, totalDonated, reputation);
  const gained = Math.floor(pending);
  const remainderMinutes =
    (pending - gained) / coinRatePerMinute(piece.value, museumLevel, totalDonated, reputation);
  const claimed = await ctx
    .db<typeof schema>()
    .update(schema.pieces)
    .set({ lastCollectedAt: new Date(now - remainderMinutes * 60_000) })
    .where(
      and(
        eq(schema.pieces.id, piece.id),
        piece.lastCollectedAt === null
          ? isNull(schema.pieces.lastCollectedAt)
          : eq(schema.pieces.lastCollectedAt, piece.lastCollectedAt),
      ),
    )
    .returning({ id: schema.pieces.id });
  return claimed.length > 0 ? gained : 0;
}

function weightedPick<T extends { weight: number }>(
  items: T[],
  adjust: (item: T) => number,
): T {
  const weights = items.map((item) => Math.max(0.01, item.weight * adjust(item)));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i] ?? 0;
    if (roll <= 0) return items[i]!;
  }
  return items[items.length - 1]!;
}

/** Roll what is hidden inside a rough stone. The player learns none of
 *  this until they grind it open — or appraise it first.
 *
 *  Generation 2 (every stone rolled from now on) is deliberately much
 *  harder than the original game: ordinary and poor material is the
 *  norm （豆种、干青、灰底、棉多、裂多）, good colour and good texture
 *  rarely arrive together, and 珍品/传说 colour or 玻璃种 texture is
 *  a genuine event. Premium fields and paid batches shift the odds,
 *  they do not repeal them. Stones already in the player's warehouse
 *  keep generation 1 and are never re-rolled. */
function rollStone(
  field: StoneField,
  opts: { grams?: number; qualityBoost?: number; valueScale?: number } = {},
) {
  const q = (1 + (field.quality - 1) * 0.7) * Math.pow(opts.qualityBoost ?? 1, 0.8);
  const color = weightedPick(COLORS, (c) => {
    const base =
      c.mult < 0.9 ? 1.9 : c.mult < 1.3 ? 1.25 : c.mult < 2.2 ? 0.85 : c.mult < 3.5 ? 0.48 : c.mult < 6 ? 0.3 : 0.14;
    let w =
      base *
      Math.pow(q, c.mult >= 5 ? 1.15 : c.mult >= 2.5 ? 0.85 : c.mult >= 1.2 ? 0.35 : -0.3);
    if (field.favorColors.includes(c.key)) w *= 3;
    return w;
  });
  const texture = weightedPick(TEXTURES, (t) => {
    const base =
      t.mult < 0.8 ? 1.75 : t.mult < 1.3 ? 1.05 : t.mult < 2.1 ? 0.72 : t.mult < 3.4 ? 0.38 : t.mult < 6 ? 0.24 : 0.1;
    let w =
      base *
      Math.pow(q, t.mult >= 4 ? 1.05 : t.mult >= 1.8 ? 0.7 : t.mult >= 1 ? 0.25 : -0.35);
    if (field.favorTextures.includes(t.key)) w *= 2.6;
    return w;
  });
  const flawAdjust: Record<string, number> = {
    perfect: 0.45,
    "snow-cotton": 0.5,
    "light-cotton": 0.95,
    cotton: 1.4,
    "za-zhi": 1.35,
    "dark-spot": 1.25,
    "hei-dian": 1.2,
    "sha-yan": 1.15,
    "stone-line": 1.1,
    "wu-ceng": 1.1,
    "pi-lie": 1.15,
    "small-crack": 1.25,
    "sui-lie": 1.15,
    "big-crack": 1.05,
  };
  const flaw = weightedPick(
    FLAWS,
    (f) =>
      (flawAdjust[f.key] ?? 1) *
      (f.mult < 0.75 ? 1 / Math.sqrt(q) : f.mult > 1 ? Math.sqrt(q) : 1),
  );
  // grams: log-ish spread 15..900, pricier fields trend bigger
  const grams =
    opts.grams ??
    Math.round(15 + Math.pow(Math.random(), 1.7) * 700 * (0.7 + field.quality * 0.22));
  const sizeFactor = 0.72 + Math.min(1.05, grams / 450);
  const product = color.mult * texture.mult;
  const factor =
    (0.22 + Math.pow(product, 1.08) / 9) *
    flaw.mult *
    sizeFactor *
    (0.8 + Math.random() * 0.45);
  const rawValue = Math.max(
    15,
    Math.round(field.price * factor * (opts.valueScale ?? 1)),
  );
  return { color, texture, flaw, grams, rawValue, generation: 2 };
}

/** Asking price for a new-generation rough stone. Lower than the old
 *  formula because the material inside is honestly worse on average:
 *  blind buying should be a gamble with a real downside, not a
 *  guaranteed carving profit, and not a coin shredder either. */
function roughListPrice(field: StoneField, grams: number): number {
  return Math.max(80, Math.round((field.price * (0.45 + grams / 800)) / 10) * 10);
}

/** Real calendar date in the player's timezone (China), YYYY-MM-DD.
 *  Only used to adopt a stall stocked before game days existed. */
function todayKey(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function dayKey(gameDay: number): string {
  return `day-${gameDay}`;
}

/** Stock one game day's stall: 5 random stones (random field, shape and
 *  size), exactly one of them free. The day is the player's own counter —
 *  it advances when they tap 进入下一天, not with the real calendar. */
async function ensureOffers(
  ctx: Ctx,
  gameDay: number,
): Promise<{ gameDay: number; offers: OfferRow[] }> {
  const db = ctx.db<typeof schema>();
  const date = dayKey(gameDay);
  const existing = await db
    .select()
    .from(schema.dailyOffers)
    .where(eq(schema.dailyOffers.offerDate, date))
    .orderBy(asc(schema.dailyOffers.slot));
  if (existing.length >= 5) return { gameDay, offers: existing.slice(0, 5) };
  if (existing.length > 0) {
    // Partial stall should not happen; keep it rather than restock,
    // so stones already bought stay bought.
    return { gameDay, offers: existing };
  }
  if (gameDay === 1) {
    // First load after game days replaced calendar days: keep the stall
    // the player is looking at instead of swapping their stones.
    const legacy = await db
      .select()
      .from(schema.dailyOffers)
      .where(eq(schema.dailyOffers.offerDate, todayKey()))
      .orderBy(asc(schema.dailyOffers.slot));
    if (legacy.length > 0) {
      for (const offer of legacy) {
        await db
          .update(schema.dailyOffers)
          .set({ offerDate: date })
          .where(eq(schema.dailyOffers.id, offer.id));
      }
      return { gameDay, offers: legacy.map((o) => ({ ...o, offerDate: date })) };
    }
  }
  // The everyday stall stocks rough from all over the world now —
  // Myanmar pits, Chinese famous jades, Guatemalan jadeite, Canadian
  // nephrite and the rest. Ordinary origins turn up most days; the
  // famous ones (帕敢, 和田, 糸鱼川…) are a rarer treat, and no two
  // stones on the stall share an origin.
  const pool = [...FIELDS];
  const fields: StoneField[] = [];
  while (fields.length < 5 && pool.length > 0) {
    const weights = pool.map(
      (f) => Math.pow(1 / f.quality, 1.6) * (f.famous ? 0.55 : 1),
    );
    const total = weights.reduce((a, b) => a + b, 0);
    let roll = Math.random() * total;
    let idx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      roll -= weights[i] ?? 0;
      if (roll <= 0) {
        idx = i;
        break;
      }
    }
    fields.push(pool.splice(idx, 1)[0]!);
  }
  const freeSlot = Math.floor(Math.random() * 5);
  const offers: OfferRow[] = [];
  for (let slot = 0; slot < 5; slot++) {
    const field = fields[slot]!;
    const roll = rollStone(field);
    const listPrice = roughListPrice(field, roll.grams);
    const isFree = slot === freeSlot;
    const [offer] = await db
      .insert(schema.dailyOffers)
      .values({
        offerDate: date,
        slot,
        fieldKey: field.key,
        colorKey: roll.color.key,
        textureKey: roll.texture.key,
        flawKey: roll.flaw.key,
        grams: roll.grams,
        seed: Math.floor(Math.random() * 1_000_000),
        listPrice,
        price: isFree ? 0 : listPrice,
        isFree,
        rawValue: roll.rawValue,
        generation: roll.generation,
      })
      .returning();
    if (offer) offers.push(offer);
  }
  return { gameDay, offers };
}

async function buyOfferRow(
  ctx: Ctx,
  offer: OfferRow,
): Promise<PieceRow> {
  const db = ctx.db<typeof schema>();
  const windowMask = parseMask(offer.windowMask);
  const stats = revealStats(
    offer.seed,
    offer.colorKey,
    offer.textureKey,
    offer.flawKey,
    windowMask,
  );
  const bid =
    windowMask.size > 0
      ? computeBid({
          listPrice: offer.listPrice,
          rawValue: offer.rawValue,
          colorKey: offer.colorKey,
          textureKey: offer.textureKey,
          flawKey: offer.flawKey,
          stats,
          generation: offer.generation,
        })
      : initialBid(offer.listPrice, offer.generation);
  const [piece] = await db
    .insert(schema.pieces)
    .values({
      fieldKey: offer.fieldKey,
      colorKey: offer.colorKey,
      textureKey: offer.textureKey,
      flawKey: offer.flawKey,
      grams: offer.grams,
      seed: offer.seed,
      rawValue: offer.rawValue,
      value: offer.rawValue,
      status: "raw",
      purchasePrice: offer.price,
      listPrice: offer.listPrice,
      revealCoverage: stats.coverage,
      revealMask: JSON.stringify([...windowMask]),
      currentBid: bid,
      bestBid: bid,
      generation: offer.generation,
      windowCount: offer.windowCount,
    })
    .returning();
  if (!piece) throw new Error("买石失败，请重试");
  await db
    .update(schema.dailyOffers)
    .set({ pieceId: piece.id })
    .where(eq(schema.dailyOffers.id, offer.id));
  // Appraisals made before buying follow the stone into the warehouse,
  // so the learning card can review them once it is ground through.
  await db
    .update(schema.appraisalRecords)
    .set({ pieceId: piece.id })
    .where(
      and(
        eq(schema.appraisalRecords.targetType, "offer"),
        eq(schema.appraisalRecords.targetId, offer.id),
      ),
    );
  return piece;
}

/** Create a raw piece the player just acquired (auction win, private
 *  batch). listPrice is the market anchor buyer bids hang off — for
 *  an auction stone that is the starting price, not what the player
 *  overpaid, so winning a bidding war does not print money back. */
async function createRawPiece(
  ctx: Ctx,
  input: {
    fieldKey: string;
    colorKey: string;
    textureKey: string;
    flawKey: string;
    grams: number;
    seed: number;
    rawValue: number;
    purchasePrice: number;
    listPrice: number;
    generation?: number;
  },
): Promise<PieceRow> {
  const bid = initialBid(input.listPrice, input.generation ?? 2);
  const [piece] = await ctx
    .db<typeof schema>()
    .insert(schema.pieces)
    .values({
      ...input,
      value: input.rawValue,
      status: "raw",
      revealCoverage: 0,
      revealMask: "[]",
      currentBid: bid,
      bestBid: bid,
      generation: input.generation ?? 2,
    })
    .returning();
  if (!piece) throw new Error("石头没送到，请重试");
  return piece;
}

/** Deduct coins for a 玉市 purchase and remember the lifetime total. */
async function spendCoins(
  ctx: Ctx,
  player: { coins: number; totalSpent: number },
  amount: number,
): Promise<number> {
  const coins = player.coins - amount;
  await ctx
    .db<typeof schema>()
    .update(schema.player)
    .set({ coins, totalSpent: player.totalSpent + amount })
    .where(eq(schema.player.id, 1));
  return coins;
}

/** 标王价值校准： the stone inside may be worth less than the hammer
 *  price — that gamble stays — but never a fraction of it. The hidden
 *  raw value is floored at 42% of the most the player can pay (the
 *  buyout; bids above it settle at the buyout), so even at the buyout
 *  price a fully-ground sale recovers ~50% (bid settles at 1.18x raw)
 *  and carving the slab into decent shapes recovers roughly 65–75%.
 *  Winning by bidding (below buyout) floors higher still. Simulated
 *  over 20k auctions: carve recovery at buyout p5 69% / median 105% /
 *  p90 208%; at a typical winning bid p5 83% / median 133%. */
const AUCTION_BUYOUT_MULT = 2.7;
const AUCTION_RAW_FLOOR_RATIO = 0.42;

function auctionRawFloor(priceCap: number): number {
  return Math.round(priceCap * AUCTION_RAW_FLOOR_RATIO);
}

/** Stock today's 标王： one giant stone from a famous field, auctioned
 *  against rival collectors whose limits stay hidden. A new one
 *  appears each game day; yesterday's unsold giant is gone.
 *
 *  A 标王 is a selected stone, not a random one: the interior is
 *  re-rolled until its raw value clears the floor above, so the
 *  material genuinely is better (colour/texture the player can
 *  appraise), instead of a poor stone with an inflated number.
 *  The tail stays wide — a great roll is worth several times the
 *  buyout once carved. */
async function ensureAuction(ctx: Ctx, gameDay: number): Promise<AuctionRow> {
  const db = ctx.db<typeof schema>();
  const existing = await db
    .select()
    .from(schema.auctions)
    .where(eq(schema.auctions.gameDay, gameDay));
  if (existing[0]) {
    const auction = existing[0];
    // An auction stocked before the calibration (or mid-bidding when
    // it landed): raise only the hidden value to the floor. The
    // interior and prices stay exactly as shown/appraised.
    if (auction.status === "open") {
      const floor = auctionRawFloor(auction.buyoutPrice);
      if (auction.rawValue < floor) {
        const [updated] = await db
          .update(schema.auctions)
          .set({ rawValue: floor })
          .where(eq(schema.auctions.id, auction.id))
          .returning();
        if (updated) return updated;
      }
    }
    return auction;
  }
  const fieldKey =
    AUCTION_FIELD_KEYS[Math.floor(Math.random() * AUCTION_FIELD_KEYS.length)] ??
    "pa-gan";
  const field = fieldByKey(fieldKey) ?? FIELDS[FIELDS.length - 1]!;
  const grams = Math.round(700 + Math.random() * 1000);
  const startPrice = Math.max(
    2200,
    Math.round((field.price * (grams / 330)) / 100) * 100,
  );
  const buyoutPrice = Math.round((startPrice * AUCTION_BUYOUT_MULT) / 100) * 100;
  const floor = auctionRawFloor(buyoutPrice);
  let roll = rollStone(field, {
    grams,
    qualityBoost: 2.4,
    valueScale: grams / 240,
  });
  for (let attempt = 0; attempt < 23 && roll.rawValue < floor; attempt++) {
    const next = rollStone(field, {
      grams,
      qualityBoost: 2.4,
      valueScale: grams / 240,
    });
    if (next.rawValue > roll.rawValue) roll = next;
  }
  const names = [...AUCTION_BIDDERS].sort(() => Math.random() - 0.5).slice(0, 4);
  const caps: NpcCap[] = names.map((name) => ({
    name,
    // rivals chase the stone to roughly 1.3x–2.35x the start, always
    // under the 2.7x buyout; winning still means paying for the gamble
    cap: Math.round((startPrice * (1.3 + Math.pow(Math.random(), 1.6) * 1.05)) / 100) * 100,
    out: false,
  }));
  const [auction] = await db
    .insert(schema.auctions)
    .values({
      gameDay,
      fieldKey: field.key,
      colorKey: roll.color.key,
      textureKey: roll.texture.key,
      flawKey: roll.flaw.key,
      grams,
      seed: Math.floor(Math.random() * 1_000_000),
      rawValue: Math.max(roll.rawValue, floor),
      startPrice,
      buyoutPrice,
      currentBid: startPrice,
      leaderName: "拍卖师起拍",
      npcCaps: JSON.stringify(caps),
      status: "open",
      generation: roll.generation,
    })
    .returning();
  if (!auction) throw new Error("拍卖行还没开门，请重试");
  return auction;
}

/** Calibrate 标王 the player already won but has not carved or sold
 *  yet: if the hidden value sits far under what they paid, raise it
 *  to the same floor new auctions get (42% of the hammer price), so
 *  grinding/carving recovers most of the price instead of a fraction.
 *  Idempotent — it only ever raises toward the floor — and it touches
 *  nothing already carved, displayed or sold. */
async function calibrateWonAuctionPieces(ctx: Ctx): Promise<void> {
  const db = ctx.db<typeof schema>();
  const won = await db
    .select()
    .from(schema.auctions)
    .where(eq(schema.auctions.status, "won"));
  for (const auction of won) {
    if (auction.pieceId === null || auction.finalPrice === null) continue;
    const floor = auctionRawFloor(auction.finalPrice);
    if (auction.rawValue < floor) {
      await db
        .update(schema.auctions)
        .set({ rawValue: floor })
        .where(eq(schema.auctions.id, auction.id));
    }
    const rows = await db
      .select()
      .from(schema.pieces)
      .where(eq(schema.pieces.id, auction.pieceId));
    const piece = rows[0];
    if (!piece || piece.status !== "raw" || piece.rawValue >= floor) continue;
    // Re-price the live buyer bid off the calibrated value, keeping
    // whatever window the player has already ground.
    const mask = parseMask(piece.revealMask);
    const bid =
      mask.size > 0
        ? computeBid({
            listPrice: bidBase(piece),
            rawValue: floor,
            colorKey: piece.colorKey,
            textureKey: piece.textureKey,
            flawKey: piece.flawKey,
            stats: revealStats(
              piece.seed,
              piece.colorKey,
              piece.textureKey,
              piece.flawKey,
              mask,
            ),
            generation: piece.generation,
          })
        : piece.currentBid;
    await db
      .update(schema.pieces)
      .set({
        rawValue: floor,
        value: floor,
        currentBid: bid,
        bestBid: Math.max(piece.bestBid, bid),
      })
      .where(eq(schema.pieces.id, piece.id));
  }
}

const stateResponse = z.object({
  coins: z.number(),
  totalOpened: z.number(),
  totalEarned: z.number(),
  bestPieceValue: z.number(),
  museumValue: z.number(),
  /** visitor coins waiting in piles across the whole museum */
  coinsPendingTotal: z.number(),
  /** current game day; the player advances it themselves */
  gameDay: z.number(),
  /** museum visitor coins are picked up automatically when on */
  autoCollect: z.boolean(),
  /** museum expansion level 0..5 and how many pedestals it gives */
  museumLevel: z.number(),
  museumSlots: z.number(),
  /** lifetime charity donations + coins spent in the 玉市 */
  totalDonated: z.number(),
  totalSpent: z.number(),
  /** fame earned in the old collector circle; kept silently so the
   *  museum visitor-tip bonus the player already earned stays put */
  reputation: z.number(),
  /** 善行长廊 funding progress per charity project */
  charity: z.array(
    z.object({
      projectKey: z.string(),
      funded: z.number(),
      completedDay: z.number().nullable(),
    }),
  ),
  /** today's 标王拍卖 */
  auction: auctionSchema,
  offers: z.array(offerSchema),
  pieces: z.array(pieceSchema),
  /** only pieces currently collected in the museum — the 成品图册;
   *  sold or warehoused pieces are not in the album */
  albumPieces: z.array(pieceSchema),
  discoveredColors: z.array(z.string()),
  discoveredTextures: z.array(z.string()),
  discoveredFlaws: z.array(z.string()),
  /** full atlas: entries with count/first-seen/best specimen, origin
   *  signatures, set certificates and collector title */
  atlas: atlasStateSchema,
  /** 鉴石成长： level, title, unlocked skills and practice stats */
  appraisal: appraisalProgressSchema,
  /** appraisal records for current stones plus recent history,
   *  for the 鉴石台 teaching panel, growth page and learning-card review */
  appraisalRecords: z.array(appraisalRecordSchema),
});

async function buildState(ctx: Ctx): Promise<z.infer<typeof stateResponse>> {
  let player = await ensureAtlasBackfill(
    ctx,
    await ensureAppraisalSeed(ctx, await ensurePlayer(ctx)),
  );
  const { offers } = await ensureOffers(ctx, player.gameDay);
  const auction = await ensureAuction(ctx, player.gameDay);
  await calibrateWonAuctionPieces(ctx);
  let pieces = await allPieces(ctx);
  if (player.autoCollect) {
    // 自动拾取： opening the game (or any refresh) first sweeps every
    // pedestal pile into the coin bag, so accumulated visitor coins
    // never sit waiting for a manual tap. The client timer covers
    // coins that arrive while the player stays in the game.
    let gained = 0;
    for (const piece of pieces) {
      if (piece.status !== "museum") continue;
      gained += await collectPile(ctx, piece, player.lastClaimAt.getTime(), player.museumLevel, player.totalDonated, player.reputation);
    }
    if (gained > 0) {
      const coins = player.coins + gained;
      const totalEarned = player.totalEarned + gained;
      await ctx
        .db<typeof schema>()
        .update(schema.player)
        .set({ coins, totalEarned })
        .where(eq(schema.player.id, 1));
      player = { ...player, coins, totalEarned };
    }
    pieces = await allPieces(ctx);
  }
  // The album only counts jade the player has actually seen: ground open,
  // carved, or displayed. A blind stone teaches nothing.
  const seen = pieces.filter(
    (p) => p.shapeKey !== null || p.revealCoverage >= 0.8,
  );
  const discoveredColors = [...new Set(seen.map((p) => p.colorKey))];
  const discoveredTextures = [...new Set(seen.map((p) => p.textureKey))];
  const discoveredFlaws = [...new Set(seen.map((p) => p.flawKey))];
  const atlas = await loadAtlasState(ctx);
  const allRecords = await ctx
    .db<typeof schema>()
    .select()
    .from(schema.appraisalRecords)
    .orderBy(asc(schema.appraisalRecords.id));
  const rawPieceIds = new Set(pieces.filter((p) => p.status === "raw").map((p) => p.id));
  const offerIds = new Set(offers.map((o) => o.id));
  const visibleRecords = allRecords.filter(
    (record, index) =>
      (record.pieceId !== null && rawPieceIds.has(record.pieceId)) ||
      (record.targetType === "offer" && offerIds.has(record.targetId)) ||
      (record.targetType === "auction" && record.targetId === auction.id) ||
      index >= allRecords.length - 30,
  );
  return {
    coins: player.coins,
    totalOpened: player.totalOpened,
    totalEarned: player.totalEarned,
    bestPieceValue: player.bestPieceValue,
    museumValue: museumValue(pieces),
    coinsPendingTotal: totalPending(player, pieces),
    gameDay: player.gameDay,
    autoCollect: player.autoCollect,
    museumLevel: player.museumLevel,
    museumSlots: museumSlots(player.museumLevel),
    totalDonated: player.totalDonated,
    totalSpent: player.totalSpent,
    reputation: player.reputation,
    charity: (await ensureCharity(ctx, player)).map((r) => ({
      projectKey: r.projectKey,
      funded: r.funded,
      completedDay: r.completedDay,
    })),
    auction: toAuction(auction),
    offers: offers.map(toOffer),
    pieces: pieces
      .filter((p) => p.status !== "sold")
      .map((p) => toPiece(p, player.lastClaimAt.getTime(), player.museumLevel, player.totalDonated, player.reputation)),
    albumPieces: pieces
      .filter((p) => p.status === "museum" && p.shapeKey !== null)
      .map((p) => toPiece(p, player.lastClaimAt.getTime(), player.museumLevel, player.totalDonated, player.reputation)),
    discoveredColors,
    discoveredTextures,
    discoveredFlaws,
    atlas,
    appraisal: appraisalProgress(player, allRecords, pieces, atlas.found),
    appraisalRecords: visibleRecords.map(toAppraisalRecord),
  };
}

export const Actions = {
  getState: defineAction({
    description: "读取游戏状态：金币、当前游戏天数、石摊的5块原石、玉件、博物馆、图鉴进度和鉴石成长等级。",
    request: z.object({}),
    response: stateResponse,
    async handler(ctx) {
      return buildState(ctx);
    },
  }),

  buyOffer: defineAction({
    description: "买下石摊上的一块原石（每批其中一块免费），买下时不知道里面是什么。",
    request: z.object({ offerId: z.number().int().positive() }),
    response: z.object({ piece: pieceSchema, coins: z.number() }),
    async handler(ctx, args) {
      const player = await ensurePlayer(ctx);
      const { offers } = await ensureOffers(ctx, player.gameDay);
      const offer = offers.find((o) => o.id === args.offerId);
      if (!offer) throw new Error("这批石头已经换啦，石摊上是新的一批");
      if (offer.pieceId !== null) throw new Error("这块已经买走啦");
      if (player.coins < offer.price) {
        throw new Error(`金币不够啦，这块原石要 ${offer.price} 金币`);
      }
      const piece = await buyOfferRow(ctx, offer);
      const coins = player.coins - offer.price;
      await ctx
        .db<typeof schema>()
        .update(schema.player)
        .set({ coins, totalOpened: player.totalOpened + 1 })
        .where(eq(schema.player.id, 1));
      ctx.invalidateQueries();
      return { piece: toPiece(piece), coins };
    },
  }),

  buyAllOffers: defineAction({
    description: "把石摊上剩下的原石全部买下（免费的那块不花金币）。",
    request: z.object({}),
    response: z.object({
      pieces: z.array(pieceSchema),
      coins: z.number(),
      spent: z.number(),
    }),
    async handler(ctx) {
      const player = await ensurePlayer(ctx);
      const { offers } = await ensureOffers(ctx, player.gameDay);
      const remaining = offers.filter((o) => o.pieceId === null);
      if (remaining.length === 0) {
        throw new Error("这一批石头已经全买完啦，点「进入下一天」换一批新的");
      }
      const spent = remaining.reduce((sum, o) => sum + o.price, 0);
      if (player.coins < spent) {
        throw new Error(`金币不够全买啦，一共要 ${spent} 金币，可以先挑一块买`);
      }
      const pieces: PieceRow[] = [];
      for (const offer of remaining) {
        pieces.push(await buyOfferRow(ctx, offer));
      }
      const coins = player.coins - spent;
      await ctx
        .db<typeof schema>()
        .update(schema.player)
        .set({ coins, totalOpened: player.totalOpened + pieces.length })
        .where(eq(schema.player.id, 1));
      ctx.invalidateQueries();
      return { pieces: pieces.map((p) => toPiece(p)), coins, spent };
    },
  }),

  nextDay: defineAction({
    description:
      "进入下一天：游戏天数加一，石摊换一批新的5块原石（一块免费），没买的旧石头就此换掉；博物馆游客也会留下一批金币。已买下的原石、成品和博物馆都不受影响。",
    request: z.object({}),
    response: z.object({
      gameDay: z.number(),
      offers: z.array(offerSchema),
      museumCoinsAdded: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      const gameDay = player.gameDay + 1;
      await db
        .update(schema.player)
        .set({ gameDay })
        .where(eq(schema.player.id, 1));
      const { offers } = await ensureOffers(ctx, gameDay);
      // A day passes at the museum too: visitors leave about an hour's
      // worth of tips at each pedestal (still capped per pile).
      const now = Date.now();
      let added = 0;
      for (const piece of await allPieces(ctx)) {
        if (piece.status !== "museum") continue;
        const rate = coinRatePerMinute(piece.value, player.museumLevel, player.totalDonated, player.reputation);
        const pending = piecePending(piece, player.lastClaimAt.getTime(), player.museumLevel, now, player.totalDonated, player.reputation);
        const next = Math.min(coinCap(piece.value), pending + rate * 60);
        if (next <= pending) continue;
        await db
          .update(schema.pieces)
          .set({ lastCollectedAt: new Date(now - (next / rate) * 60_000) })
          .where(eq(schema.pieces.id, piece.id));
        added += next - pending;
      }
      ctx.invalidateQueries();
      return {
        gameDay,
        offers: offers.map(toOffer),
        museumCoinsAdded: Math.floor(added),
      };
    },
  }),

  updateReveal: defineAction({
    description: "报告擦石进度（磨开的格子），买家根据露出的部分实时出价；磨到80%能看清身份、可以放造型雕刻，之后仍可继续把剩下的皮磨掉。擦石里程碑、图鉴新发现和鉴定复盘都会给鉴石经验；首次磨透时若擦出图鉴里没收过的新种类，会在 newDiscoveries 里报出来（每种只报一次，未磨透前绝不剧透）。",
    request: z.object({
      pieceId: z.number().int().positive(),
      cells: z.array(z.number().int().min(0).max(GRID * GRID - 1)).max(GRID * GRID),
    }),
    response: z.object({
      piece: pieceSchema,
      bid: z.number(),
      bestBid: z.number(),
      coverage: z.number(),
      events: z.array(z.object({ kind: z.string(), text: z.string() })),
      /** 图鉴新发现：only on the exact save that first grounds this
       *  stone to >=80% (when its identity enters the atlas), and only
       *  for kinds no previously-seen stone had. Empty otherwise —
       *  never spoils an unground stone, never repeats a kind. */
      newDiscoveries: z.array(discoveryItemSchema),
      /** atlas collection counts after this save, for the progress line */
      discoveredCounts: discoveryCountsSchema,
      appraisal: z.object({
        xpGained: z.number(),
        leveledUp: z.boolean(),
        unlockedSkills: z.array(z.string()),
        progress: appraisalProgressSchema,
        reviews: z.array(
          z.object({
            technique: z.string(),
            correct: z.boolean(),
            close: z.boolean(),
            xp: z.number(),
            text: z.string(),
          }),
        ),
      }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.pieces).where(eq(schema.pieces.id, args.pieceId));
      const piece = rows[0];
      if (!piece || piece.status !== "raw") throw new Error("这块石头已经不在擦石台上了");
      let player = await ensureAtlasBackfill(
        ctx,
        await ensureAppraisalSeed(ctx, await ensurePlayer(ctx)),
      );
      // No grinding lock at 80%: that threshold only reveals the
      // stone's identity and unlocks carving. The player may keep
      // grinding the remaining skin all the way to 100%, and bids
      // keep moving with whatever the extra grinding exposes.
      const beforeMask = parseMask(piece.revealMask);
      const before = revealStats(
        piece.seed,
        piece.colorKey,
        piece.textureKey,
        piece.flawKey,
        beforeMask,
      );
      // The mask only ever grows: ground-off skin does not grow back.
      const mask = new Set([...beforeMask, ...args.cells]);
      const stats = revealStats(
        piece.seed,
        piece.colorKey,
        piece.textureKey,
        piece.flawKey,
        mask,
      );
      const base = bidBase(piece);
      const prevBid = piece.currentBid || initialBid(base, piece.generation);
      const bid = computeBid({
        listPrice: base,
        rawValue: piece.rawValue,
        colorKey: piece.colorKey,
        textureKey: piece.textureKey,
        flawKey: piece.flawKey,
        stats,
        generation: piece.generation,
      });
      const bestBid = Math.max(piece.bestBid, bid);
      const events = bidEvents(before.flags, stats.flags, bid, base, prevBid);
      // 鉴石经验： grinding milestones, awarded once per stone when the
      // threshold is actually crossed in this save.
      const milestoneThresholds: [number, number][] = [
        [0.05, 4],
        [0.2, 6],
        [0.5, 8],
        [0.8, 14],
        [0.999, 6],
      ];
      let milestoneBits = piece.appraisalMilestones;
      let milestoneXp = 0;
      milestoneThresholds.forEach(([threshold, amount], index) => {
        if (stats.coverage >= threshold && (milestoneBits & (1 << index)) === 0) {
          milestoneBits |= 1 << index;
          if (piece.revealCoverage < threshold) milestoneXp += amount;
        }
      });
      const [updated] = await db
        .update(schema.pieces)
        .set({
          revealCoverage: stats.coverage,
          revealMask: JSON.stringify([...mask]),
          currentBid: bid,
          bestBid,
          appraisalMilestones: milestoneBits,
        })
        .where(eq(schema.pieces.id, piece.id))
        .returning();
      if (!updated) throw new Error("擦石进度没保存上，请重试");
      if (stats.coverage >= 0.8) {
        if (piece.rawValue > player.bestPieceValue) {
          await db
            .update(schema.player)
            .set({ bestPieceValue: piece.rawValue })
            .where(eq(schema.player.id, 1));
        }
      }
      /* 图鉴新发现： the atlas only learns a stone at >=80%. On the
         exact save that crosses the line, the stone is recorded once
         (colour/texture/flaw/jade/origin/wonders) and any first-time
         entry or completed set is celebrated. Before the crossing
         nothing is reported — no spoiling the inside. */
      const crossedNow = piece.revealCoverage < 0.8 && stats.coverage >= 0.8;
      let newDiscoveries: { kind: DiscoveryKind; key: string }[] = [];
      let discoveredCounts: z.infer<typeof discoveryCountsSchema>;
      if (crossedNow) {
        const all = await allPieces(ctx);
        const seenBefore = seenStoneGroups(
          all.filter((p) => p.id !== piece.id),
        ).map((group) => group[0]!);
        const recorded = await recordAtlasObservations(
          ctx,
          stoneAtlasInputs(updated, new Date(), player.gameDay),
          seenBefore,
        );
        newDiscoveries = recorded.discoveries;
        discoveredCounts = recorded.counts;
      } else {
        discoveredCounts = (await loadAtlasState(ctx)).counts;
      }
      // 鉴定复盘： the moment the stone is ground through, every
      // appraisal made on it is checked against the truth — right,
      // close, or honestly wrong, with the reason why.
      const reviews: {
        technique: string;
        correct: boolean;
        close: boolean;
        xp: number;
        text: string;
      }[] = [];
      let reviewXp = 0;
      if (crossedNow) {
        const records = await db
          .select()
          .from(schema.appraisalRecords)
          .where(eq(schema.appraisalRecords.pieceId, piece.id));
        for (const record of records) {
          if (record.reviewed) continue;
          const review = reviewAppraisal({
            stone: interiorOf({ ...piece, listPrice: base }),
            technique: record.technique,
            prediction: parseJson<AppraisalPrediction>(record.prediction, {}),
          });
          await db
            .update(schema.appraisalRecords)
            .set({
              reviewed: true,
              correct: review.correct,
              reviewText: review.text,
              reviewedAt: new Date(),
            })
            .where(eq(schema.appraisalRecords.id, record.id));
          reviews.push({ technique: record.technique, ...review });
          reviewXp += review.xp;
        }
        for (const review of reviews.slice(0, 2)) {
          events.push({
            kind: review.correct ? "rare" : "cotton",
            text: `鉴定复盘：${review.text}`,
          });
        }
      }
      const discoveryXp =
        newDiscoveries.filter((d) =>
          ["color", "texture", "flaw"].includes(d.kind),
        ).length * 18;
      const award = await awardAppraisalXp(
        ctx,
        player,
        milestoneXp + discoveryXp + reviewXp,
      );
      player = award.player;
      ctx.invalidateQueries();
      return {
        piece: toPiece(updated),
        bid,
        bestBid,
        coverage: stats.coverage,
        events,
        newDiscoveries,
        discoveredCounts,
        appraisal: {
          xpGained: award.xpGained,
          leveledUp: award.leveledUp,
          unlockedSkills: award.unlockedSkills,
          progress: await loadAppraisalProgress(ctx, player),
          reviews,
        },
      };
    },
  }),

  carve: defineAction({
    description:
      "把一块磨透的明料按玩家摆放的多个造型模板（可缩放、旋转）一次雕刻成多件成品，全部造型免费解锁。",
    request: z.object({
      pieceId: z.number().int().positive(),
      templates: z
        .array(
          z.object({
            shapeKey: z.string().min(1),
            polishScore: z.number().min(0).max(100).default(80),
            placeX: z.number().min(0).max(100),
            placeY: z.number().min(0).max(100),
            placeScale: z.number().min(0.15).max(0.98),
            placeRot: z.number().min(-60).max(60),
          }),
        )
        .min(1)
        .max(MAX_TEMPLATES),
    }),
    response: z.object({
      pieces: z.array(pieceSchema),
      totalValue: z.number(),
      newDiscoveries: z.array(discoveryItemSchema),
      discoveredCounts: discoveryCountsSchema,
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.pieces).where(eq(schema.pieces.id, args.pieceId));
      const piece = rows[0];
      if (!piece || piece.status !== "raw") throw new Error("这块料子已经加工过了");
      const player = await ensureAtlasBackfill(ctx, await ensurePlayer(ctx));
      if (piece.revealCoverage < 0.8) {
        throw new Error("还没磨透呢，磨到 80% 看清里面再雕，或者按买家出价卖掉");
      }
      const templates = args.templates.map((t) => {
        const shape = shapeByKey(t.shapeKey);
        if (!shape) throw new Error("这个造型不存在");
        return { ...t, shape, area: templateArea(t.placeScale) };
      });
      // Each template claims scale² of the slab; together they cannot
      // claim more jade than the slab has.
      const totalArea = templates.reduce((sum, t) => sum + t.area, 0);
      if (totalArea > 1.02) {
        throw new Error("造型放太多了，这块料子不够分——把某个造型缩小一点，或者拿掉一个");
      }
      for (const t of templates) {
        // The piece's own outline must lie on the slab: whatever part
        // of the piece hangs past the stone's edge has no jade under
        // it and cannot be carved. The dashed box around the template
        // may hang past — only the piece's boundary counts.
        if (
          !templateFitsSlab(
            t.shape.key,
            t.placeX,
            t.placeY,
            t.placeScale,
            t.placeRot,
            0.25,
          )
        ) {
          throw new Error(
            `「${t.shape.name}」的轮廓有一部分超出料子外面了，超出石头的部分雕不出来——把它往里挪一挪、转正一点，或者缩小一点再雕`,
          );
        }
        if (piece.grams * t.area < t.shape.minGrams - 1) {
          throw new Error(
            `「${t.shape.name}」圈到的料子太少啦，它至少需要 ${t.shape.minGrams} 克，把它放大一点`,
          );
        }
      }
      for (let i = 0; i < templates.length; i++) {
        for (let j = i + 1; j < templates.length; j++) {
          const a = templates[i]!;
          const b = templates[j]!;
          if (
            templatesOverlap(
              { x: a.placeX, y: a.placeY, scale: a.placeScale },
              { x: b.placeX, y: b.placeY, scale: b.placeScale },
            )
          ) {
            throw new Error(
              `「${a.shape.name}」和「${b.shape.name}」叠在一起了，挪开一点再雕`,
            );
          }
        }
      }
      const carved: PieceRow[] = [];
      for (const [index, t] of templates.entries()) {
        // Craftsmanship: polish effort + a little luck. Legacy stones
        // keep their original range; new-generation material is less
        // forgiving, so carving no longer rescues every bad stone.
        const craft =
          piece.generation >= 2
            ? 0.8 + (t.polishScore / 100) * 0.32 + Math.random() * 0.14
            : 0.85 + (t.polishScore / 100) * 0.4 + Math.random() * 0.2;
        const fitBonus = shapeFitBonus(
          t.shape.key,
          piece.colorKey,
          piece.textureKey,
          piece.flawKey,
        );
        // Value follows the material actually used: a bigger template is
        // a bigger piece, and filling the slab with several templates
        // wastes nothing.
        const value = Math.max(
          20,
          Math.round(
            piece.rawValue * t.area * t.shape.mult * craft * fitBonus *
              (piece.generation >= 2 ? 0.98 : MATERIAL_VALUE_FACTOR),
          ),
        );
        const grams = Math.max(1, Math.round(piece.grams * t.area));
        const rawValue = Math.max(1, Math.round(piece.rawValue * t.area));
        if (index === 0) {
          const [updated] = await db
            .update(schema.pieces)
            .set({
              shapeKey: t.shape.key,
              craft,
              value,
              grams,
              rawValue,
              status: "carved",
              placeX: t.placeX,
              placeY: t.placeY,
              placeScale: t.placeScale,
              placeRot: t.placeRot,
            })
            .where(eq(schema.pieces.id, piece.id))
            .returning();
          if (!updated) throw new Error("雕刻失败，请重试");
          carved.push(updated);
        } else {
          const [created] = await db
            .insert(schema.pieces)
            .values({
              fieldKey: piece.fieldKey,
              colorKey: piece.colorKey,
              textureKey: piece.textureKey,
              flawKey: piece.flawKey,
              grams,
              seed: piece.seed,
              rawValue,
              value,
              shapeKey: t.shape.key,
              craft,
              placeX: t.placeX,
              placeY: t.placeY,
              placeScale: t.placeScale,
              placeRot: t.placeRot,
              status: "carved",
              purchasePrice: 0,
              listPrice: 0,
              revealCoverage: 1,
              revealMask: "[]",
              currentBid: 0,
              bestBid: 0,
              generation: piece.generation,
            })
            .returning();
          if (!created) throw new Error("雕刻失败，请重试");
          carved.push(created);
        }
      }
      const recorded = await recordAtlasObservations(
        ctx,
        carved
          .map((p) => shapeAtlasInput(p, new Date(), player.gameDay))
          .filter((input): input is AtlasObservationInput => input !== null),
      );
      const best = Math.max(...carved.map((p) => p.value));
      if (best > player.bestPieceValue) {
        await db
          .update(schema.player)
          .set({ bestPieceValue: best })
          .where(eq(schema.player.id, 1));
      }
      ctx.invalidateQueries();
      return {
        pieces: carved.map((p) => toPiece(p)),
        totalValue: carved.reduce((sum, p) => sum + p.value, 0),
        newDiscoveries: recorded.discoveries,
        discoveredCounts: recorded.counts,
      };
    },
  }),

  sell: defineAction({
    description: "卖掉一件玉：原石按买家当前出价成交，成品按估价成交，展品脚下的金币堆一并收走。",
    request: z.object({ pieceId: z.number().int().positive() }),
    response: z.object({ coins: z.number(), gained: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.pieces).where(eq(schema.pieces.id, args.pieceId));
      const piece = rows[0];
      if (!piece || piece.status === "sold") throw new Error("这件玉已经不在了");
      const player = await ensurePlayer(ctx);
      const pile =
        piece.status === "museum"
          ? Math.floor(piecePending(piece, player.lastClaimAt.getTime(), player.museumLevel, Date.now(), player.totalDonated, player.reputation))
          : 0;
      const gained =
        piece.status === "raw"
          ? piece.currentBid || initialBid(bidBase(piece), piece.generation)
          : piece.value + pile;
      await db
        .update(schema.pieces)
        .set({ status: "sold", slot: null, lastCollectedAt: null })
        .where(eq(schema.pieces.id, piece.id));
      const coins = player.coins + gained;
      await db
        .update(schema.player)
        .set({ coins, totalEarned: player.totalEarned + gained })
        .where(eq(schema.player.id, 1));
      ctx.invalidateQueries();
      return { coins, gained };
    },
  }),

  sellCarvedBatch: defineAction({
    description:
      "一键卖掉本次刚雕出、尚未处理的一批成品（按传入的成品 id 一次成交，金币一次到账）；只卖仍是成品状态的，博物馆馆藏、原石和已卖掉的不会被动。",
    request: z.object({
      pieceIds: z
        .array(z.number().int().positive())
        .min(1)
        .max(MAX_TEMPLATES),
    }),
    response: z.object({
      coins: z.number(),
      gained: z.number(),
      soldCount: z.number(),
      soldIds: z.array(z.number()),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const ids = [...new Set(args.pieceIds)];
      const rows = await db
        .select()
        .from(schema.pieces)
        .where(inArray(schema.pieces.id, ids));
      // Only pieces still sitting as unplaced finished pieces can go.
      // Anything already placed in the museum, already sold, or still
      // a rough stone is left exactly as it is — so a result page
      // where part of the batch was already placed or sold one by one
      // only ever sells the leftovers of this batch.
      const sellable = rows.filter((p) => p.status === "carved");
      if (sellable.length === 0) {
        throw new Error("这批成品已经处理完啦，没有可卖的了");
      }
      // One carving batch comes off one slab: same origin, colour,
      // texture, flaw and seed. Refuse a mixed list outright so this
      // can never sweep up older finished pieces from other stones.
      const first = sellable[0]!;
      const sameBatch = sellable.every(
        (p) =>
          p.fieldKey === first.fieldKey &&
          p.colorKey === first.colorKey &&
          p.textureKey === first.textureKey &&
          p.flawKey === first.flawKey &&
          p.seed === first.seed,
      );
      if (!sameBatch) {
        throw new Error("这不是同一批刚雕出的成品，一键卖掉只卖本次这一批");
      }
      const player = await ensurePlayer(ctx);
      const gained = sellable.reduce((sum, p) => sum + p.value, 0);
      const soldIds = sellable.map((p) => p.id);
      await db
        .update(schema.pieces)
        .set({ status: "sold", slot: null, lastCollectedAt: null })
        .where(
          and(
            inArray(schema.pieces.id, soldIds),
            eq(schema.pieces.status, "carved"),
          ),
        );
      const coins = player.coins + gained;
      await db
        .update(schema.player)
        .set({ coins, totalEarned: player.totalEarned + gained })
        .where(eq(schema.player.id, 1));
      ctx.invalidateQueries();
      return { coins, gained, soldCount: soldIds.length, soldIds };
    },
  }),

  placeInMuseum: defineAction({
    description: "把一件成品摆进博物馆的指定展位，展位全部免费。",
    request: z.object({
      pieceId: z.number().int().positive(),
      slot: z.number().int().min(0).max(museumSlots(MAX_MUSEUM_LEVEL) - 1),
    }),
    response: z.object({ piece: pieceSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      if (args.slot >= museumSlots(player.museumLevel)) {
        throw new Error("这个展厅还没扩建出来，去玉市给博物馆扩建一层吧");
      }
      const pieces = await allPieces(ctx);
      const piece = pieces.find((p) => p.id === args.pieceId);
      if (!piece || piece.status !== "carved") throw new Error("只有打磨好的成品才能进博物馆");
      const occupant = pieces.find((p) => p.status === "museum" && p.slot === args.slot);
      if (occupant) throw new Error("这个展位已经有玉了，先把它取下来");
      const [updated] = await db
        .update(schema.pieces)
        .set({ status: "museum", slot: args.slot, lastCollectedAt: new Date() })
        .where(eq(schema.pieces.id, piece.id))
        .returning();
      if (!updated) throw new Error("摆放失败，请重试");
      ctx.invalidateQueries();
      return { piece: toPiece(updated) };
    },
  }),

  removeFromMuseum: defineAction({
    description: "把一件展品从博物馆取下放回仓库，脚下游客留下的金币一并收走。",
    request: z.object({ pieceId: z.number().int().positive() }),
    response: z.object({ piece: pieceSchema, gained: z.number(), coins: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.pieces).where(eq(schema.pieces.id, args.pieceId));
      const piece = rows[0];
      if (!piece || piece.status !== "museum") throw new Error("这件玉不在博物馆里");
      const player = await ensurePlayer(ctx);
      const gained = Math.floor(piecePending(piece, player.lastClaimAt.getTime(), player.museumLevel, Date.now(), player.totalDonated, player.reputation));
      const [updated] = await db
        .update(schema.pieces)
        .set({ status: "carved", slot: null, lastCollectedAt: null })
        .where(eq(schema.pieces.id, piece.id))
        .returning();
      if (!updated) throw new Error("取下失败，请重试");
      const coins = player.coins + gained;
      if (gained > 0) {
        await db
          .update(schema.player)
          .set({ coins, totalEarned: player.totalEarned + gained })
          .where(eq(schema.player.id, 1));
      }
      ctx.invalidateQueries();
      return { piece: toPiece(updated), gained, coins };
    },
  }),

  collectCoins: defineAction({
    description: "收走一件展品脚下游客留下的金币堆。",
    request: z.object({ pieceId: z.number().int().positive() }),
    response: z.object({ coins: z.number(), gained: z.number(), pieceId: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.pieces).where(eq(schema.pieces.id, args.pieceId));
      const piece = rows[0];
      if (!piece || piece.status !== "museum") throw new Error("这件展品不在博物馆里");
      const player = await ensurePlayer(ctx);
      const gained = await collectPile(ctx, piece, player.lastClaimAt.getTime(), player.museumLevel, player.totalDonated, player.reputation);
      const coins = player.coins + gained;
      if (gained > 0) {
        await db
          .update(schema.player)
          .set({ coins, totalEarned: player.totalEarned + gained })
          .where(eq(schema.player.id, 1));
      }
      ctx.invalidateQueries();
      return { coins, gained, pieceId: piece.id };
    },
  }),

  collectAllCoins: defineAction({
    description: "把博物馆里所有展品脚下的金币堆一次全部收走。",
    request: z.object({}),
    response: z.object({ coins: z.number(), gained: z.number(), piles: z.number() }),
    async handler(ctx) {
      const player = await ensurePlayer(ctx);
      const pieces = await allPieces(ctx);
      const exhibits = pieces.filter((p) => p.status === "museum");
      let gained = 0;
      let piles = 0;
      for (const piece of exhibits) {
        const got = await collectPile(ctx, piece, player.lastClaimAt.getTime(), player.museumLevel, player.totalDonated, player.reputation);
        gained += got;
        if (got > 0) piles++;
      }
      const db = ctx.db<typeof schema>();
      const coins = player.coins + gained;
      if (gained > 0) {
        await db
          .update(schema.player)
          .set({ coins, totalEarned: player.totalEarned + gained })
          .where(eq(schema.player.id, 1));
      }
      ctx.invalidateQueries();
      return { coins, gained, piles };
    },
  }),

  setAutoCollect: defineAction({
    description:
      "开关博物馆金币自动拾取：开着时游客留下的金币会自动收进金币袋，不用一堆堆点。",
    request: z.object({ enabled: z.boolean() }),
    response: z.object({ autoCollect: z.boolean() }),
    async handler(ctx, args) {
      await ensurePlayer(ctx);
      await ctx
        .db<typeof schema>()
        .update(schema.player)
        .set({ autoCollect: args.enabled })
        .where(eq(schema.player.id, 1));
      ctx.invalidateQueries();
      return { autoCollect: args.enabled };
    },
  }),

  heartbeat: defineAction({
    description:
      "玩家在线心跳：游戏开着时定期调用，博物馆游客金币在线时持续攒；离线后只再攒一小段并封顶，回来时按封顶结算。",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      await ensurePlayer(ctx);
      return { ok: true };
    },
  }),

  bailout: defineAction({
    description: "金币花光时，找老乡借一笔启动金继续玩。",
    request: z.object({}),
    response: z.object({ coins: z.number(), gained: z.number() }),
    async handler(ctx) {
      const player = await ensurePlayer(ctx);
      const { offers } = await ensureOffers(ctx, player.gameDay);
      const remaining = offers.filter((o) => o.pieceId === null);
      if (remaining.some((o) => o.isFree)) {
        throw new Error("石摊上还有一块免费石头没领呢，先去拿它");
      }
      const cheapest = remaining.length
        ? Math.min(...remaining.map((o) => o.price))
        : 500;
      if (player.coins >= cheapest) throw new Error("你还有金币呢，先去石摊挑一块吧");
      const gained = 1200;
      const coins = player.coins + gained;
      await ctx
        .db<typeof schema>()
        .update(schema.player)
        .set({ coins })
        .where(eq(schema.player.id, 1));
      ctx.invalidateQueries();
      return { coins, gained };
    },
  }),

  placeAuctionBid: defineAction({
    description:
      "在每日标王拍卖上出价抢一块巨无霸原石：行家对手会立刻跟价，超过他们的心理价位他们就摇头退出，全部退出标王就是你的（成交才扣金币）。",
    request: z.object({ amount: z.number().int().positive().max(10_000_000) }),
    response: z.object({
      auction: auctionSchema,
      coins: z.number(),
      won: z.boolean(),
      piece: pieceSchema.nullable(),
      events: z.array(auctionEventSchema),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      const auction = await ensureAuction(ctx, player.gameDay);
      if (auction.status !== "open") {
        throw new Error(
          auction.status === "won"
            ? "今天的标王已经被你拍走啦，明天还有一块新的"
            : "今天的标王已经被别人拍走啦，明天再来抢",
        );
      }
      const minBid = auction.currentBid + auctionMinIncrement(auction.currentBid);
      // Shouting past the buyout settles at the buyout — nobody should
      // pay more than the 一口价 for the same stone, and the value
      // floor is calibrated against that maximum.
      const amount = Math.min(args.amount, auction.buyoutPrice);
      if (amount < minBid) {
        throw new Error(`出价太低啦，至少要出 ${minBid} 金币才能压过现在的价`);
      }
      if (amount > player.coins) {
        throw new Error(`金币不够啦，你只有 ${player.coins} 金币，出不起 ${amount}`);
      }
      const caps = parseNpcCaps(auction.npcCaps);
      const events: AuctionEvent[] = [
        {
          kind: "player-bid",
          who: "你",
          amount: amount,
          text: `88号举牌——你出价 ${amount} 金币`,
        },
        {
          kind: "call",
          who: "拍卖师",
          amount: amount,
          text: pickLine([
            `拍卖师：好，88号 ${amount}！还有没有更高的？`,
            `拍卖师：88号出价 ${amount}，全场看过来——还有加价的吗？`,
            `拍卖师：${amount}，88号领先！行家们，还跟不跟？`,
          ]),
        },
      ];
      // rivals whose limit is beaten fold, with a little theatre
      for (const cap of caps) {
        if (!cap.out && cap.cap <= amount) {
          cap.out = true;
          events.push({ kind: "fold", who: cap.name, amount: 0, text: foldLine(cap.name) });
        }
      }
      const challengers = caps.filter((c) => !c.out);
      if (challengers.length === 0) {
        // everyone folded — the giant is yours, pay up
        const piece = await createRawPiece(ctx, {
          fieldKey: auction.fieldKey,
          colorKey: auction.colorKey,
          textureKey: auction.textureKey,
          flawKey: auction.flawKey,
          grams: auction.grams,
          seed: auction.seed,
          rawValue: auction.rawValue,
          purchasePrice: amount,
          listPrice: auction.startPrice,
          generation: auction.generation,
        });
        await db
          .update(schema.appraisalRecords)
          .set({ pieceId: piece.id })
          .where(
            and(
              eq(schema.appraisalRecords.targetType, "auction"),
              eq(schema.appraisalRecords.targetId, auction.id),
            ),
          );
        const coins = await spendCoins(ctx, player, amount);
        const [updated] = await db
          .update(schema.auctions)
          .set({
            status: "won",
            currentBid: amount,
            leaderName: "你",
            finalPrice: amount,
            pieceId: piece.id,
            npcCaps: JSON.stringify(caps),
          })
          .where(eq(schema.auctions.id, auction.id))
          .returning();
        events.push(
          {
            kind: "warn",
            who: "拍卖师",
            amount: amount,
            text: `拍卖师环视全场：${amount}，一次——`,
          },
          {
            kind: "warn",
            who: "拍卖师",
            amount: amount,
            text: `${amount}，两次——最后的机会，还有没有人出价？`,
          },
          {
            kind: "won",
            who: "拍卖师",
            amount: amount,
            text: `落槌成交！标王以 ${amount} 金币归88号！`,
          },
        );
        ctx.invalidateQueries();
        return {
          auction: toAuction(updated ?? auction),
          coins,
          won: true,
          piece: toPiece(piece),
          events,
        };
      }
      // the strongest remaining rival counters
      const rival = challengers.reduce((a, b) => (b.cap > a.cap ? b : a));
      const counter = Math.min(
        rival.cap,
        Math.max(
          amount + auctionMinIncrement(amount),
          Math.round((amount * (1.06 + Math.random() * 0.12)) / 100) * 100,
        ),
      );
      const [updated] = await db
        .update(schema.auctions)
        .set({
          currentBid: counter,
          leaderName: rival.name,
          npcCaps: JSON.stringify(caps),
        })
        .where(eq(schema.auctions.id, auction.id))
        .returning();
      // a beat of hesitation before the counter — unless the rival is
      // still far from their limit, then the paddle snaps straight up
      if (counter > rival.cap * 0.72 && Math.random() < 0.75) {
        events.push({
          kind: "hesitate",
          who: rival.name,
          amount: 0,
          text: pickLine([
            `${rival.name}手指敲着号牌，迟迟没有举——全场屏住呼吸`,
            `${rival.name}眯起眼睛打量台上的标王，像在心里算账`,
            `全场安静下来，只剩${rival.name}的号牌在手里转来转去`,
          ]),
        });
      }
      events.push(
        {
          kind: "rival-bid",
          who: rival.name,
          amount: counter,
          text: pickLine([
            `${rival.name}猛地举起号牌：${counter}！`,
            `${rival.name}不慌不忙地抬了抬号牌，跟到 ${counter} 金币`,
            `${rival.name}站起身来：${counter}，这块标王我要定了`,
          ]),
        },
        {
          kind: "call",
          who: "拍卖师",
          amount: counter,
          text: pickLine([
            `拍卖师：现在是${rival.name}的 ${counter}！88号，还跟不跟？`,
            `拍卖师：${counter}，${rival.name}领先！88号，你的号牌呢？`,
            `拍卖师：好，${counter}！还有没有更高的？88号？`,
          ]),
        },
      );
      ctx.invalidateQueries();
      return {
        auction: toAuction(updated ?? auction),
        coins: player.coins,
        won: false,
        piece: null,
        events,
      };
    },
  }),

  buyoutAuction: defineAction({
    description: "按一口价直接拿下今天的标王，不跟行家慢慢磨。",
    request: z.object({}),
    response: z.object({
      auction: auctionSchema,
      coins: z.number(),
      piece: pieceSchema,
      events: z.array(auctionEventSchema),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      const auction = await ensureAuction(ctx, player.gameDay);
      if (auction.status !== "open") throw new Error("今天的标王已经拍完啦，明天再来");
      if (player.coins < auction.buyoutPrice) {
        throw new Error(`一口价要 ${auction.buyoutPrice} 金币，你还差 ${auction.buyoutPrice - player.coins}`);
      }
      const piece = await createRawPiece(ctx, {
        fieldKey: auction.fieldKey,
        colorKey: auction.colorKey,
        textureKey: auction.textureKey,
        flawKey: auction.flawKey,
        grams: auction.grams,
        seed: auction.seed,
        rawValue: auction.rawValue,
        purchasePrice: auction.buyoutPrice,
        listPrice: auction.startPrice,
        generation: auction.generation,
      });
      await db
        .update(schema.appraisalRecords)
        .set({ pieceId: piece.id })
        .where(
          and(
            eq(schema.appraisalRecords.targetType, "auction"),
            eq(schema.appraisalRecords.targetId, auction.id),
          ),
        );
      const coins = await spendCoins(ctx, player, auction.buyoutPrice);
      const caps = parseNpcCaps(auction.npcCaps).map((c) => ({ ...c, out: true }));
      const [updated] = await db
        .update(schema.auctions)
        .set({
          status: "won",
          currentBid: auction.buyoutPrice,
          leaderName: "你",
          finalPrice: auction.buyoutPrice,
          pieceId: piece.id,
          npcCaps: JSON.stringify(caps),
        })
        .where(eq(schema.auctions.id, auction.id))
        .returning();
      ctx.invalidateQueries();
      const events: AuctionEvent[] = [
        {
          kind: "player-bid",
          who: "你",
          amount: auction.buyoutPrice,
          text: `你站起身，直接喊出一口价：${auction.buyoutPrice}！`,
        },
        {
          kind: "call",
          who: "拍卖师",
          amount: auction.buyoutPrice,
          text: `全场哗然——拍卖师愣了一下：88号一口价 ${auction.buyoutPrice}！`,
        },
        {
          kind: "warn",
          who: "拍卖师",
          amount: auction.buyoutPrice,
          text: `还有没有人加价？一次——两次——`,
        },
        {
          kind: "won",
          who: "拍卖师",
          amount: auction.buyoutPrice,
          text: `落槌成交！标王归88号，${auction.buyoutPrice} 金币！`,
        },
      ];
      return { auction: toAuction(updated ?? auction), coins, piece: toPiece(piece), events };
    },
  }),

  giveUpAuction: defineAction({
    description: "放弃今天的标王，让行家拍走，明天换一块新的。",
    request: z.object({}),
    response: z.object({ auction: auctionSchema, events: z.array(auctionEventSchema) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      const auction = await ensureAuction(ctx, player.gameDay);
      if (auction.status !== "open") throw new Error("今天的标王已经拍完啦");
      const caps = parseNpcCaps(auction.npcCaps);
      // whoever leads takes it; if nobody has bid yet, the keenest
      // rival picks it up at the opening price rather than it vanishing
      const keenest = caps.reduce<NpcCap | null>(
        (best, c) => (!c.out && (!best || c.cap > best.cap) ? c : best),
        null,
      );
      const winner =
        auction.leaderName !== "拍卖师起拍" ? auction.leaderName : (keenest?.name ?? "拍卖师");
      const finalPrice = auction.currentBid;
      for (const cap of caps) cap.out = cap.name !== winner;
      const [updated] = await db
        .update(schema.auctions)
        .set({
          status: "lost",
          leaderName: winner,
          finalPrice,
          npcCaps: JSON.stringify(caps),
        })
        .where(eq(schema.auctions.id, auction.id))
        .returning();
      ctx.invalidateQueries();
      const events: AuctionEvent[] = [
        {
          kind: "call",
          who: "拍卖师",
          amount: finalPrice,
          text: `88号放下号牌，退出竞价——拍卖师看向${winner}`,
        },
        {
          kind: "warn",
          who: "拍卖师",
          amount: finalPrice,
          text: `${winner} ${finalPrice}，一次——`,
        },
        {
          kind: "warn",
          who: "拍卖师",
          amount: finalPrice,
          text: `${finalPrice}，两次——`,
        },
        {
          kind: "lost",
          who: winner,
          amount: finalPrice,
          text: `落槌成交，标王以 ${finalPrice} 金币归${winner}`,
        },
      ];
      return { auction: toAuction(updated ?? auction), events };
    },
  }),

  buyPrivateBatch: defineAction({
    description:
      "世界地图包场：在地图上挑一个玉石产地（缅甸帕敢、新疆和田、日本糸鱼川、危地马拉莫塔瓜等全球 36 个产地），花一笔大钱整批包下它的大料——包场 5 块，或矿主私藏 3 块巨无霸——直接送到擦石台。",
    request: z.object({
      /** origin picked on the world map */
      fieldKey: z.string().min(1).optional(),
      mode: z.enum(["bao-chang", "si-cang"]).optional(),
      /** legacy preset batches （名坑小包 / 帕敢专场 / 矿主私藏） */
      tierKey: z.string().min(1).optional(),
    }),
    response: z.object({
      pieces: z.array(pieceSchema),
      coins: z.number(),
      spent: z.number(),
      batchName: z.string(),
    }),
    async handler(ctx, args) {
      const pickedField = args.fieldKey ? fieldByKey(args.fieldKey) : undefined;
      if (args.fieldKey && !pickedField) throw new Error("地图上没有这个产地");
      const offer = pickedField
        ? fieldBatchOffer(pickedField, args.mode ?? "bao-chang")
        : null;
      const legacy = !offer
        ? privateBatchByKey(args.tierKey ?? "")
        : undefined;
      if (!offer && !legacy) throw new Error("没有这个包场");
      const batch = offer
        ? {
            name: offer.name,
            price: offer.price,
            count: offer.count,
            fieldKeys: [pickedField!.key],
            gramsMin: offer.gramsMin,
            gramsMax: offer.gramsMax,
            qualityBoost: offer.qualityBoost,
          }
        : legacy!;
      const player = await ensurePlayer(ctx);
      if (player.coins < batch.price) {
        throw new Error(
          `「${batch.name}」要 ${batch.price} 金币，你还差 ${batch.price - player.coins}，先去卖几件玉或者收收博物馆的金币`,
        );
      }
      const pieces: PieceRow[] = [];
      for (let i = 0; i < batch.count; i++) {
        const fieldKey =
          batch.fieldKeys[Math.floor(Math.random() * batch.fieldKeys.length)] ??
          batch.fieldKeys[0]!;
        const field = fieldByKey(fieldKey) ?? FIELDS[0]!;
        const grams = Math.round(
          batch.gramsMin + Math.random() * (batch.gramsMax - batch.gramsMin),
        );
        const roll = rollStone(field, {
          grams,
          qualityBoost: batch.qualityBoost,
          valueScale: Math.max(1, grams / 420),
        });
        const listPrice = roughListPrice(field, grams);
        pieces.push(
          await createRawPiece(ctx, {
            fieldKey: field.key,
            colorKey: roll.color.key,
            textureKey: roll.texture.key,
            flawKey: roll.flaw.key,
            grams,
            seed: Math.floor(Math.random() * 1_000_000),
            rawValue: roll.rawValue,
            purchasePrice: Math.round(batch.price / batch.count),
            listPrice,
            generation: roll.generation,
          }),
        );
      }
      const coins = await spendCoins(ctx, player, batch.price);
      await ctx
        .db<typeof schema>()
        .update(schema.player)
        .set({ totalOpened: player.totalOpened + pieces.length })
        .where(eq(schema.player.id, 1));
      ctx.invalidateQueries();
      return {
        pieces: pieces.map((p) => toPiece(p)),
        coins,
        spent: batch.price,
        batchName: pickedField
          ? `${fieldOriginLabel(pickedField)}${args.mode === "si-cang" ? "矿主私藏" : "包场"}`
          : batch.name,
      };
    },
  }),

  upgradeMuseum: defineAction({
    description:
      "扩建博物馆：花金币升一层，多一间展厅（每厅 8 件，共 8 个展台）、换更气派的匾额，游客留下的金币也更多。",
    request: z.object({}),
    response: z.object({
      museumLevel: z.number(),
      museumName: z.string(),
      museumSlots: z.number(),
      coins: z.number(),
      spent: z.number(),
    }),
    async handler(ctx) {
      const player = await ensurePlayer(ctx);
      if (player.museumLevel >= MAX_MUSEUM_LEVEL) {
        throw new Error("博物馆已经是翡翠圣殿啦，扩无可扩");
      }
      const next = museumLevelInfo(player.museumLevel + 1);
      if (player.coins < next.cost) {
        throw new Error(
          `扩建到「${next.name}」要 ${next.cost} 金币，你还差 ${next.cost - player.coins}`,
        );
      }
      const coins = await spendCoins(ctx, player, next.cost);
      await ctx
        .db<typeof schema>()
        .update(schema.player)
        .set({ museumLevel: next.level })
        .where(eq(schema.player.id, 1));
      ctx.invalidateQueries();
      return {
        museumLevel: next.level,
        museumName: next.name,
        museumSlots: museumSlots(next.level),
        coins,
        spent: next.cost,
      };
    },
  }),

  donate: defineAction({
    description:
      "捐一笔金币给善行长廊里的一个慈善工程（图书角、希望小学、石桥等），看着它一点点建起来、落成挂牌；累计捐赠得善人称号，还能让博物馆游客慕名而来、多留金币。",
    request: z.object({
      amount: z.number().int().positive().max(10_000_000),
      projectKey: z.string().min(1).max(64),
    }),
    response: z.object({
      coins: z.number(),
      totalDonated: z.number(),
      title: z.string().nullable(),
      newTitle: z.boolean(),
      projectKey: z.string(),
      /** actually charged — clamped to what the project still needed */
      donated: z.number(),
      funded: z.number(),
      goal: z.number(),
      completed: z.boolean(),
      /** thank-you note from the people this project helps */
      letter: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      const project = charityProjectByKey(args.projectKey);
      if (!project) throw new Error("这个慈善工程不存在，换一个试试");
      const rows = await ensureCharity(ctx, player);
      const row = rows.find((r) => r.projectKey === project.key);
      const fundedBefore = row?.funded ?? 0;
      if (fundedBefore >= project.goal) {
        throw new Error(`「${project.name}」已经落成啦，挑下一个善行吧`);
      }
      // Never charge more than the project still needs — the finishing
      // donation lands exactly on the goal.
      const donated = Math.min(args.amount, project.goal - fundedBefore);
      if (player.coins < donated) {
        throw new Error(`金币不够啦，你只有 ${player.coins} 金币`);
      }
      const funded = fundedBefore + donated;
      const completed = funded >= project.goal;
      const before = donorTitle(player.totalDonated);
      const totalDonated = player.totalDonated + donated;
      const title = donorTitle(totalDonated);
      const coins = await spendCoins(ctx, player, donated);
      await db
        .update(schema.player)
        .set({ totalDonated })
        .where(eq(schema.player.id, 1));
      if (row) {
        await db
          .update(schema.charityProjects)
          .set({
            funded,
            completedDay: completed ? player.gameDay : row.completedDay,
          })
          .where(eq(schema.charityProjects.projectKey, project.key));
      } else {
        await db.insert(schema.charityProjects).values({
          projectKey: project.key,
          funded,
          completedDay: completed ? player.gameDay : null,
        });
      }
      ctx.invalidateQueries();
      const letter = completed
        ? project.completionLetter
        : (project.letters[Math.floor(Math.random() * project.letters.length)] ??
          project.letters[0] ??
          "谢谢你，好人有好报。");
      return {
        coins,
        totalDonated,
        title,
        newTitle: title !== before && title !== null,
        projectKey: project.key,
        donated,
        funded,
        goal: project.goal,
        completed,
        letter,
      };
    },
  }),

  appraiseStone: defineAction({
    description:
      "鉴定一块还没磨透的原石：看皮壳（莽带/松花/癣/皮裂/沙粒）、打灯（拖动看透光范围和棉裂暗影）、开窗（在选定位置开一小窗，买家出价或卖家要价随窗口涨跌）、综合判断（档次、风险和出价上限）。技巧随鉴石等级解锁，给的是带不确定性的线索，可能误判，磨透后在学习卡复盘。石摊、擦石台和标王拍卖都能用。",
    request: z.object({
      targetType: z.enum(["offer", "piece", "auction"]),
      targetId: z.number().int().positive(),
      technique: z.enum(["skin", "torch", "window", "comprehensive"]),
      x: z.number().min(8).max(92).optional(),
      y: z.number().min(8).max(92).optional(),
      /** the player's own marks + call, made before any analysis */
      judgment: playerJudgmentSchema.optional(),
    }),
    response: z.object({
      record: appraisalRecordSchema,
      xpGained: z.number(),
      leveledUp: z.boolean(),
      unlockedSkills: z.array(z.string()),
      progress: appraisalProgressSchema,
      piece: pieceSchema.nullable(),
      offer: offerSchema.nullable(),
      auction: auctionSchema.nullable(),
      /** 皮壳图鉴新发现：only from a submitted 看皮壳 whose marks hit */
      newDiscoveries: z.array(discoveryItemSchema),
      discoveredCounts: discoveryCountsSchema,
      discoverySpecimen: atlasSpecimenSchema.nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let player = await ensureAtlasBackfill(
        ctx,
        await ensureAppraisalSeed(ctx, await ensurePlayer(ctx)),
      );
      const level = appraisalLevelForXp(player.appraisalXp);
      const required = skillRequiredLevel(args.technique);
      if (level.level < required) {
        const skill = APPRAISAL_SKILLS.find((s) => s.key === args.technique);
        const unlockLevel = APPRAISAL_LEVELS.find((l) => l.level === required);
        throw new Error(
          `「${skill?.name ?? "鉴定"}」要鉴石 Lv${required}（${unlockLevel?.title ?? ""}）才解锁，你现在 Lv${level.level}。先擦石、收图鉴、看学习卡攒经验。`,
        );
      }

      // Resolve the target stone. The hidden interior stays server-side;
      // only clues, teaching and (for a window) the opened corner return.
      let interior: StoneInterior;
      let targetLabel: string;
      let offer: OfferRow | null = null;
      let piece: PieceRow | null = null;
      let auction: AuctionRow | null = null;
      if (args.targetType === "offer") {
        const { offers } = await ensureOffers(ctx, player.gameDay);
        offer = offers.find((o) => o.id === args.targetId) ?? null;
        if (!offer) throw new Error("这批石头已经换啦，石摊上是新的一批");
        if (offer.pieceId !== null) throw new Error("这块已经是你的了，去擦石台鉴定它");
        interior = interiorOf(offer);
        targetLabel = `${interior.field.name}原石 · ${offer.grams}克`;
      } else if (args.targetType === "piece") {
        const rows = await db
          .select()
          .from(schema.pieces)
          .where(eq(schema.pieces.id, args.targetId));
        piece = rows[0] ?? null;
        if (!piece || piece.status !== "raw") throw new Error("这块石头已经不在擦石台上了");
        if (piece.revealCoverage >= 0.8) {
          throw new Error("已经磨透啦，不用鉴定了，去看它的学习卡复盘");
        }
        interior = interiorOf({ ...piece, listPrice: bidBase(piece) });
        targetLabel = `${interior.field.name}原石 · ${piece.grams}克`;
      } else {
        auction = await ensureAuction(ctx, player.gameDay);
        if (auction.id !== args.targetId || auction.status !== "open") {
          throw new Error("今天的标王已经拍完啦，明天再来鉴定新的");
        }
        if (args.technique === "window") {
          throw new Error("拍卖的标王不能现场开窗，只能看皮打灯；拍下来之后想开几窗开几窗");
        }
        interior = interiorOf(auction);
        targetLabel = `标王 · ${interior.field.name} · ${auction.grams}克`;
      }

      const existing = await db
        .select()
        .from(schema.appraisalRecords)
        .where(
          and(
            eq(schema.appraisalRecords.targetType, args.targetType),
            eq(schema.appraisalRecords.targetId, args.targetId),
          ),
        )
        .orderBy(asc(schema.appraisalRecords.id));
      const priorPredictions = existing.map((r) =>
        parseJson<AppraisalPrediction>(r.prediction, {}),
      );
      const sameTechnique = existing.filter((r) => r.technique === args.technique);

      const currentTargets = () => ({
        piece: piece ? toPiece(piece) : null,
        offer: offer ? toOffer(offer) : null,
        auction: auction ? toAuction(auction) : null,
      });
      const returnExisting = async (record: AppraisalRecordRow) => ({
        record: toAppraisalRecord(record),
        xpGained: 0,
        leveledUp: false,
        unlockedSkills: [] as string[],
        progress: await loadAppraisalProgress(ctx, player),
        ...currentTargets(),
        newDiscoveries: [] as { kind: DiscoveryKind; key: string }[],
        discoveredCounts: (await loadAtlasState(ctx)).counts,
        discoverySpecimen: null,
      });

      // Repeating the same appraisal returns the same judgment — no
      // re-rolling until the clue says what you want to hear.
      if (args.technique !== "window" && sameTechnique.length > 0) {
        const latest = sameTechnique[sameTechnique.length - 1]!;
        const newerClue =
          args.technique === "comprehensive" &&
          existing.some(
            (r) => r.technique !== "comprehensive" && r.id > latest.id,
          );
        if (!newerClue) return returnExisting(latest);
      }

      let windowInput:
        | { x: number; y: number; radius: number; cells: number[] }
        | undefined;
      let marketNote: string | undefined;
      let bidBefore: number | null = null;
      let bidAfter: number | null = null;
      let priceBefore: number | null = null;
      let priceAfter: number | null = null;
      let updatedPiece: PieceRow | null = null;
      let updatedOffer: OfferRow | null = null;

      if (args.technique === "window") {
        if (args.x === undefined || args.y === undefined) {
          throw new Error("先在石头上点一个位置，选好在哪儿开窗");
        }
        const maxWindows = maxWindowsForLevel(level.level);
        const windowCount = piece?.windowCount ?? offer?.windowCount ?? 0;
        const duplicate = sameTechnique.find(
          (r) =>
            r.windowX !== null &&
            r.windowY !== null &&
            Math.hypot(r.windowX - args.x!, r.windowY - args.y!) < 7,
        );
        if (duplicate) return returnExisting(duplicate);
        if (windowCount >= maxWindows) {
          throw new Error(
            maxWindows === 1
              ? "这块已经开过一窗了。升到鉴石 Lv6（老行家）能开第二个窗验证"
              : "这块已经开过两窗了，再开就等于直接擦了",
          );
        }
        const radius = level.level >= 6 ? 10 : 9;
        const cells = windowCells(args.x, args.y, radius);
        const existingMask = piece
          ? parseMask(piece.revealMask)
          : parseMask(offer?.windowMask ?? "[]");
        const overlap = cells.filter((cell) => existingMask.has(cell)).length;
        if (overlap > cells.length * 0.35) {
          throw new Error("这里已经磨开/开过窗了，换一个没看过的位置开窗");
        }
        windowInput = { x: args.x, y: args.y, radius, cells };
        const newMask = new Set([...existingMask, ...cells]);
        const stats = revealStats(
          interior.seed,
          interior.colorKey,
          interior.textureKey,
          interior.flawKey,
          newMask,
        );
        if (piece) {
          bidBefore = piece.currentBid || initialBid(bidBase(piece), piece.generation);
          bidAfter = computeBid({
            listPrice: bidBase(piece),
            rawValue: piece.rawValue,
            colorKey: piece.colorKey,
            textureKey: piece.textureKey,
            flawKey: piece.flawKey,
            stats,
            generation: piece.generation,
          });
          marketNote =
            bidAfter > bidBefore
              ? `买家也看见这个窗口了，出价从 ${bidBefore} 涨到 ${bidAfter} 金币。`
              : bidAfter < bidBefore
                ? `买家也看见这个窗口了，出价从 ${bidBefore} 跌到 ${bidAfter} 金币。`
                : `买家看完窗口，出价还是 ${bidAfter} 金币，没被这一角说服。`;
          const [row] = await db
            .update(schema.pieces)
            .set({
              revealCoverage: stats.coverage,
              revealMask: JSON.stringify([...newMask]),
              currentBid: bidAfter,
              bestBid: Math.max(piece.bestBid, bidAfter),
              windowCount: piece.windowCount + 1,
            })
            .where(eq(schema.pieces.id, piece.id))
            .returning();
          updatedPiece = row ?? null;
          if (updatedPiece) piece = updatedPiece;
        } else if (offer) {
          priceBefore = offer.price;
          const impliedBid = computeBid({
            listPrice: offer.listPrice,
            rawValue: offer.rawValue,
            colorKey: offer.colorKey,
            textureKey: offer.textureKey,
            flawKey: offer.flawKey,
            stats,
            generation: offer.generation,
          });
          let listPrice = offer.listPrice;
          priceAfter = offer.price;
          if (!offer.windowPriceAdjusted) {
            // The seller saw the window too and reprices once: a good
            // window costs more, a bad window gets cheaper.
            listPrice = Math.max(
              Math.round(offer.listPrice * 0.4),
              Math.min(
                Math.round(offer.listPrice * 2.2),
                Math.round((impliedBid * 1.12) / 10) * 10,
              ),
            );
            priceAfter = offer.isFree
              ? 0
              : Math.max(
                  Math.round(offer.listPrice * 0.35),
                  Math.min(
                    Math.round(offer.listPrice * 2.1),
                    Math.round((listPrice * 0.92) / 10) * 10,
                  ),
                );
          }
          marketNote = offer.isFree
            ? "这块是免费的，窗口开成什么样都不要钱，买家出价的锚点倒是跟着窗口走了。"
            : priceAfter > priceBefore
              ? `摊主也看见这个好窗口了，要价从 ${priceBefore} 涨到 ${priceAfter} 金币。`
              : priceAfter < priceBefore
                ? `摊主看完窗口松了口，要价从 ${priceBefore} 降到 ${priceAfter} 金币。`
                : `摊主看完窗口，要价还是 ${priceAfter} 金币。`;
          const [row] = await db
            .update(schema.dailyOffers)
            .set({
              windowMask: JSON.stringify([...newMask]),
              windowCount: offer.windowCount + 1,
              windowPriceAdjusted: true,
              listPrice,
              price: priceAfter,
            })
            .where(eq(schema.dailyOffers.id, offer.id))
            .returning();
          updatedOffer = row ?? null;
          if (updatedOffer) offer = updatedOffer;
        }
      }

      const draft = buildAppraisal({
        stone: interior,
        technique: args.technique,
        level: level.level,
        priorPredictions,
        window: windowInput,
        marketNote,
        playerJudgment: args.judgment,
      });
      const requestedXp =
        args.technique === "comprehensive" && sameTechnique.length > 0
          ? Math.min(draft.xp, 3)
          : draft.xp;
      const award = await awardPracticeXp(ctx, player, requestedXp);
      player = award.player;
      const [record] = await db
        .insert(schema.appraisalRecords)
        .values({
          targetType: args.targetType,
          targetId: args.targetId,
          pieceId: piece?.id ?? null,
          targetLabel,
          technique: args.technique,
          levelAtTime: level.level,
          confidence: draft.confidence,
          prediction: JSON.stringify(draft.prediction),
          observed: JSON.stringify(draft.observed),
          judgment: draft.judgment,
          expertWay: draft.expertWay,
          nextTip: draft.nextTip,
          visual: JSON.stringify(draft.visual ?? null),
          windowX: windowInput?.x ?? null,
          windowY: windowInput?.y ?? null,
          windowRadius: windowInput?.radius ?? null,
          bidBefore,
          bidAfter,
          priceBefore,
          priceAfter,
          xpGained: award.xpGained,
        })
        .returning();
      if (!record) throw new Error("鉴定记录没保存上，请重试");
      /* 皮壳图鉴： the skin type the player just looked at, plus each
         feature their marks actually hit — never a feature they only
         guessed at, and never anything about the hidden interior. */
      let newDiscoveries: { kind: DiscoveryKind; key: string }[] = [];
      let discoveredCounts = (await loadAtlasState(ctx)).counts;
      let discoverySpecimen: AtlasSpecimen | null = null;
      if (args.technique === "skin") {
        const signs = skinSignsFor(interior);
        const layout = skinLayoutFor(
          interior.seed,
          signs,
          interior.field.skinType,
        );
        const hitMarkKinds = (args.judgment?.marks ?? [])
          .filter((mark) =>
            markHitsFeature(layout, mark.kind as SkinMarkKind, mark.x, mark.y),
          )
          .map((mark) => mark.kind);
        const recorded = await recordAtlasObservations(
          ctx,
          skinAtlasInputs(
            record.id,
            interior,
            hitMarkKinds,
            new Date(),
            player.gameDay,
          ),
        );
        newDiscoveries = recorded.discoveries;
        discoveredCounts = recorded.counts;
        discoverySpecimen = {
          fieldKey: interior.field.key,
          seed: interior.seed,
          grams: interior.grams,
          skinSigns: signs,
          label: targetLabel,
        };
      }
      ctx.invalidateQueries();
      return {
        record: toAppraisalRecord(record),
        xpGained: award.xpGained,
        leveledUp: award.leveledUp,
        unlockedSkills: award.unlockedSkills,
        progress: await loadAppraisalProgress(ctx, player),
        ...currentTargets(),
        newDiscoveries,
        discoveredCounts,
        discoverySpecimen,
      };
    },
  }),

  prepareTorch: defineAction({
    description:
      "打灯前先取这块石头的透光光场：玩家亲手拖动手电，光斑扫到哪里，透光范围、颜色晕染、棉絮暗影和裂的暗线就显到哪里。只给光场不给解析——先自己看、自己判断，提交后才出复盘。",
    request: z.object({
      targetType: z.enum(["offer", "piece", "auction"]),
      targetId: z.number().int().positive(),
    }),
    response: z.object({ torch: torchFieldSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const player = await ensureAppraisalSeed(ctx, await ensurePlayer(ctx));
      const level = appraisalLevelForXp(player.appraisalXp);
      if (level.level < skillRequiredLevel("torch")) {
        throw new Error("「打灯」还没解锁，先擦石、收图鉴、看学习卡攒经验。");
      }
      let interior: StoneInterior;
      if (args.targetType === "offer") {
        const { offers } = await ensureOffers(ctx, player.gameDay);
        const offer = offers.find((o) => o.id === args.targetId);
        if (!offer) throw new Error("这批石头已经换啦，石摊上是新的一批");
        interior = interiorOf(offer);
      } else if (args.targetType === "piece") {
        const rows = await db
          .select()
          .from(schema.pieces)
          .where(eq(schema.pieces.id, args.targetId));
        const piece = rows[0];
        if (!piece || piece.status !== "raw") {
          throw new Error("这块石头已经不在擦石台上了");
        }
        interior = interiorOf({ ...piece, listPrice: bidBase(piece) });
      } else {
        const auction = await ensureAuction(ctx, player.gameDay);
        if (auction.id !== args.targetId || auction.status !== "open") {
          throw new Error("今天的标王已经拍完啦，明天再来鉴定新的");
        }
        interior = interiorOf(auction);
      }
      return { torch: torchFieldFor(interior, level.level) };
    },
  }),

  judgeWindow: defineAction({
    description:
      "开窗后先看窗口这一角，自己判断整块的档次和瑕疵风险，提交后才出解析复盘，并按判断准确度给鉴石经验。每扇窗只能判断一次。",
    request: z.object({
      recordId: z.number().int().positive(),
      judgment: playerJudgmentSchema,
    }),
    response: z.object({
      record: appraisalRecordSchema,
      xpGained: z.number(),
      leveledUp: z.boolean(),
      unlockedSkills: z.array(z.string()),
      progress: appraisalProgressSchema,
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let player = await ensureAppraisalSeed(ctx, await ensurePlayer(ctx));
      const rows = await db
        .select()
        .from(schema.appraisalRecords)
        .where(eq(schema.appraisalRecords.id, args.recordId));
      const record = rows[0];
      if (!record || record.technique !== "window") {
        throw new Error("这扇窗的记录找不到了");
      }
      const prediction = parseJson<AppraisalPrediction>(record.prediction, {});
      if (prediction.playerGrade !== undefined) {
        return {
          record: toAppraisalRecord(record),
          xpGained: 0,
          leveledUp: false,
          unlockedSkills: [],
          progress: await loadAppraisalProgress(ctx, player),
        };
      }
      let interior: StoneInterior | null = null;
      const pieceId = record.pieceId ?? (record.targetType === "piece" ? record.targetId : null);
      if (pieceId !== null) {
        const pieceRows = await db
          .select()
          .from(schema.pieces)
          .where(eq(schema.pieces.id, pieceId));
        const piece = pieceRows[0];
        if (piece) interior = interiorOf({ ...piece, listPrice: bidBase(piece) });
      }
      if (!interior && record.targetType === "offer") {
        const offerRows = await db
          .select()
          .from(schema.dailyOffers)
          .where(eq(schema.dailyOffers.id, record.targetId));
        const offer = offerRows[0];
        if (offer) interior = interiorOf(offer);
      }
      if (!interior) throw new Error("这块石头已经不在了，没法复盘这扇窗");
      const scored = scoreGradeJudgment(interior, args.judgment);
      const nextPrediction: AppraisalPrediction = {
        ...prediction,
        playerScore: scored.score,
        playerGrade: args.judgment.grade ?? "说不准",
        playerRisk: args.judgment.risk ?? "说不准",
      };
      const observed = [
        ...scored.review,
        ...parseJson<string[]>(record.observed, []),
      ];
      const award = await awardPracticeXp(
        ctx,
        player,
        Math.round((scored.score / 100) * 5),
      );
      player = award.player;
      const [updated] = await db
        .update(schema.appraisalRecords)
        .set({
          prediction: JSON.stringify(nextPrediction),
          observed: JSON.stringify(observed),
          xpGained: record.xpGained + award.xpGained,
        })
        .where(eq(schema.appraisalRecords.id, record.id))
        .returning();
      ctx.invalidateQueries();
      return {
        record: toAppraisalRecord(updated ?? record),
        xpGained: award.xpGained,
        leveledUp: award.leveledUp,
        unlockedSkills: award.unlockedSkills,
        progress: await loadAppraisalProgress(ctx, player),
      };
    },
  }),

  markLearningCardRead: defineAction({
    description:
      "打开一块磨透石头的学习卡时记录已读：第一次读给鉴石经验（有总上限），学习卡里会复盘之前对这块石头的鉴定判断对不对、为什么。",
    request: z.object({ pieceId: z.number().int().positive() }),
    response: z.object({
      xpGained: z.number(),
      leveledUp: z.boolean(),
      unlockedSkills: z.array(z.string()),
      progress: appraisalProgressSchema,
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let player = await ensureAppraisalSeed(ctx, await ensurePlayer(ctx));
      const rows = await db
        .select()
        .from(schema.pieces)
        .where(eq(schema.pieces.id, args.pieceId));
      const piece = rows[0];
      if (!piece || (piece.status === "raw" && piece.revealCoverage < 0.8)) {
        throw new Error("还没磨透呢，学习卡要等看清里面才能打开");
      }
      if (piece.learningCardRead) {
        return {
          xpGained: 0,
          leveledUp: false,
          unlockedSkills: [],
          progress: await loadAppraisalProgress(ctx, player),
        };
      }
      await db
        .update(schema.pieces)
        .set({ learningCardRead: true })
        .where(eq(schema.pieces.id, piece.id));
      const xp = Math.max(0, Math.min(8, LEARNING_XP_CAP - player.learningXpEarned));
      const award = await awardAppraisalXp(ctx, player, xp);
      player = award.player;
      await db
        .update(schema.player)
        .set({ learningXpEarned: player.learningXpEarned + xp })
        .where(eq(schema.player.id, 1));
      player = { ...player, learningXpEarned: player.learningXpEarned + xp };
      ctx.invalidateQueries();
      return {
        xpGained: award.xpGained,
        leveledUp: award.leveledUp,
        unlockedSkills: award.unlockedSkills,
        progress: await loadAppraisalProgress(ctx, player),
      };
    },
  }),

  resetGame: defineAction({
    description: "清空全部玉件和金币，重新开始游戏。",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await ensurePlayer(ctx);
      await db.delete(schema.pieces);
      await db.delete(schema.dailyOffers);
      await db.delete(schema.auctions);
      await db.delete(schema.charityProjects);
      await db.delete(schema.commissions);
      await db.delete(schema.appraisalRecords);
      await db.delete(schema.atlasObservations);
      await db
        .update(schema.player)
        .set({
          coins: START_COINS,
          gameDay: 1,
          totalOpened: 0,
          totalEarned: 0,
          bestPieceValue: 0,
          museumLevel: 0,
          totalDonated: 0,
          totalSpent: 0,
          reputation: 0,
          appraisalXp: 0,
          appraisalSeeded: true,
          learningXpEarned: 0,
          appraisalXpGameDay: 0,
          appraisalXpToday: 0,
          atlasBackfilled: true,
          lastClaimAt: new Date(),
          lastSeenAt: new Date(),
        })
        .where(eq(schema.player.id, 1));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
