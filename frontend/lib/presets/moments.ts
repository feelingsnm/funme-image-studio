/** [3] 捕捉瞬间 preset · 5 个常用动作 + 自定义 */

export interface MomentPreset {
  id: string;
  labelZh: string;
  /** 编译进 prompt 的英文短语 */
  phraseEn: string;
  /** 中文 hint */
  hintZh: string;
}

export const MOMENT_PRESETS: MomentPreset[] = [
  {
    id: "in_use",
    labelZh: "正在使用",
    phraseEn: "actively using the product in a believable way",
    hintZh: "产品功能正在发挥作用的瞬间",
  },
  {
    id: "hand_show",
    labelZh: "手持展示",
    phraseEn: "holding the product close to her face at chest height",
    hintZh: "产品正对镜头,展示卖点",
  },
  {
    id: "passing",
    labelZh: "递给朋友",
    phraseEn: "passing the product to a friend just out of frame",
    hintZh: "社交场景,产品在传递中",
  },
  {
    id: "on_desk",
    labelZh: "放在桌面",
    phraseEn: "the product resting naturally on a surface beside her",
    hintZh: "产品静置,作为生活道具",
  },
  {
    id: "walking_natural",
    labelZh: "行走中自然露出",
    phraseEn: "the product casually visible while she walks through the scene",
    hintZh: "动态画面,产品融入日常",
  },
];
