// 图鉴目录与收集规则：玉种、皮壳、产地、奇观、造型，加上原有的
// 颜色 / 种水 / 内含。纯数据 + 纯函数，服务器（记录发现、判定成套）
// 和客户端（展示图鉴）共用同一份定义，保证图鉴里写的每一条都真的
// 能在玩法里出现：
//   - 玉种 / 产地 / 颜色 / 种水 / 内含 / 奇观：擦石磨透（>=80%）或
//     雕刻后才收录，未磨开绝不剧透内部；
//   - 皮壳：看皮壳鉴定时亲手观察——皮壳类型在提交鉴定时收录，
//     莽带/松花/癣/脱沙/皮裂/雾层必须真的标记命中才收录；
//   - 造型：亲手雕出成品才收录（卖掉/摆进博物馆都保留记录）。

import {
  COLOR_FAMILIES,
  COLORS,
  FIELDS,
  FLAWS,
  SHAPE_CATEGORIES,
  SHAPES,
  TEXTURE_GROUPS,
  TEXTURES,
  colorByKey,
  fieldByKey,
  flawByKey,
  shapeByKey,
  textureByKey,
  type SkinType,
  type StoneField,
} from "./catalog";
import { jadeFeatures } from "./features";
import type { SkinSigns } from "./appraisalCatalog";

export type CollectionKind =
  | "color"
  | "texture"
  | "flaw"
  | "jade"
  | "skin"
  | "origin"
  | "wonder"
  | "shape";

/** Discovery popups also celebrate a completed set （成套证书）. */
export type DiscoveryKind = CollectionKind | "set";

export const COLLECTION_KINDS: CollectionKind[] = [
  "jade",
  "skin",
  "origin",
  "wonder",
  "color",
  "texture",
  "flaw",
  "shape",
];

export const COLLECTION_LABEL: Record<CollectionKind, string> = {
  color: "颜色",
  texture: "种水",
  flaw: "内含",
  jade: "玉种",
  skin: "皮壳",
  origin: "产地",
  wonder: "奇观",
  shape: "造型",
};

/** One specimen snapshot kept with an atlas entry: the best example the
 *  player has actually seen. Skin specimens deliberately carry no
 *  interior fields — the stone may still be unopened. */
export interface AtlasSpecimen {
  pieceId?: number;
  fieldKey: string;
  seed: number;
  grams: number;
  colorKey?: string;
  textureKey?: string;
  flawKey?: string;
  shapeKey?: string;
  value?: number;
  craft?: number;
  skinSigns?: SkinSigns;
  label?: string;
}

export interface AtlasEntryStat {
  kind: CollectionKind;
  key: string;
  count: number;
  firstSeenAt: string;
  firstGameDay: number | null;
  bestScore: number;
  best: AtlasSpecimen;
}

/* ================= 玉种册 ================= */

export interface JadeKind {
  key: string;
  name: string;
  /** field.kind values that belong to this jade kind */
  fieldKinds: string[];
  /** representative origin for the exemplar art */
  fieldKey: string;
  /** exemplar interior for the card art */
  colorKey: string;
  textureKey: string;
  flawKey: string;
  seed: number;
  /** 矿物/成分大白话 */
  mineral: string;
  /** 质感 */
  textureFeel: string;
  /** 光泽 */
  luster: string;
  /** 常见颜色（颜色册 key） */
  commonColors: string[];
  desc: string;
  recognize: string[];
  valueImpact: string;
}

export const JADE_KINDS: JadeKind[] = [
  {
    key: "feicui", name: "翡翠", fieldKinds: ["翡翠", "翡翠（危料）"], fieldKey: "pa-gan",
    colorKey: "yang-green", textureKey: "ice", flawKey: "perfect", seed: 8801,
    mineral: "硬玉（钠铝辉石）为主，硬度高，行话叫「硬玉之王」",
    textureFeel: "颗粒感随种水变：豆种粗、糯种化、冰种清、玻璃种透到起荧",
    luster: "玻璃光泽，抛光后亮得锐利，边缘能起荧、起刚",
    commonColors: ["yang-green", "imperial", "violet", "qing-shui", "yellow", "mo-cui"],
    desc: "缅甸帕敢一带是翡翠的故乡，危地马拉莫塔瓜也出翡翠（危料）。颜色最丰富、种水跨度最大，赌石赌的多半是它。",
    recognize: ["看光泽：玻璃光，亮而锐，和软玉的油脂光完全不同。", "看颗粒：凑近能看到晶体颗粒（翠性），种越好颗粒越化。", "颜色有色根、有浓淡，绿得有层次，不是一层漆。"],
    valueImpact: "价格上限最高：帝王绿配玻璃种是天价；但普通豆种翡翠也很便宜，种水和颜色决定一切。",
  },
  {
    key: "hetian", name: "和田玉", fieldKinds: ["和田玉"], fieldKey: "hetian",
    colorKey: "yang-zhi", textureKey: "you-xing", flawKey: "perfect", seed: 8802,
    mineral: "软玉（透闪石），韧性极好，古人说的「玉」多半指它",
    textureFeel: "细腻温润，像凝固的油脂，摸起来滑而不凉",
    luster: "油脂光泽，温润内敛，越盘越亮，不刺眼",
    commonColors: ["yang-zhi", "qing-bai", "qing-yu", "tang-yu", "huang-yu", "mo-yu"],
    desc: "新疆和田是羊脂白玉的故乡，籽料带皮、温润细腻。四大名玉之首，讲究白、细、润、糯。",
    recognize: ["看光泽：油脂光，像羊油凝固，温润不亮。", "结构是毛毡状交织，看不到翡翠那种晶体颗粒。", "籽料常带天然皮色，糖玉是白肉一头裹糖色。"],
    valueImpact: "羊脂白籽料最贵；青玉、青白量大价稳。看细度、油性和白度，不看透不透。",
  },
  {
    key: "qinghai-yu", name: "青海玉", fieldKinds: ["青海玉"], fieldKey: "qinghai",
    colorKey: "cui-qing", textureKey: "nuo-hua", flawKey: "light-cotton", seed: 8803,
    mineral: "软玉（透闪石），昆仑山料，和田玉的近亲",
    textureFeel: "水头足、偏透，细腻中带一点水气",
    luster: "油脂光偏水润，比和田料更透、更亮一点",
    commonColors: ["cui-qing", "yan-zi", "ou-fen", "qing-bai", "qing-shui"],
    desc: "青海格尔木昆仑山料，翠青、烟紫、藕粉是它的三张名片，颜色清新，水头足。",
    recognize: ["翠青是招牌：白肉一头渐渐绿起来。", "烟紫紫里带灰，藕粉粉得温柔，都是青海料的标志色。", "整体比和田料透，水线是常见特征。"],
    valueImpact: "翠青、烟紫、藕粉好料价格不低；普通青海白玉性价比高，适合大件。",
  },
  {
    key: "bi-yu-kind", name: "碧玉", fieldKinds: ["碧玉"], fieldKey: "manasi",
    colorKey: "bi-yu", textureKey: "xi-nuo", flawKey: "hei-dian", seed: 8804,
    mineral: "软玉（透闪石含铁），绿得扎实",
    textureFeel: "致密扎实，菠菜绿里常带黑点，料子块头大",
    luster: "油脂光，沉稳不张扬",
    commonColors: ["bi-yu", "bo-cai", "mo-lv", "man-lv"],
    desc: "新疆玛纳斯、加拿大、俄罗斯乌拉尔都产碧玉。菠菜绿是它的正装，黑点是标志不是毛病。",
    recognize: ["菠菜绿 + 黑点，几乎是碧玉的身份证。", "颜色扎实沉稳，不像翡翠绿得鲜活透亮。", "块头大、料子整，手镯大件常见。"],
    valueImpact: "颜色越扎实、黑点越少越贵；老坑菠菜绿碧玉是收藏级。",
  },
  {
    key: "qing-yu-kind", name: "青玉", fieldKinds: ["青玉", "青玉（Pounamu）"], fieldKey: "pounamu",
    colorKey: "qing-yu", textureKey: "xi-nuo", flawKey: "light-cotton", seed: 8805,
    mineral: "软玉（透闪石），青灰绿是它的本色",
    textureFeel: "细腻致密，条带分明，沉稳耐看",
    luster: "油脂光，低调温润",
    commonColors: ["qing-yu", "mo-lv", "bo-cai", "hua-qing"],
    desc: "和田青玉、新西兰毛利人的 Pounamu、阿拉斯加青玉都是它。古代玉器多用青玉，塔青是极品。",
    recognize: ["青灰绿、条带分明，不追求鲜艳。", "油性好、细度高，越盘越润。", "和碧玉比更青、更灰，黑点少。"],
    valueImpact: "塔青等细料很贵；普通青玉量大，是雕大件、做器皿的好料。",
  },
  {
    key: "xiuyu", name: "岫玉", fieldKinds: ["岫玉"], fieldKey: "xiuyan",
    colorKey: "dou-qing", textureKey: "nuo", flawKey: "light-cotton", seed: 8806,
    mineral: "蛇纹石玉，硬度比软玉低，料子大、好雕",
    textureFeel: "温润细腻，黄绿居多，块头惊人",
    luster: "蜡状到油脂光，柔和不锐",
    commonColors: ["dou-qing", "dan-lv", "huang-yang", "nai-bai"],
    desc: "辽宁岫岩，中国四大名玉之一。黄绿温润、料子大，岫岩河磨玉是其中的贵族。",
    recognize: ["黄绿色调、蜡状光泽，摸起来温润。", "料子大而整，适合雕大摆件。", "硬度偏低，抛光后光泽柔和。"],
    valueImpact: "普通岫玉价格亲民；河磨玉、老玉细料则身价不菲。",
  },
  {
    key: "dushan-yu", name: "独山玉", fieldKinds: ["独山玉"], fieldKey: "dushan",
    colorKey: "du-shan-wu-cai", textureKey: "xi-nuo", flawKey: "light-cotton", seed: 8807,
    mineral: "黝帘石化斜长岩，多种矿物共生，所以颜色多",
    textureFeel: "细腻致密，一块料上能有好几种颜色分区",
    luster: "玻璃到油脂光，颜色分区越清楚越出彩",
    commonColors: ["du-shan-wu-cai", "san-cai", "chun-dai-cai", "zhu-hong"],
    desc: "河南南阳独山，中国四大名玉之一。一块料五种颜色，俏色雕刻的宝贝。",
    recognize: ["一块料上多色共生，分区相遇。", "绿、白、紫、黄、红都能在一块上出现。", "颜色分区越干净，俏色雕刻越值钱。"],
    valueImpact: "多色、分区干净的独山玉最贵；单色料价格平稳。",
  },
  {
    key: "lantian-yu", name: "蓝田玉", fieldKinds: ["蓝田玉"], fieldKey: "lantian",
    colorKey: "qing-bai", textureKey: "nuo", flawKey: "light-cotton", seed: 8808,
    mineral: "蛇纹石化大理岩，古称「蓝田日暖玉生烟」",
    textureFeel: "细腻温润，青白、黄绿居多，带一点云雾感",
    luster: "蜡状光泽，柔和如烟",
    commonColors: ["qing-bai", "dou-qing", "nai-bai", "yellow"],
    desc: "陕西蓝田，中国四大名玉之一。李商隐一句「蓝田日暖玉生烟」，让它名传千年。",
    recognize: ["青白、黄绿，带云雾状纹理。", "光泽柔和，像烟一样不锐利。", "料子细腻，适合雕件和印章。"],
    valueImpact: "文化底蕴深，价格亲民；细料、老料有收藏价值。",
  },
  {
    key: "huanglong-yu", name: "黄龙玉", fieldKinds: ["黄龙玉"], fieldKey: "huanglong",
    colorKey: "ji-you-huang", textureKey: "nuo-ice", flawKey: "light-cotton", seed: 8809,
    mineral: "石英质玉（玉髓），黄红润亮",
    textureFeel: "细腻润亮，像凝固的蜜，带一点透感",
    luster: "玻璃到油脂光，润亮不干",
    commonColors: ["yellow", "mi-tang", "ji-you-huang", "red", "huang-yu"],
    desc: "云南龙陵黄龙玉，黄、红、白都有，黄得润、红得艳，曾经一夜成名。",
    recognize: ["黄红润亮，像蜜糖凝固。", "细腻带透，抛光后光泽润。", "草花纹、水草纹是它的特色图案。"],
    valueImpact: "鸡油黄、红黄双色最贵；普通黄龙玉价格回落后很亲民。",
  },
  {
    key: "jinsiyu", name: "金丝玉", fieldKinds: ["金丝玉"], fieldKey: "jin-si-yu",
    colorKey: "luo-bo-wen", textureKey: "xi-nuo", flawKey: "light-cotton", seed: 8810,
    mineral: "石英质玉，戈壁滩上晒出来的玉",
    textureFeel: "细腻致密，萝卜纹细网，起宝石光",
    luster: "玻璃光，宝石感强，转动时闪",
    commonColors: ["luo-bo-wen", "ge-bi-jin", "yellow", "red", "nai-bai"],
    desc: "新疆乌尔禾戈壁金丝玉，黄、红、白都有，萝卜纹和宝石光是它的招牌。",
    recognize: ["萝卜纹：细网一样的纹路遍布玉肉。", "起宝石光，转动时一闪一闪。", "戈壁料表面常带风化皮，沧桑感足。"],
    valueImpact: "宝石光强、萝卜纹细的金丝玉最贵；普通料是戈壁玩家的入门收藏。",
  },
  {
    key: "luodian-yu", name: "罗甸玉", fieldKinds: ["罗甸玉"], fieldKey: "luodian",
    colorKey: "nai-bai", textureKey: "nuo-hua", flawKey: "perfect", seed: 8811,
    mineral: "软玉（透闪石），白玉新贵",
    textureFeel: "奶白细腻，糯性好，瓷感中带润",
    luster: "油脂光偏瓷光，白得干净",
    commonColors: ["nai-bai", "ci-bai", "yang-zhi", "dou-qing"],
    desc: "贵州罗甸白玉，奶白细腻，行家都拿它跟和田白玉比，是白玉界的新贵。",
    recognize: ["奶白细腻，白得干净均匀。", "糯性好，雕件成品率高。", "和俄料比更糯，和青海料比更白。"],
    valueImpact: "好罗甸玉价格直追和田白玉；普通料是白玉手镯的性价比之选。",
  },
  {
    key: "dahua-yu", name: "大化玉", fieldKinds: ["大化玉"], fieldKey: "dahua",
    colorKey: "shui-mo", textureKey: "xi-nuo", flawKey: "light-cotton", seed: 8812,
    mineral: "透闪石质水冲料，红水河里冲出来的",
    textureFeel: "墨绿带水墨纹，水冲皮光滑圆润",
    luster: "油脂光，水润有意境",
    commonColors: ["shui-mo", "mo-lv", "hua-qing", "yan-hui"],
    desc: "广西大化红水河水冲料，墨绿、水墨纹，意境足，是赏石和雕刻的双料选手。",
    recognize: ["水冲皮：表面被河水冲得光滑圆润。", "墨绿底子带水墨纹，像山水画。", "块头适中，天然造型感强。"],
    valueImpact: "纹理意境好的大化玉受赏石圈追捧；雕刻料价格平稳。",
  },
  {
    key: "fengtian-yu", name: "丰田玉", fieldKinds: ["丰田玉"], fieldKey: "feng-tian",
    colorKey: "mao-yan", textureKey: "nuo-hua", flawKey: "light-cotton", seed: 8813,
    mineral: "软玉（透闪石），台湾名玉",
    textureFeel: "深绿细腻，带猫眼光，料子扎实",
    luster: "油脂光，猫眼亮带转动时跟着走",
    commonColors: ["mao-yan", "mo-lv", "bo-cai", "you-qing"],
    desc: "台湾花莲丰田玉，深绿带猫眼，曾经是台湾玉石出口的主力。",
    recognize: ["深绿底子，猫眼亮带是招牌。", "细腻扎实，油性好。", "转动时亮带活不活，决定身价。"],
    valueImpact: "猫眼活、颜色正的丰田玉很贵；普通深绿料价格平稳。",
  },
  {
    key: "chunchuan-yu", name: "春川玉", fieldKinds: ["春川玉"], fieldKey: "chuncheon",
    colorKey: "qing-bai", textureKey: "xi-nuo", flawKey: "perfect", seed: 8814,
    mineral: "软玉（透闪石），韩国春川产",
    textureFeel: "奶白带青，温润细腻",
    luster: "油脂光，柔和干净",
    commonColors: ["nai-bai", "qing-bai", "ci-bai", "dou-qing"],
    desc: "韩国江原道春川玉，奶白带青、温润细腻，是韩国的代表玉种。",
    recognize: ["奶白带青，颜色干净均匀。", "细腻温润，油性不错。", "和罗甸玉、俄料白玉容易混，看青调。"],
    valueImpact: "细料价格不低；普通春川玉是白玉市场的补充。",
  },
  {
    key: "eluobai-yu", name: "俄料白玉", fieldKinds: ["俄料白玉"], fieldKey: "baikal",
    colorKey: "ci-bai", textureKey: "nuo-hua", flawKey: "light-cotton", seed: 8815,
    mineral: "软玉（透闪石），贝加尔湖东岸产",
    textureFeel: "瓷白细腻，白得冷、净，块头大",
    luster: "油脂光偏瓷光，冷白干净",
    commonColors: ["ci-bai", "nai-bai", "yang-zhi", "tang-yu"],
    desc: "俄罗斯贝加尔俄料白玉，瓷白细腻、块头大，碧玉也扎实，是白玉市场的主力军。",
    recognize: ["瓷白：白得冷、像瓷器，和羊脂白的暖白不同。", "块头大、料子整，手镯大件常见。", "结构略带粥状，细度好的俄料能媲美和田。"],
    valueImpact: "细料俄白价格不输和田；普通俄料量大价稳。",
  },
];

export function jadeKindByKey(key: string): JadeKind | undefined {
  return JADE_KINDS.find((j) => j.key === key);
}

export function jadeKindForField(field: StoneField): JadeKind {
  return (
    JADE_KINDS.find((j) => j.fieldKinds.includes(field.kind)) ?? JADE_KINDS[0]!
  );
}

/* ================= 皮壳图鉴 ================= */

export interface SkinEntry {
  key: string;
  name: string;
  group: "皮壳类型" | "皮壳特征";
  /** representative origin whose skin looks like this */
  fieldKey: string;
  /** signs that make the exemplar show the feature strongly */
  signs: SkinSigns;
  seed: number;
  desc: string;
  recognize: string[];
  /** 预示含义 */
  meaning: string;
  /** 怎么解锁（未收录时显示，不剧透内部） */
  unlockHint: string;
}

const baseSigns = (over: Partial<SkinSigns>): SkinSigns => ({
  mangDai: 1, songHua: 1, xian: 1, piLie: 1, sand: 2, skinTight: 2,
  mist: 1, mistKind: 0, ...over,
});

export const SKIN_ENTRIES: SkinEntry[] = [
  {
    key: "skin-yellow-sand", name: "黄沙皮", group: "皮壳类型", fieldKey: "da-ma-kan",
    signs: baseSigns({ sand: 2, mist: 2, mistKind: 2 }), seed: 9101,
    desc: "黄褐色沙粒皮，像一层细沙裹着石头，大马坎、目乱干常见。",
    recognize: ["皮色黄褐，沙粒一颗颗看得清。", "沙粒立得起来、翻得动，是种老的信号。", "常带黄雾、红雾，皮下容易藏暖色。"],
    meaning: "预示：容易出黄翡、红翡、蜜糖黄；沙粒细而紧，种水往往不差。",
    unlockHint: "在看皮壳鉴定里，亲手观察一块黄沙皮原石并提交判断。",
  },
  {
    key: "skin-salt", name: "白盐沙皮", group: "皮壳类型", fieldKey: "mu-na",
    signs: baseSigns({ sand: 3, skinTight: 3, mist: 2, mistKind: 0 }), seed: 9102,
    desc: "白色盐粒一样的皮，沙粒细而闪，木那的招牌皮壳。",
    recognize: ["皮色发白，沙粒像盐粒一样细闪。", "沙粒越细越紧，种往往越老。", "脱沙处能看到玉肉的透感。"],
    meaning: "预示：木那白盐沙常出雪花棉、玻璃底，种水上限高。",
    unlockHint: "在看皮壳鉴定里，亲手观察一块白盐沙皮原石并提交判断。",
  },
  {
    key: "skin-black-wax", name: "黑乌沙皮", group: "皮壳类型", fieldKey: "mo-wan-ji",
    signs: baseSigns({ xian: 2, mist: 2, mistKind: 3, sand: 1 }), seed: 9103,
    desc: "黑得发亮的蜡壳皮，莫湾基、帕敢的招牌，赌性最大。",
    recognize: ["皮色黑褐，带蜡一样的光泽。", "皮厚、难看透，打灯也吃光。", "癣和裂常伴生，要仔细追走向。"],
    meaning: "预示：帝王绿、墨翠常从黑乌沙里出，但裂也多——高风险高回报。",
    unlockHint: "在看皮壳鉴定里，亲手观察一块黑乌沙皮原石并提交判断。",
  },
  {
    key: "skin-cement", name: "水泥皮", group: "皮壳类型", fieldKey: "mo-xi-sha",
    signs: baseSigns({ sand: 3, skinTight: 3, mist: 1 }), seed: 9104,
    desc: "灰扑扑像水泥抹过的皮，紧致无沙感，莫西沙的招牌。",
    recognize: ["皮色灰、哑光，像水泥表面。", "皮壳紧致，几乎看不到沙粒。", "越紧越老，种水往往越好。"],
    meaning: "预示：莫西沙水泥皮常出起胶、高冰、玻璃种，种老是它的标签。",
    unlockHint: "在看皮壳鉴定里，亲手观察一块水泥皮原石并提交判断。",
  },
  {
    key: "skin-grey-sand", name: "灰沙皮", group: "皮壳类型", fieldKey: "hou-jiang",
    signs: baseSigns({ sand: 2, mist: 1 }), seed: 9105,
    desc: "灰绿、灰褐的沙皮，后江、会卡、岫岩都常见，最百搭的一种皮。",
    recognize: ["皮色灰中带绿或带褐，沙粒中等。", "看沙粒细不细、紧不紧判种水。", "松花、莽带在这类皮上最容易看清。"],
    meaning: "预示：本身不指向特定颜色，靠莽带松花看色、靠沙粒看种。",
    unlockHint: "在看皮壳鉴定里，亲手观察一块灰沙皮原石并提交判断。",
  },
  {
    key: "skin-rust", name: "红雾皮", group: "皮壳类型", fieldKey: "xiang-dong",
    signs: baseSigns({ mist: 3, mistKind: 1, sand: 2 }), seed: 9106,
    desc: "皮上带红褐色雾斑，像铁锈晕开，香洞、勐拱常见。",
    recognize: ["红褐色斑块晕在皮上，边缘发虚。", "雾越浓，皮下暖色可能性越大。", "喷水后红雾更显，干放发粉。"],
    meaning: "预示：红雾底下常藏黄加绿、金包银、红翡，暖色概率高。",
    unlockHint: "在看皮壳鉴定里，亲手观察一块红雾皮原石并提交判断。",
  },
  {
    key: "feat-mang-dai", name: "莽带", group: "皮壳特征", fieldKey: "mo-wan-ji",
    signs: baseSigns({ mangDai: 3, songHua: 2 }), seed: 9201,
    desc: "皮壳上隆起的一条带子，像蟒蛇缠在石头上，带绿芯是好莽。",
    recognize: ["隆起的带状纹路，绕着石头走。", "带子本身泛绿、带绿芯，色更可信。", "追走向：莽带往哪走，色可能往哪吃。"],
    meaning: "预示：莽带是「里面有色」的强信号，带越绿、越连贯，色吃得越深。",
    unlockHint: "看皮壳时放大找隆起的带子，选「莽带」标记并标中它。",
  },
  {
    key: "feat-song-hua", name: "松花", group: "皮壳特征", fieldKey: "hui-ka",
    signs: baseSigns({ songHua: 3, mangDai: 2 }), seed: 9202,
    desc: "皮上橄榄绿的小点成簇，像松花粉洒在石头上。",
    recognize: ["橄榄绿小点成簇分布，常骑在莽带上。", "松花连成片比散点更可信。", "颜色越鲜活，里面绿的可能性越大。"],
    meaning: "预示：松花看色——有松花多半有绿，但也可能是「有色无种」。",
    unlockHint: "看皮壳时找成簇的橄榄绿小点，选「松花」标记并标中它。",
  },
  {
    key: "feat-xian", name: "癣", group: "皮壳特征", fieldKey: "ma-meng",
    signs: baseSigns({ xian: 3, mist: 2, mistKind: 3 }), seed: 9203,
    desc: "皮上黑褐色的粗糙斑块，像石头长了癣，边缘泛绿是好癣。",
    recognize: ["黑褐色斑块，表面粗糙、凹凸。", "癣边泛绿：绿被癣「吃」着走，是好信号。", "癣成片、发干，里面容易脏、灰。"],
    meaning: "预示：癣看脏——癣多警惕底子灰、黑点多；但癣边有绿，可能藏好色。",
    unlockHint: "看皮壳时找黑褐色粗糙斑块，选「癣」标记并标中它。",
  },
  {
    key: "feat-tuo-sha", name: "脱沙", group: "皮壳特征", fieldKey: "mu-na",
    signs: baseSigns({ sand: 3, skinTight: 3, mist: 2 }), seed: 9204,
    desc: "皮壳沙粒脱落、露出玉肉一角的地方，像石头自己开了个小窗。",
    recognize: ["一小片皮没了，露出里面玉肉的质感。", "脱沙处透不透、细不细，直接看种水。", "沙粒细而紧的皮更容易脱沙见肉。"],
    meaning: "预示：脱沙见肉是天然窗口——透、细、亮，整块种水多半不差。",
    unlockHint: "看皮壳时找沙粒细紧、露出玉肉的地方，选「细沙脱沙」标记并标中它。",
  },
  {
    key: "feat-pi-lie", name: "皮裂", group: "皮壳特征", fieldKey: "mo-wan-ji",
    signs: baseSigns({ piLie: 3, xian: 1 }), seed: 9205,
    desc: "皮壳上的裂纹，有深有浅，追走向、看进不进肉是关键。",
    recognize: ["细暗线在皮上走，带分支。", "裂口发亮、发新，多半是开采新裂。", "追走向：裂往哪走、深不深，决定伤不伤料。"],
    meaning: "预示：皮裂看风险——浅裂磨掉就好，深裂进肉会让买家出价跳水。",
    unlockHint: "看皮壳时追一条裂纹的走向，选「皮裂」标记并标中它。",
  },
  {
    key: "feat-mist-white", name: "白雾", group: "皮壳特征", fieldKey: "mu-na",
    signs: baseSigns({ mist: 3, mistKind: 0, sand: 3 }), seed: 9206,
    desc: "皮下白色的雾层，在脱沙处透出来，像玉肉蒙了一层白纱。",
    recognize: ["脱沙、磨边处透出白色雾感。", "雾白、雾净，底子往往干净。", "白雾配白盐沙，木那料的经典组合。"],
    meaning: "预示：白雾偏向底子干净、种水清透，雪花棉、玻璃底常伴白雾。",
    unlockHint: "看皮壳时找皮下透出的白色雾层，选「雾层」标记并标中它。",
  },
  {
    key: "feat-mist-red", name: "红雾", group: "皮壳特征", fieldKey: "xiang-dong",
    signs: baseSigns({ mist: 3, mistKind: 1 }), seed: 9207,
    desc: "皮下红褐色的雾层，暖色在雾里若隐若现。",
    recognize: ["雾层带红褐色，边缘晕开。", "雾越红、越浓，暖色概率越高。", "喷水后红雾更明显。"],
    meaning: "预示：红雾底下常藏红翡、黄加绿，雾散了颜色可能惊艳。",
    unlockHint: "看皮壳时找皮下透出的红褐色雾层，选「雾层」标记并标中它。",
  },
  {
    key: "feat-mist-yellow", name: "黄雾", group: "皮壳特征", fieldKey: "da-ma-kan",
    signs: baseSigns({ mist: 3, mistKind: 2 }), seed: 9208,
    desc: "皮下金黄色的雾层，像蜜糖裹着玉肉。",
    recognize: ["雾层金黄，透着暖光。", "黄雾浓处，皮下可能就是黄翡。", "和红雾一起出现时，黄加绿概率上升。"],
    meaning: "预示：黄雾偏向黄翡、蜜糖黄、洒金，鸡油黄常从黄雾里出。",
    unlockHint: "看皮壳时找皮下透出的金黄色雾层，选「雾层」标记并标中它。",
  },
  {
    key: "feat-mist-black", name: "黑雾", group: "皮壳特征", fieldKey: "ma-meng",
    signs: baseSigns({ mist: 3, mistKind: 3, xian: 2 }), seed: 9209,
    desc: "皮下黑灰色的雾层，沉沉的，像墨在玉里晕开。",
    recognize: ["雾层黑灰，透光也发暗。", "黑雾配黑乌沙，墨色料的信号。", "雾太脏、太灰，警惕底子发灰。"],
    meaning: "预示：黑雾偏向墨翠、乌鸡、黑冰；透光泛绿是墨翠，透不过去要小心。",
    unlockHint: "看皮壳时找皮下透出的黑灰色雾层，选「雾层」标记并标中它。",
  },
];

export function skinEntryByKey(key: string): SkinEntry | undefined {
  return SKIN_ENTRIES.find((s) => s.key === key);
}

export const SKIN_TYPE_ENTRY: Record<SkinType, string> = {
  "yellow-sand": "skin-yellow-sand",
  salt: "skin-salt",
  "black-wax": "skin-black-wax",
  cement: "skin-cement",
  "grey-sand": "skin-grey-sand",
  rust: "skin-rust",
};

/** Mark kind (appraisal) -> skin feature entry. 雾层 resolves by mist colour. */
export function skinFeatureEntry(markKind: string, mistKind: number): string | null {
  switch (markKind) {
    case "mangDai": return "feat-mang-dai";
    case "songHua": return "feat-song-hua";
    case "xian": return "feat-xian";
    case "piLie": return "feat-pi-lie";
    case "sand": return "feat-tuo-sha";
    case "mist":
      return ["feat-mist-white", "feat-mist-red", "feat-mist-yellow", "feat-mist-black"][
        Math.max(0, Math.min(3, mistKind))
      ] ?? "feat-mist-white";
    default: return null;
  }
}

/* ================= 奇观册 ================= */

export interface Wonder {
  key: string;
  name: string;
  colorKey: string;
  textureKey: string;
  flawKey: string;
  seed: number;
  desc: string;
  recognize: string[];
  meaning: string;
  unlockHint: string;
}

export const WONDERS: Wonder[] = [
  {
    key: "mao-yan", name: "猫眼", colorKey: "mao-yan", textureKey: "nuo-hua", flawKey: "perfect", seed: 9301,
    desc: "深绿玉肉里一条亮带，转动时像猫眼睛一样活过来。",
    recognize: ["一条亮带横在深绿底子上。", "转动石头，亮带跟着走、会开合。", "亮带越直、越活，猫眼越贵。"],
    meaning: "丰田玉、碧玉里最出名；猫眼活不活，是它身价的关键。",
    unlockHint: "擦出一块带猫眼亮带的料子（猫眼绿最典型）并磨透。",
  },
  {
    key: "qi-ying", name: "起荧", colorKey: "yang-green", textureKey: "qi-ying", flawKey: "perfect", seed: 9302,
    desc: "玻璃种边缘一圈光晕在流动，像玉自己在发光。",
    recognize: ["边缘有一圈柔光晕，不是反光。", "转动时光晕流动，种越透越明显。", "冰玻、玻璃、龙石种才起得了荧。"],
    meaning: "起荧是种水到顶的标志，买家看到荧光，出价直接起飞。",
    unlockHint: "擦出一块冰玻种以上、边缘起荧的料子并磨透。",
  },
  {
    key: "qi-jiao", name: "起胶", colorKey: "lan-shui", textureKey: "qi-jiao", flawKey: "perfect", seed: 9303,
    desc: "玉肉像凝固的胶水，转动时胶感流动，莫西沙的招牌。",
    recognize: ["玉肉胶胶润润，像果冻凝固。", "转动时内部光影流动，不死板。", "高糯化、起胶种最明显。"],
    meaning: "起胶说明种老、结构细，是老场口料子的身份证。",
    unlockHint: "擦出一块高糯化或起胶种的料子并磨透。",
  },
  {
    key: "qi-gang", name: "起刚", colorKey: "wu-se", textureKey: "qi-gang", flawKey: "perfect", seed: 9304,
    desc: "玻璃种边缘寒光凛凛，线条锐利，像刀刃一样有劲。",
    recognize: ["边缘光线锐利、刚硬。", "透明度拉满，刚性十足。", "和起荧的柔光不同，起刚是寒光。"],
    meaning: "起刚是玻璃种里的极品表现，老坑种、起刚玻璃种才有。",
    unlockHint: "擦出一块起刚玻璃种的料子并磨透。",
  },
  {
    key: "se-gen", name: "色根", colorKey: "imperial", textureKey: "ice", flawKey: "perfect", seed: 9305,
    desc: "颜色最深处扎着根，色丝从根上往外蔓延，越往里越浓。",
    recognize: ["一处颜色最深、最浓，像根扎在肉里。", "色丝、色带从根部向外扩散。", "磨深一点颜色更浓，说明色吃得深。"],
    meaning: "有色根的料子色稳、色深，雕刻时把色根留在成品正中是行家手法。",
    unlockHint: "擦出一块色根扎实、颜色浓郁的料子并磨透。",
  },
  {
    key: "piao-hua", name: "飘花", colorKey: "piao-hua", textureKey: "ice", flawKey: "perfect", seed: 9306,
    desc: "白底冰底上飘着灵动的色花，像云、像水草、像山水。",
    recognize: ["色花朦胧地飘在浅底上，没有硬边界。", "花飘得灵动、聚而不散最好。", "飘绿、飘蓝花、飘紫花、水草花都是它。"],
    meaning: "飘花看意境：花活、底净、种透，就是行家追的山水料。",
    unlockHint: "擦出一块飘花、飘蓝花、水草花一类料子并磨透。",
  },
  {
    key: "xue-hua-mian", name: "雪花棉", colorKey: "white-ice", textureKey: "glass", flawKey: "snow-cotton", seed: 9307,
    desc: "棉点像雪花一样一粒粒飘在清透玉肉里，木那的招牌奇观。",
    recognize: ["白色棉点粒粒分明，像下雪。", "底子越清透，雪花越好看。", "和棉多的雾蒙蒙完全不同，这是好看的棉。"],
    meaning: "雪花棉不但不扣价还加分，木那玻璃底配雪花棉是经典高货。",
    unlockHint: "擦出一块带雪花棉的料子并磨透（木那最容易出）。",
  },
  {
    key: "sa-jin", name: "洒金", colorKey: "sa-jin", textureKey: "nuo-ice", flawKey: "perfect", seed: 9308,
    desc: "金色小点洒满玉肉，转动时一闪一闪，像撒了金箔。",
    recognize: ["金色矿物小片均匀分布。", "转动时金点闪烁，不发灰。", "洒金、戈壁金都是这种金粉感。"],
    meaning: "洒金是矿物共生的奇观，金点越密越匀越好看。",
    unlockHint: "擦出一块洒金或戈壁金的料子并磨透。",
  },
  {
    key: "jin-si", name: "金丝", colorKey: "jin-si", textureKey: "jin-si-zhong", flawKey: "perfect", seed: 9309,
    desc: "色丝一缕缕顺着一个方向排，像金线织在玉里。",
    recognize: ["色丝方向一致、顺着走。", "丝越顺、越齐、越密越好。", "金丝绿、金丝种都是它。"],
    meaning: "金丝看顺：丝顺的料子雕牌件、戒面，色丝就是天然纹理。",
    unlockHint: "擦出一块金丝绿或金丝种的料子并磨透。",
  },
  {
    key: "qiao-se", name: "俏色同生", colorKey: "chun-dai-cai", textureKey: "nuo-ice", flawKey: "perfect", seed: 9310,
    desc: "两种以上颜色同在一块玉上，春带彩、三彩、黄加绿都是它。",
    recognize: ["多色分区相遇，分区越干净越难得。", "每种颜色都要正，灰了就掉价。", "独山玉、翡翠多彩料最典型。"],
    meaning: "俏色是雕刻师的宝贝：颜色分区就是天然构图，俏色雕刻身价倍增。",
    unlockHint: "擦出一块多彩料（春带彩、三彩、黄加绿等）并磨透。",
  },
  {
    key: "mo-cui-tou-guang", name: "墨翠透光", colorKey: "mo-cui", textureKey: "ice", flawKey: "perfect", seed: 9311,
    desc: "正面墨黑，透光深绿——打灯那一下，验明正身。",
    recognize: ["正面看接近黑色。", "对着光、看薄边，透出深绿或青色。", "透得越绿、越匀，墨翠越贵。"],
    meaning: "墨翠、黑冰、墨玉都有这个奇观：不透光的黑是煤，透绿的黑是宝。",
    unlockHint: "擦出一块墨翠、黑冰或墨玉并磨透。",
  },
  {
    key: "wang-wen", name: "网纹水墨", colorKey: "luo-bo-wen", textureKey: "xi-nuo", flawKey: "perfect", seed: 9312,
    desc: "细细的网状纹路遍布玉肉，萝卜纹、水墨纹，像宣纸上的皴法。",
    recognize: ["细网纹路均匀遍布。", "纹越细、越密、越有层次越好。", "金丝玉萝卜纹、水墨玉都是它。"],
    meaning: "网纹是金丝玉的身份证，纹细底透的料子越看越有意思。",
    unlockHint: "擦出一块萝卜纹或水墨纹的料子并磨透。",
  },
];

export function wonderByKey(key: string): Wonder | undefined {
  return WONDERS.find((w) => w.key === key);
}

/** Which wonders a revealed stone shows. Deterministic from the same
 *  interior the renderer draws, so what the player sees is what counts. */
export function wondersForStone(input: {
  seed: number;
  colorKey: string;
  textureKey: string;
  flawKey: string;
}): string[] {
  const color = colorByKey(input.colorKey);
  const texture = textureByKey(input.textureKey);
  const out: string[] = [];
  if (input.colorKey === "mao-yan") out.push("mao-yan");
  if (["qi-ying", "glass", "long-shi", "bing-bo", "zhun-bo-li"].includes(input.textureKey))
    out.push("qi-ying");
  if (["qi-jiao", "gao-nuo-hua"].includes(input.textureKey)) out.push("qi-jiao");
  if (input.textureKey === "qi-gang") out.push("qi-gang");
  if (color.pattern === "drift") out.push("piao-hua");
  if (input.flawKey === "snow-cotton") out.push("xue-hua-mian");
  if (color.pattern === "gilded") out.push("sa-jin");
  if (input.colorKey === "jin-si" || input.textureKey === "jin-si-zhong")
    out.push("jin-si");
  if (color.pattern === "multi") out.push("qiao-se");
  if (color.pattern === "dark") out.push("mo-cui-tou-guang");
  if (color.pattern === "veined") out.push("wang-wen");
  // 色根： a deep root with strong opacity in a saturated colour.
  if (
    color.mult >= 1.2 &&
    ["full", "drift", "multi", "patch"].includes(color.pattern) &&
    texture.clarity >= 0.3
  ) {
    const features = jadeFeatures(
      input.seed,
      input.colorKey,
      input.textureKey,
      input.flawKey,
    );
    const strongest = Math.max(...features.roots.map((r) => r.o), 0);
    if (strongest >= 0.76) out.push("se-gen");
  }
  return out;
}

/* ================= 产地招牌与成套 ================= */

export interface OriginSignature {
  fieldKey: string;
  /** distinct favoured colours actually collected from this origin */
  colorKeys: string[];
  textureKeys: string[];
  colorGoal: number;
  textureGoal: number;
  complete: boolean;
}

export const ORIGIN_COLOR_GOAL = 3;
export const ORIGIN_TEXTURE_GOAL = 2;

export function originSignature(
  field: StoneField,
  seen: { fieldKey: string; colorKey: string; textureKey: string }[],
): OriginSignature {
  const mine = seen.filter((s) => s.fieldKey === field.key);
  const colorKeys = [
    ...new Set(
      mine.map((s) => s.colorKey).filter((k) => field.favorColors.includes(k)),
    ),
  ];
  const textureKeys = [
    ...new Set(
      mine
        .map((s) => s.textureKey)
        .filter((k) => field.favorTextures.includes(k)),
    ),
  ];
  return {
    fieldKey: field.key,
    colorKeys,
    textureKeys,
    colorGoal: Math.min(ORIGIN_COLOR_GOAL, field.favorColors.length),
    textureGoal: Math.min(ORIGIN_TEXTURE_GOAL, field.favorTextures.length),
    complete:
      colorKeys.length >= Math.min(ORIGIN_COLOR_GOAL, field.favorColors.length) &&
      textureKeys.length >=
        Math.min(ORIGIN_TEXTURE_GOAL, field.favorTextures.length),
  };
}

export interface CollectionSet {
  key: string;
  name: string;
  desc: string;
  /** seal text stamped on the certificate */
  seal: string;
  reward: string;
  members: { kind: CollectionKind; key: string }[];
  /** origin-signature sets complete by signature, not by entry */
  originFieldKey?: string;
}

function members(kind: CollectionKind, keys: string[]) {
  return keys.map((key) => ({ kind, key }));
}

export const COLLECTION_SETS: CollectionSet[] = [
  ...COLOR_FAMILIES.map((family) => ({
    key: `color-family:${family}`,
    name: `${family}全集`,
    desc: `集齐${family}的全部颜色`,
    seal: family.slice(0, 2),
    reward: `「${family}」证书 + 专属印章`,
    members: members(
      "color",
      COLORS.filter((c) => c.family === family).map((c) => c.key),
    ),
  })),
  ...TEXTURE_GROUPS.map((group) => ({
    key: `texture-group:${group}`,
    name: `${group}全集`,
    desc: `集齐${group}的全部种水`,
    seal: group.slice(0, 2),
    reward: `「${group}」证书 + 专属印章`,
    members: members(
      "texture",
      TEXTURES.filter((t) => t.group === group).map((t) => t.key),
    ),
  })),
  ...SHAPE_CATEGORIES.map((cat) => ({
    key: `shape-cat:${cat}`,
    name: `${cat}全集`,
    desc: `亲手雕齐${cat}的全部造型`,
    seal: cat.slice(0, 2),
    reward: `「${cat}」证书 + 专属印章`,
    members: members(
      "shape",
      SHAPES.filter((s) => s.cat === cat).map((s) => s.key),
    ),
  })),
  {
    key: "book:jade", name: "玉种全册", desc: "集齐全部玉种",
    seal: "玉种", reward: "「玉种全册」证书 + 收藏家称号进阶",
    members: members("jade", JADE_KINDS.map((j) => j.key)),
  },
  {
    key: "book:skin", name: "皮壳全册", desc: "亲手观察集齐全部皮壳类型与特征",
    seal: "皮壳", reward: "「皮壳全册」证书 + 鉴石眼力印章",
    members: members("skin", SKIN_ENTRIES.map((s) => s.key)),
  },
  {
    key: "book:origin", name: "产地全册", desc: "36 个产地都开出过料子",
    seal: "天下", reward: "「天下玉石」证书 + 收藏家称号进阶",
    members: members("origin", FIELDS.map((f) => f.key)),
  },
  {
    key: "book:wonder", name: "奇观全册", desc: "集齐全部玉石奇观",
    seal: "奇观", reward: "「奇观全册」证书 + 专属印章",
    members: members("wonder", WONDERS.map((w) => w.key)),
  },
  {
    key: "book:color", name: "颜色全册", desc: `集齐全部 ${COLORS.length} 种颜色`,
    seal: "五色", reward: "「五色全册」证书 + 传奇收藏家称号",
    members: members("color", COLORS.map((c) => c.key)),
  },
  {
    key: "book:texture", name: "种水全册", desc: `集齐全部 ${TEXTURES.length} 种种水`,
    seal: "种水", reward: "「种水全册」证书 + 传奇收藏家称号",
    members: members("texture", TEXTURES.map((t) => t.key)),
  },
  {
    key: "book:flaw", name: "内含全册", desc: `集齐全部 ${FLAWS.length} 种内含与瑕疵`,
    seal: "内含", reward: "「内含全册」证书 + 专属印章",
    members: members("flaw", FLAWS.map((f) => f.key)),
  },
  {
    key: "book:shape", name: "造型全册", desc: `亲手雕齐全部 ${SHAPES.length} 种造型`,
    seal: "雕工", reward: "「造型全册」证书 + 传奇收藏家称号",
    members: members("shape", SHAPES.map((s) => s.key)),
  },
  ...FIELDS.map((field) => ({
    key: `origin-seal:${field.key}`,
    name: `${field.name}招牌印`,
    desc: `从${field.name}集齐 ${ORIGIN_COLOR_GOAL} 种招牌色 + ${ORIGIN_TEXTURE_GOAL} 种招牌种水`,
    seal: field.name.slice(0, 2),
    reward: `「${field.name}」产地印章`,
    members: members("origin", [field.key]),
    originFieldKey: field.key,
  })),
];

export interface SetProgress {
  key: string;
  name: string;
  desc: string;
  seal: string;
  reward: string;
  found: number;
  total: number;
  complete: boolean;
  originFieldKey?: string;
}

export function setProgress(
  entries: Pick<AtlasEntryStat, "kind" | "key">[],
  signatures: OriginSignature[],
): SetProgress[] {
  const have = new Set(entries.map((e) => `${e.kind}:${e.key}`));
  const sigByField = new Map(signatures.map((s) => [s.fieldKey, s]));
  return COLLECTION_SETS.map((set) => {
    if (set.originFieldKey) {
      const sig = sigByField.get(set.originFieldKey);
      const found = sig
        ? Math.min(sig.colorKeys.length, sig.colorGoal) +
          Math.min(sig.textureKeys.length, sig.textureGoal)
        : 0;
      const total = sig ? sig.colorGoal + sig.textureGoal : 5;
      return {
        key: set.key, name: set.name, desc: set.desc, seal: set.seal,
        reward: set.reward, found, total,
        complete: sig?.complete ?? false,
        originFieldKey: set.originFieldKey,
      };
    }
    const found = set.members.filter((m) => have.has(`${m.kind}:${m.key}`)).length;
    return {
      key: set.key, name: set.name, desc: set.desc, seal: set.seal,
      reward: set.reward, found, total: set.members.length,
      complete: found >= set.members.length,
    };
  });
}

export function collectorTitle(seals: number): string {
  if (seals >= 36) return "传奇收藏家";
  if (seals >= 24) return "玉界收藏家";
  if (seals >= 16) return "鉴藏行家";
  if (seals >= 10) return "名坑常客";
  if (seals >= 6) return "玉石藏家";
  if (seals >= 3) return "收藏新秀";
  if (seals >= 1) return "小有收藏";
  return "初入玉市";
}

export const COLLECTION_TOTALS: Record<CollectionKind, number> = {
  color: COLORS.length,
  texture: TEXTURES.length,
  flaw: FLAWS.length,
  jade: JADE_KINDS.length,
  skin: SKIN_ENTRIES.length,
  origin: FIELDS.length,
  wonder: WONDERS.length,
  shape: SHAPES.length,
};

export const COLLECTION_TOTAL = Object.values(COLLECTION_TOTALS).reduce(
  (a, b) => a + b,
  0,
);

/** Quality score for "best specimen" ranking: colour × texture × flaw,
 *  with a mild size term so a big fine stone beats a tiny equal one. */
export function specimenScore(input: {
  colorKey?: string;
  textureKey?: string;
  flawKey?: string;
  grams: number;
  craft?: number | null;
  value?: number;
}): number {
  const color = input.colorKey ? colorByKey(input.colorKey).mult : 1;
  const texture = input.textureKey ? textureByKey(input.textureKey).mult : 1;
  const flaw = input.flawKey ? flawByKey(input.flawKey).mult : 1;
  const craft = input.craft ?? 1;
  return (
    Math.pow(color, 0.7) *
    texture *
    flaw *
    craft *
    (0.75 + Math.min(0.6, Math.log10(Math.max(10, input.grams)) / 6))
  );
}

export function shapeName(key: string): string {
  return shapeByKey(key)?.name ?? key;
}

export function originField(key: string): StoneField | undefined {
  return fieldByKey(key);
}
