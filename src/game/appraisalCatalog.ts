// 鉴石成长 catalog: levels, titles and unlockable appraisal skills.
// Pure data shared by the server (authoritative XP / accuracy) and the
// client (growth page, skill buttons). No hidden stone data lives here.

export type AppraisalTechnique = "skin" | "torch" | "window" | "comprehensive";

export interface SkinSigns {
  /** 莽带 strength 0..3 — a raised band wandering across the skin */
  mangDai: number;
  /** 松花 strength 0..3 — olive-green flecks clustered on the skin */
  songHua: number;
  /** 癣 strength 0..3 — dark rough patches */
  xian: number;
  /** 皮裂 strength 0..3 — hairline cracks visible on the skin */
  piLie: number;
  /** 沙粒 0..3 — 0 coarse and loose, 3 fine and tight */
  sand: number;
  /** 皮壳紧致 0..3 — how tight / old the skin feels */
  skinTight: number;
  /** 雾层 0..3 — fog layer under the skin showing at worn spots */
  mist: number;
  /** 雾色 0 白雾 / 1 红雾 / 2 黄雾 / 3 黑雾（灰雾） */
  mistKind: number;
}

export interface AppraisalLevel {
  level: number;
  title: string;
  xp: number;
  unlock: string;
}

export const APPRAISAL_LEVELS: AppraisalLevel[] = [
  { level: 1, title: "玉市学徒", xp: 0, unlock: "先擦石、看学习卡、收图鉴，把手感练出来" },
  { level: 2, title: "识皮新手", xp: 40, unlock: "解锁「看皮壳」：莽带、松花、癣、皮裂、沙粒" },
  { level: 3, title: "掌灯学徒", xp: 120, unlock: "解锁「打灯」：透光范围看种水，暗影看棉和裂" },
  { level: 4, title: "开窗手", xp: 260, unlock: "解锁「开窗」：选位置开一小窗，先看一角再决定" },
  { level: 5, title: "鉴石师傅", xp: 480, unlock: "解锁「综合判断」：把线索叠起来，给风险和出价上限" },
  { level: 6, title: "老行家", xp: 800, unlock: "强光打灯更准，同一块石头能开第二个窗" },
  { level: 7, title: "掌眼大师", xp: 1250, unlock: "细读皮壳：沙粒、癣吃绿、皮裂走向看得更准" },
  { level: 8, title: "玉界宗师", xp: 1850, unlock: "全技精通：误判最少，综合判断的价格区间最窄" },
];

export interface AppraisalSkill {
  key: AppraisalTechnique | "double-window" | "fine-skin" | "mastery";
  name: string;
  requiredLevel: number;
  desc: string;
  learn: string;
}

export const APPRAISAL_SKILLS: AppraisalSkill[] = [
  {
    key: "skin",
    name: "看皮壳",
    requiredLevel: 2,
    desc: "买石前先看皮：莽带、松花、癣、皮裂、沙粒，每样都在暗示里面。",
    learn: "莽带松花偏向有色，癣要看吃不吃绿，沙粒细紧偏向种老，皮裂看走向进不进肉。皮壳只能给概率，不能给答案。",
  },
  {
    key: "torch",
    name: "打灯",
    requiredLevel: 3,
    desc: "把强光贴在皮上拖动：透光范围看种水，暗线暗团看裂和棉。",
    learn: "光晕扩得开、水头足，种水往往不差；但厚皮、大块、墨色都会吃光，打灯暗不等于种差。",
  },
  {
    key: "window",
    name: "开窗",
    requiredLevel: 4,
    desc: "在选好的位置开一小窗，先看一角的色、底和棉裂，再决定买不买、卖不卖。",
    learn: "窗口是真的，但只是一角：开在色根上会高估整块，开在白肉上会低估。好窗涨价，坏窗掉价，买家都看着。",
  },
  {
    key: "comprehensive",
    name: "综合判断",
    requiredLevel: 5,
    desc: "把皮壳、打灯、窗口和产地价格叠起来，判断档次、风险和出价上限。",
    learn: "行家不是算命，是把概率叠起来再定上限：超过上限就不追，宁可错过，不可上头。",
  },
  {
    key: "double-window",
    name: "双窗验证",
    requiredLevel: 6,
    desc: "同一块石头能开第二个窗，验证第一窗是不是刚好开在色根或白肉上。",
    learn: "第二窗最好开在离第一窗远一点、皮壳表现不一样的地方，两窗对照才看得出色吃得深不深。",
  },
  {
    key: "fine-skin",
    name: "细读皮壳",
    requiredLevel: 7,
    desc: "沙粒翻不翻、癣吃不吃绿、皮裂是浅是深，看得更准，误判更少。",
    learn: "老行家看皮不看热闹：松花要连成片，莽带要带色，癣边有绿才是好癣，裂口发亮多半是新裂。",
  },
  {
    key: "mastery",
    name: "全技精通",
    requiredLevel: 8,
    desc: "四种技巧准确度最高，综合判断给出的价格区间最窄。",
    learn: "到了这一步，错的不是眼力，是石头本身不讲理——赌石永远留一分不确定。",
  },
];

export function appraisalLevelForXp(xp: number): AppraisalLevel {
  let current = APPRAISAL_LEVELS[0]!;
  for (const level of APPRAISAL_LEVELS) {
    if (xp >= level.xp) current = level;
  }
  return current;
}

export function nextAppraisalLevel(xp: number): AppraisalLevel | null {
  return APPRAISAL_LEVELS.find((level) => level.xp > xp) ?? null;
}

export function skillRequiredLevel(technique: AppraisalTechnique): number {
  return (
    APPRAISAL_SKILLS.find((skill) => skill.key === technique)?.requiredLevel ?? 1
  );
}

/** How often a technique's main prediction lands, by player level.
 *  Deliberately never 100%: 赌石留一分不确定，误判了会在学习卡复盘。 */
export function appraisalAccuracy(
  technique: AppraisalTechnique,
  level: number,
): number {
  const base: Record<AppraisalTechnique, number> = {
    skin: 0.58,
    torch: 0.62,
    window: 0.66,
    comprehensive: 0.7,
  };
  const perLevel: Record<AppraisalTechnique, number> = {
    skin: 0.045,
    torch: 0.045,
    window: 0.04,
    comprehensive: 0.04,
  };
  let accuracy = base[technique] + Math.max(0, level - 2) * perLevel[technique];
  if (level >= 7 && technique === "skin") accuracy += 0.04;
  if (level >= 6 && technique === "torch") accuracy += 0.03;
  return Math.min(0.95, accuracy);
}

export function maxWindowsForLevel(level: number): number {
  return level >= 6 ? 2 : 1;
}
