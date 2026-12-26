// 识别指南：图鉴新发现提示和图鉴详情共用的学习内容。
// 每一条都用大白话回答三件事：怎么认（颜色/颗粒/透明度/光泽/纹理）、
// 常从哪些产地开出、对价格有什么影响。产地从 catalog 里各场口的
// favorColors / favorTextures 反查——和游戏里真正出货的偏好一致，
// 不是编的。纯数据 + 纯函数，服务器和客户端都能用。

import {
  FIELDS,
  TEXTURES,
  colorByKey,
  fieldByKey,
  fieldOriginLabel,
  fieldPlaceLabel,
  flawByKey,
  shapeByKey,
  textureByKey,
  type JadePattern,
} from "./catalog";
import {
  COLLECTION_TOTALS,
  COLLECTION_SETS,
  jadeKindByKey,
  jadeKindForField,
  skinEntryByKey,
  wonderByKey,
  type CollectionKind,
  type DiscoveryKind,
} from "./atlas";

export type AtlasKind = CollectionKind;
export type { DiscoveryKind };

export const ATLAS_KIND_LABEL: Record<DiscoveryKind, string> = {
  color: "新颜色",
  texture: "新种水",
  flaw: "新内含",
  jade: "新玉种",
  skin: "新皮壳",
  origin: "新产地",
  wonder: "新奇观",
  shape: "新造型",
  set: "成套证书",
};

export interface JadeGuide {
  kind: DiscoveryKind;
  key: string;
  name: string;
  /** e.g. 翠绿系 · 稀有 / 冰种系 / 内含与瑕疵 */
  category: string;
  /** one-line plain description (catalog desc) */
  desc: string;
  /** 怎么认：2-4 条大白话识别要点 */
  recognize: string[];
  /** 常出产地 */
  origins: string;
  /** 对价格的影响 */
  valueImpact: string;
  /** 成套证书的印章文字（仅 set） */
  seal?: string;
}

/* ---------------- 产地反查 ---------------- */

function originsFor(kind: "color" | "texture", key: string): string {
  const fields = FIELDS.filter((f) =>
    kind === "color"
      ? f.favorColors.includes(key)
      : f.favorTextures.includes(key),
  )
    .sort(
      (a, b) =>
        Number(b.famous ?? false) - Number(a.famous ?? false) ||
        b.quality - a.quality,
    )
    .slice(0, 5);
  if (fields.length === 0) {
    return "各大产地都可能开出，没有哪个场口是它的专属老家，纯看运气。";
  }
  // group by country: 缅甸的帕敢、莫湾基；中国的和田
  const byCountry = new Map<string, string[]>();
  for (const f of fields) {
    const list = byCountry.get(f.country) ?? [];
    list.push(f.name);
    byCountry.set(f.country, list);
  }
  const parts = [...byCountry.entries()].map(
    ([country, names]) => `${country}的${names.join("、")}`,
  );
  return `常从${parts.join("；")}开出。`;
}

/* ---------------- 颜色 ---------------- */

const PATTERN_GUIDE: Record<JadePattern, string> = {
  full: "颜色铺满整块玉肉，深浅像水一样洇开，基本看不到白底——先看色正不正、浓不浓。",
  "white-base":
    "底子偏白、偏浅，颜色是淡淡地从里面透出来的，不是刷在表面上——底子越干净越好看。",
  drift:
    "颜色像丝带、云朵一样飘在浅底上，行话叫「飘花」——花飘得灵不灵动、聚不聚，是关键。",
  patch:
    "白底上蹦出几块边界清楚的色块，白是白、绿是绿，对比拉满——和飘花的朦胧感完全不同。",
  mottled:
    "深一块浅一块斑驳地混在一起，像老料子的沧桑感——看整体均不均匀，别只盯最深那块。",
  ink: "黑白墨块像水墨画一样晕开，每块的纹路都不一样——看意境，像不像一幅山水。",
  dark: "正面看接近黑色，别急着判死刑：对着光看、看薄边，会透出深绿或青色——这正是它的招牌。",
  multi:
    "一块玉上同时有两种以上颜色，分区相遇——颜色越多、分区越干净越难得，雕刻时最适合俏色。",
  gilded: "浅色玉肉里撒着金色小点，转动时一闪一闪，像撒了金箔——金点越密越匀越好。",
  banded: "颜色是一条一条的色带，顺着一个方向排——看条带清不清晰、顺不顺。",
  speckled: "玉肉里密密麻麻的小黑点/矿点，像撒了芝麻——这是它的长相标志，不全是缺点。",
  gradient: "一头浅、一头深，颜色渐渐过渡过去——看过渡自不自然、深的那头浓不浓。",
  veined: "细细的网状纹路遍布玉肉，像萝卜的纹、像水墨的皴——纹越细越密，越有看头。",
};

const FAMILY_GUIDE: Record<string, string> = {
  翠绿系: "翡翠的正统绿：行家看绿讲究「正、浓、阳、匀」——不偏色、够浓、鲜活、均匀。",
  晴水蓝系: "绿里透蓝的湖水色：看水头，越透越像一汪水，灰了就显脏。",
  紫罗兰系: "行话说「红翡绿翠紫为贵」：紫色最怕见光死，颜色要浓、要艳，淡了就不值钱。",
  红黄系: "红黄多是皮下雾层染出来的颜色：看浓不浓、润不润，干巴巴的黄红不值钱。",
  白黑系: "不靠颜色取胜，靠底子干净和种水：白要白得纯，黑要黑得透。",
  多彩系: "几种颜色同在一块料上，天然就少见：看每种颜色正不正、分区干不干净。",
};

/** Famous colours get a specific "别认错" note on top of the pattern guide. */
const COLOR_NOTES: Record<string, string> = {
  imperial: "帝王绿和辣绿、祖母绿的区别：帝王绿绿得深邃又鲜活，像深潭；辣绿更刺眼，祖母绿偏冷一点。",
  "la-green": "辣绿比帝王绿更「冲」、更刺眼，绿得霸道；帝王绿则深邃沉稳。",
  "zu-mu": "祖母绿浓艳偏冷，只比帝王绿差一线；和宝石绿比，它更深、更沉。",
  "bai-di-qing": "别和飘花混：白底青的绿块边界硬、对比强；飘花的绿是朦胧地飘着。",
  "piao-hua": "别和白底青混：飘花的绿像云雾一样化在白底里，没有硬边界。",
  "chun-dai-cai": "紫和绿同在一块玉上，紫是「春」、绿是「彩」，两种颜色都正才叫春带彩。",
  "mo-cui": "墨翠正面是墨黑，透光是深绿——透光那一下，才是验明正身的时候。",
  "yang-zhi": "羊脂白不是死白：像凝固的羊油，白里透暖、油润细腻；瓷白则偏冷、像瓷器。",
  "ci-bai": "瓷白偏冷白、像白瓷，俄料常见；羊脂白偏暖白、带油性，别认混。",
  "tang-yu": "糖玉是白肉一头裹着红糖色，糖色越浓、和白肉分界越清楚越好。",
  "cui-qing": "翠青是青海料的招牌：白肉一头渐渐绿起来，像春山从雪里醒过来。",
  "mao-yan": "猫眼绿转动时有一条亮带跟着走，像猫眼睛——亮带活不活，是它贵不贵的关键。",
  "qing-yu": "青玉是和田玉的青灰绿，条带分明、沉稳耐看，不追求鲜艳。",
  "bi-yu": "碧玉菠菜绿带黑点，黑点是它的标志不是毛病；颜色越扎实、黑点越少越好。",
  "wu-ji": "乌鸡黑白分明像水墨，墨块聚成意境才好看，散成脏点就掉价。",
  "tie-long-sheng": "铁龙生满绿却常带黑点，色好种差是它的老毛病，又爱又恨。",
  "sa-jin": "洒金的金点是矿物小片，转动时闪；金点均匀、不发灰才好看。",
  "du-shan-wu-cai": "独山玉一块料五种颜色，颜色分区越清楚，俏色雕刻越出彩。",
  "wu-se": "无色全靠种水：越透、越起荧越贵；种水差的无色就是一块白石头。",
  "ji-you-huang": "鸡油黄是黄翡顶级色：黄得润亮像凝固的鸡油，干黄、褐黄都比不上。",
  "ji-guan-hong": "鸡冠红是红翡顶级色：红得艳而不暗，像鸡冠一样鲜活。",
  "huang-jia-zi": "皇家紫浓艳到发亮，普通紫罗兰比它淡得多；紫色越浓越贵。",
  "luo-bo-wen": "萝卜纹是金丝玉的细网纹，纹越细密、底子越透越好。",
  "ou-fen": "藕粉是青海料的粉，粉得温柔不艳俗；和桃红比，它更淡、更糯。",
  "yan-zi": "烟紫紫里带烟灰，清冷高级；和淡紫比，它更灰、更沉。",
};

function colorValue(mult: number, rarity: string): string {
  if (mult >= 8)
    return `颜色本身就是顶级加分项（价值约 ×${mult}），${rarity}色，擦出来买家出价会直接起飞。`;
  if (mult >= 4)
    return `颜色很贵（价值约 ×${mult}），${rarity}色，种水只要不拉胯就是好货。`;
  if (mult >= 2)
    return `颜色明显加分（价值约 ×${mult}），配上好种水价格能再翻一截。`;
  if (mult >= 1.2)
    return `颜色小加分（价值约 ×${mult}），主要还得看种水和干净程度。`;
  if (mult >= 0.8)
    return `颜色中规中矩（价值约 ×${mult}），不拖后腿也不抢功，价格主要看种水。`;
  return `颜色本身不加分（价值约 ×${mult}），要靠种水、个头和雕工把价格找回来。`;
}

/* ---------------- 种水 ---------------- */

const TEXTURE_GROUP_GUIDE: Record<string, string> = {
  干豆系: "这一档的共同点：干、粗、不透光。颗粒看得见，颜色再好也显得闷——种水垫底的一档。",
  糯化系: "这一档像糯米汤一步步化开：颗粒渐渐看不见，开始透光、发润——翡翠的中坚力量。",
  冰种系: "这一档清澈起光：像冰块一样透，颜色在里面显得深、显得活——开始进入高价区。",
  玻璃系: "这一档透明如玻璃：边缘起荧光、起刚性，颜色像浮在水里——翡翠的天花板。",
  传说: "传说中的种水，百年难遇，见到就是镇馆之宝。",
};

/** Per-texture recognition, plain words: grain / transparency / lustre. */
const TEXTURE_NOTES: Record<string, string> = {
  "gan-bai": "又干又白，颗粒粗得像砂糖，完全不透光——拿在手里像一块干石头。",
  "hui-di": "底子发灰发闷，像蒙了一层灰，颜色被灰压着出不来。",
  "cu-dou": "颗粒像黄豆一样大，一颗一颗看得清清楚楚，干巴巴的没有水头。",
  "ci-di": "像瓷器一样细腻光滑，但不透光——细是细，就是闷，白瓷底子。",
  dou: "颗粒感明显，像绿豆糕：凑近能看到一粒粒晶体（行话叫「翠性」），透光只有一点点。",
  "you-dou": "颗粒还是粗，但带油性、不干，表面有油润感——油青料常见这一档。",
  "fen-di": "底子像扑了粉，雾蒙蒙的，颗粒被粉感糊住了。",
  "xi-dou": "豆子磨细了，颗粒变小，开始有点润、透一点光。",
  "ma-ya": "白得像马牙，细腻不透、质地均匀——种水不高，但特别适合雕工件。",
  "nuo-mi": "像没煮透的糯米：开始化了，还能看到一点颗粒，差点火候。",
  nuo: "如糯米汤，温润细腻，颗粒基本看不见，透光柔和——最常见的中档种水。",
  "fen-nuo": "糯里带粉感，软软糯糯的，像加了牛奶的糯米汤。",
  "xi-nuo": "细腻的糯化底子，比糯种更细、更透一点。",
  "you-xing": "摸起来油润润的，是软玉的油性光泽，不是翡翠的玻璃光——越盘越亮。",
  "fu-rong": "像芙蓉花瓣，淡绿清雅、底子干净，透光里带一点粉气。",
  "nuo-hua": "糯底完全化开了，胶胶润润的，颗粒彻底消失，透光均匀。",
  "nuo-ice": "糯中带冰：还是糯的底子，但清透了几分，开始有冰感。",
  "bing-nuo": "比糯冰再透一点，冰感占了上风，离冰种只差一步。",
  "gao-nuo-hua": "糯化到极致，玉肉有胶感，透光像凝固的胶水——离冰种一步之遥。",
  "qi-jiao": "起胶感最明显：转动时玉肉像凝固的胶水在流动，莫西沙的招牌种水。",
  "jin-si-zhong": "色丝一缕缕顺着一个方向排，像金线织在玉里——看丝顺不顺、齐不齐。",
  "dan-qing": "像凝固的蛋清：透亮中带一点奶气，柔和不刺眼。",
  ice: "像冰块一样清澈，透光明显，颜色显得深而活，边缘开始起光。",
  "zheng-bing": "冰种里的正冰：清澈透亮，起光明显，比普通冰种更透一截。",
  "bing-qing": "冰底透着晴水色，清亮又水润，像一汪清水冻住了。",
  "lao-zhong": "老场口的种：结构紧致、颗粒极细，越戴越润，老料的底气。",
  "lao-keng": "老坑种结构紧、刚性足，边缘有寒光，越老越贵。",
  "high-ice": "冰透起光，接近玻璃：透光强，颜色浮在里面，边缘光晕明显。",
  "bing-bo": "冰与玻璃之间：起荧光、刚性十足，边缘像有一圈光在流动。",
  "zhun-bo-li": "只差一口气就到玻璃种：透得发亮，颗粒完全看不见。",
  glass: "透明如玻璃，起荧光：光能穿过去，颜色像悬在清水里——翡翠天花板。",
  "qi-ying": "玻璃种起荧光：边缘有一圈光晕在流动，转动时最明显，是荧光不是反光。",
  "qi-gang": "玻璃种里起刚性：边缘寒光凛凛、线条锐利，像刀刃一样有劲。",
  "long-shi": "传说中的龙石种：冬暖夏凉，透到极致还带温润，百年难遇。",
};

function grainWords(grain: number): string {
  if (grain >= 0.8) return "颗粒粗：一粒粒晶体看得清清楚楚，凑近像砂糖/绿豆糕。";
  if (grain >= 0.55) return "颗粒偏粗：晶体还看得见，只是没那么扎眼。";
  if (grain >= 0.3) return "颗粒细：凑近才看得到一点晶体感，基本化开了。";
  if (grain >= 0.12) return "颗粒很细：几乎看不见晶体，玉肉细腻均匀。";
  return "几乎无颗粒：晶体完全化开，玉肉像一整块凝固的水。";
}

function clarityWords(clarity: number): string {
  if (clarity >= 0.95) return "透明度拉满：光几乎能穿过去，边缘起荧光。";
  if (clarity >= 0.75) return "很透：像冰块，透光强，颜色显得深而活。";
  if (clarity >= 0.5) return "半透：透光柔和，像糯米汤/蛋清，水头不错。";
  if (clarity >= 0.28) return "微透：只有薄边透一点光，水头一般。";
  return "基本不透：光进不去，颜色显得闷，全靠色和个头撑。";
}

function textureValue(mult: number): string {
  if (mult >= 8)
    return `种水是顶级加分项（价值约 ×${mult}），这种水头擦出来，买家出价会爆炸。`;
  if (mult >= 4)
    return `种水很贵（价值约 ×${mult}），同等颜色下能比糯种贵好几倍。`;
  if (mult >= 2)
    return `种水明显加分（价值约 ×${mult}），是价格往上走的主要动力。`;
  if (mult >= 1.2)
    return `种水小加分（价值约 ×${mult}），中档偏上，配好颜色很出彩。`;
  if (mult >= 0.8)
    return `种水中规中矩（价值约 ×${mult}），价格主要看颜色和干净程度。`;
  return `种水拖后腿（价值约 ×${mult}），颜色再好也卖不上高价，适合雕大件/工件找补。`;
}

/* ---------------- 内含与瑕疵 ---------------- */

const FLAW_GUIDE: Record<
  string,
  { recognize: string; origins: string; value: string }
> = {
  perfect: {
    recognize: "玉肉干净得挑不出毛病：没有棉、没有裂、没有黑点，透光均匀。",
    origins: "哪个产地都可能出无瑕料，种水越好的场口越容易干净。",
    value: "干净本身就加分（价值约 ×1.15），雕什么都不用躲，成品率最高。",
  },
  "light-cotton": {
    recognize: "带一点点白色棉絮，像玉里飘着几丝云，不仔细看看不出来。",
    origins: "各产地都常见，是翡翠的常态，不用大惊小怪。",
    value: "基本不扣价（价值约 ×1.0），雕刻时稍微避开就好。",
  },
  cotton: {
    recognize: "棉絮成团，玉肉雾蒙蒙的，透光被棉挡住，显得闷。",
    origins: "各产地都可能，种水差的料子棉往往更重。",
    value: "明显扣价（价值约 ×0.8）：棉多的地方要躲着雕，或者取小件避开。",
  },
  "snow-cotton": {
    recognize: "棉点像雪花一样一粒粒飘在清透的玉肉里，分布均匀——这是好看的那种棉。",
    origins: "木那的招牌：雪花棉配玻璃底，是木那料最出名的长相。",
    value: "不但不扣价还加分（价值约 ×1.08）：雪花棉是卖点，行家专门找它。",
  },
  "stone-line": {
    recognize: "愈合的细纹：一条淡淡的线，摸上去不硌手、不断开——它不是裂，是长好了的旧伤。",
    origins: "各产地都可能，老场口料子常见。",
    value: "小扣价（价值约 ×0.85）：雕的时候躲着它走，别让它落在成品正中间。",
  },
  "dark-spot": {
    recognize: "黑黑的矿点成片出现，边缘带褐色晕，像玉上长了癣。",
    origins: "各产地都可能；皮上有癣的原石，里面常带癣点。",
    value: "明显扣价（价值约 ×0.72）：雕刻要整片避开，避不开就只能取小件。",
  },
  "small-crack": {
    recognize: "一道细细的暗线，透光时线是断开的、发黑——和石纹的区别是它真的裂开了。",
    origins: "各产地都可能，赌石最大的风险之一。",
    value: "大扣价（价值约 ×0.62）：躲开裂还能出好货，裂进成品就废了。",
  },
  "big-crack": {
    recognize: "裂穿了大半块，暗线又长又深，可能还带分支——擦出来买家出价会跳水。",
    origins: "莫湾基这类赌性大的场口更常见，色好裂也多。",
    value: "狠狠扣价（价值约 ×0.38）：只能在裂缝之间取小件，赌性拉满。",
  },
  "hei-dian": {
    recognize: "小黑点散在玉肉里，一粒一粒的，比癣点小、比芝麻点疏。",
    origins: "碧玉、干青这类料子常见，各产地都可能带。",
    value: "小扣价（价值约 ×0.82）：雕的时候躲一躲，落在边角就不碍事。",
  },
  "wu-ceng": {
    recognize: "皮下有一层雾，颜色被雾裹着看不真切——雾下面是宝是草，擦开才知道。",
    origins: "红雾皮、黄雾皮的场口常见，比如香洞的红雾底下常藏好色。",
    value: "小扣价（价值约 ×0.88）：赌性大，雾散了颜色可能惊艳，也可能落空。",
  },
  "za-zhi": {
    recognize: "棉和黑点混在一起，底子不干净，像玉里掺了杂质。",
    origins: "各产地都可能，种水差、底子脏的料子更常见。",
    value: "明显扣价（价值约 ×0.78）：底子不干净，雕什么都显脏。",
  },
  "sha-yan": {
    recognize: "细细的小坑点，像针尖扎过，摸上去微微发涩。",
    origins: "各产地都可能，皮壳粗糙的料子更常见。",
    value: "小扣价（价值约 ×0.85）：抛光能去掉一部分，深的要躲着雕。",
  },
  "pi-lie": {
    recognize: "裂只在皮上，进肉不深：表面看着吓人，磨掉一层就没了。",
    origins: "各产地都可能，皮壳厚的原石常见。",
    value: "扣价（价值约 ×0.7）：磨掉皮裂那层就好，别被表面吓住卖便宜了。",
  },
  "sui-lie": {
    recognize: "细裂像蛛网一样散开，密密麻麻——和大裂不同，它是碎成一片网。",
    origins: "各产地都可能，受过挤压的料子更常见。",
    value: "大扣价（价值约 ×0.5）：只能在网眼之间取小件，大件雕不了。",
  },
};

/* ---------------- 主入口 ---------------- */

export function guideFor(kind: DiscoveryKind, key: string): JadeGuide {
  if (kind === "set") {
    const set = COLLECTION_SETS.find((s) => s.key === key);
    return {
      kind, key,
      name: set?.name ?? "成套收集",
      category: "成套证书",
      desc: set ? `${set.desc}——集齐啦！` : "集齐一套啦！",
      recognize: [
        set ? `印章「${set.seal}」已经盖上证书，收进图鉴的成套墙。` : "证书已经收进图鉴。",
        "成套印章会抬高你的收藏家称号，图鉴总览里能看到。",
      ],
      origins: "靠一块块擦石、一次次鉴定、亲手雕刻集齐的。",
      valueImpact: set?.reward ?? "证书与印章",
      seal: set?.seal,
    };
  }
  if (kind === "jade") {
    const j = jadeKindByKey(key) ?? jadeKindByKey("feicui")!;
    const origins = FIELDS.filter((f) => jadeKindForField(f).key === j.key)
      .map((f) => fieldOriginLabel(f))
      .join("、");
    return {
      kind, key, name: j.name, category: `玉种册 · ${j.mineral.split("，")[0]}`,
      desc: j.desc,
      recognize: [
        `质感：${j.textureFeel}`,
        `光泽：${j.luster}`,
        ...j.recognize,
        `常见颜色：${j.commonColors.map((c) => colorByKey(c).name).join("、")}。`,
      ],
      origins: `代表产地：${origins}。`,
      valueImpact: j.valueImpact,
    };
  }
  if (kind === "skin") {
    const s = skinEntryByKey(key);
    if (s) {
      const field = fieldByKey(s.fieldKey);
      return {
        kind, key, name: s.name, category: `皮壳图鉴 · ${s.group}`,
        desc: s.desc,
        recognize: s.recognize,
        origins: field
          ? `典型产地：${fieldOriginLabel(field)}（${field.skinDesc}）。各产地都可能出现，皮壳给的是概率线索。`
          : "各产地都可能出现。",
        valueImpact: s.meaning,
      };
    }
  }
  if (kind === "origin") {
    const f = fieldByKey(key) ?? FIELDS[0]!;
    const jade = jadeKindForField(f);
    return {
      kind, key, name: fieldOriginLabel(f),
      category: `产地图鉴 · ${f.area}`,
      desc: `${fieldPlaceLabel(f)}。${f.specialty}。`,
      recognize: [
        `玉种：${jade.name}——${jade.textureFeel}`,
        `皮壳：${f.skinDesc}，看皮时先认皮色和沙粒。`,
        `招牌色：${f.favorColors.slice(0, 5).map((c) => colorByKey(c).name).join("、")}。`,
        `招牌种水：${f.favorTextures.slice(0, 4).map((t) => textureByKey(t).name).join("、")}。`,
      ],
      origins: `${f.country} · ${f.locality}。在玉市世界地图上能找到它，也能包场。`,
      valueImpact: `集齐 3 种招牌色 + 2 种招牌种水，盖上「${f.name.slice(0, 2)}」产地印章。`,
    };
  }
  if (kind === "wonder") {
    const w = wonderByKey(key);
    if (w) {
      return {
        kind, key, name: w.name, category: "奇观册",
        desc: w.desc,
        recognize: w.recognize,
        origins: w.unlockHint,
        valueImpact: w.meaning,
      };
    }
  }
  if (kind === "shape") {
    const s = shapeByKey(key);
    if (s) {
      return {
        kind, key, name: s.name, category: `造型册 · ${s.cat}`,
        desc: `${s.desc}。亲手雕出第一件，就收进造型册。`,
        recognize: [
          `类别：${s.cat}，至少需要约 ${s.minGrams} 克料子。`,
          "把模板圈在色根、飘花上，避开裂和棉，成品更出彩。",
          "同一造型重复雕，图鉴会保留品质最好的那件作最佳标本。",
        ],
        origins: "在擦石台把明料雕刻成型；卖掉或摆进博物馆，造型记录都保留。",
        valueImpact: `造型价值约 ×${s.mult}，再乘种水、颜色和雕工。`,
      };
    }
  }
  if (kind === "color") {
    const c = colorByKey(key);
    const recognize = [
      PATTERN_GUIDE[c.pattern],
      FAMILY_GUIDE[c.family] ?? "",
      COLOR_NOTES[c.key] ?? "",
    ].filter(Boolean);
    return {
      kind,
      key,
      name: c.name,
      category: `${c.family} · ${c.rarity}`,
      desc: c.desc,
      recognize,
      origins: originsFor("color", key),
      valueImpact: colorValue(c.mult, c.rarity),
    };
  }
  if (kind === "texture") {
    const t = textureByKey(key);
    const ladderIdx = TEXTURES.findIndex((x) => x.key === key);
    const recognize = [
      TEXTURE_NOTES[t.key] ?? t.desc,
      grainWords(t.grain),
      clarityWords(t.clarity),
      TEXTURE_GROUP_GUIDE[t.group] ?? "",
    ].filter(Boolean);
    return {
      kind,
      key,
      name: t.name,
      category: `${t.group} · 种水阶梯第 ${ladderIdx + 1}/${TEXTURES.length} 档`,
      desc: t.desc,
      recognize,
      origins: originsFor("texture", key),
      valueImpact: textureValue(t.mult),
    };
  }
  const f = flawByKey(key);
  const g = FLAW_GUIDE[key];
  return {
    kind,
    key,
    name: f.name,
    category: "内含与瑕疵",
    desc: f.desc,
    recognize: g ? [g.recognize] : [f.desc],
    origins: g?.origins ?? "各产地都可能带。",
    valueImpact: g?.value ?? `价值约 ×${f.mult}。`,
  };
}

/** Totals for progress lines (颜色 x/99 等）. */
export const ATLAS_TOTALS: Record<DiscoveryKind, number> = {
  ...COLLECTION_TOTALS,
  set: COLLECTION_SETS.length,
};
