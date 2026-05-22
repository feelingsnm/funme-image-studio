/** [6] 电影语言 preset · 镜头 / 光线 / 拍摄风格 各 6-8 项 + 自定义 */
import type { ShootingStyle } from "../types";

export interface LensPreset {
  id: string;
  labelZh: string;
  phraseEn: string;
}

export const LENS_PRESETS: LensPreset[] = [
  { id: "24mm", labelZh: "24mm 超广角", phraseEn: "24mm ultra-wide lens with cinematic scope" },
  { id: "35mm", labelZh: "35mm 广角", phraseEn: "35mm wide lens capturing more environment" },
  { id: "50mm", labelZh: "50mm 标准", phraseEn: "50mm standard lens, true-to-eye perspective" },
  { id: "85mm", labelZh: "85mm 长焦", phraseEn: "85mm telephoto lens with natural compression" },
  { id: "135mm", labelZh: "135mm 长焦", phraseEn: "135mm telephoto with strong subject isolation" },
  { id: "macro", labelZh: "微距", phraseEn: "macro lens with extreme close-up detail" },
  { id: "tilt_shift", labelZh: "移轴", phraseEn: "tilt-shift lens with selective focus plane" },
  { id: "fisheye", labelZh: "鱼眼", phraseEn: "fisheye lens with circular distortion" },
];

export interface LightingPreset {
  id: string;
  labelZh: string;
  phraseEn: string;
}

export const LIGHTING_PRESETS: LightingPreset[] = [
  { id: "golden_hour", labelZh: "黄昏暖光", phraseEn: "warm golden-hour light with amber rim highlights" },
  { id: "soft_window", labelZh: "柔和窗光", phraseEn: "soft natural window light" },
  { id: "blue_hour", labelZh: "蓝调时刻", phraseEn: "moody blue-hour twilight ambience" },
  { id: "neon_night", labelZh: "霓虹夜色", phraseEn: "moody neon night lighting with color contrast" },
  { id: "studio_clean", labelZh: "影棚均匀", phraseEn: "clean even studio lighting" },
  { id: "overcast", labelZh: "阴天柔光", phraseEn: "soft overcast daylight without harsh shadows" },
  { id: "hard_sun", labelZh: "正午硬光", phraseEn: "hard midday sun with deep shadows and high contrast" },
  { id: "candle", labelZh: "烛光暖调", phraseEn: "warm candle-lit intimate glow" },
];

export interface DepthPreset {
  id: string;
  labelZh: string;
  phraseEn: string;
}

export const DEPTH_PRESETS: DepthPreset[] = [
  { id: "shallow", labelZh: "浅景深", phraseEn: "shallow depth of field with creamy bokeh" },
  { id: "medium", labelZh: "中景深", phraseEn: "medium depth of field, subject clearly separated" },
  { id: "deep", labelZh: "深景深", phraseEn: "deep depth of field, environment in focus" },
];

export interface ShootingStylePreset {
  id: string;
  labelZh: string;
  phraseEn: ShootingStyle;
}

export const SHOOTING_STYLE_PRESETS: ShootingStylePreset[] = [
  { id: "commercial", labelZh: "商业摄影", phraseEn: "polished commercial photography composition" },
  { id: "candid", labelZh: "抓拍感", phraseEn: "candid documentary feel with slight framing imperfections" },
  { id: "editorial", labelZh: "时尚大片", phraseEn: "high-fashion editorial composition" },
  { id: "street", labelZh: "街拍", phraseEn: "raw street-photography aesthetic with natural framing" },
  { id: "film", labelZh: "胶片纪实", phraseEn: "film documentary style with organic grain" },
  { id: "minimal", labelZh: "极简静物", phraseEn: "minimalist still-life composition with negative space" },
  { id: "cinematic", labelZh: "电影感", phraseEn: "cinematic widescreen composition with anamorphic feel" },
  { id: "lifestyle", labelZh: "生活感", phraseEn: "warm lifestyle photography with everyday authenticity" },
];
