// Shared game catalog: jade colors, textures （种水）, stone fields （场口）,
// flaws and carving shapes. Pure data — imported by both server actions
// (authoritative rolls/values) and the client (rendering).

/** How the colour is distributed inside the stone. Every pattern renders
 *  differently: a 白底青 is white flesh with hard green patches, a 乌鸡 is
 *  ink blotches, a 春带彩 has two colour zones meeting, and so on. */
export type JadePattern =
  | "full" // colour fills the flesh, pooling unevenly
  | "white-base" // pale flesh, colour drifts through it
  | "drift" // ribbons of colour wandering in a pale ground
  | "patch" // hard-edged colour patches on white flesh （白底青）
  | "mottled" // dark, blotchy, uneven colour （花青/干青）
  | "ink" // black-and-white ink-wash blotches （乌鸡）
  | "dark" // near-black that glows green where light passes （墨翠）
  | "multi" // two or three colour zones in one stone （春带彩/三彩/黄加绿）
  | "gilded" // pale flesh sprinkled with gold flecks （洒金）
  | "banded" // parallel colour bands （青玉/猫眼的条带）
  | "speckled" // dense small mineral dots （碧玉黑点/芝麻点）
  | "gradient" // colour deepening across the stone （糖玉/翠青）
  | "veined"; // fine web of veins （萝卜纹/水墨纹）

/** Colour family, for the album's grouping. */
export type ColorFamily =
  | "翠绿系"
  | "晴水蓝系"
  | "紫罗兰系"
  | "红黄系"
  | "白黑系"
  | "多彩系";

export const COLOR_FAMILIES: ColorFamily[] = [
  "翠绿系",
  "晴水蓝系",
  "紫罗兰系",
  "红黄系",
  "白黑系",
  "多彩系",
];

export interface JadeColor {
  key: string;
  name: string;
  family: ColorFamily;
  /** gradient stops, light -> deep */
  stops: [string, string, string];
  /** secondary colours that appear as patches/bands inside the stone */
  accents: string[];
  pattern: JadePattern;
  weight: number;
  mult: number;
  rarity: "普通" | "少见" | "稀有" | "珍品" | "传说";
  desc: string;
}

export const COLORS: JadeColor[] = [
  { key: "dou-green", name: "豆绿", family: "翠绿系", stops: ["#c3ddb0", "#84b06a", "#4e7a3a"], accents: ["#5d8a44", "#a9c98d"], pattern: "full", weight: 22.08, mult: 0.7, rarity: "普通", desc: "最常见的翡翠绿，清新耐看。" },
  { key: "apple-green", name: "苹果绿", family: "翠绿系", stops: ["#d7efc2", "#93cf57", "#4c9a2a"], accents: ["#6cb83e", "#b9e29a"], pattern: "full", weight: 17.66, mult: 1.1, rarity: "普通", desc: "像青苹果一样鲜亮的绿。" },
  { key: "you-qing", name: "油青", family: "翠绿系", stops: ["#a8bfa9", "#62806c", "#33503f"], accents: ["#47624f", "#87a48c"], pattern: "full", weight: 16.19, mult: 0.6, rarity: "普通", desc: "沉稳的灰绿色，老气横秋。" },
  { key: "white-ice", name: "白冰", family: "白黑系", stops: ["#ffffff", "#e9f3ef", "#b7d0c6"], accents: ["#d9ebe2", "#a9c8ba"], pattern: "white-base", weight: 14.72, mult: 0.9, rarity: "普通", desc: "如冰似雪，干净清透。" },
  { key: "bai-di-qing", name: "白底青", family: "翠绿系", stops: ["#f4f7ec", "#e3ecd4", "#c4d4ab"], accents: ["#1e9e4a", "#57b06a", "#0f7a38"], pattern: "patch", weight: 7.81, mult: 1.5, rarity: "少见", desc: "白底上蹦出几块鲜绿，对比最抢眼。" },
  { key: "hua-qing", name: "花青", family: "翠绿系", stops: ["#9db894", "#5c7a54", "#2e4a2c"], accents: ["#1f3d22", "#7d9c6e", "#47663c"], pattern: "mottled", weight: 8.83, mult: 0.8, rarity: "普通", desc: "深绿浅绿花成一片，老矿的味道。" },
  { key: "gan-qing", name: "干青", family: "翠绿系", stops: ["#8fae7d", "#4e7d3c", "#274d1e"], accents: ["#1d3d16", "#6b9a52"], pattern: "mottled", weight: 4.46, mult: 0.75, rarity: "少见", desc: "绿得浓却干，颗粒粗，像苔藓。" },
  { key: "qing-shui", name: "晴水", family: "晴水蓝系", stops: ["#dcf4e6", "#97d7b8", "#4da67e"], accents: ["#6fc298", "#c2ecd6"], pattern: "white-base", weight: 10.04, mult: 1.4, rarity: "少见", desc: "雨过天晴的湖水色。" },
  { key: "yang-green", name: "阳绿", family: "翠绿系", stops: ["#dcf7a8", "#4cc96a", "#15803d"], accents: ["#22a34a", "#8fe388"], pattern: "full", weight: 9.48, mult: 2.2, rarity: "少见", desc: "明艳动人的正绿色。" },
  { key: "cong-xin", name: "葱心绿", family: "翠绿系", stops: ["#d3f2c0", "#66c24e", "#2c7a26"], accents: ["#3f9e33", "#a4e08a"], pattern: "full", weight: 6.69, mult: 1.9, rarity: "少见", desc: "像小葱芯一样嫩生生的绿。" },
  { key: "lan-shui", name: "蓝水", family: "晴水蓝系", stops: ["#cdeaf6", "#6fb4d8", "#2c6e9b"], accents: ["#478fb8", "#a5d6ee"], pattern: "white-base", weight: 7.25, mult: 1.8, rarity: "少见", desc: "深海一样的蓝绿色。" },
  { key: "piao-hua", name: "飘花", family: "翠绿系", stops: ["#f2f8f0", "#b9dec2", "#5d9470"], accents: ["#1f9d55", "#3fae6d", "#14703c"], pattern: "drift", weight: 7.25, mult: 1.9, rarity: "少见", desc: "白底上飘着灵动的绿花。" },
  { key: "piao-lan-hua", name: "飘蓝花", family: "晴水蓝系", stops: ["#eef4f2", "#c2dcd6", "#6f9a94"], accents: ["#2b6ea6", "#4a93c4", "#1d527e"], pattern: "drift", weight: 5.58, mult: 2.1, rarity: "少见", desc: "冰底上飘着蓝花，像水墨山水。" },
  { key: "yellow", name: "黄翡", family: "红黄系", stops: ["#fde9a8", "#f2b63c", "#b45309"], accents: ["#d98a16", "#fbd06a"], pattern: "full", weight: 5.01, mult: 2.0, rarity: "少见", desc: "蜜糖般的金黄色，招财。" },
  { key: "mi-tang", name: "蜜糖黄", family: "红黄系", stops: ["#fdf0c4", "#f6c453", "#c47b12"], accents: ["#e09a24", "#ffe08a"], pattern: "white-base", weight: 2.43, mult: 2.6, rarity: "稀有", desc: "像一勺蜜糖化在冰里，甜润透亮。" },
  { key: "wu-ji", name: "乌鸡", family: "白黑系", stops: ["#e8e6e2", "#a8a49e", "#4a4642"], accents: ["#1c1a18", "#3a3733", "#6e6a64"], pattern: "ink", weight: 5.01, mult: 1.2, rarity: "少见", desc: "黑白水墨画一样的意境。" },
  { key: "tie-long-sheng", name: "铁龙生", family: "翠绿系", stops: ["#7fae6d", "#2e7d32", "#123f18"], accents: ["#0d2f12", "#4c9a4a", "#1e5c24"], pattern: "mottled", weight: 1.8, mult: 1.6, rarity: "稀有", desc: "满绿却带黑点，老行家又爱又恨。" },
  { key: "jin-si", name: "金丝绿", family: "翠绿系", stops: ["#dff3c8", "#7cc46a", "#2f7d3a"], accents: ["#1e9e4a", "#a8dd8a", "#57b06a"], pattern: "drift", weight: 1.95, mult: 3.4, rarity: "稀有", desc: "绿丝一缕缕顺着走，像金线织的。" },
  { key: "violet", name: "紫罗兰", family: "紫罗兰系", stops: ["#eedcff", "#b98fe8", "#7c3aed"], accents: ["#9a63d8", "#d3b3f5"], pattern: "full", weight: 2.78, mult: 3.0, rarity: "稀有", desc: "红翡绿翠紫为贵，浪漫的茄紫。" },
  { key: "lan-zi", name: "蓝紫", family: "紫罗兰系", stops: ["#dde4fb", "#93a5e8", "#4a5fc0"], accents: ["#6d80d8", "#bcc8f5"], pattern: "white-base", weight: 1.8, mult: 3.3, rarity: "稀有", desc: "紫里透蓝，清冷又神秘。" },
  { key: "red", name: "红翡", family: "红黄系", stops: ["#fed3c8", "#f07a5c", "#b91c1c"], accents: ["#d94f30", "#fba88e"], pattern: "full", weight: 2.22, mult: 3.2, rarity: "稀有", desc: "热烈喜庆的红色翡翠。" },
  { key: "mo-cui", name: "墨翠", family: "白黑系", stops: ["#3d4a42", "#173d28", "#04150c"], accents: ["#0e6e3e", "#1a8a4e"], pattern: "dark", weight: 1.95, mult: 3.6, rarity: "稀有", desc: "看似墨黑，透光却是深绿。" },
  { key: "pink-violet", name: "粉紫", family: "紫罗兰系", stops: ["#fce7f3", "#f2b3e8", "#c026d3"], accents: ["#dd7fd8", "#fbd3f5"], pattern: "white-base", weight: 1.52, mult: 3.8, rarity: "稀有", desc: "少女心的樱花粉紫。" },
  { key: "huang-jia-lv", name: "黄加绿", family: "多彩系", stops: ["#fde9a8", "#b8cf6a", "#2e7d32"], accents: ["#f2b63c", "#1e9e4a", "#d98a16"], pattern: "multi", weight: 1.48, mult: 4.6, rarity: "珍品", desc: "黄与绿同在一块玉上，皇家配色。" },
  { key: "chun-dai-cai", name: "春带彩", family: "多彩系", stops: ["#d9c8fb", "#a8e6b8", "#16a34a"], accents: ["#9a63d8", "#1e9e4a", "#c4a8f5"], pattern: "multi", weight: 1.48, mult: 5.5, rarity: "珍品", desc: "紫与绿同在一块玉上，春意盎然。" },
  { key: "san-cai", name: "福禄寿三彩", family: "多彩系", stops: ["#fca5a5", "#fde68a", "#4ade80"], accents: ["#e05252", "#f2b63c", "#1e9e4a"], pattern: "multi", weight: 1.01, mult: 7.0, rarity: "珍品", desc: "红黄绿三色齐聚，福禄寿全。" },
  { key: "gui-hua", name: "桂花糕", family: "红黄系", stops: ["#fef3c7", "#fcd34d", "#d97706"], accents: ["#f2a93c", "#ffe9a8", "#e08a1e"], pattern: "mottled", weight: 1.17, mult: 4.2, rarity: "珍品", desc: "糯糯的桂花糕质感，甜到心里。" },
  { key: "la-green", name: "辣绿", family: "翠绿系", stops: ["#a8f0b8", "#12b76a", "#046c3c"], accents: ["#0a9e54", "#5eead4"], pattern: "full", weight: 0.86, mult: 8.5, rarity: "珍品", desc: "绿得刺眼、绿得霸道，行家叫它辣。" },
  { key: "imperial", name: "帝王绿", family: "翠绿系", stops: ["#5eead4", "#059669", "#043f2c"], accents: ["#0a8a5c", "#34d399"], pattern: "full", weight: 0.59, mult: 12, rarity: "传说", desc: "翡翠之王，绿得深邃又鲜活。" },
  /* ---- 翠绿系：从灰绿、豆青一路绿到祖母绿 ---- */
  { key: "hui-lv", name: "灰绿", family: "翠绿系", stops: ["#c2c8b4", "#8b957c", "#55614a"], accents: ["#6d7a5e", "#a8b198"], pattern: "mottled", weight: 11.78, mult: 0.45, rarity: "普通", desc: "灰蒙蒙的绿，不起眼但耐看。" },
  { key: "dou-qing", name: "豆青", family: "翠绿系", stops: ["#d8ecd8", "#a3cba8", "#5f9270"], accents: ["#7fb08c", "#c2e0c6"], pattern: "white-base", weight: 13.25, mult: 0.75, rarity: "普通", desc: "淡青带绿，像刚剥开的青豆。" },
  { key: "gua-pi", name: "瓜皮绿", family: "翠绿系", stops: ["#b5c49a", "#74875a", "#3f5230"], accents: ["#54683e", "#93a878"], pattern: "mottled", weight: 10.3, mult: 0.85, rarity: "普通", desc: "像西瓜皮一样青中带灰，老料常见。" },
  { key: "bo-cai", name: "菠菜绿", family: "翠绿系", stops: ["#9dbb8a", "#4e7d46", "#24401e"], accents: ["#33592c", "#749a66"], pattern: "full", weight: 8.83, mult: 1.0, rarity: "普通", desc: "深沉的菠菜叶色，绿得扎实。" },
  { key: "mo-lv", name: "墨绿", family: "翠绿系", stops: ["#6d8a72", "#2e5238", "#0f2c1a"], accents: ["#1c3d26", "#4a6e52"], pattern: "full", weight: 3.9, mult: 1.5, rarity: "少见", desc: "绿到发墨，沉稳大气。" },
  { key: "yang-miao", name: "秧苗绿", family: "翠绿系", stops: ["#e2f5b8", "#8fd14f", "#3d8a1e"], accents: ["#5cae32", "#c4ec96"], pattern: "full", weight: 5.58, mult: 1.7, rarity: "少见", desc: "像春天田里的秧苗，嫩得发亮。" },
  { key: "huang-yang", name: "黄阳绿", family: "翠绿系", stops: ["#eef7a8", "#7ecb3e", "#2e7d1e"], accents: ["#4ca82c", "#c8ec84"], pattern: "full", weight: 2.43, mult: 2.8, rarity: "稀有", desc: "阳绿里透着黄调，鲜活又贵气。" },
  { key: "man-lv", name: "满绿", family: "翠绿系", stops: ["#b8e8c0", "#2fae5c", "#0a6e38"], accents: ["#128a46", "#6fd494"], pattern: "full", weight: 1.67, mult: 3.6, rarity: "稀有", desc: "整块料子绿得满满当当，不留白。" },
  { key: "cui-lv", name: "翠绿", family: "翠绿系", stops: ["#a8f0c8", "#10b068", "#045c34"], accents: ["#078a4c", "#5ed8a0"], pattern: "full", weight: 1.25, mult: 4.4, rarity: "稀有", desc: "翠得透亮，像一汪碧水凝住了。" },
  { key: "yan-lv", name: "艳绿", family: "翠绿系", stops: ["#c0f8b0", "#22c55e", "#04703a"], accents: ["#0a9e4c", "#7ee8a0"], pattern: "full", weight: 0.94, mult: 5.2, rarity: "珍品", desc: "艳得夺目，隔着柜台都能看见它。" },
  { key: "bao-shi-lv", name: "宝石绿", family: "翠绿系", stops: ["#8ef0d0", "#08a86c", "#03402a"], accents: ["#057a4e", "#4ad8a8"], pattern: "full", weight: 0.7, mult: 6.5, rarity: "珍品", desc: "像宝石一样浓艳深邃的绿。" },
  { key: "zu-mu", name: "祖母绿", family: "翠绿系", stops: ["#6ee8c0", "#049e62", "#023824"], accents: ["#067a4c", "#38cc96"], pattern: "full", weight: 0.36, mult: 10, rarity: "传说", desc: "绿中之王的近亲，只比帝王绿差一线。" },
  /* ---- 晴水蓝系：湖水、天空、深海 ---- */
  { key: "lan-lv", name: "蓝绿", family: "晴水蓝系", stops: ["#c8ece0", "#5cb8a0", "#1e6e5c"], accents: ["#348a74", "#96d8c4"], pattern: "full", weight: 5.58, mult: 1.3, rarity: "少见", desc: "蓝和绿各占一半，清清爽爽。" },
  { key: "hu-shui", name: "湖水绿", family: "晴水蓝系", stops: ["#d4f2e4", "#7cccb0", "#2e8a6c"], accents: ["#4aa888", "#aee4cc"], pattern: "white-base", weight: 5.58, mult: 1.6, rarity: "少见", desc: "像山间湖水，绿里透着蓝。" },
  { key: "bing-lan", name: "冰蓝", family: "晴水蓝系", stops: ["#e4f2fb", "#a8d4ee", "#4a8ab8"], accents: ["#74b2da", "#cce6f7"], pattern: "white-base", weight: 3.9, mult: 2.0, rarity: "少见", desc: "冰冰凉凉的淡蓝，夏天看着就降温。" },
  { key: "tian-kong-lan", name: "天空蓝", family: "晴水蓝系", stops: ["#d8ecfb", "#7ab8e8", "#2a6cb0"], accents: ["#4a94d4", "#aed4f5"], pattern: "white-base", weight: 2.08, mult: 2.4, rarity: "稀有", desc: "把一小片晴空封进了玉里。" },
  { key: "shui-cao", name: "水草花", family: "晴水蓝系", stops: ["#eef6ee", "#bcdcc4", "#4a7a5c"], accents: ["#14532d", "#1e6e46", "#0c3d24"], pattern: "drift", weight: 1.52, mult: 2.7, rarity: "稀有", desc: "深绿的水草在冰底里摇曳，像水下森林。" },
  { key: "shen-hai-lan", name: "深海蓝", family: "晴水蓝系", stops: ["#b8dcf2", "#3a8ac4", "#123f6e"], accents: ["#1e64a0", "#6cb0dc"], pattern: "white-base", weight: 1.25, mult: 3.0, rarity: "稀有", desc: "深海一样的蓝，越看越沉进去。" },
  /* ---- 紫罗兰系：淡紫到皇家紫 ---- */
  { key: "dan-zi", name: "淡紫", family: "紫罗兰系", stops: ["#f2e8fb", "#d4bce8", "#8a62b8"], accents: ["#b294d4", "#e6d6f5"], pattern: "white-base", weight: 4.46, mult: 1.5, rarity: "少见", desc: "淡淡的薰衣草紫，温柔得很。" },
  { key: "fen-chun", name: "粉春", family: "紫罗兰系", stops: ["#fbe8f2", "#eab8dc", "#a85c9c"], accents: ["#d48ac2", "#f7d2ea"], pattern: "white-base", weight: 2.45, mult: 2.1, rarity: "少见", desc: "行话里紫叫「春」，粉春就是粉粉的春色。" },
  { key: "qie-zi", name: "茄紫", family: "紫罗兰系", stops: ["#d8bce8", "#8a4cb8", "#3d1470"], accents: ["#662c96", "#b07fd4"], pattern: "full", weight: 1.8, mult: 2.6, rarity: "稀有", desc: "像熟透的茄子皮，紫得浓郁。" },
  { key: "hong-zi", name: "红紫", family: "紫罗兰系", stops: ["#f5d0e8", "#c45cb0", "#6e1470"], accents: ["#a03490", "#e096d0"], pattern: "full", weight: 1.25, mult: 3.4, rarity: "稀有", desc: "紫里透红，华贵又热烈。" },
  { key: "mei-gui-zi", name: "玫瑰紫", family: "紫罗兰系", stops: ["#fad8ec", "#e06cc0", "#8a1470"], accents: ["#c03c9c", "#f2a8da"], pattern: "white-base", weight: 0.78, mult: 4.8, rarity: "珍品", desc: "玫瑰花瓣一样的紫粉，浪漫到极点。" },
  { key: "huang-jia-zi", name: "皇家紫", family: "紫罗兰系", stops: ["#e0c8fb", "#9a4ce8", "#3d0a8a"], accents: ["#7020c4", "#c08af5"], pattern: "full", weight: 0.31, mult: 9.0, rarity: "传说", desc: "紫中之王，浓艳得像皇室的袍子。" },
  /* ---- 红黄系：柠檬、橘子、鸡油、鸡冠 ---- */
  { key: "li-zi-huang", name: "栗子黄", family: "红黄系", stops: ["#f2dcb0", "#c8984c", "#7a4a14"], accents: ["#a8742c", "#e8c888"], pattern: "mottled", weight: 3.35, mult: 1.4, rarity: "少见", desc: "像炒熟的栗子，暖暖的黄褐色。" },
  { key: "ju-huang", name: "橘黄", family: "红黄系", stops: ["#fde4b8", "#f59e3c", "#b85c08"], accents: ["#e07c14", "#fcc474"], pattern: "full", weight: 3.12, mult: 1.7, rarity: "少见", desc: "橘子熟透的颜色，元气满满。" },
  { key: "ning-meng-huang", name: "柠檬黄", family: "红黄系", stops: ["#fdf6c0", "#f2d83c", "#b89608"], accents: ["#e0bc14", "#fbea7c"], pattern: "white-base", weight: 2.9, mult: 1.9, rarity: "少见", desc: "清清爽爽的柠檬色，酸甜可口。" },
  { key: "zao-hong", name: "枣红", family: "红黄系", stops: ["#f2c4b0", "#c44a30", "#5c1408"], accents: ["#9c2e18", "#e08868"], pattern: "full", weight: 1.39, mult: 2.2, rarity: "稀有", desc: "像大红枣一样深沉的红。" },
  { key: "sa-jin", name: "洒金", family: "红黄系", stops: ["#fdf2d4", "#f0dca4", "#c4a24c"], accents: ["#d9a41c", "#b8860b", "#f2c94c"], pattern: "gilded", weight: 0.97, mult: 3.8, rarity: "稀有", desc: "金粉洒在玉肉里，一闪一闪像撒了金箔。" },
  { key: "tao-hong", name: "桃红", family: "红黄系", stops: ["#fde0e4", "#f28aa0", "#b83a5c"], accents: ["#e05c7c", "#fab8c4"], pattern: "white-base", weight: 0.83, mult: 4.0, rarity: "稀有", desc: "桃花一样的粉红，翡翠里极少见。" },
  { key: "ji-you-huang", name: "鸡油黄", family: "红黄系", stops: ["#fdeeb0", "#f5b81c", "#9c6404"], accents: ["#e09a08", "#fcd45c"], pattern: "full", weight: 0.86, mult: 5.5, rarity: "珍品", desc: "黄翡的顶级色，像凝固的鸡油一样润亮。" },
  { key: "ji-guan-hong", name: "鸡冠红", family: "红黄系", stops: ["#fec8b8", "#f04a28", "#8a1004"], accents: ["#d42c10", "#fb8a68"], pattern: "full", weight: 0.7, mult: 6.0, rarity: "珍品", desc: "红翡的顶级色，红得像鸡冠一样艳。" },
  /* ---- 白黑系：奶白、烟灰、无色、黑冰 ---- */
  { key: "nai-bai", name: "奶白", family: "白黑系", stops: ["#ffffff", "#f7f0e2", "#d8cbb2"], accents: ["#ece0ca", "#c9b995"], pattern: "white-base", weight: 10.3, mult: 0.55, rarity: "普通", desc: "像牛奶一样温润的白。" },
  { key: "yan-hui", name: "烟灰", family: "白黑系", stops: ["#e8e8e6", "#aeb2ae", "#5c625e"], accents: ["#848a84", "#c9ccc6"], pattern: "mottled", weight: 6.62, mult: 0.8, rarity: "普通", desc: "烟雾一样的灰，低调有意境。" },
  { key: "wu-se", name: "无色", family: "白黑系", stops: ["#ffffff", "#f2f7f5", "#c4d8d0"], accents: ["#e2efea", "#a9c8bc"], pattern: "white-base", weight: 1.74, mult: 1.8, rarity: "稀有", desc: "一点颜色都没有，纯靠种水取胜，越透越贵。" },
  { key: "hei-bing", name: "黑冰", family: "白黑系", stops: ["#4a5450", "#1c2c26", "#050d0a"], accents: ["#0e4a34", "#166e4c"], pattern: "dark", weight: 1.11, mult: 2.9, rarity: "稀有", desc: "黑得透亮，像一块黑色的冰。" },
  /* ---- 多彩系：一块玉上好几种颜色 ---- */
  { key: "jin-bao-yin", name: "金包银", family: "多彩系", stops: ["#fde9a8", "#e8d9a8", "#b8c4ac"], accents: ["#f2b63c", "#f4f7ec", "#d98a16"], pattern: "multi", weight: 1.11, mult: 3.2, rarity: "稀有", desc: "黄雾包着白肉，像金子裹着银子。" },
  { key: "hong-jia-lv", name: "红加绿", family: "多彩系", stops: ["#fca5a5", "#a8d8a8", "#15803d"], accents: ["#e05252", "#1e9e4a", "#fba88e"], pattern: "multi", weight: 0.94, mult: 5.0, rarity: "珍品", desc: "红与绿撞在一起，喜庆得不得了。" },
  { key: "si-cai", name: "福禄寿喜四彩", family: "多彩系", stops: ["#fca5a5", "#c4a8f5", "#4ade80"], accents: ["#e05252", "#9a63d8", "#f2b63c", "#1e9e4a"], pattern: "multi", weight: 0.36, mult: 10.5, rarity: "传说", desc: "红紫黄绿四色齐聚，福禄寿喜全占了。" },

  /* ---- 补全：软玉名色与翡翠细分色（青玉、碧玉、羊脂、糖玉、藕粉…） ---- */
  { key: "qing-yu", name: "青玉", family: "翠绿系", stops: ["#b9c8b4", "#6d8a6e", "#33473a"], accents: ["#47624e", "#93ac8e"], pattern: "banded", weight: 8.5, mult: 0.9, rarity: "普通", desc: "和田青玉的青灰绿，条带分明，沉稳耐看。" },
  { key: "bi-yu", name: "碧玉", family: "翠绿系", stops: ["#a9c49a", "#4e7d46", "#1e3d24"], accents: ["#14261a", "#2e5c34", "#749a66"], pattern: "speckled", weight: 7.5, mult: 1.15, rarity: "少见", desc: "菠菜绿里带黑点，碧玉的标志，越扎实越好。" },
  { key: "dan-lv", name: "淡绿", family: "翠绿系", stops: ["#eef7e2", "#b9dcb0", "#6da86a"], accents: ["#8fc48a", "#d8efc8"], pattern: "white-base", weight: 9.5, mult: 0.8, rarity: "普通", desc: "淡淡的一层绿，清清爽爽不抢眼。" },
  { key: "qing-lv", name: "青绿", family: "翠绿系", stops: ["#cdeede", "#4fae8e", "#166e56"], accents: ["#2e8a6c", "#8fd4ba"], pattern: "full", weight: 5.2, mult: 1.25, rarity: "少见", desc: "青中带绿、绿中透青，像雨后的山色。" },
  { key: "si-gua-lv", name: "丝瓜绿", family: "翠绿系", stops: ["#c4d4a4", "#7d9a58", "#42582c"], accents: ["#54683e", "#a3ba7d"], pattern: "mottled", weight: 5.0, mult: 0.95, rarity: "少见", desc: "像丝瓜皮的青绿，老行家一眼能认出来。" },
  { key: "zheng-lv", name: "正绿", family: "翠绿系", stops: ["#c8f2c0", "#2eb85c", "#076e38"], accents: ["#0f9e4c", "#74e096"], pattern: "full", weight: 1.7, mult: 3.2, rarity: "稀有", desc: "不偏黄不偏蓝的正绿色，行家心里的标准绿。" },
  { key: "cui-qing", name: "翠青", family: "翠绿系", stops: ["#f4f7ec", "#cfe3c2", "#3d9e5c"], accents: ["#1e9e4a", "#57b06a", "#e9f2dc"], pattern: "gradient", weight: 2.2, mult: 3.0, rarity: "稀有", desc: "青海料的翠青，白肉一头渐渐绿起来，像春山初醒。" },
  { key: "mao-yan", name: "猫眼绿", family: "翠绿系", stops: ["#9db894", "#3d6e46", "#12291a"], accents: ["#d8e8b8", "#1e4a2c", "#6d9a72"], pattern: "banded", weight: 0.7, mult: 6.0, rarity: "珍品", desc: "深绿里有一条亮带，转动时像猫眼一样活。" },
  { key: "qing-hua", name: "青花", family: "晴水蓝系", stops: ["#f2f6f4", "#c9dcd8", "#5c7a8a"], accents: ["#1e4a7a", "#2b6ea6", "#12365c"], pattern: "drift", weight: 2.4, mult: 2.8, rarity: "稀有", desc: "白底蓝花，像青花瓷一样雅致。" },
  { key: "you-lan", name: "油蓝", family: "晴水蓝系", stops: ["#a8c8c4", "#3d7a7e", "#14383e"], accents: ["#24565c", "#6da3a0"], pattern: "full", weight: 3.0, mult: 1.7, rarity: "少见", desc: "蓝得发油、沉得下去，危料里常见的好色。" },
  { key: "cui-lan", name: "翠蓝", family: "晴水蓝系", stops: ["#c8ecf2", "#2ea3b8", "#0a5c74"], accents: ["#12849c", "#74d0de"], pattern: "full", weight: 1.4, mult: 3.6, rarity: "稀有", desc: "翠与蓝撞在一起，像热带海水的颜色。" },
  { key: "piao-zi-hua", name: "飘紫花", family: "紫罗兰系", stops: ["#f6f0fa", "#dcc8ec", "#8a62b8"], accents: ["#7c3aed", "#9a63d8", "#5c289c"], pattern: "drift", weight: 1.8, mult: 3.1, rarity: "稀有", desc: "白冰底上飘着紫花，灵动又浪漫。" },
  { key: "yan-zi", name: "烟紫", family: "紫罗兰系", stops: ["#e6e2ec", "#b3a8c4", "#5f5478"], accents: ["#857aa0", "#cdc4dc"], pattern: "white-base", weight: 3.2, mult: 2.0, rarity: "少见", desc: "青海烟紫，紫里带烟灰，清冷高级。" },
  { key: "pu-tao-zi", name: "葡萄紫", family: "紫罗兰系", stops: ["#d8bce8", "#7a34b8", "#320a5c"], accents: ["#5c1e96", "#a86cd4"], pattern: "full", weight: 1.1, mult: 4.0, rarity: "稀有", desc: "像熟透葡萄的深紫，浓得化不开。" },
  { key: "tang-yu", name: "糖玉", family: "红黄系", stops: ["#f7f0e2", "#d9a86a", "#7a4416"], accents: ["#b87c3a", "#f0dcbc"], pattern: "gradient", weight: 3.4, mult: 2.1, rarity: "少见", desc: "白肉一头裹着红糖色，和田糖玉的招牌。" },
  { key: "ou-fen", name: "藕粉", family: "红黄系", stops: ["#fdf2ec", "#f2cdb8", "#c48a6e"], accents: ["#e0aa8e", "#fbe2d4"], pattern: "white-base", weight: 2.6, mult: 2.5, rarity: "稀有", desc: "青海藕粉，粉得像藕断丝连，温柔极了。" },
  { key: "huang-yu", name: "黄玉", family: "红黄系", stops: ["#fbeec4", "#e8bc5c", "#9c6c14"], accents: ["#c4922c", "#f7dc96"], pattern: "full", weight: 2.8, mult: 2.3, rarity: "少见", desc: "和田黄玉的暖黄，古人说黄玉是玉中贵族。" },
  { key: "he-huang", name: "褐黄", family: "红黄系", stops: ["#e8d4ae", "#b88a4c", "#5f3d14"], accents: ["#8a622c", "#d4b47d"], pattern: "mottled", weight: 4.2, mult: 1.1, rarity: "少见", desc: "黄里带褐，像老茶汤的颜色，耐看。" },
  { key: "luo-bo-wen", name: "萝卜纹", family: "红黄系", stops: ["#fdf6dc", "#f0dc9e", "#c4a24c"], accents: ["#e0c476", "#fff2c4", "#b8860b"], pattern: "veined", weight: 2.0, mult: 2.2, rarity: "少见", desc: "金丝玉的萝卜纹，细网一样的纹路，越看越有意思。" },
  { key: "ge-bi-jin", name: "戈壁金", family: "红黄系", stops: ["#fdf2d4", "#f2d488", "#b8860b"], accents: ["#d9a41c", "#f7dc7c", "#9c6c04"], pattern: "gilded", weight: 1.2, mult: 3.4, rarity: "稀有", desc: "戈壁滩上晒出来的金黄，起宝石光。" },
  { key: "zhu-hong", name: "朱红", family: "红黄系", stops: ["#fbd0bc", "#e83c1c", "#7a0e04"], accents: ["#c42c10", "#fb9a74"], pattern: "full", weight: 0.8, mult: 5.0, rarity: "珍品", desc: "朱砂一样的正红，红翡里的极品色。" },
  { key: "yang-zhi", name: "羊脂白", family: "白黑系", stops: ["#ffffff", "#faf3e4", "#e3d3b4"], accents: ["#f2e6cc", "#d8c49c"], pattern: "white-base", weight: 1.5, mult: 4.6, rarity: "珍品", desc: "白如凝脂、温润油亮，和田玉的天花板。" },
  { key: "qing-bai", name: "青白", family: "白黑系", stops: ["#fbfdf6", "#e2ecd8", "#a9bfa0"], accents: ["#c4d8b8", "#8aa87d"], pattern: "white-base", weight: 8.5, mult: 0.85, rarity: "普通", desc: "白里透青，和田青白玉最常见的样子。" },
  { key: "ci-bai", name: "瓷白", family: "白黑系", stops: ["#ffffff", "#eef1ee", "#c2ccc6"], accents: ["#dde6e0", "#a9bab2"], pattern: "white-base", weight: 6.5, mult: 0.7, rarity: "普通", desc: "像白瓷一样干净，俄料白玉的招牌。" },
  { key: "hui-bai", name: "灰白", family: "白黑系", stops: ["#ececea", "#c2c6c0", "#7d857d"], accents: ["#9aa39a", "#d8dcd6"], pattern: "mottled", weight: 7.5, mult: 0.5, rarity: "普通", desc: "灰蒙蒙的白，不起眼，雕大件倒合适。" },
  { key: "zhi-ma", name: "芝麻点", family: "白黑系", stops: ["#f4f2ec", "#d8d4c8", "#8a8578"], accents: ["#1c1a18", "#3a3733", "#5c584e"], pattern: "speckled", weight: 3.0, mult: 1.3, rarity: "少见", desc: "白底上撒满黑芝麻点，俏皮得很。" },
  { key: "yin-hui", name: "银灰", family: "白黑系", stops: ["#f2f4f6", "#c2ccd4", "#6e7d8a"], accents: ["#93a5b3", "#dde6ec"], pattern: "white-base", weight: 2.2, mult: 1.9, rarity: "少见", desc: "银子一样的冷灰，低调又高级。" },
  { key: "shui-mo", name: "水墨", family: "白黑系", stops: ["#eef0ea", "#aeb6ac", "#3d4742"], accents: ["#14201a", "#2e3d36", "#6e7d72"], pattern: "veined", weight: 2.4, mult: 2.6, rarity: "稀有", desc: "墨色在玉里晕开，像一幅水墨山水。" },
  { key: "mo-yu", name: "墨玉", family: "白黑系", stops: ["#4a4f4a", "#22281f", "#070a06"], accents: ["#0f2c1a", "#2e4a34"], pattern: "dark", weight: 2.0, mult: 2.4, rarity: "稀有", desc: "黑得发亮的墨玉，透光带一点青。" },
  { key: "du-shan-wu-cai", name: "独山五彩", family: "多彩系", stops: ["#c8e6c8", "#7db894", "#2e6e46"], accents: ["#1e9e4a", "#9a63d8", "#f2b63c", "#e05252", "#f4f7ec"], pattern: "multi", weight: 0.5, mult: 8.5, rarity: "珍品", desc: "独山玉一块料上五种颜色，俏色雕刻的宝贝。" },
  { key: "wu-cai", name: "福禄寿喜财五彩", family: "多彩系", stops: ["#fca5a5", "#c4a8f5", "#4ade80"], accents: ["#e05252", "#9a63d8", "#f2b63c", "#1e9e4a", "#f4f7ec"], pattern: "multi", weight: 0.22, mult: 13, rarity: "传说", desc: "红紫黄绿白五色齐聚，福禄寿喜财全占，百年难遇。" },
];

/** 种水 family, low to high — the album shows the whole ladder. */
export type TextureGroup = "干豆系" | "糯化系" | "冰种系" | "玻璃系" | "传说";

export const TEXTURE_GROUPS: TextureGroup[] = [
  "传说",
  "玻璃系",
  "冰种系",
  "糯化系",
  "干豆系",
];

export interface Texture {
  key: string;
  name: string;
  group: TextureGroup;
  weight: number;
  mult: number;
  /** 0..1 gloss/translucency for rendering （水头） */
  clarity: number;
  /** 0..1 crystal-grain coarseness for rendering: 豆种颗粒粗，玻璃种几乎看不见颗粒 */
  grain: number;
  desc: string;
}

/** The full 种水 ladder, roughest first: 干白种 at the bottom,
 *  龙石种 at the top, every rung in between. */
export const TEXTURES: Texture[] = [
  /* 干豆系：干、粗、瓷、粉——还没化开的底子 */
  { key: "gan-bai", name: "干白种", group: "干豆系", weight: 10.5, mult: 0.22, clarity: 0.04, grain: 1, desc: "又干又白，颗粒粗得像砂糖，种水垫底。" },
  { key: "hui-di", name: "灰底种", group: "干豆系", weight: 11, mult: 0.3, clarity: 0.06, grain: 0.8, desc: "底子发灰发闷，像蒙了一层灰。" },
  { key: "cu-dou", name: "粗豆种", group: "干豆系", weight: 13.5, mult: 0.35, clarity: 0.08, grain: 1, desc: "颗粒像黄豆一样大，干巴巴的。" },
  { key: "ci-di", name: "瓷底种", group: "干豆系", weight: 15, mult: 0.42, clarity: 0.1, grain: 0.55, desc: "像瓷器一样细腻却不透光，白瓷底子。" },
  { key: "dou", name: "豆种", group: "干豆系", weight: 30, mult: 0.5, clarity: 0.15, grain: 0.85, desc: "颗粒感明显，像绿豆糕。" },
  { key: "you-dou", name: "油豆种", group: "干豆系", weight: 14, mult: 0.55, clarity: 0.2, grain: 0.7, desc: "豆种里带油性，颗粒粗但不干，油青料常见。" },
  { key: "fen-di", name: "粉底种", group: "干豆系", weight: 13.5, mult: 0.58, clarity: 0.18, grain: 0.7, desc: "底子像扑了粉，雾蒙蒙的。" },
  { key: "xi-dou", name: "细豆种", group: "干豆系", weight: 21, mult: 0.68, clarity: 0.24, grain: 0.65, desc: "豆子磨细了，开始有点润。" },
  { key: "ma-ya", name: "马牙种", group: "干豆系", weight: 12, mult: 0.78, clarity: 0.22, grain: 0.38, desc: "白得像马牙，细腻不透，雕工件的好料。" },
  { key: "nuo-mi", name: "糯米种", group: "糯化系", weight: 16, mult: 0.8, clarity: 0.3, grain: 0.5, desc: "像没煮透的糯米，开始化了，还差点火候。" },
  /* 糯化系：糯米汤一步步化开，透出水头 */
  { key: "nuo", name: "糯种", group: "糯化系", weight: 22, mult: 0.9, clarity: 0.35, grain: 0.45, desc: "如糯米汤，温润细腻。" },
  { key: "fen-nuo", name: "粉糯种", group: "糯化系", weight: 12, mult: 1.05, clarity: 0.4, grain: 0.38, desc: "糯里带粉感，软软糯糯，少女感十足。" },
  { key: "xi-nuo", name: "细糯种", group: "糯化系", weight: 17, mult: 1.3, clarity: 0.45, grain: 0.32, desc: "细腻的糯化底子。" },
  { key: "you-xing", name: "油性种", group: "糯化系", weight: 7, mult: 1.45, clarity: 0.48, grain: 0.2, desc: "摸起来油润润的，软玉的油性，越盘越亮。" },
  { key: "fu-rong", name: "芙蓉种", group: "糯化系", weight: 9, mult: 1.6, clarity: 0.55, grain: 0.22, desc: "像芙蓉花瓣，淡绿清雅，底子干净。" },
  { key: "nuo-hua", name: "糯化种", group: "糯化系", weight: 12, mult: 1.75, clarity: 0.52, grain: 0.24, desc: "糯底完全化开了，胶胶润润的。" },
  { key: "nuo-ice", name: "糯冰种", group: "糯化系", weight: 14, mult: 1.9, clarity: 0.6, grain: 0.18, desc: "糯中带冰，清透了几分。" },
  { key: "bing-nuo", name: "冰糯种", group: "糯化系", weight: 10, mult: 2.05, clarity: 0.64, grain: 0.15, desc: "比糯冰再透一点，冰感占了上风。" },
  { key: "gao-nuo-hua", name: "高糯化", group: "糯化系", weight: 8, mult: 2.3, clarity: 0.68, grain: 0.14, desc: "糯化到极致，起胶感，离冰种一步之遥。" },
  { key: "qi-jiao", name: "起胶种", group: "糯化系", weight: 5, mult: 2.45, clarity: 0.7, grain: 0.11, desc: "玉肉起胶感，像凝固的胶水，莫西沙的招牌。" },
  { key: "jin-si-zhong", name: "金丝种", group: "糯化系", weight: 4.5, mult: 2.4, clarity: 0.62, grain: 0.16, desc: "色丝一缕缕顺着排，像金线织在玉里。" },
  { key: "dan-qing", name: "蛋清种", group: "糯化系", weight: 5, mult: 2.6, clarity: 0.72, grain: 0.12, desc: "像凝固的蛋清，透亮中带一点奶气。" },
  /* 冰种系：清澈起光 */
  { key: "ice", name: "冰种", group: "冰种系", weight: 6.51, mult: 3.0, clarity: 0.78, grain: 0.1, desc: "像冰块一样清澈。" },
  { key: "zheng-bing", name: "正冰种", group: "冰种系", weight: 4, mult: 3.35, clarity: 0.82, grain: 0.08, desc: "冰种里的正冰，清澈透亮，起光明显。" },
  { key: "bing-qing", name: "冰晴种", group: "冰种系", weight: 3.1, mult: 3.6, clarity: 0.84, grain: 0.07, desc: "冰底透着晴水色，清亮又水润。" },
  { key: "lao-zhong", name: "老种", group: "冰种系", weight: 2.17, mult: 3.9, clarity: 0.8, grain: 0.06, desc: "老场口的种，结构紧致，越戴越润。" },
  { key: "lao-keng", name: "老坑种", group: "冰种系", weight: 1.6, mult: 4.2, clarity: 0.86, grain: 0.045, desc: "老坑出来的种，结构紧、刚性足，越老越贵。" },
  { key: "high-ice", name: "高冰种", group: "冰种系", weight: 3.41, mult: 4.6, clarity: 0.9, grain: 0.05, desc: "冰透起光，接近玻璃。" },
  /* 玻璃系：透明起荧、起刚 */
  { key: "bing-bo", name: "冰玻种", group: "玻璃系", weight: 1.87, mult: 6.2, clarity: 0.96, grain: 0.03, desc: "冰与玻璃之间，起荧光，刚性十足。" },
  { key: "zhun-bo-li", name: "准玻璃种", group: "玻璃系", weight: 0.88, mult: 7.0, clarity: 0.98, grain: 0.02, desc: "只差一口气就到玻璃种，透得发亮。" },
  { key: "glass", name: "玻璃种", group: "玻璃系", weight: 1.32, mult: 8.0, clarity: 1, grain: 0.015, desc: "透明如玻璃，起荧光，翡翠天花板。" },
  { key: "qi-ying", name: "起荧玻璃种", group: "玻璃系", weight: 0.65, mult: 9.2, clarity: 1, grain: 0.01, desc: "玻璃种起荧光，边缘像有一圈光晕在流动。" },
  { key: "qi-gang", name: "起刚玻璃种", group: "玻璃系", weight: 0.5, mult: 10.5, clarity: 1, grain: 0.008, desc: "玻璃种里起刚性，边缘寒光凛凛。" },
  /* 传说 */
  { key: "long-shi", name: "龙石种", group: "传说", weight: 0.36, mult: 14, clarity: 1, grain: 0.01, desc: "传说中的种水，冬暖夏凉，百年难遇。" },
];

export interface Flaw {
  key: string;
  name: string;
  weight: number;
  mult: number;
  desc: string;
}

export const FLAWS: Flaw[] = [
  { key: "perfect", name: "无瑕", weight: 24, mult: 1.15, desc: "干净得挑不出毛病" },
  { key: "light-cotton", name: "少棉", weight: 28, mult: 1.0, desc: "带一点点棉，不碍事" },
  { key: "cotton", name: "棉多", weight: 16, mult: 0.8, desc: "棉絮成团，雾蒙蒙的" },
  { key: "snow-cotton", name: "雪花棉", weight: 9, mult: 1.08, desc: "棉点像雪花一样飘着，反而好看" },
  { key: "stone-line", name: "石纹", weight: 8, mult: 0.85, desc: "愈合的细纹，不是裂，但要躲着雕" },
  { key: "dark-spot", name: "癣点", weight: 7, mult: 0.72, desc: "黑黑的矿点，雕的时候要避开" },
  { key: "small-crack", name: "小裂", weight: 11, mult: 0.62, desc: "一道小裂，躲开它还能出好货" },
  { key: "big-crack", name: "大裂", weight: 5, mult: 0.38, desc: "裂穿了大半块，赌性拉满" },
  { key: "hei-dian", name: "黑点", weight: 8, mult: 0.82, desc: "小黑点散在玉肉里，雕的时候躲一躲" },
  { key: "wu-ceng", name: "雾层", weight: 7, mult: 0.88, desc: "皮下有一层雾，颜色被雾裹着，赌性大" },
  { key: "za-zhi", name: "杂质", weight: 6, mult: 0.78, desc: "棉和黑点混在一起，底子不干净" },
  { key: "sha-yan", name: "沙眼", weight: 5, mult: 0.85, desc: "细细的小坑点，像针尖扎过" },
  { key: "pi-lie", name: "皮裂", weight: 5, mult: 0.7, desc: "裂只在皮上，进肉不深，磨掉就好" },
  { key: "sui-lie", name: "碎裂", weight: 4, mult: 0.5, desc: "细裂像蛛网一样散开，只能取小件" },
];

/** How the rough skin looks and feels, per field. */
export type SkinType =
  | "yellow-sand" // 黄沙皮：sandy, granular
  | "salt" // 白盐沙皮：white salt-like crystals, sparkly
  | "black-wax" // 黑乌沙/蜡壳：dark, waxy sheen
  | "cement" // 水泥皮：grey, matte, tight
  | "grey-sand" // 灰沙皮
  | "rust"; // 红雾皮：rusty red-brown patches

/** Which part of the world map an origin belongs to — the 玉市 map
 *  filters and the origin index group by this. */
export type FieldArea =
  | "缅甸翡翠"
  | "中国名玉"
  | "亚洲产地"
  | "美洲产地"
  | "欧洲产地"
  | "大洋洲产地";

export const FIELD_AREAS: FieldArea[] = [
  "缅甸翡翠",
  "中国名玉",
  "亚洲产地",
  "美洲产地",
  "欧洲产地",
  "大洋洲产地",
];

export interface StoneField {
  key: string;
  name: string;
  price: number;
  /** 1..3 — higher fields shift odds toward rare colors/textures */
  quality: number;
  skin: [string, string];
  skinType: SkinType;
  skinDesc: string;
  specialty: string;
  /** color keys this field favors */
  favorColors: string[];
  /** texture keys this field favors */
  favorTextures: string[];
  /** country the origin sits in, e.g. 缅甸 / 中国 / 危地马拉 */
  country: string;
  /** locality inside the country, e.g. 克钦邦帕敢矿区 / 新疆·和田 */
  locality: string;
  /** what kind of jade it is, e.g. 翡翠 / 和田玉 / 碧玉 / 岫玉 */
  kind: string;
  area: FieldArea;
  /** famous origins get a gold-ringed pin on the world map and show
   *  up less often on the everyday stall */
  famous?: boolean;
  /** region-level pin for the world map (the producing locality,
   *  not a single pit) */
  lat: number;
  lng: number;
}

export const FIELDS: StoneField[] = [
  { key: "da-ma-kan", name: "大马坎", price: 200, quality: 1, skin: ["#c9a876", "#8a6b42"], skinType: "yellow-sand", skinDesc: "黄沙皮", specialty: "容易出黄翡、红翡，鸡油黄和洒金也常从这里来", favorColors: ["yellow", "red", "mi-tang", "ji-you-huang", "li-zi-huang", "sa-jin", "ju-huang", "he-huang"], favorTextures: ["nuo", "ci-di"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", lat: 25.68, lng: 96.55 },
  { key: "hou-jiang", name: "后江", price: 350, quality: 1.2, skin: ["#9aa08e", "#5d6350"], skinType: "grey-sand", skinDesc: "灰绿皮", specialty: "小料出高货，色好，秧苗绿、满绿常有惊喜", favorColors: ["yang-green", "apple-green", "cong-xin", "yang-miao", "man-lv", "zheng-lv", "dan-lv"], favorTextures: ["xi-nuo", "nuo-ice", "nuo-hua"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", lat: 25.78, lng: 96.58 },
  { key: "xiang-dong", name: "香洞", price: 420, quality: 1.3, skin: ["#b59a72", "#7a5f3e"], skinType: "rust", skinDesc: "红雾皮", specialty: "红雾底下常藏黄加绿和金包银", favorColors: ["huang-jia-lv", "yellow", "red", "jin-bao-yin", "ji-guan-hong", "zao-hong", "zhu-hong"], favorTextures: ["xi-nuo", "fu-rong"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", lat: 25.62, lng: 96.7 },
  { key: "hui-ka", name: "会卡", price: 500, quality: 1.4, skin: ["#7d7466", "#453d31"], skinType: "grey-sand", skinDesc: "灰黑皮", specialty: "种水好，容易飘花，湖水绿、水草花也多", favorColors: ["piao-hua", "qing-shui", "piao-lan-hua", "hu-shui", "shui-cao", "tian-kong-lan", "qing-hua", "qing-lv"], favorTextures: ["nuo-ice", "ice", "gao-nuo-hua", "bing-nuo", "zheng-bing"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", lat: 25.82, lng: 96.72 },
  { key: "mu-luan-gan", name: "目乱干", price: 650, quality: 1.5, skin: ["#a89a80", "#6e604a"], skinType: "yellow-sand", skinDesc: "黄盐沙皮", specialty: "白底青和飘花的窝子，豆青、奶白也常见", favorColors: ["bai-di-qing", "piao-hua", "cong-xin", "dou-qing", "nai-bai", "dan-lv", "qing-bai"], favorTextures: ["xi-nuo", "nuo-ice", "ma-ya"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", lat: 25.7, lng: 96.76 },
  { key: "nan-qi", name: "南齐", price: 800, quality: 1.6, skin: ["#b0a58e", "#776c52"], skinType: "grey-sand", skinDesc: "浅黄皮", specialty: "出春带彩和紫罗兰，皇家紫也出过", favorColors: ["chun-dai-cai", "violet", "pink-violet", "lan-zi", "huang-jia-zi", "dan-zi", "mei-gui-zi", "fen-chun", "qie-zi", "piao-zi-hua", "pu-tao-zi"], favorTextures: ["nuo-ice", "nuo-hua"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", lat: 25.58, lng: 96.6 },
  { key: "meng-gong", name: "勐拱", price: 950, quality: 1.7, skin: ["#8a7a5e", "#57482f"], skinType: "rust", skinDesc: "褐沙皮", specialty: "老场口，色浓种老，菠菜绿、墨绿扎实", favorColors: ["hua-qing", "gan-qing", "yang-green", "bo-cai", "gua-pi", "mo-lv", "si-gua-lv"], favorTextures: ["xi-nuo", "fu-rong", "lao-zhong"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", lat: 25.3, lng: 97.03 },
  { key: "ma-meng", name: "麻蒙", price: 900, quality: 1.5, skin: ["#5c5648", "#322e24"], skinType: "black-wax", skinDesc: "黑皮", specialty: "乌鸡、墨翠、黑冰的窝子", favorColors: ["wu-ji", "mo-cui", "hei-bing", "yan-hui", "zhi-ma", "shui-mo", "mo-yu"], favorTextures: ["ice", "nuo-ice"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", lat: 25.76, lng: 96.48 },
  { key: "mu-na", name: "木那", price: 1200, quality: 1.9, skin: ["#ddd3c2", "#a89a80"], skinType: "salt", skinDesc: "白盐沙皮", specialty: "雪花棉、玻璃底，名场口，无色和冰蓝也透", favorColors: ["white-ice", "qing-shui", "piao-hua", "piao-lan-hua", "wu-se", "bing-lan", "nai-bai", "qing-hua", "piao-zi-hua"], favorTextures: ["ice", "high-ice", "glass", "bing-bo", "dan-qing", "zhun-bo-li", "zheng-bing", "qi-ying"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", famous: true, lat: 25.66, lng: 96.66 },
  { key: "mo-xi-sha", name: "莫西沙", price: 1800, quality: 2.2, skin: ["#8e8a80", "#55524a"], skinType: "cement", skinDesc: "水泥皮", specialty: "种老起胶，高冰玻璃种，深海蓝也出", favorColors: ["lan-shui", "mo-cui", "yang-green", "jin-si", "shen-hai-lan", "hei-bing", "you-lan", "cui-lan"], favorTextures: ["high-ice", "glass", "bing-bo", "lao-zhong", "qi-gang", "jin-si-zhong", "qi-jiao", "lao-keng"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", famous: true, lat: 25.8, lng: 96.64 },
  { key: "mo-wan-ji", name: "莫湾基", price: 2100, quality: 2.4, skin: ["#4c4438", "#262019"], skinType: "black-wax", skinDesc: "黑乌沙皮", specialty: "帝王绿与墨翠，裂也多，赌性大", favorColors: ["imperial", "mo-cui", "la-green", "tie-long-sheng", "zu-mu", "bao-shi-lv", "yan-lv", "zheng-lv"], favorTextures: ["ice", "high-ice", "glass"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", famous: true, lat: 25.64, lng: 96.52 },
  { key: "pa-gan", name: "帕敢", price: 2600, quality: 2.6, skin: ["#6b5d4f", "#3a3128"], skinType: "black-wax", skinDesc: "黑乌沙皮", specialty: "帝王绿的故乡，四彩、皇家紫也出，赌性最大", favorColors: ["imperial", "yang-green", "san-cai", "la-green", "si-cai", "huang-jia-zi", "zu-mu", "hong-jia-lv", "wu-cai", "zheng-lv"], favorTextures: ["glass", "high-ice", "long-shi", "bing-bo", "qi-gang", "qi-ying"], country: "缅甸", locality: "克钦邦帕敢矿区", kind: "翡翠", area: "缅甸翡翠", famous: true, lat: 25.725, lng: 96.622 },
  /* ---- 中国名玉：四大名玉（和田、蓝田、独山、岫岩）都在这儿 ---- */
  { key: "hetian", name: "和田", price: 1500, quality: 2, skin: ["#cbb490", "#8a6f4d"], skinType: "yellow-sand", skinDesc: "籽料皮", specialty: "羊脂白玉的故乡，籽料温润细腻，糖玉也出", favorColors: ["white-ice", "nai-bai", "wu-se", "mi-tang", "li-zi-huang", "qing-shui", "yang-zhi", "tang-yu", "qing-yu", "qing-bai", "huang-yu", "mo-yu"], favorTextures: ["nuo-hua", "xi-nuo", "dan-qing", "gao-nuo-hua", "you-xing"], country: "中国", locality: "新疆·和田", kind: "和田玉", area: "中国名玉", famous: true, lat: 37.11, lng: 79.92 },
  { key: "qinghai", name: "青海", price: 700, quality: 1.4, skin: ["#b9c4b2", "#77826e"], skinType: "grey-sand", skinDesc: "昆仑山料皮", specialty: "翠青、烟紫、藕粉，昆仑山料水头足", favorColors: ["qing-shui", "hu-shui", "lan-lv", "dan-zi", "yan-hui", "nai-bai", "cui-qing", "yan-zi", "ou-fen", "qing-bai"], favorTextures: ["xi-nuo", "nuo-hua", "nuo-ice"], country: "中国", locality: "青海·格尔木昆仑山", kind: "青海玉", area: "中国名玉", lat: 36.41, lng: 94.9 },
  { key: "manasi", name: "玛纳斯", price: 650, quality: 1.3, skin: ["#6d7a5e", "#3f4a34"], skinType: "grey-sand", skinDesc: "碧玉山料皮", specialty: "碧玉之乡，菠菜绿扎实，带一点黑点是常态", favorColors: ["bo-cai", "mo-lv", "hua-qing", "hei-bing", "you-qing", "gua-pi", "bi-yu", "zhi-ma"], favorTextures: ["xi-nuo", "nuo", "nuo-hua"], country: "中国", locality: "新疆·玛纳斯", kind: "碧玉", area: "中国名玉", lat: 44.3, lng: 86.22 },
  { key: "jin-si-yu", name: "金丝玉", price: 420, quality: 1.15, skin: ["#d9b878", "#a37c3e"], skinType: "yellow-sand", skinDesc: "戈壁皮", specialty: "戈壁滩上的金丝玉，起宝石光，黄、红、白都有", favorColors: ["yellow", "red", "mi-tang", "nai-bai", "sa-jin", "ju-huang", "luo-bo-wen", "ge-bi-jin", "he-huang"], favorTextures: ["xi-nuo", "nuo-ice", "ci-di"], country: "中国", locality: "新疆·乌尔禾戈壁", kind: "金丝玉", area: "中国名玉", lat: 45.6, lng: 85.72 },
  { key: "xiuyan", name: "岫岩", price: 350, quality: 1.1, skin: ["#c9d2a8", "#8a9a62"], skinType: "grey-sand", skinDesc: "岫玉皮", specialty: "中国四大名玉之一，黄绿温润，料子大、好雕", favorColors: ["dou-qing", "huang-yang", "nai-bai", "qing-shui", "dou-green", "dan-lv", "qing-bai"], favorTextures: ["ci-di", "nuo", "ma-ya", "xi-nuo"], country: "中国", locality: "辽宁·岫岩", kind: "岫玉", area: "中国名玉", lat: 40.28, lng: 123.28 },
  { key: "dushan", name: "独山", price: 550, quality: 1.35, skin: ["#a8a294", "#6b6558"], skinType: "cement", skinDesc: "独山玉皮", specialty: "中国四大名玉之一，一块料上能有好几种颜色", favorColors: ["san-cai", "chun-dai-cai", "violet", "white-ice", "hong-jia-lv", "qing-shui", "du-shan-wu-cai", "wu-cai", "zhu-hong"], favorTextures: ["xi-nuo", "nuo-hua", "nuo"], country: "中国", locality: "河南·南阳独山", kind: "独山玉", area: "中国名玉", lat: 33.0, lng: 112.53 },
  { key: "lantian", name: "蓝田", price: 380, quality: 1.1, skin: ["#c2bfae", "#8a8774"], skinType: "grey-sand", skinDesc: "蓝田玉皮", specialty: "中国四大名玉之一，蓝田日暖玉生烟", favorColors: ["dou-qing", "nai-bai", "qing-shui", "yellow", "qing-bai", "ci-bai"], favorTextures: ["ci-di", "nuo", "xi-nuo"], country: "中国", locality: "陕西·蓝田", kind: "蓝田玉", area: "中国名玉", lat: 34.15, lng: 109.32 },
  { key: "luodian", name: "罗甸", price: 400, quality: 1.15, skin: ["#d8d2c2", "#a39a84"], skinType: "salt", skinDesc: "罗甸玉皮", specialty: "白玉新贵，奶白细腻，行家都拿它跟和田比", favorColors: ["nai-bai", "dou-qing", "qing-shui", "white-ice", "yang-zhi", "ci-bai"], favorTextures: ["xi-nuo", "nuo-hua", "ci-di"], country: "中国", locality: "贵州·罗甸", kind: "罗甸玉", area: "中国名玉", lat: 25.42, lng: 106.75 },
  { key: "dahua", name: "大化", price: 300, quality: 1, skin: ["#7a7d72", "#4a4d44"], skinType: "cement", skinDesc: "水冲皮", specialty: "红水河水冲料，墨绿带水墨纹，意境足", favorColors: ["hua-qing", "yan-hui", "mo-lv", "wu-ji", "shui-mo"], favorTextures: ["nuo", "xi-nuo", "ci-di"], country: "中国", locality: "广西·大化", kind: "大化玉", area: "中国名玉", lat: 23.74, lng: 107.98 },
  { key: "huanglong", name: "黄龙玉", price: 500, quality: 1.25, skin: ["#d9a860", "#9c6c2e"], skinType: "rust", skinDesc: "黄龙玉皮", specialty: "云南黄龙玉，黄红润亮，像凝固的蜜", favorColors: ["yellow", "mi-tang", "red", "ji-you-huang", "sa-jin", "huang-yu", "he-huang"], favorTextures: ["xi-nuo", "nuo-ice", "nuo-hua"], country: "中国", locality: "云南·龙陵", kind: "黄龙玉", area: "中国名玉", lat: 24.6, lng: 98.68 },
  { key: "feng-tian", name: "丰田", price: 600, quality: 1.3, skin: ["#5e6e5a", "#36422f"], skinType: "black-wax", skinDesc: "丰田玉皮", specialty: "深绿丰田玉，带猫眼光，台湾名玉", favorColors: ["mo-lv", "bo-cai", "hei-bing", "hua-qing", "you-qing", "mao-yan"], favorTextures: ["xi-nuo", "nuo-hua", "lao-zhong"], country: "中国", locality: "台湾·花莲丰田", kind: "丰田玉", area: "中国名玉", lat: 23.98, lng: 121.61 },
  /* ---- 世界各地的玉：翡翠不止缅甸，软玉更是遍地开花 ---- */
  { key: "motagua", name: "莫塔瓜", price: 1000, quality: 1.7, skin: ["#8e9484", "#565c4c"], skinType: "grey-sand", skinDesc: "灰皮", specialty: "危料翡翠，蓝水、晴水多，墨翠也出，种水常被低估", favorColors: ["lan-shui", "qing-shui", "mo-cui", "hei-bing", "hu-shui", "shen-hai-lan", "you-lan", "cui-lan"], favorTextures: ["nuo-ice", "ice", "gao-nuo-hua", "high-ice", "bing-nuo"], country: "危地马拉", locality: "莫塔瓜河谷", kind: "翡翠（危料）", area: "美洲产地", famous: true, lat: 14.97, lng: -89.53 },
  { key: "itoigawa", name: "糸鱼川", price: 1400, quality: 1.9, skin: ["#ddd6c8", "#a89e8a"], skinType: "salt", skinDesc: "河滩白皮", specialty: "日本国石翡翠，紫罗兰和白玉出名，河滩里捡籽料", favorColors: ["violet", "dan-zi", "white-ice", "yang-green", "lan-zi", "nai-bai", "piao-zi-hua"], favorTextures: ["xi-nuo", "nuo-ice", "ice", "nuo-hua"], country: "日本", locality: "新潟·糸鱼川", kind: "翡翠", area: "亚洲产地", famous: true, lat: 37.04, lng: 137.93 },
  { key: "baikal", name: "贝加尔", price: 1100, quality: 1.7, skin: ["#d5cbb6", "#9c8f72"], skinType: "yellow-sand", skinDesc: "俄料皮", specialty: "俄料白玉，瓷白细腻，碧玉也扎实", favorColors: ["nai-bai", "white-ice", "bo-cai", "qing-shui", "dou-qing", "yang-zhi", "ci-bai", "tang-yu"], favorTextures: ["nuo-hua", "xi-nuo", "dan-qing", "gao-nuo-hua", "you-xing"], country: "俄罗斯", locality: "布里亚特·贝加尔湖东岸", kind: "俄料白玉", area: "亚洲产地", famous: true, lat: 51.84, lng: 107.61 },
  { key: "ural", name: "乌拉尔", price: 750, quality: 1.4, skin: ["#67755c", "#3c4734"], skinType: "grey-sand", skinDesc: "碧玉皮", specialty: "乌拉尔碧玉，老矿菠菜绿，欧洲贵族的心头好", favorColors: ["bo-cai", "mo-lv", "man-lv", "hua-qing", "you-qing", "gua-pi", "bi-yu"], favorTextures: ["xi-nuo", "nuo-hua", "lao-zhong"], country: "俄罗斯", locality: "乌拉尔山脉", kind: "碧玉", area: "欧洲产地", lat: 56.84, lng: 60.6 },
  { key: "silesia", name: "西里西亚", price: 500, quality: 1.2, skin: ["#7d8a72", "#4c5844"], skinType: "grey-sand", skinDesc: "碧玉皮", specialty: "欧洲少有的碧玉产地，灰绿低调", favorColors: ["bo-cai", "dou-qing", "yan-hui", "hua-qing", "bi-yu", "qing-yu"], favorTextures: ["nuo", "xi-nuo", "ci-di"], country: "波兰", locality: "下西里西亚", kind: "碧玉", area: "欧洲产地", lat: 51.11, lng: 17.03 },
  { key: "chuncheon", name: "春川", price: 450, quality: 1.2, skin: ["#d9d4c4", "#a8a28c"], skinType: "salt", skinDesc: "春川玉皮", specialty: "韩国春川玉，奶白带青，温润细腻", favorColors: ["nai-bai", "dou-qing", "qing-shui", "white-ice", "qing-bai", "ci-bai"], favorTextures: ["ci-di", "xi-nuo", "nuo-hua"], country: "韩国", locality: "江原道·春川", kind: "春川玉", area: "亚洲产地", lat: 37.87, lng: 127.72 },
  { key: "bc-jade", name: "不列颠哥伦比亚", price: 800, quality: 1.45, skin: ["#5c6e54", "#33402c"], skinType: "black-wax", skinDesc: "碧玉皮", specialty: "加拿大碧玉产量大，菠菜绿、满绿，块头惊人", favorColors: ["bo-cai", "mo-lv", "man-lv", "hei-bing", "hua-qing", "you-qing", "bi-yu"], favorTextures: ["xi-nuo", "nuo-hua", "nuo-ice"], country: "加拿大", locality: "不列颠哥伦比亚·玉城", kind: "碧玉", area: "美洲产地", famous: true, lat: 59.25, lng: -129.64 },
  { key: "wyoming", name: "怀俄明", price: 700, quality: 1.35, skin: ["#4e5a4a", "#2c362a"], skinType: "black-wax", skinDesc: "黑皮", specialty: "怀俄明玉，深绿近黑，是美国怀俄明州的州石", favorColors: ["mo-lv", "hei-bing", "bo-cai", "yan-hui", "hua-qing", "you-qing", "mo-yu", "qing-yu"], favorTextures: ["xi-nuo", "nuo", "nuo-hua"], country: "美国", locality: "怀俄明州", kind: "碧玉", area: "美洲产地", lat: 42.83, lng: -108.73 },
  { key: "big-sur", name: "大苏尔", price: 650, quality: 1.3, skin: ["#6e7d68", "#424e3e"], skinType: "grey-sand", skinDesc: "海岸皮", specialty: "加州海岸玉，海浪冲刷的青玉，带海水气", favorColors: ["mo-lv", "hua-qing", "hu-shui", "bo-cai", "qing-yu"], favorTextures: ["nuo", "xi-nuo", "nuo-hua"], country: "美国", locality: "加利福尼亚·大苏尔海岸", kind: "青玉", area: "美洲产地", lat: 36.27, lng: -121.81 },
  { key: "kobuk", name: "科布克", price: 600, quality: 1.25, skin: ["#8a9478", "#57624a"], skinType: "grey-sand", skinDesc: "河滩皮", specialty: "阿拉斯加玉，科布克河滩上的青玉，极地名产", favorColors: ["bo-cai", "mo-lv", "dou-qing", "hua-qing", "qing-yu"], favorTextures: ["nuo", "xi-nuo", "ci-di"], country: "美国", locality: "阿拉斯加·科布克河", kind: "青玉", area: "美洲产地", lat: 66.91, lng: -156.89 },
  { key: "pounamu", name: "西海岸", price: 850, quality: 1.5, skin: ["#4a5e4e", "#28382c"], skinType: "black-wax", skinDesc: "青玉皮", specialty: "毛利人的青玉 Pounamu，深绿温润，传家之宝", favorColors: ["mo-lv", "bo-cai", "hua-qing", "hei-bing", "you-qing", "gua-pi", "qing-yu", "bi-yu"], favorTextures: ["xi-nuo", "nuo-hua", "lao-zhong"], country: "新西兰", locality: "南岛西海岸", kind: "青玉（Pounamu）", area: "大洋洲产地", famous: true, lat: -42.71, lng: 170.97 },
  { key: "tamworth", name: "塔姆沃思", price: 550, quality: 1.25, skin: ["#75826a", "#47523e"], skinType: "grey-sand", skinDesc: "碧玉皮", specialty: "澳大利亚碧玉，菠菜绿带一点黄调", favorColors: ["bo-cai", "mo-lv", "hua-qing", "huang-yang", "bi-yu"], favorTextures: ["nuo", "xi-nuo", "nuo-hua"], country: "澳大利亚", locality: "新南威尔士·塔姆沃思", kind: "碧玉", area: "大洋洲产地", lat: -31.09, lng: 150.93 },
  { key: "cowell", name: "考厄尔", price: 520, quality: 1.2, skin: ["#6b7a5e", "#3e4a34"], skinType: "grey-sand", skinDesc: "碧玉皮", specialty: "南澳考厄尔碧玉，色浓、料扎实", favorColors: ["bo-cai", "mo-lv", "hua-qing", "hei-bing", "bi-yu"], favorTextures: ["nuo", "xi-nuo", "ci-di"], country: "澳大利亚", locality: "南澳大利亚·考厄尔", kind: "碧玉", area: "大洋洲产地", lat: -33.68, lng: 136.92 },

];

export type ShapeCategory = "花果草木" | "瑞兽萌宠" | "经典牌件" | "首饰" | "摆件大件";

export const SHAPE_CATEGORIES: ShapeCategory[] = [
  "花果草木",
  "瑞兽萌宠",
  "经典牌件",
  "首饰",
  "摆件大件",
];

export interface Shape {
  key: string;
  name: string;
  cat: ShapeCategory;
  mult: number;
  /** minimum grams of raw material needed */
  minGrams: number;
  desc: string;
}

export const SHAPES: Shape[] = [
  /* 花果草木 */
  { key: "leaf", name: "金枝玉叶", cat: "花果草木", mult: 1.5, minGrams: 20, desc: "节节高升" },
  { key: "gourd", name: "葫芦", cat: "花果草木", mult: 1.55, minGrams: 30, desc: "福禄双全" },
  { key: "fu-gua", name: "福瓜", cat: "花果草木", mult: 1.6, minGrams: 35, desc: "瓜瓞绵绵，子孙满堂" },
  { key: "fu-dou", name: "福豆", cat: "花果草木", mult: 1.5, minGrams: 25, desc: "连中三元" },
  { key: "zhu-jie", name: "竹节", cat: "花果草木", mult: 1.55, minGrams: 30, desc: "节节高升，步步登高" },
  { key: "shou-tao", name: "寿桃", cat: "花果草木", mult: 1.65, minGrams: 40, desc: "福寿双全，送长辈最合适" },
  { key: "lian-hua", name: "莲花", cat: "花果草木", mult: 1.7, minGrams: 40, desc: "出淤泥而不染" },
  { key: "mu-dan", name: "牡丹", cat: "花果草木", mult: 1.75, minGrams: 45, desc: "花开富贵，国色天香" },
  { key: "mei-hua", name: "梅花", cat: "花果草木", mult: 1.65, minGrams: 35, desc: "傲雪凌霜，五福临门" },
  { key: "pu-tao", name: "葡萄", cat: "花果草木", mult: 1.7, minGrams: 50, desc: "多子多福，硕果累累" },
  { key: "shi-zi", name: "柿子", cat: "花果草木", mult: 1.6, minGrams: 40, desc: "事事如意，柿柿顺心" },
  { key: "bai-cai", name: "玉白菜", cat: "花果草木", mult: 2.1, minGrams: 150, desc: "百财聚来，镇馆之宝" },
  /* 瑞兽萌宠 */
  { key: "cat-paw", name: "猫爪", cat: "瑞兽萌宠", mult: 1.7, minGrams: 20, desc: "软乎乎的小肉垫" },
  { key: "cat", name: "小猫", cat: "瑞兽萌宠", mult: 1.85, minGrams: 40, desc: "橘白小猫，招财又治愈" },
  { key: "yu-tu", name: "玉兔", cat: "瑞兽萌宠", mult: 1.85, minGrams: 45, desc: "玉兔呈祥，月圆人圆" },
  { key: "xiong-mao", name: "熊猫", cat: "瑞兽萌宠", mult: 1.9, minGrams: 60, desc: "国宝抱竹，憨态可掬" },
  { key: "hu-die", name: "蝴蝶", cat: "瑞兽萌宠", mult: 1.75, minGrams: 35, desc: "福蝶双飞，破茧成蝶" },
  { key: "yu-yu", name: "玉鱼", cat: "瑞兽萌宠", mult: 1.8, minGrams: 50, desc: "年年有余，富足常乐" },
  { key: "jin-chan", name: "金蟾", cat: "瑞兽萌宠", mult: 1.95, minGrams: 70, desc: "口衔金钱，财源滚滚" },
  { key: "pixiu", name: "貔貅", cat: "瑞兽萌宠", mult: 2.05, minGrams: 90, desc: "只进不出，招财神兽" },
  { key: "da-xiang", name: "吉象", cat: "瑞兽萌宠", mult: 2.0, minGrams: 120, desc: "太平有象，吉祥如意" },
  /* 经典牌件 */
  { key: "ping-an-kou", name: "平安扣", cat: "经典牌件", mult: 1.45, minGrams: 20, desc: "平平安安，经典款" },
  { key: "buddha", name: "佛公", cat: "经典牌件", mult: 1.8, minGrams: 60, desc: "大肚能容，笑口常开" },
  { key: "guanyin", name: "观音", cat: "经典牌件", mult: 1.9, minGrams: 60, desc: "慈悲安详，保平安" },
  { key: "wu-shi-pai", name: "无事牌", cat: "经典牌件", mult: 1.65, minGrams: 80, desc: "无事即是福，料子要干净" },
  { key: "shan-shui", name: "山水牌", cat: "经典牌件", mult: 2.0, minGrams: 100, desc: "把山水戴在身上" },
  { key: "ru-yi", name: "如意", cat: "经典牌件", mult: 1.75, minGrams: 50, desc: "事事如意" },
  { key: "yuan-bao", name: "元宝", cat: "经典牌件", mult: 1.85, minGrams: 70, desc: "招财进宝，金玉满堂" },
  { key: "yu-bi", name: "玉璧", cat: "经典牌件", mult: 1.9, minGrams: 90, desc: "礼天之璧，平安圆满" },
  { key: "yu-suo", name: "长命锁", cat: "经典牌件", mult: 1.7, minGrams: 40, desc: "长命富贵，锁住平安" },
  /* 首饰 */
  { key: "ring-face", name: "戒面", cat: "首饰", mult: 2.2, minGrams: 10, desc: "小料出精品，蛋面最吃种水" },
  { key: "earrings", name: "耳坠", cat: "首饰", mult: 1.8, minGrams: 15, desc: "一对小葫芦耳坠" },
  { key: "beads", name: "珠串", cat: "首饰", mult: 2.15, minGrams: 200, desc: "一串圆珠，颗颗精选" },
  { key: "bangle", name: "手镯", cat: "首饰", mult: 2.6, minGrams: 300, desc: "翡翠之王的归宿，最费料也最值钱" },
  /* 摆件大件 */
  { key: "yu-shan", name: "玉扇", cat: "摆件大件", mult: 2.1, minGrams: 150, desc: "清风徐来，扇面藏山水" },
  { key: "xiang-lu", name: "香炉", cat: "摆件大件", mult: 2.25, minGrams: 220, desc: "香火鼎盛，鼎盛千秋" },
  { key: "seal", name: "玉玺", cat: "摆件大件", mult: 2.3, minGrams: 250, desc: "受命于天，既寿永昌" },
  { key: "shan-zi", name: "山子摆件", cat: "摆件大件", mult: 2.4, minGrams: 400, desc: "大料雕山水，博物馆C位" },
];

export const MUSEUM_SLOTS = 24;
export const START_COINS = 3000;

/** Museum expansion: coins buy grandeur. Each level adds a whole new
 *  hall (8 pedestals per hall), a grander name on the plaque, decor at
 *  the entrance, and visitors who tip a little more generously. */
export interface MuseumLevel {
  level: number;
  name: string;
  /** coins to upgrade TO this level from the previous one */
  cost: number;
  hallName: string;
  desc: string;
}

export const MUSEUM_LEVELS: MuseumLevel[] = [
  { level: 0, name: "翡翠博物馆", cost: 0, hallName: "", desc: "三间展厅，每厅 8 件，24 个展台。" },
  { level: 1, name: "玉石文化博物馆", cost: 10_000, hallName: "紫气厅", desc: "扩建一间新展厅「紫气厅」，多 8 个展台，门口挂上红灯笼，游客出手大方一点。" },
  { level: 2, name: "璞玉博物馆", cost: 25_000, hallName: "金玉厅", desc: "扩建一间新展厅「金玉厅」，多 8 个展台，匾额描金。" },
  { level: 3, name: "璞玉国家博物馆", cost: 50_000, hallName: "山水厅", desc: "扩建一间新展厅「山水厅」，多 8 个展台，挂上国家级的牌子。" },
  { level: 4, name: "世界翡翠博物馆", cost: 100_000, hallName: "御宝厅", desc: "扩建一间新展厅「御宝厅」，多 8 个展台，全世界的藏家都慕名而来。" },
  { level: 5, name: "翡翠圣殿", cost: 200_000, hallName: "镇馆厅", desc: "扩建最后一间展厅「镇馆厅」，多 8 个展台，这已经不是博物馆，是圣殿了。" },
];

export const MAX_MUSEUM_LEVEL = MUSEUM_LEVELS.length - 1;

export function museumLevelInfo(level: number): MuseumLevel {
  return MUSEUM_LEVELS[Math.max(0, Math.min(MAX_MUSEUM_LEVEL, level))]!;
}

export function museumSlots(level: number): number {
  return MUSEUM_SLOTS + Math.max(0, Math.min(MAX_MUSEUM_LEVEL, level)) * 8;
}

/** Visitor tips grow 8% per museum level — grander hall, richer guests. */
export function museumTipMultiplier(level: number): number {
  return 1 + Math.max(0, Math.min(MAX_MUSEUM_LEVEL, level)) * 0.08;
}

/** 名场口包场： pay a lump sum, take home a batch of premium rough
 *  stones from famous fields. Repeatable — the classic way rich
 *  collectors burn coins chasing one legendary stone. */
export interface PrivateBatch {
  key: string;
  name: string;
  price: number;
  count: number;
  fieldKeys: string[];
  gramsMin: number;
  gramsMax: number;
  qualityBoost: number;
  desc: string;
}

export const PRIVATE_BATCHES: PrivateBatch[] = [
  {
    key: "ming-keng",
    name: "名坑小包",
    price: 7_500,
    count: 5,
    fieldKeys: ["mu-na", "nan-qi", "ma-meng", "meng-gong", "mo-xi-sha"],
    gramsMin: 250,
    gramsMax: 750,
    qualityBoost: 1.3,
    desc: "5 块名场口大料打包带走，木那、南齐、麻蒙都有，块头都不小。",
  },
  {
    key: "pa-gan-zhuan-chang",
    name: "帕敢专场",
    price: 24_000,
    count: 5,
    fieldKeys: ["pa-gan", "mo-wan-ji", "mo-xi-sha"],
    gramsMin: 350,
    gramsMax: 950,
    qualityBoost: 1.5,
    desc: "5 块只出自帕敢、莫湾基、莫西沙——帝王绿的故乡，赌的就是一夜暴富。",
  },
  {
    key: "kuang-zhu-si-cang",
    name: "矿主私藏",
    price: 30_000,
    count: 3,
    fieldKeys: ["pa-gan", "mo-wan-ji", "mo-xi-sha", "mu-na"],
    gramsMin: 900,
    gramsMax: 1800,
    qualityBoost: 1.7,
    desc: "矿主压箱底的 3 块巨无霸，一块顶普通原石三块。切涨了直接封神，切垮了……就当交学费。",
  },
];

export function privateBatchByKey(key: string): PrivateBatch | undefined {
  return PRIVATE_BATCHES.find((b) => b.key === key);
}

/** 每日标王拍卖： one giant stone a day, auctioned against rival
 *  collectors with hidden limits. Overpaying is the point. */
export const AUCTION_FIELD_KEYS = [
  "pa-gan",
  "pa-gan",
  "mo-wan-ji",
  "mo-xi-sha",
  "mu-na",
  "itoigawa",
  "motagua",
  "hetian",
];

/** 包场 on the world map: pick any origin on Earth and buy it out.
 *  Two ways to spend — a 5-stone buyout, or the mine owner's private
 *  stash of 3 giants. Price scales with the origin's standing, so
 *  buying out 帕敢 costs real money and buying out 大化 is a snack. */
export type FieldBatchMode = "bao-chang" | "si-cang";

export interface FieldBatchOffer {
  mode: FieldBatchMode;
  name: string;
  price: number;
  count: number;
  gramsMin: number;
  gramsMax: number;
  qualityBoost: number;
  desc: string;
}

export function fieldBatchOffer(
  field: StoneField,
  mode: FieldBatchMode,
): FieldBatchOffer {
  const round100 = (n: number) => Math.max(500, Math.round(n / 100) * 100);
  if (mode === "si-cang") {
    return {
      mode,
      name: `${field.name}矿主私藏`,
      price: round100(field.price * 3 * 3.8),
      count: 3,
      gramsMin: 900,
      gramsMax: 1800,
      qualityBoost: 1.35 + field.quality * 0.14,
      desc: "矿主压箱底的 3 块巨无霸，一块顶普通原石三块。",
    };
  }
  return {
    mode,
    name: `包下${fieldOriginLabel(field)}`,
    price: round100(field.price * 5 * 1.35),
    count: 5,
    gramsMin: 250,
    gramsMax: 800,
    qualityBoost: 1.18 + field.quality * 0.1,
    desc: `整批 5 块${field.name}大料打包带走，块头都不小。`,
  };
}
export const AUCTION_BIDDERS = [
  "广东藏家老陈",
  "云南玉商阿依",
  "台湾收藏家林姐",
  "缅甸矿主吴吞",
  "北京玩家赵总",
  "揭阳雕刻大师黄师傅",
];

export function auctionMinIncrement(currentBid: number): number {
  return Math.max(500, Math.round((currentBid * 0.05) / 100) * 100);
}

/** 慈善捐赠： donations fund concrete projects （善行长廊） the player
 *  watches being built, and cumulative giving earns donor titles on the
 *  museum stele. Titles also carry a real perk: word of the player's
 *  good deeds draws more visitors, so museum tip coins grow faster. */
export interface DonorTitle {
  threshold: number;
  title: string;
  /** museum visitor-tip bonus at this tier, e.g. 0.05 = +5% */
  tipBonus: number;
}

export const DONOR_TITLES: DonorTitle[] = [
  { threshold: 2_000, title: "热心乡亲", tipBonus: 0.05 },
  { threshold: 10_000, title: "乐善好施", tipBonus: 0.1 },
  { threshold: 30_000, title: "积善之家", tipBonus: 0.15 },
  { threshold: 100_000, title: "慈善大使", tipBonus: 0.2 },
  { threshold: 250_000, title: "地方首善", tipBonus: 0.25 },
  { threshold: 600_000, title: "玉界首善", tipBonus: 0.3 },
];

export function donorTitle(totalDonated: number): string | null {
  let title: string | null = null;
  for (const t of DONOR_TITLES) if (totalDonated >= t.threshold) title = t.title;
  return title;
}

export function nextDonorTitle(totalDonated: number): DonorTitle | null {
  return DONOR_TITLES.find((t) => totalDonated < t.threshold) ?? null;
}

/** Visitor-tip multiplier from donor fame: 1 + the current tier's bonus. */
export function donorTipMultiplier(totalDonated: number): number {
  let bonus = 0;
  for (const t of DONOR_TITLES) if (totalDonated >= t.threshold) bonus = t.tipBonus;
  return 1 + bonus;
}

/** Fame tiers earned back when collector commissions existed. The
 *  feature is gone, but the visitor-tip bonus players already earned
 *  (max +12%) stays — removing the feature must not take coins away. */
interface ReputationTier {
  threshold: number;
  /** museum visitor-tip bonus at this tier, e.g. 0.02 = +2% */
  tipBonus: number;
}

const REPUTATION_TIERS: ReputationTier[] = [
  { threshold: 5, tipBonus: 0.02 },
  { threshold: 20, tipBonus: 0.04 },
  { threshold: 50, tipBonus: 0.06 },
  { threshold: 120, tipBonus: 0.08 },
  { threshold: 250, tipBonus: 0.1 },
  { threshold: 500, tipBonus: 0.12 },
];

/** Visitor-tip multiplier from fame earned in the old collector circle. */
export function reputationTipMultiplier(reputation: number): number {
  let bonus = 0;
  for (const t of REPUTATION_TIERS) if (reputation >= t.threshold) bonus = t.tipBonus;
  return 1 + bonus;
}

export type CharityScene =
  | "library"
  | "school"
  | "bridge"
  | "clinic"
  | "canteen"
  | "workshop"
  | "scholarship"
  | "foundation";

export interface CharityProject {
  key: string;
  name: string;
  place: string;
  goal: number;
  scene: CharityScene;
  desc: string;
  /** people helped when fully funded; partial funding helps a share */
  impactTotal: number;
  /** impact line with {n} replaced by people helped so far */
  impactText: string;
  /** name carved on the plaque once it opens */
  plaque: string;
  /** thank-you notes shown after a donation (not yet complete) */
  letters: string[];
  /** the note read out at the opening ceremony */
  completionLetter: string;
}

export const CHARITY_PROJECTS: CharityProject[] = [
  {
    key: "tu-shu-jiao",
    name: "山村图书角",
    place: "云南怒江 · 山里小学",
    goal: 3_000,
    scene: "library",
    desc: "给山里小学添一间图书角：两排书架、一张长桌，几百本新书。孩子们放学后有个地方看书了。",
    impactTotal: 86,
    impactText: "已经让 {n} 个孩子有新书看",
    plaque: "积善图书角",
    letters: [
      "校长来信：第一批书到了，孩子们排着队借，连午饭都顾不上吃。",
      "四年级的小梅写道：我借到了讲大海的书，原来海是蓝色的。",
      "图书角的长桌拼好了，晚上还有老师陪着孩子们晚读。",
    ],
    completionLetter:
      "图书角开门啦！86 个孩子一人捧着一本新书，校长在门口挂了块小木牌，上面刻着你的善人称号。",
  },
  {
    key: "xi-wang-xiao-xue",
    name: "希望小学新教室",
    place: "贵州大山 · 寨子小学",
    goal: 10_000,
    scene: "school",
    desc: "寨子里的小学教室漏雨又透风。捐一间亮堂的新教室，配上课桌椅和一块大黑板。",
    impactTotal: 120,
    impactText: "已经让 {n} 个孩子搬进新教室",
    plaque: "积善希望小学",
    letters: [
      "工地来报：地基打好了，寨子里的乡亲都来帮忙搬砖。",
      "老师说，新教室的窗户要开得大大的，让山里的光进来。",
      "课桌椅订好了，全是实木的，能用很多年。",
    ],
    completionLetter:
      "新教室落成，120 个孩子在亮堂堂的屋里上第一节课。升旗时，校长念了你的名字，全校一起鼓掌。",
  },
  {
    key: "bian-min-shi-qiao",
    name: "便民石桥",
    place: "四川凉山 · 河两岸的村子",
    goal: 25_000,
    scene: "bridge",
    desc: "河上只有一座摇晃的吊桥，雨季孩子上学要绕十几里山路。修一座结实的石桥，两岸就通了。",
    impactTotal: 640,
    impactText: "已经让 {n} 位乡亲过河不绕路",
    plaque: "积善桥",
    letters: [
      "桥墩立起来了，老石匠说这桥能站一百年。",
      "对岸的奶奶天天来工地看，说等桥通了要去看外孙女。",
      "桥面铺到一半，孩子们已经在桥头数着日子了。",
    ],
    completionLetter:
      "石桥通车啦！鞭炮放了三挂，640 位乡亲过河再不用绕路。桥头立了功德碑，刻着你的善人称号。",
  },
  {
    key: "wei-sheng-zhan",
    name: "乡村卫生站",
    place: "甘肃定西 · 黄土高原",
    goal: 60_000,
    scene: "clinic",
    desc: "最近的医院在四十里外。建一座乡村卫生站，配齐常用药和检查设备，小病不出村。",
    impactTotal: 2100,
    impactText: "已经让 {n} 位乡亲看病不出村",
    plaque: "积善卫生站",
    letters: [
      "卫生站的房子封顶了，县里答应派一位医生常驻。",
      "第一批药品和血压计到了，村医高兴得直搓手。",
      "老人们听说能在家门口量血压，都盼着开门那天。",
    ],
    completionLetter:
      "卫生站开诊啦！2100 位乡亲小病不出村。开诊第一天，村医在墙上挂了锦旗，写着你的善人称号。",
  },
  {
    key: "lao-nian-shi-tang",
    name: "长者暖心食堂",
    place: "安徽大别山 · 老区村庄",
    goal: 120_000,
    scene: "canteen",
    desc: "村里老人多，年轻人都在外打工。开一间暖心食堂，老人们天天能吃上热乎饭，还有人陪着说话。",
    impactTotal: 180,
    impactText: "已经让 {n} 位老人天天吃上热乎饭",
    plaque: "积善暖心食堂",
    letters: [
      "食堂的灶台砌好了，大厨是村里做了四十年席面的老师傅。",
      "菜单贴出来了：红烧肉、炖豆腐，顿顿有荤有素。",
      "王奶奶说，以后过生日就到食堂来，热闹。",
    ],
    completionLetter:
      "暖心食堂开饭啦！180 位老人围坐一堂，热气腾腾。老人们凑钱做了块匾，挂在食堂正墙上。",
  },
  {
    key: "yu-diao-chuan-xi",
    name: "玉雕技艺传习所",
    place: "河南南阳 · 独山玉之乡",
    goal: 250_000,
    scene: "workshop",
    desc: "老匠人的手艺没人接。建一座玉雕传习所，请老师傅带徒弟，让山里的孩子靠手艺吃饭、把玉文化传下去。",
    impactTotal: 60,
    impactText: "已经让 {n} 个年轻人学上玉雕手艺",
    plaque: "积善玉雕传习所",
    letters: [
      "传习所的雕刻机到了，老师傅摸着机器说：这下徒弟有家伙什了。",
      "第一批学徒招满了，都是山里来的娃，眼里有光。",
      "老师傅把压箱底的独山玉料拿出来，说要给徒弟们练手。",
    ],
    completionLetter:
      "传习所开课啦！60 个年轻人拜师学艺，第一件作品刻的是「善」字，老师傅说要寄到你的博物馆。",
  },
  {
    key: "jiang-xue-jin",
    name: "寒门学子奖学金",
    place: "全国 · 考上大学的山里孩子",
    goal: 500_000,
    scene: "scholarship",
    desc: "设立一笔奖学金，资助考上大学却凑不齐学费的山里孩子。一个人走出大山，能带一家人走出来。",
    impactTotal: 200,
    impactText: "已经资助 {n} 个孩子圆大学梦",
    plaque: "积善奖学金",
    letters: [
      "第一批录取通知书到了，有孩子考上了医学院。",
      "受助的学生来信：等我毕业了，也要回来帮更多人。",
      "奖学金评审会开完了，名单上的孩子个个争气。",
    ],
    completionLetter:
      "奖学金基金成立啦！200 个孩子能安心读完大学。颁奖那天，学生们合唱了一首歌，录下来寄给了你。",
  },
  {
    key: "ci-shan-ji-jin-hui",
    name: "翡翠慈善基金会",
    place: "玉界 · 以你的名字命名",
    goal: 1_000_000,
    scene: "foundation",
    desc: "成立一座以你名字命名的慈善基金会大楼，统筹所有善行：助学、修桥、义诊，年年做下去，名垂玉界。",
    impactTotal: 50000,
    impactText: "基金会已经惠及 {n} 人",
    plaque: "积善翡翠慈善基金会",
    letters: [
      "基金会大楼动工了，玉界同行纷纷来道贺。",
      "基金会的第一批义诊队已经出发去山区了。",
      "报纸上登了你的事迹，说你是玉界的活菩萨。",
    ],
    completionLetter:
      "基金会大楼落成剪彩！你的名字刻在大楼正门上，玉界首善，实至名归。往后年年，善行不断。",
  },
];

export function charityProjectByKey(key: string): CharityProject | undefined {
  return CHARITY_PROJECTS.find((p) => p.key === key);
}

/** Carving: one slab can hold several shape templates at once, each
 *  freely placed and scaled. A template uses scale² of the slab's
 *  material, so the templates together may not exceed the whole slab —
 *  using the material fully (one big piece, or several small ones
 *  filling the corners) is what pays. */
export const MAX_TEMPLATES = 8;
/** Finished value per unit of material used, before shape/craft bonuses. */
export const MATERIAL_VALUE_FACTOR = 1.22;

export function templateArea(scale: number): number {
  return scale * scale;
}

export interface TemplateSpot {
  x: number;
  y: number;
  scale: number;
}

/** Templates are approximated as circles; a little touching is fine,
 *  real overlap means two pieces would claim the same jade. */
export function templatesOverlap(a: TemplateSpot, b: TemplateSpot): boolean {
  const dist = Math.hypot(a.x - b.x, a.y - b.y);
  return dist < (a.scale * 50 + b.scale * 50) * 0.78;
}

/** A finished piece must lie wholly on the slab: whatever part of
 *  the piece itself hangs past the stone's edge has no jade under it
 *  and cannot be carved. The boundary is the piece's own outline,
 *  NOT the dashed square drawn around the template — the dashed box
 *  may hang past the stone as long as the piece inside it does not.
 *  The slab is the 0..100 square templates are placed in; the margin
 *  keeps the outline off the slab's rounded corners and skin edge.
 *  Shared by the client (drag / scale / rotate / auto-placement all
 *  stop when the outline reaches the edge) and the server (carving
 *  refuses anything whose outline still pokes out). */
export const SLAB_MARGIN = 2.5;

/** Outline points of each finished piece as drawn in its 100x100
 *  template box (see shapeElements in JadeArt): the jade body plus
 *  its cord / fittings, i.e. exactly the silhouette the player sees
 *  inside the dashed box. Points trace the silhouette's extremes, so
 *  a narrow plaque can slide until the plaque itself — not its
 *  dashed box — touches the stone's edge. */
export const SHAPE_OUTLINES: Record<string, [number, number][]> = {
  "ping-an-kou": [[50, 4.5], [42, 12], [58, 12], [78, 30], [87, 58], [78, 86], [50, 95], [22, 86], [13, 58], [22, 30]],
  leaf: [[60, 4], [49, 10], [71, 10], [63, 13], [84, 42], [79, 60], [54, 89], [28, 97], [23, 62], [24, 55], [43, 19]],
  gourd: [[50, 4], [39, 10], [61, 10], [18, 13], [35, 25], [65, 13], [65, 39], [73, 73], [63, 90], [50, 95], [37, 90], [27, 73], [35, 39]],
  "fu-gua": [[50, 4], [39, 10], [61, 10], [18, 12], [37, 20], [64, 12], [71, 51], [62, 86], [50, 95], [38, 86], [29, 51]],
  "fu-dou": [[50, 4], [39, 9], [61, 9], [18, 11], [50, 17], [63, 34], [66, 54], [61, 86], [50, 92], [39, 86], [34, 54], [37, 34]],
  "zhu-jie": [[50, 4], [39, 12], [61, 12], [91, 12], [91, 37], [62, 45], [60, 93], [40, 93], [38, 50], [14, 19], [38, 38]],
  "shou-tao": [[50, 4], [39, 10], [61, 10], [85, 13], [74, 24], [85, 48], [79, 64], [50, 94], [21, 64], [15, 48], [26, 24], [15, 13]],
  "lian-hua": [[50, 4], [39, 9], [61, 9], [50, 19], [72, 24], [86.5, 42], [76, 60], [85, 72], [50, 97.5], [15, 72], [24, 60], [13.5, 42], [28, 24]],
  "cat-paw": [[50, 4], [39, 12], [61, 12], [59, 20], [77, 33], [85.5, 45], [73, 77], [50, 95], [27, 77], [14.5, 45], [23, 33], [41, 20]],
  cat: [[50, 4], [39, 10], [61, 10], [70, 12], [71, 33], [78, 54], [91, 72], [88, 88], [66, 95.5], [34, 95.5], [24, 88], [22, 63], [29, 33], [30, 12]],
  buddha: [[50, 4], [39, 9], [61, 9], [56, 19.5], [66.5, 32], [71.5, 44], [82.5, 81], [50, 95.5], [17.5, 81], [28.5, 44], [33.5, 32], [44, 19.5]],
  guanyin: [[50, 7.5], [69.5, 27], [63, 40], [75.5, 88], [78, 92], [50, 97.2], [22, 92], [24.5, 88], [37, 40], [30.5, 27]],
  "wu-shi-pai": [[50, 4], [39, 11], [61, 11], [57.5, 15.5], [70, 29], [70, 86], [62, 94], [38, 94], [30, 86], [30, 29], [42.5, 15.5]],
  "shan-shui": [[50, 4], [39, 10], [61, 10], [57.5, 13.5], [75, 28], [75, 85], [66, 94], [34, 94], [25, 85], [25, 28], [42.5, 13.5]],
  "ru-yi": [[50, 4], [39, 8], [61, 8], [58, 16], [83, 35], [70, 47], [51, 54], [40, 88], [24, 92], [24, 84.5], [35, 78.5], [39.5, 48], [28, 38], [37, 19]],
  pixiu: [[56, 4], [45, 11], [67, 11], [55, 5], [93, 6], [95, 24], [90, 44], [84, 52], [75, 87], [58, 87], [38, 87.5], [20, 87.5], [18.5, 92], [29.5, 97], [13.5, 42], [24, 29], [40, 24]],
  "jin-chan": [[50, 4], [39, 15], [61, 15], [58, 30], [73, 35], [83, 74], [92.4, 80], [66, 95.5], [34, 95.5], [7.6, 80], [17, 74], [27, 35], [42, 30]],
  "bai-cai": [[50, 4], [39, 8], [61, 8], [50, 8], [79, 14], [88, 30], [69, 60], [62, 58], [58.5, 92], [50, 96], [41.5, 92], [38, 58], [31, 60], [12, 30], [21, 14]],
  "ring-face": [[50, 5], [67, 12], [73, 33], [75.2, 68], [67, 87], [50, 93.2], [33, 87], [24.8, 68], [27, 33], [33, 12]],
  earrings: [[37, 6.5], [63, 6.5], [71, 12], [74, 24.5], [78, 65], [68, 82], [58, 65], [62, 43], [38, 43], [42, 65], [32, 82], [22, 65], [26, 24.5], [29, 12]],
  beads: [[50, 2.8], [80, 16], [93.2, 46], [80, 76], [59, 99], [41, 99], [20, 76], [6.8, 46], [20, 16]],
  bangle: [[50, 6], [81, 19], [94, 50], [81, 81], [50, 94], [19, 81], [6, 50], [19, 19]],
  seal: [[45, 9], [74, 28], [76, 42], [80, 49], [80, 92], [20, 92], [20, 49], [24, 42], [22, 30], [30, 19]],
  "shan-zi": [[52, 20], [74, 30], [88, 72], [90.5, 84], [90.5, 93.5], [8, 93.5], [8, 84], [20, 52], [30, 40]],
  "mu-dan": [[50, 4], [39, 10], [61, 10], [50, 16], [82, 26], [88, 52], [74, 78], [50, 92], [26, 78], [12, 52], [18, 26]],
  "mei-hua": [[50, 4], [39, 10], [61, 10], [50, 14], [84, 34], [80, 68], [58, 90], [42, 90], [20, 68], [16, 34]],
  "pu-tao": [[50, 4], [39, 10], [61, 10], [84, 14], [72, 28], [78, 52], [62, 84], [50, 95], [38, 84], [22, 52], [28, 28], [16, 14]],
  "shi-zi": [[50, 4], [39, 10], [61, 10], [66, 18], [86, 42], [80, 74], [50, 93], [20, 74], [14, 42], [34, 18]],
  "yu-tu": [[50, 4], [39, 10], [61, 10], [38, 12], [62, 14], [74, 34], [86, 62], [84, 88], [50, 94], [18, 90], [16, 58], [28, 34]],
  "xiong-mao": [[50, 4], [39, 10], [61, 10], [78, 18], [84, 44], [88, 78], [74, 93], [26, 93], [12, 78], [16, 44], [22, 18]],
  "da-xiang": [[50, 4], [39, 11], [61, 11], [24, 22], [12, 48], [16, 82], [24, 90], [78, 90], [88, 76], [86, 40], [70, 22]],
  "yu-yu": [[50, 4], [39, 10], [61, 10], [18, 30], [10, 52], [22, 74], [52, 88], [84, 92], [90, 62], [78, 34], [52, 20]],
  "hu-die": [[50, 4], [39, 10], [61, 10], [34, 14], [66, 14], [90, 30], [84, 58], [72, 86], [56, 78], [50, 92], [44, 78], [28, 86], [16, 58], [10, 30]],
  "yuan-bao": [[50, 4], [39, 12], [61, 12], [50, 20], [88, 38], [84, 72], [66, 90], [34, 90], [16, 72], [12, 38]],
  "yu-bi": [[50, 4], [39, 10], [61, 10], [82, 28], [88, 58], [72, 86], [50, 95], [28, 86], [12, 58], [18, 28]],
  "yu-suo": [[50, 4], [38, 12], [62, 12], [24, 24], [14, 44], [20, 82], [34, 92], [66, 92], [80, 82], [86, 44], [76, 24]],
  "yu-shan": [[50, 6], [86, 24], [94, 58], [72, 84], [54, 94], [46, 94], [28, 84], [6, 58], [14, 24]],
  "xiang-lu": [[50, 8], [72, 20], [88, 38], [84, 64], [74, 88], [64, 93], [36, 93], [26, 88], [16, 64], [12, 38], [28, 20]],
};

const FALLBACK_OUTLINE: [number, number][] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];

/** How far the piece's own outline reaches from the template centre,
 *  in slab coordinates (0..100), after scaling and rotating. The
 *  dashed box reaches scale*50 in every direction; the outline
 *  usually reaches much less, which is the extra room the player
 *  gets near the stone's edge. */
export function templateOutlineExtents(
  shapeKey: string,
  scale: number,
  rotDeg: number,
): { minX: number; maxX: number; minY: number; maxY: number } {
  const points = SHAPE_OUTLINES[shapeKey] ?? FALLBACK_OUTLINE;
  const rad = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [px, py] of points) {
    // template box is scale*100 slab units wide, centred on the spot
    const lx = (px - 50) * scale;
    const ly = (py - 50) * scale;
    const rx = lx * cos - ly * sin;
    const ry = lx * sin + ly * cos;
    if (rx < minX) minX = rx;
    if (rx > maxX) maxX = rx;
    if (ry < minY) minY = ry;
    if (ry > maxY) maxY = ry;
  }
  return { minX, maxX, minY, maxY };
}

/** True when the piece's own outline is wholly inside the slab.
 *  The dashed box around it may stick out — that is fine.
 *  `tolerance` absorbs the client's coordinate rounding on submit. */
export function templateFitsSlab(
  shapeKey: string,
  x: number,
  y: number,
  scale: number,
  rotDeg: number,
  tolerance = 0,
): boolean {
  const e = templateOutlineExtents(shapeKey, scale, rotDeg);
  // the extra epsilon keeps a piece clamped exactly to the edge
  // from failing on floating-point dust
  const lo = SLAB_MARGIN - tolerance - 1e-6;
  const hi = 100 - SLAB_MARGIN + tolerance + 1e-6;
  return x + e.minX >= lo && x + e.maxX <= hi && y + e.minY >= lo && y + e.maxY <= hi;
}

/** Largest template scale whose outline can fit on the slab at this
 *  angle. Narrow pieces (a plaque, a leaf) can grow bigger than the
 *  old dashed-box limit; the 0.95 cap still applies, since scale² is
 *  the share of material the piece claims. */
export function maxTemplateScale(shapeKey: string, rotDeg: number): number {
  const e = templateOutlineExtents(shapeKey, 1, rotDeg);
  const span = Math.max(e.maxX - e.minX, e.maxY - e.minY, 1);
  return Math.min(0.95, (100 - 2 * SLAB_MARGIN) / span);
}

/** Largest |angle| (degrees, up to the 45° slider limit) at which a
 *  piece of this scale still fits wholly on the slab, outline and
 *  all. Scanned in half-degree steps from upright, so the limit is
 *  the first angle that would poke the outline past the edge. */
export function maxTemplateRot(shapeKey: string, scale: number): number {
  const available = 100 - 2 * SLAB_MARGIN;
  for (let rot = 0; rot <= 45; rot += 0.5) {
    const e = templateOutlineExtents(shapeKey, scale, rot);
    if (e.maxX - e.minX > available || e.maxY - e.minY > available) {
      return Math.max(0, rot - 0.5);
    }
  }
  return 45;
}

/** Slide a template centre inward until the piece's own outline is
 *  on the slab. The dashed box may end up hanging past the stone —
 *  only the piece itself has to stay inside. A piece too big for
 *  its angle centres itself (callers cap scale / angle first, so
 *  that case should not arise). */
export function clampTemplateSpot(
  shapeKey: string,
  x: number,
  y: number,
  scale: number,
  rotDeg: number,
): { x: number; y: number } {
  const e = templateOutlineExtents(shapeKey, scale, rotDeg);
  const loX = SLAB_MARGIN - e.minX;
  const hiX = 100 - SLAB_MARGIN - e.maxX;
  const loY = SLAB_MARGIN - e.minY;
  const hiY = 100 - SLAB_MARGIN - e.maxY;
  return {
    x: loX > hiX ? (loX + hiX) / 2 : Math.max(loX, Math.min(hiX, x)),
    y: loY > hiY ? (loY + hiY) / 2 : Math.max(loY, Math.min(hiY, y)),
  };
}

/** Some shapes suit some material: small fine pieces shine as ring
 *  faces, big clean material suits bangles, and so on. */
export function shapeFitBonus(
  shapeKey: string,
  colorKey: string,
  textureKey: string,
  flawKey: string,
): number {
  if (shapeKey === "ring-face" && textureByKey(textureKey).clarity > 0.7) return 1.25;
  if (shapeKey === "bangle" && flawByKey(flawKey).mult >= 1) return 1.2;
  if (shapeKey === "wu-shi-pai" && flawKey === "perfect") return 1.3;
  if (shapeKey === "bai-cai" && (colorKey === "chun-dai-cai" || colorKey === "huang-jia-lv" || colorKey === "si-cai" || colorKey === "hong-jia-lv")) return 1.35;
  if (shapeKey === "shou-tao" && (colorKey === "pink-violet" || colorKey === "red" || colorKey === "tao-hong" || colorKey === "fen-chun")) return 1.3;
  if (shapeKey === "lian-hua" && (colorKey === "qing-shui" || colorKey === "piao-lan-hua" || colorKey === "hu-shui" || colorKey === "bing-lan")) return 1.25;
  if (shapeKey === "fu-gua" && (colorKey === "yellow" || colorKey === "mi-tang" || colorKey === "ji-you-huang" || colorKey === "sa-jin")) return 1.25;
  if (shapeKey === "shan-shui" && (colorKey === "wu-ji" || colorKey === "piao-lan-hua" || colorKey === "shui-cao" || colorKey === "yan-hui")) return 1.3;
  if (shapeKey === "cat" && (colorKey === "nai-bai" || colorKey === "ju-huang")) return 1.25;
  if (shapeKey === "cat-paw" && (colorKey === "tao-hong" || colorKey === "pink-violet" || colorKey === "fen-chun")) return 1.25;
  if (shapeKey === "beads" && (colorKey === "man-lv" || colorKey === "cui-lv")) return 1.2;
  if (shapeKey === "bangle" && (colorKey === "man-lv" || colorKey === "chun-dai-cai" || colorKey === "si-cai")) return 1.25;
  if (shapeKey === "mu-dan" && (colorKey === "pink-violet" || colorKey === "violet" || colorKey === "tao-hong" || colorKey === "hong-zi" || colorKey === "mei-gui-zi")) return 1.3;
  if (shapeKey === "mei-hua" && (colorKey === "pink-violet" || colorKey === "tao-hong" || colorKey === "fen-chun" || colorKey === "red")) return 1.3;
  if (shapeKey === "pu-tao" && (colorKey === "violet" || colorKey === "qie-zi" || colorKey === "lan-zi" || colorKey === "huang-jia-zi")) return 1.3;
  if (shapeKey === "shi-zi" && (colorKey === "ju-huang" || colorKey === "red" || colorKey === "ji-guan-hong" || colorKey === "zao-hong")) return 1.3;
  if (shapeKey === "yu-tu" && (colorKey === "nai-bai" || colorKey === "white-ice" || colorKey === "wu-se")) return 1.3;
  if (shapeKey === "xiong-mao" && (colorKey === "wu-ji" || colorKey === "nai-bai" || colorKey === "hei-bing")) return 1.3;
  if (shapeKey === "da-xiang" && (colorKey === "yan-hui" || colorKey === "you-qing" || colorKey === "hui-lv")) return 1.25;
  if (shapeKey === "yu-yu" && (colorKey === "lan-shui" || colorKey === "qing-shui" || colorKey === "hu-shui" || colorKey === "shen-hai-lan")) return 1.25;
  if (shapeKey === "hu-die" && (colorKey === "chun-dai-cai" || colorKey === "san-cai" || colorKey === "si-cai" || colorKey === "hong-jia-lv")) return 1.3;
  if (shapeKey === "yuan-bao" && (colorKey === "yellow" || colorKey === "mi-tang" || colorKey === "ji-you-huang" || colorKey === "sa-jin")) return 1.3;
  if (shapeKey === "yu-bi" && (colorKey === "white-ice" || colorKey === "wu-se" || colorKey === "qing-shui" || colorKey === "bing-lan")) return 1.25;
  if (shapeKey === "yu-suo" && (colorKey === "red" || colorKey === "tao-hong" || colorKey === "ji-guan-hong")) return 1.25;
  if (shapeKey === "xiang-lu" && (colorKey === "mo-cui" || colorKey === "hei-bing" || colorKey === "wu-ji")) return 1.25;
  if (shapeKey === "yu-shan" && (colorKey === "piao-hua" || colorKey === "piao-lan-hua" || colorKey === "wu-ji" || colorKey === "shui-cao")) return 1.3;
  return 1;
}

/** Visitor coins: while a piece is on display, visitors who stop to admire
 *  it leave coins in a pile at its pedestal. Pricier pieces draw richer
 *  tips; the pile stops growing at the cap, so it pays to walk the hall
 *  and collect. Shared by server (authoritative) and client (live tick).
 *
 *  Online vs offline: while the player is in the game the piles keep
 *  growing without a time limit. Once they leave, accrual only runs for
 *  OFFLINE_GRACE_MINUTES more and the whole offline take is capped at
 *  offlineCoinCap() — so sleeping overnight no longer mints a fortune,
 *  but coming back and staying online resumes the steady drip. */
export function coinRatePerMinute(
  value: number,
  museumLevel = 0,
  totalDonated = 0,
  reputation = 0,
): number {
  return (
    (0.5 + value * 0.002) *
    museumTipMultiplier(museumLevel) *
    donorTipMultiplier(totalDonated) *
    reputationTipMultiplier(reputation)
  );
}

export function coinCap(value: number): number {
  return Math.max(60, Math.round(value * 0.3));
}

/** How long visitor coins keep accruing after the player leaves. */
export const OFFLINE_GRACE_MINUTES = 30;

/** Hard cap on one offline stretch's museum coins, however long the
 *  player was away: 2% of the collection's value, at least 500. */
export function offlineCoinCap(museumValue: number): number {
  return Math.max(500, Math.round(museumValue * 0.02));
}

/** Exact (fractional) coins waiting at a pedestal since `sinceMs`. */
export function pendingCoins(
  value: number,
  sinceMs: number,
  nowMs: number,
  museumLevel = 0,
  totalDonated = 0,
  reputation = 0,
): number {
  const minutes = Math.max(0, (nowMs - sinceMs) / 60_000);
  return Math.min(
    coinCap(value),
    coinRatePerMinute(value, museumLevel, totalDonated, reputation) * minutes,
  );
}

export function colorByKey(key: string): JadeColor {
  return COLORS.find((c) => c.key === key) ?? COLORS[0]!;
}
export function textureByKey(key: string): Texture {
  return TEXTURES.find((t) => t.key === key) ?? TEXTURES.find((t) => t.key === "nuo")!;
}
export function flawByKey(key: string): Flaw {
  return FLAWS.find((f) => f.key === key) ?? FLAWS[1]!;
}
export function fieldByKey(key: string): StoneField | undefined {
  return FIELDS.find((f) => f.key === key);
}

/** How an origin is named in prose: Myanmar pits are 场口， everywhere
 *  else it is country + place, e.g. 帕敢场口 / 中国·和田 / 日本·糸鱼川. */
export function fieldOriginLabel(field: StoneField): string {
  return field.area === "缅甸翡翠"
    ? `${field.name}场口`
    : `${field.country}·${field.name}`;
}

/** Full origin line: country · locality · kind of jade. */
export function fieldPlaceLabel(field: StoneField): string {
  return `${field.country} · ${field.locality} · ${field.kind}`;
}
export function shapeByKey(key: string): Shape | undefined {
  return SHAPES.find((s) => s.key === key);
}
