/**
 * 本地存档的表结构（浏览器版）。
 *
 * 这里只描述每一行长什么样、插入时缺省值是什么、哪些字段是日期；
 * 真正的读写在 db.ts，存档落在 IndexedDB（localStorage 兜底）。
 * 字段与缺省值和游戏逻辑的预期一一对应，改字段名等于改存档格式。
 */

export interface ColumnRef {
  table: string;
  field: string;
}

export interface Table<Row> {
  /** 表名，也是存档里的键 */
  readonly tableName: string;
  /** 插入时补齐的缺省值（每次调用生成新对象，日期取当前时间） */
  readonly defaults: () => Partial<Row>;
  /** 需要在存档里按 ISO 字符串保存、读出时还原成 Date 的字段 */
  readonly dateFields: readonly string[];
  /** id 是否自增（player 是固定 id=1，charityProjects 以 projectKey 为键） */
  readonly autoId: boolean;
  /** 仅供类型推导：typeof schema.pieces.$inferSelect */
  readonly $inferSelect: Row;
}

/** 表对象同时能按字段名取到列引用，如 schema.pieces.id（给 eq/asc 用）。 */
export type TableWithColumns<Row> = Table<Row> & {
  [K in keyof Row]: ColumnRef;
};

function defineTable<Row>(options: {
  name: string;
  defaults: () => Partial<Row>;
  dateFields?: readonly string[];
  autoId?: boolean;
}): TableWithColumns<Row> {
  const base: Table<Row> = {
    tableName: options.name,
    defaults: options.defaults,
    dateFields: options.dateFields ?? [],
    autoId: options.autoId ?? true,
    // 运行时不存在，只占类型位置
    $inferSelect: undefined as Row,
  };
  return new Proxy(base, {
    get(target, prop, receiver) {
      if (typeof prop === "string" && !(prop in target)) {
        return { table: options.name, field: prop } satisfies ColumnRef;
      }
      return Reflect.get(target, prop, receiver) as unknown;
    },
  }) as TableWithColumns<Row>;
}

/* ---------------- 玩家 ---------------- */

export interface PlayerRow {
  id: number;
  coins: number;
  /** 游戏天数，玩家点「进入下一天」推进，不跟真实日历走 */
  gameDay: number;
  /** 博物馆游客金币是否自动收取 */
  autoCollect: boolean;
  /** 博物馆扩建等级 0..5，每级多一厅 8 个展位 */
  museumLevel: number;
  /** 累计慈善捐款，换捐赠称号 */
  totalDonated: number;
  /** 玉市累计消费（拍卖、包场、扩建、慈善） */
  totalSpent: number;
  /** 旧委托功能留下的声望，保留博物馆小费加成 */
  reputation: number;
  totalOpened: number;
  totalEarned: number;
  bestPieceValue: number;
  lastClaimAt: Date;
  /** 上次在游戏里出现的时间；离线博物馆金币只攒一小段并封顶 */
  lastSeenAt: Date | null;
  /** 鉴石成长经验 */
  appraisalXp: number;
  appraisalSeeded: boolean;
  learningXpEarned: number;
  appraisalXpGameDay: number;
  appraisalXpToday: number;
  atlasBackfilled: boolean;
}

export const player = defineTable<PlayerRow>({
  name: "player",
  autoId: false,
  dateFields: ["lastClaimAt", "lastSeenAt"],
  defaults: () => ({
    gameDay: 1,
    autoCollect: true,
    museumLevel: 0,
    totalDonated: 0,
    totalSpent: 0,
    reputation: 0,
    totalOpened: 0,
    totalEarned: 0,
    bestPieceValue: 0,
    lastClaimAt: new Date(),
    lastSeenAt: null,
    appraisalXp: 0,
    appraisalSeeded: false,
    learningXpEarned: 0,
    appraisalXpGameDay: 0,
    appraisalXpToday: 0,
    atlasBackfilled: false,
  }),
});

/* ---------------- 图鉴观察记录 ---------------- */

export interface AtlasObservationRow {
  id: number;
  kind: "color" | "texture" | "flaw" | "jade" | "skin" | "origin" | "wonder" | "shape";
  entryKey: string;
  /** 去重键：同一块石头/同一条记录只记一次 */
  sourceKey: string;
  observedAt: Date;
  gameDay: number | null;
  score: number;
  /** JSON 标本快照 */
  specimen: string;
}

export const atlasObservations = defineTable<AtlasObservationRow>({
  name: "atlasObservations",
  dateFields: ["observedAt"],
  defaults: () => ({ gameDay: null, score: 0 }),
});

/* ---------------- 玉件（原石与成品） ---------------- */

export interface PieceRow {
  id: number;
  fieldKey: string;
  colorKey: string;
  textureKey: string;
  flawKey: string;
  grams: number;
  seed: number;
  rawValue: number;
  value: number;
  shapeKey: string | null;
  craft: number | null;
  /** 造型模板在料子上的摆放位置（0..100 坐标） */
  placeX: number | null;
  placeY: number | null;
  placeScale: number | null;
  placeRot: number | null;
  status: "raw" | "carved" | "museum" | "sold";
  slot: number | null;
  /** 展位金币堆上次收取时间；不在展出时为 null */
  lastCollectedAt: Date | null;
  /** 实际付的钱（免费石头为 0） */
  purchasePrice: number;
  /** 原石标价，买家出价的锚点 */
  listPrice: number;
  /** 已磨开比例 0..1 */
  revealCoverage: number;
  /** JSON 数组：已磨开的格子（20x20），只增不减 */
  revealMask: string;
  currentBid: number;
  bestBid: number;
  createdAt: Date;
  /** 1 = 难度改版前的石头（数值保持原样）；2 = 新一代生成 */
  generation: number;
  appraisalMilestones: number;
  learningCardRead: boolean;
  windowCount: number;
}

export const pieces = defineTable<PieceRow>({
  name: "pieces",
  dateFields: ["lastCollectedAt", "createdAt"],
  defaults: () => ({
    shapeKey: null,
    craft: null,
    placeX: null,
    placeY: null,
    placeScale: null,
    placeRot: null,
    status: "raw",
    slot: null,
    lastCollectedAt: null,
    purchasePrice: 0,
    listPrice: 0,
    revealCoverage: 0,
    revealMask: "[]",
    currentBid: 0,
    bestBid: 0,
    createdAt: new Date(),
    generation: 1,
    appraisalMilestones: 0,
    learningCardRead: false,
    windowCount: 0,
  }),
});

/* ---------------- 每日石摊 ---------------- */

export interface DailyOfferRow {
  id: number;
  /** 游戏天数键，如 "day-3"，不是日历日期 */
  offerDate: string;
  slot: number;
  fieldKey: string;
  colorKey: string;
  textureKey: string;
  flawKey: string;
  grams: number;
  seed: number;
  listPrice: number;
  price: number;
  isFree: boolean;
  rawValue: number;
  pieceId: number | null;
  createdAt: Date;
  generation: number;
  /** 买之前开窗露出的格子；买下后由玉件继承 */
  windowMask: string;
  windowCount: number;
  windowPriceAdjusted: boolean;
}

export const dailyOffers = defineTable<DailyOfferRow>({
  name: "dailyOffers",
  dateFields: ["createdAt"],
  defaults: () => ({
    isFree: false,
    pieceId: null,
    createdAt: new Date(),
    generation: 1,
    windowMask: "[]",
    windowCount: 0,
    windowPriceAdjusted: false,
  }),
});

/* ---------------- 善行长廊 ---------------- */

export interface CharityProjectRow {
  projectKey: string;
  funded: number;
  completedDay: number | null;
}

export const charityProjects = defineTable<CharityProjectRow>({
  name: "charityProjects",
  autoId: false,
  defaults: () => ({ funded: 0, completedDay: null }),
});

/* ---------------- 每日标王拍卖 ---------------- */

export interface AuctionRow {
  id: number;
  gameDay: number;
  fieldKey: string;
  colorKey: string;
  textureKey: string;
  flawKey: string;
  grams: number;
  seed: number;
  rawValue: number;
  startPrice: number;
  buyoutPrice: number;
  currentBid: number;
  leaderName: string;
  /** JSON：对手心理价位，界面上不展示 */
  npcCaps: string;
  status: "open" | "won" | "lost";
  finalPrice: number | null;
  pieceId: number | null;
  createdAt: Date;
  generation: number;
}

export const auctions = defineTable<AuctionRow>({
  name: "auctions",
  dateFields: ["createdAt"],
  defaults: () => ({
    npcCaps: "[]",
    status: "open",
    finalPrice: null,
    pieceId: null,
    createdAt: new Date(),
    generation: 1,
  }),
});

/* ---------------- 鉴定记录 ---------------- */

export interface AppraisalRecordRow {
  id: number;
  targetType: "offer" | "piece" | "auction";
  targetId: number;
  pieceId: number | null;
  targetLabel: string;
  technique: "skin" | "torch" | "window" | "comprehensive";
  levelAtTime: number;
  confidence: number;
  /** JSON 预测分类 */
  prediction: string;
  /** JSON 观察描述数组 */
  observed: string;
  judgment: string;
  expertWay: string;
  nextTip: string;
  /** JSON 视觉数据（打灯光晕/开窗图） */
  visual: string | null;
  windowX: number | null;
  windowY: number | null;
  windowRadius: number | null;
  bidBefore: number | null;
  bidAfter: number | null;
  priceBefore: number | null;
  priceAfter: number | null;
  xpGained: number;
  reviewed: boolean;
  correct: boolean | null;
  reviewText: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
}

export const appraisalRecords = defineTable<AppraisalRecordRow>({
  name: "appraisalRecords",
  dateFields: ["createdAt", "reviewedAt"],
  defaults: () => ({
    pieceId: null,
    visual: null,
    windowX: null,
    windowY: null,
    windowRadius: null,
    bidBefore: null,
    bidAfter: null,
    priceBefore: null,
    priceAfter: null,
    xpGained: 0,
    reviewed: false,
    correct: null,
    reviewText: null,
    createdAt: new Date(),
    reviewedAt: null,
  }),
});

/* ---------------- 旧委托表（功能已删，表保留兼容重置逻辑） ---------------- */

export interface CommissionRow {
  id: number;
  gameDay: number;
  slot: number;
  collectorKey: string;
  tier: "日常" | "精选" | "名家";
  storyIndex: number;
  shapeKey: string;
  colorKey: string | null;
  colorFamily: string | null;
  textureKey: string | null;
  textureMode: "exact" | "at-least" | null;
  fieldKey: string | null;
  fieldArea: string | null;
  minGrams: number | null;
  minCraft: number | null;
  rewardBonus: number;
  status: "open" | "kept" | "completed" | "expired" | "dismissed";
  deliveredPieceId: number | null;
  deliveredShapeKey: string | null;
  deliveredColorKey: string | null;
  deliveredTextureKey: string | null;
  deliveredFieldKey: string | null;
  deliveredFlawKey: string | null;
  deliveredSeed: number | null;
  deliveredGrams: number | null;
  deliveredValue: number | null;
  matchScore: number | null;
  payout: number | null;
  reputationGained: number | null;
  completedDay: number | null;
  createdAt: Date;
}

export const commissions = defineTable<CommissionRow>({
  name: "commissions",
  dateFields: ["createdAt"],
  defaults: () => ({
    storyIndex: 0,
    colorKey: null,
    colorFamily: null,
    textureKey: null,
    textureMode: null,
    fieldKey: null,
    fieldArea: null,
    minGrams: null,
    minCraft: null,
    status: "open",
    deliveredPieceId: null,
    deliveredShapeKey: null,
    deliveredColorKey: null,
    deliveredTextureKey: null,
    deliveredFieldKey: null,
    deliveredFlawKey: null,
    deliveredSeed: null,
    deliveredGrams: null,
    deliveredValue: null,
    matchScore: null,
    payout: null,
    reputationGained: null,
    completedDay: null,
    createdAt: new Date(),
  }),
});

/** 全部表，db.ts 用它做存档读写与日期还原。 */
export const ALL_TABLES: Table<unknown>[] = [
  player,
  atlasObservations,
  pieces,
  dailyOffers,
  charityProjects,
  auctions,
  appraisalRecords,
  commissions,
];
