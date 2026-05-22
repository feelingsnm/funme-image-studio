/** [1] 拍摄意图 preset · Compiler 模板入口
 *
 *  分两组:
 *  - generate 系(v1a 启用):product_hero / lifestyle / mood / ecom_clean
 *  - edit 系(v1b/v1c 启用,v1a 阶段 UI 不暴露):restore / replace_background / add_object / stylize
 */
import type { Intent } from "../types";

export interface IntentPreset {
  id: Intent;
  labelZh: string;
  /** 中文一句话描述,显示在卡片 */
  descriptionZh: string;
  /** 英文 tooltip,hover 时显示 */
  tooltipEn: string;
  /** 卡片颜色调性 */
  accent: "orange" | "amber" | "rose" | "slate" | "blue" | "violet";
  /** 所属阶段:v1a 立即可用 / v1b 编辑基础 / v1c 编辑扩展 */
  stage: "v1a" | "v1b" | "v1c";
  /** 适用模式 · generate / edit / both */
  mode: "generate" | "edit" | "both";
}

export const INTENT_PRESETS: IntentPreset[] = [
  // === v1a · generate 系(当前焦点) ===
  {
    id: "product_hero",
    labelZh: "产品主角",
    descriptionZh: "商业感 · 产品优先 · 锐利稳定",
    tooltipEn: "Prioritizes commercial polish and product clarity.",
    accent: "orange",
    stage: "v1a",
    mode: "generate",
  },
  {
    id: "lifestyle",
    labelZh: "生活种草",
    descriptionZh: "真实生活感 · 自然社媒风格 · 情绪优先",
    tooltipEn:
      "Prioritizes natural lifestyle realism and emotional atmosphere over strict commercial polish.",
    accent: "amber",
    stage: "v1a",
    mode: "generate",
  },
  {
    id: "mood",
    labelZh: "情绪大片",
    descriptionZh: "电影氛围 · 艺术化 · 更高随机性",
    tooltipEn:
      "Focuses on cinematic atmosphere and emotional storytelling with increased artistic randomness.",
    accent: "rose",
    stage: "v1a",
    mode: "generate",
  },
  {
    id: "ecom_clean",
    labelZh: "电商干净图",
    descriptionZh: "纯净背景 · 主体居中 · 无干扰",
    tooltipEn: "Studio-clean background with the subject centered, minimal distractions.",
    accent: "slate",
    stage: "v1a",
    mode: "generate",
  },
  // === v1b/v1c · edit 系(v1a 阶段 UI 不暴露,接口先就位) ===
  {
    id: "replace_background",
    labelZh: "换背景",
    descriptionZh: "保留主体 · 替换背景到新场景(v1b)",
    tooltipEn: "Keep the subject intact and replace the background with a new scene.",
    accent: "blue",
    stage: "v1b",
    mode: "edit",
  },
  {
    id: "restore",
    labelZh: "老照片修复",
    descriptionZh: "修复划痕 / 褪色 · 主体不变(v1c)",
    tooltipEn:
      "Restore an old photo by removing damage while preserving the original subject.",
    accent: "amber",
    stage: "v1c",
    mode: "edit",
  },
  {
    id: "add_object",
    labelZh: "添加元素",
    descriptionZh: "在原图基础上增加新元素(v1c)",
    tooltipEn: "Add specified new elements to the original image, keeping the rest unchanged.",
    accent: "violet",
    stage: "v1c",
    mode: "edit",
  },
  {
    id: "stylize",
    labelZh: "风格化",
    descriptionZh: "把原图整体改成新风格(v1c)",
    tooltipEn: "Apply an overall style transformation while preserving the main subject.",
    accent: "rose",
    stage: "v1c",
    mode: "edit",
  },
];

/** v1a 阶段实际显示给用户的 intent(用 UI 渲染时 filter 这个) */
export const V1A_INTENT_PRESETS = INTENT_PRESETS.filter((p) => p.stage === "v1a");
