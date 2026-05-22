/** [7] 字体排版 preset · 位置 / 风格 都支持 6-8 项 + 自定义 */
import type { CopyStyle, TextPosition } from "../types";

export interface CopyPositionPreset {
  id: Exclude<TextPosition, "custom">;
  labelZh: string;
}

export const COPY_POSITION_PRESETS: CopyPositionPreset[] = [
  { id: "tl", labelZh: "左上" },
  { id: "top_center", labelZh: "上中" },
  { id: "tr", labelZh: "右上" },
  { id: "center", labelZh: "居中" },
  { id: "bl", labelZh: "左下" },
  { id: "bottom_center", labelZh: "下中" },
  { id: "br", labelZh: "右下" },
];

export interface CopyStylePreset {
  id: string;
  labelZh: string;
  phraseEn: CopyStyle;
}

export const COPY_STYLE_PRESETS: CopyStylePreset[] = [
  { id: "powerful", labelZh: "强力宣告", phraseEn: "bold confident statement style" },
  { id: "trendy", labelZh: "潮流时尚", phraseEn: "trendy modern editorial style" },
  { id: "warm", labelZh: "温暖治愈", phraseEn: "warm friendly tone" },
  { id: "premium", labelZh: "高端质感", phraseEn: "minimal luxury tone" },
  { id: "playful", labelZh: "活泼俏皮", phraseEn: "playful energetic tone" },
  { id: "elegant", labelZh: "优雅书法", phraseEn: "elegant calligraphic serif style" },
  { id: "tech", labelZh: "科技未来", phraseEn: "clean futuristic technical style" },
  { id: "handwrite", labelZh: "手写质感", phraseEn: "casual hand-written brushstroke style" },
];

/** 文案示例,点击可回填 */
export const COPY_EXAMPLES: string[] = [
  "Stay Cool, Shine Bright",
  "Built for Your Everyday",
  "Pocket-Sized Power",
  "Feel the Breeze",
  "Carry Comfort with You",
];

/** 文案位置中文标签(给 compiler / Inspector 用) */
export const POSITION_LABEL_MAP: Record<Exclude<TextPosition, "custom">, string> = {
  tl: "top-left",
  tr: "top-right",
  bl: "bottom-left",
  br: "bottom-right",
  center: "centered",
  top_center: "top center",
  bottom_center: "bottom center",
};
