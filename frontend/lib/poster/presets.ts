/** 海报板块 · 场景 preset(phraseEn 直接拼进 image_edit prompt) */
import type { ChipOption } from "@/components/ui/chip-picker";

export const SCENE_PRESETS: ChipOption[] = [
  { id: "coachella", labelZh: "Coachella 音乐节", phraseEn: "a vibrant Coachella music festival at golden-hour sunset with a big crowd, palm trees, a stage and a ferris wheel" },
  { id: "beach", labelZh: "阳光海滩", phraseEn: "a bright sunny tropical beach with turquoise water and soft sand" },
  { id: "city-night", labelZh: "城市夜景", phraseEn: "a neon-lit city street at night with warm bokeh lights" },
  { id: "studio", labelZh: "纯色棚拍", phraseEn: "a clean studio backdrop with a soft warm gradient and gentle shadows" },
];
