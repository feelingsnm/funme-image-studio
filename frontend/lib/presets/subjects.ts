/** [4] 主体呈现 preset */

export interface PersonPreset {
  id: string;
  labelZh: string;
  /** 编译进 prompt 的英文短语(替代老项目长 description) */
  phraseEn: string;
}

export const PERSON_PRESETS: PersonPreset[] = [
  {
    id: "east_asian_f",
    labelZh: "东亚女性",
    phraseEn: "a young East Asian woman in her 20s",
  },
  {
    id: "southeast_asian_f",
    labelZh: "东南亚女性",
    phraseEn: "a young Southeast Asian woman in her 20s",
  },
  {
    id: "latin_f",
    labelZh: "拉丁裔女性",
    phraseEn: "a young Latin woman with warm bronze skin",
  },
  {
    id: "white_f",
    labelZh: "白人女性",
    phraseEn: "a young Caucasian woman with fair skin",
  },
  {
    id: "black_f",
    labelZh: "黑人女性",
    phraseEn: "a young Black woman with deep skin tone",
  },
  {
    id: "middle_eastern_f",
    labelZh: "中东女性",
    phraseEn: "a young Middle-Eastern woman with olive skin",
  },
  {
    id: "south_asian_f",
    labelZh: "南亚女性",
    phraseEn: "a young South Asian woman with warm brown skin",
  },
  {
    id: "custom",
    labelZh: "自定义",
    phraseEn: "",
  },
];

export interface OutfitPreset {
  id: string;
  labelZh: string;
  phraseEn: string;
}

export const OUTFIT_PRESETS: OutfitPreset[] = [
  { id: "summer_casual", labelZh: "夏日休闲", phraseEn: "light summer casual outfit in earth tones" },
  { id: "street_style", labelZh: "街头风格", phraseEn: "trendy streetwear with bold accents" },
  { id: "office", labelZh: "通勤简约", phraseEn: "clean minimalist office-friendly outfit" },
  { id: "sport", labelZh: "运动风", phraseEn: "athletic activewear in soft technical fabrics" },
  { id: "elegant", labelZh: "优雅日常", phraseEn: "elegant daily wear with soft drape" },
  { id: "beach", labelZh: "海边度假", phraseEn: "beach-ready resort outfit in light fabrics" },
];

export interface HandGesturePreset {
  id: string;
  labelZh: string;
  phraseEn: string;
}

export const HAND_GESTURE_PRESETS: HandGesturePreset[] = [
  { id: "natural", labelZh: "自然握持", phraseEn: "holding the product with a natural relaxed grip" },
  { id: "show_off", labelZh: "正对镜头展示", phraseEn: "showing the product face-on to the camera" },
  { id: "close_face", labelZh: "靠近脸颊", phraseEn: "the product held close to the cheek" },
  { id: "two_hands", labelZh: "双手捧持", phraseEn: "cradling the product gently with both hands" },
  { id: "casual", labelZh: "随手拿着", phraseEn: "casually carrying the product at one's side" },
];
