/** [8] 输出比例 preset */
import type { AspectRatio } from "../types";

export interface AspectPreset {
  id: AspectRatio;
  labelZh: string;
  /** 用于平台引导 */
  platformHint: string;
  /** CSS aspect-ratio 值 */
  cssRatio: string;
}

export const ASPECT_PRESETS: AspectPreset[] = [
  { id: "9:16", labelZh: "竖屏 9:16", platformHint: "TikTok / Story / Reels", cssRatio: "9 / 16" },
  { id: "4:5", labelZh: "竖图 4:5", platformHint: "Instagram Feed", cssRatio: "4 / 5" },
  { id: "1:1", labelZh: "正方 1:1", platformHint: "Instagram / Amazon 主图", cssRatio: "1 / 1" },
  { id: "16:9", labelZh: "横屏 16:9", platformHint: "YouTube / 横版广告", cssRatio: "16 / 9" },
  { id: "2:3", labelZh: "竖版 2:3", platformHint: "Pinterest / 海报", cssRatio: "2 / 3" },
];
