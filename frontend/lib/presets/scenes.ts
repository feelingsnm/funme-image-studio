/** [5] 环境氛围 preset · 季节 / 场景 / 节日 三段拆分 */
import type {
  Festival,
  Season,
  SceneSetting,
  SceneryTag,
} from "../types";

export interface SceneSettingPreset {
  id: SceneSetting;
  labelZh: string;
}

export const SCENE_SETTING_PRESETS: SceneSettingPreset[] = [
  { id: "indoor", labelZh: "室内" },
  { id: "outdoor", labelZh: "户外" },
];

// ============================================================
// 季节 · 单选
// ============================================================
export interface SeasonPreset {
  id: Season;
  labelZh: string;
  phraseEn: string;
}

export const SEASON_PRESETS: SeasonPreset[] = [
  { id: "spring", labelZh: "春", phraseEn: "on a fresh spring afternoon" },
  { id: "summer", labelZh: "夏", phraseEn: "in the heat of summer" },
  { id: "autumn", labelZh: "秋", phraseEn: "on a crisp autumn afternoon" },
  { id: "winter", labelZh: "冬", phraseEn: "during a cold winter day" },
];

// ============================================================
// 场景地点 · 多选
// ============================================================
export interface SceneryTagPreset {
  id: SceneryTag;
  labelZh: string;
  phraseEn: string;
  /** 仅在某种 setting 下显示(undefined 表示通用) */
  setting?: SceneSetting;
}

export const SCENERY_TAG_PRESETS: SceneryTagPreset[] = [
  // 户外
  { id: "street", labelZh: "街头", phraseEn: "on a busy city street", setting: "outdoor" },
  { id: "beach", labelZh: "海边", phraseEn: "by the seaside with soft sand", setting: "outdoor" },
  { id: "park", labelZh: "公园", phraseEn: "in a leafy urban park", setting: "outdoor" },
  { id: "rooftop", labelZh: "天台", phraseEn: "on a city rooftop with skyline backdrop", setting: "outdoor" },
  { id: "party", labelZh: "派对", phraseEn: "at a lively outdoor gathering", setting: "outdoor" },
  // 室内
  { id: "cafe", labelZh: "咖啡店", phraseEn: "inside a cozy café with warm lighting", setting: "indoor" },
  { id: "studio", labelZh: "摄影棚", phraseEn: "in a clean photo studio", setting: "indoor" },
  { id: "bedroom", labelZh: "卧室", phraseEn: "in a softly-lit bedroom", setting: "indoor" },
  { id: "kitchen", labelZh: "厨房", phraseEn: "in a bright modern kitchen", setting: "indoor" },
  { id: "office", labelZh: "办公空间", phraseEn: "in a modern minimalist workspace", setting: "indoor" },
  { id: "mall", labelZh: "商场", phraseEn: "inside a bright modern shopping mall", setting: "indoor" },
  { id: "subway", labelZh: "地铁站", phraseEn: "inside a subway station with moving crowd", setting: "indoor" },
];

// ============================================================
// 节日 · 单选
// ============================================================
export interface FestivalPreset {
  id: Festival;
  labelZh: string;
  phraseEn: string;
  emoji: string;
}

export const FESTIVAL_PRESETS: FestivalPreset[] = [
  {
    id: "lunar_new_year",
    labelZh: "春节",
    phraseEn: "during the Lunar New Year with red lanterns and festive decor",
    emoji: "🧧",
  },
  {
    id: "valentine",
    labelZh: "情人节",
    phraseEn: "during Valentine's Day with rose-tinted romantic atmosphere",
    emoji: "💝",
  },
  {
    id: "summer_festival",
    labelZh: "夏日音乐节",
    phraseEn: "at a vibrant summer music festival with stage lights",
    emoji: "🎪",
  },
  {
    id: "halloween",
    labelZh: "万圣节",
    phraseEn: "during Halloween night with carved pumpkins and warm orange glow",
    emoji: "🎃",
  },
  {
    id: "thanksgiving",
    labelZh: "感恩节",
    phraseEn: "during a Thanksgiving gathering with golden autumn warmth",
    emoji: "🍂",
  },
  {
    id: "christmas",
    labelZh: "圣诞节",
    phraseEn: "during Christmas with string lights and snowy decor",
    emoji: "🎄",
  },
  {
    id: "new_year",
    labelZh: "跨年",
    phraseEn: "during a New Year's Eve countdown with confetti and city lights",
    emoji: "🎆",
  },
];
