/** [9] 高级控制 preset */
import type { GenerationCount, RealismLevel, ReferenceKind } from "../types";

export interface CountOption {
  value: GenerationCount;
  labelZh: string;
  /** 单价 USD,展示用 */
  unitCostUsd: number;
}

export const COUNT_OPTIONS: CountOption[] = [
  { value: 1, labelZh: "1 张", unitCostUsd: 0.26 },
  { value: 2, labelZh: "2 张", unitCostUsd: 0.26 },
  { value: 4, labelZh: "4 张", unitCostUsd: 0.26 },
  { value: 8, labelZh: "8 张", unitCostUsd: 0.26 },
];

export interface RealismOption {
  id: RealismLevel;
  labelZh: string;
  phraseEn: string;
}

export const REALISM_OPTIONS: RealismOption[] = [
  {
    id: "standard",
    labelZh: "标准",
    phraseEn: "authentic skin texture with subtle facial asymmetry",
  },
  {
    id: "enhanced",
    labelZh: "增强",
    phraseEn:
      "authentic skin texture with visible pores, tiny imperfections and natural sweat sheen",
  },
  {
    id: "raw",
    labelZh: "原生无修",
    phraseEn:
      "raw unretouched skin with visible texture, no smoothing, natural blemishes preserved",
  },
  {
    id: "editorial",
    labelZh: "杂志大片",
    phraseEn:
      "editorial-magazine grade skin with light retouching, subtle highlights, polished but believable",
  },
  {
    id: "film",
    labelZh: "胶片复古",
    phraseEn:
      "vintage film-stock skin tone with warm grain, soft halation and analog imperfections",
  },
  {
    id: "documentary",
    labelZh: "纪实强真实",
    phraseEn:
      "documentary-photo realism with strong skin texture, pores, fine lines and natural lighting flaws",
  },
];

export interface ReferenceKindOption {
  id: ReferenceKind;
  labelZh: string;
  /** 编译进 prompt 的英文用途说明 */
  phraseEn: string;
}

export const REFERENCE_KIND_OPTIONS: ReferenceKindOption[] = [
  { id: "composition", labelZh: "参考构图", phraseEn: "use as composition reference" },
  { id: "lighting", labelZh: "参考光线", phraseEn: "use as lighting reference" },
  { id: "style", labelZh: "参考风格", phraseEn: "use as overall style reference" },
];

/** 最多几张参考图 */
export const MAX_REFERENCE_IMAGES = 3;
