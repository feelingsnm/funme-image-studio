/**
 * Semantic Compiler · 前端预览版
 *
 * 把 9 模块 ModuleSelection 编译成 ≤300 token 的导演 prompt。
 * 不再有"骨架 + override + negative" 三层堆叠 —— intent 选模板,7 个变量插值。
 *
 * 关键设计:
 * - intent=ecom_clean 时整个 [Human Narrative] 段省略
 * - backgroundBlur / styleStrength 等 @uiOnly 字段不入 prompt,只记到 droppedFields
 * - 后端真 compiler 必须输出相同形态,这份是契约
 */

import type {
  CompiledPrompt,
  ModuleSelection,
} from "./types";
import {
  FESTIVAL_PRESETS,
  SCENERY_TAG_PRESETS,
  SEASON_PRESETS,
} from "./presets/scenes";
import { POSITION_LABEL_MAP } from "./presets/copy";
import { REALISM_OPTIONS } from "./presets/advanced";

// ============================================================
// 4 个 mode 模板
// ============================================================

/** v1a generate 系 + v1b/v1c edit 系 */
type IntentId =
  | "product_hero"
  | "lifestyle"
  | "mood"
  | "ecom_clean"
  | "replace_background"
  | "restore"
  | "add_object"
  | "stylize";

/** generate 系 intent(v1a 实际启用) */
type GenerateIntentId = "product_hero" | "lifestyle" | "mood" | "ecom_clean";

const INTENT_OPENINGS: Record<GenerateIntentId, string> = {
  product_hero:
    "A nearby photographer captures a product-focused commercial moment with crisp clarity.",
  lifestyle:
    "The image feels like a naturally captured lifestyle moment, emotionally believable rather than staged.",
  mood:
    "The photograph captures a quiet emotional pause with cinematic atmosphere and observational framing.",
  ecom_clean:
    "A clean editorial product shot on a softly-lit minimalist background.",
};

const INTENT_PRODUCT_PERSISTENCE: Record<GenerateIntentId, string> = {
  product_hero:
    "The product remains the visual hero of the frame, noticeably sharper and more detailed than the surrounding elements.",
  lifestyle:
    "The product remains clean, realistic, and naturally integrated into the scene without overpowering the emotional atmosphere.",
  mood:
    "The product remains naturally visible and emotionally integrated into the scene, never floating outside the moment.",
  ecom_clean:
    "The product is centered, perfectly lit, and rendered with full structural clarity.",
};

const INTENT_NEGATIVES: Record<GenerateIntentId, string[]> = {
  product_hero: [
    "Avoid plastic skin",
    "avoid beauty-filter aesthetics",
    "avoid hyper-symmetrical facial structure",
  ],
  lifestyle: [],
  mood: [
    "Avoid fashion-model stiffness",
    "avoid generated-looking anatomy",
    "avoid artificial cinematic exaggeration",
  ],
  ecom_clean: [
    "Avoid distracting background elements",
    "avoid harsh shadows",
    "avoid color casts on the product",
  ],
};

const PRESET_INTENT_IDS = new Set<IntentId>([
  "product_hero",
  "lifestyle",
  "mood",
  "ecom_clean",
  "replace_background",
  "restore",
  "add_object",
  "stylize",
]);

const GENERATE_INTENT_IDS = new Set<GenerateIntentId>([
  "product_hero",
  "lifestyle",
  "mood",
  "ecom_clean",
]);

/** 把任意 intent 字符串 normalize 成 generate intent id
 *  - 命中 generate 4 类 → 直接用
 *  - 命中 edit 4 类(v1b/v1c) → 当前 v1a Compiler 走 lifestyle fallback
 *  - 自定义 / 未命中 → lifestyle
 */
function normalizeIntent(intent: string): GenerateIntentId {
  return GENERATE_INTENT_IDS.has(intent as GenerateIntentId)
    ? (intent as GenerateIntentId)
    : "lifestyle";
}

// ============================================================
// 字段稀释清理 · 这些字段绝不进 prompt
// ============================================================

const UI_ONLY_FIELDS = [
  "advanced.backgroundBlur",
  "advanced.styleStrength",
] as const;

// P0-A.3 · INTENT 导演调度规则
// intent 不只是开场句模板,还是"模块互斥控制器":
//   lifestyle / mood : 情绪流图,文字叠加破调性 → 强制 mute copy
//   product_hero     : 产品优先,moment 情绪可能抢戏 → 弱化(就地在 build 里处理)
//   ecom_clean       : 已在 build_subject / build_moment 实现(mute hasPerson=false 时整段)
const INTENT_MUTE_COPY = new Set<GenerateIntentId>(["lifestyle", "mood"]);

// ============================================================
// 编译主入口
// ============================================================

export function compileSelection(sel: ModuleSelection): CompiledPrompt {
  const droppedFields: string[] = [...UI_ONLY_FIELDS];

  const intentId = normalizeIntent(sel.intent);
  const isCustomIntent = !PRESET_INTENT_IDS.has(sel.intent as IntentId);

  // 自定义意图:用 lifestyle 作底模板,把用户原文当作 intent override 句追加
  const baseOpening = INTENT_OPENINGS[intentId];
  const intentSection = isCustomIntent
    ? `${baseOpening} The intended visual mood: ${sel.intent}.`
    : baseOpening;

  const productSection = buildProductSection(sel, intentId);
  const momentSection = buildMomentSection(sel, intentId);
  // subject 仅在 hasPerson=false 时省略;ecom_clean intent 不再强制丢弃
  const subjectSection = !sel.subject.hasPerson ? "" : buildSubjectSection(sel);
  const sceneSection = buildSceneSection(sel);
  const cinematicSection = buildCinematicSection(sel);

  // P0-A.3 · intent 互斥:lifestyle / mood 情绪流图自动 mute copy(文字叠加破调性)
  let copySection = "";
  if (sel.copy.enabled) {
    if (INTENT_MUTE_COPY.has(intentId)) {
      droppedFields.push(
        `copy.* (auto-muted by intent=${intentId} · 情绪流图不适合文字叠加)`
      );
    } else {
      copySection = buildCopySection(sel);
    }
  }

  const negs = INTENT_NEGATIVES[intentId];
  const negativeSection = negs.length ? negs.join(", ") + "." : "";

  if (!sel.subject.hasPerson) {
    droppedFields.push("subject.* (hasPerson=false)");
  }

  // P0-A.2 改动 · 段落顺序重排:主体形态优先吃 attention 头部,intent 改作"染色"最后做
  // 原顺序:intent → product → moment → subject → scene → cinematic → copy → negative
  // 新顺序:product → subject → cinematic → scene → moment → intent → copy → negative
  // 理由:gpt-image-1 对句首 attention 最强,先锁主体形态再做情绪染色,降低变形
  const paragraphs = [
    productSection,     // 1. 主体形态 · 最高 attention 优先级
    subjectSection,     // 2. 人物形态(若有)
    cinematicSection,   // 3. 镜头 / 光线 / 景深 · 视觉骨架
    sceneSection,       // 4. 环境
    momentSection,      // 5. 瞬间(动作)
    intentSection,      // 6. 整体气质染色
    copySection,        // 7. 文字叠加(若有)
    negativeSection,    // 8. 反向断言(已精简)
  ].filter((s) => s.length > 0);

  const finalPrompt = paragraphs.join("\n\n");

  return {
    finalPrompt,
    templateId: sel.intent,
    estimatedTokens: estimateTokens(finalPrompt),
    sections: {
      intent: intentSection,
      product: productSection,
      moment: momentSection,
      subject: subjectSection,
      scene: sceneSection,
      cinematic: cinematicSection,
      copy: copySection,
      negative: negativeSection,
    },
    droppedFields,
  };
}

// ============================================================
// 各段构造
// ============================================================

/**
 * 主体形态段 · 历史名 "product",实际按 referenceLock.referenceType 切换语义
 * (对齐 decisions §D2c:「产品方向」= 「参考主体的表达方向」,5 类共用)。
 *
 * 段头随 5 类切换:
 *   product       → "The featured product is..."
 *   scene         → "The reference scene shows..."
 *   portrait      → "The reference portrait shows..."
 *   vintage_photo → "The reference is a vintage photo of..."
 *   other         → "The reference image shows..."
 *
 * 表达方向(highlight / usage / custom)、占比、禁止变形 5 类通用。
 */
function buildProductSection(sel: ModuleSelection, intentId: GenerateIntentId): string {
  const { referenceLock, productDirection } = sel;
  const parts: string[] = [];
  const refType = referenceLock.referenceType ?? "product";

  // === 主体描述头(按 referenceType 切换语义) ===
  if (refType === "product") {
    const productNoun = referenceLock.productType || "the product";
    const colors = referenceLock.colorScheme.join(" and ");
    parts.push(
      `The featured product is a ${colors ? colors + " " : ""}${productNoun}.`
    );
    if (referenceLock.preservedSubject.length) {
      parts.push(
        `It must keep these structural features: ${referenceLock.preservedSubject.join(", ")}.`
      );
    }
    if (referenceLock.logoText) {
      parts.push(
        `The "${referenceLock.logoText}" wordmark must face the camera, sharp and undistorted.`
      );
    }
    if (referenceLock.screenText) {
      parts.push(
        `The product's display reads "${referenceLock.screenText}" in correct, non-mirrored orientation.`
      );
    }
  } else if (refType === "scene") {
    parts.push(
      `The reference scene shows ${referenceLock.sceneType || "a styled reference environment"}.`
    );
    if (referenceLock.lightingMood) {
      parts.push(`Lighting mood: ${referenceLock.lightingMood}.`);
    }
    if (referenceLock.colorPalette?.length) {
      parts.push(`Color palette: ${referenceLock.colorPalette.join(" and ")}.`);
    }
    if (referenceLock.styleHint) {
      parts.push(`Style reference: ${referenceLock.styleHint}.`);
    }
    if (referenceLock.preservedSubject.length) {
      parts.push(
        `It must keep these elements: ${referenceLock.preservedSubject.join(", ")}.`
      );
    }
  } else if (refType === "portrait") {
    parts.push(
      `The reference portrait shows ${referenceLock.subjectType || "the original person"}.`
    );
    if (referenceLock.ageRange) {
      parts.push(`Age range: ${referenceLock.ageRange}.`);
    }
    if (referenceLock.gender) {
      parts.push(`Gender presentation: ${referenceLock.gender}.`);
    }
    if (referenceLock.outfit) {
      parts.push(`Outfit: ${referenceLock.outfit}.`);
    }
    if (referenceLock.keyFeatures?.length) {
      parts.push(`Key features to preserve: ${referenceLock.keyFeatures.join(", ")}.`);
    }
    if (referenceLock.preservedSubject.length) {
      parts.push(
        `It must keep these features: ${referenceLock.preservedSubject.join(", ")}.`
      );
    }
  } else if (refType === "vintage_photo") {
    parts.push(
      `The reference is a vintage photo of ${referenceLock.freeformDescription || "the original subject"}.`
    );
    if (referenceLock.era) {
      parts.push(`Photo era: ${referenceLock.era}.`);
    }
    if (referenceLock.damageType?.length) {
      parts.push(`Visible damage: ${referenceLock.damageType.join(", ")}.`);
    }
    if (referenceLock.restorationHints) {
      parts.push(`Restoration direction: ${referenceLock.restorationHints}.`);
    }
    if (referenceLock.preservedSubject.length) {
      parts.push(
        `It must keep these elements: ${referenceLock.preservedSubject.join(", ")}.`
      );
    }
  } else {
    // other · 兜底走自由描述
    parts.push(
      `The reference image shows ${referenceLock.freeformDescription || "the uploaded subject"}.`
    );
    if (referenceLock.preservedSubject.length) {
      parts.push(
        `It must keep these elements: ${referenceLock.preservedSubject.join(", ")}.`
      );
    }
  }

  // === 表达方向(productDirection · 5 类通用,§D2c) ===
  if (productDirection.highlightFeature) {
    parts.push(`Highlight: ${productDirection.highlightFeature}.`);
  }

  if (productDirection.usageMode) {
    parts.push(`Usage context: ${productDirection.usageMode}.`);
  }

  // 通用自定义补充(可填产品/人物/其它)
  if (productDirection.customText) {
    parts.push(`Additional direction: ${productDirection.customText}.`);
  }

  // 主体占比 · 用户填了就用用户原文;product 类型未填时走 intent 默认 persistence,
  // 其它类型未填则不强加"产品占比"(对场景/人像语义不成立)。
  const scaleHint = productDirection.scaleHint?.trim();
  if (refType === "product") {
    if (scaleHint) {
      parts.push(`Product presence: ${scaleHint}.`);
    } else {
      parts.push(INTENT_PRODUCT_PERSISTENCE[intentId]);
    }
  } else if (scaleHint) {
    parts.push(`Subject presence: ${scaleHint}.`);
  }

  // 禁止变形 · P0-A.1 改动:gpt-image-1 是 transformer 不是 diffusion,
  // negative 词会被 attend 到正向语义,反而生成更多"错误对象"。
  // 修法:最多取前 2 条最致命的,用反向断言("NOT a X")替代否定列表。
  // 自动剥掉用户输入里的 "no " 前缀,避免拼出 "NOT a no X" 双重否定。
  if (referenceLock.forbiddenChanges.length) {
    const top = referenceLock.forbiddenChanges
      .slice(0, 2)
      .map(stripNoPrefix)
      .filter((s) => s.length > 0);
    // 去掉冠词 "a" —— forbiddenChanges 可能是复数/不可数(如 "added people"/"readable text"),
    // 加 "a" 会拼出 "NOT a added people" 这种病句;去冠词后各类名词都通顺。
    if (top.length === 1) {
      parts.push(`Critical: this is NOT ${top[0]}.`);
    } else if (top.length === 2) {
      parts.push(`Critical: this is NOT ${top[0]} or ${top[1]}.`);
    }
  }

  return parts.join(" ");
}

/** 剥 forbiddenChanges 条目里常见的 "no "/"avoid "/"never " 前缀 */
function stripNoPrefix(s: string): string {
  const stripped = s.trim();
  const prefixes = ["no ", "No ", "NO ", "avoid ", "Avoid ", "never ", "Never "];
  for (const p of prefixes) {
    if (stripped.startsWith(p)) return stripped.slice(p.length).trim();
  }
  return stripped;
}

function buildMomentSection(sel: ModuleSelection, _intentId: GenerateIntentId): string {
  // moment 仅在 hasPerson=false(无主体)时省略,intent 不再强制丢弃
  if (!sel.subject.hasPerson) return "";
  if (!sel.moment) return "";
  // moment 直接是 phraseEn(preset 或自定义),首字母大写后加句号
  const m = sel.moment.trim();
  return m.charAt(0).toUpperCase() + m.slice(1).replace(/\.$/, "") + ".";
}

function buildSubjectSection(sel: ModuleSelection): string {
  const { subject } = sel;
  const parts: string[] = [];

  if (subject.personType) {
    parts.push(subject.personType);
  }
  if (subject.outfit) {
    parts.push(`wearing ${subject.outfit}`);
  }
  if (subject.handGesture) {
    parts.push(subject.handGesture);
  }
  if (subject.productRelation) {
    parts.push(subject.productRelation);
  }

  if (!parts.length) return "";
  // 首字母大写
  const sentence = parts.join(", ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
}

function buildSceneSection(sel: ModuleSelection): string {
  const { scene } = sel;
  const parts: string[] = [];

  // 主句:setting + scenery
  const settingPhrase = scene.setting === "indoor" ? "an indoor scene" : "an outdoor scene";
  const sceneryPhrases = scene.scenery
    .map((id) => SCENERY_TAG_PRESETS.find((t) => t.id === id)?.phraseEn)
    .filter((p): p is string => !!p);

  if (sceneryPhrases.length) {
    parts.push(`Set ${sceneryPhrases.join(", and ")}.`);
  } else {
    parts.push(`Set in ${settingPhrase}.`);
  }

  // 季节
  if (scene.season) {
    const seasonPhrase = SEASON_PRESETS.find((p) => p.id === scene.season)?.phraseEn;
    if (seasonPhrase) parts.push(`Captured ${seasonPhrase}.`);
  }

  // 节日
  if (scene.festival) {
    const fp = FESTIVAL_PRESETS.find((p) => p.id === scene.festival)?.phraseEn;
    if (fp) parts.push(`${fp.charAt(0).toUpperCase() + fp.slice(1)}.`);
  }

  // 自定义
  if (scene.customText) parts.push(scene.customText);

  return parts.join(" ");
}

function buildCinematicSection(sel: ModuleSelection): string {
  const { cinematic } = sel;
  const parts: string[] = [];

  if (cinematic.lens) parts.push(`Captured using ${cinematic.lens}`);
  if (cinematic.lighting) parts.push(cinematic.lighting);
  if (cinematic.depthOfField) parts.push(cinematic.depthOfField);
  if (cinematic.filmGrain) parts.push("subtle 35mm film grain texture");
  if (cinematic.shootingStyle) parts.push(cinematic.shootingStyle);

  // 真实感 · 查 REALISM_OPTIONS,未匹配时把用户原文当 phrase
  const realismRaw = sel.advanced.realism?.trim() || "";
  const realismPhrase =
    REALISM_OPTIONS.find((o) => o.id === realismRaw)?.phraseEn ??
    (realismRaw
      ? realismRaw
      : "authentic skin texture with subtle facial asymmetry");
  parts.push(realismPhrase);

  return parts.join(", ") + ".";
}

function buildCopySection(sel: ModuleSelection): string {
  const { copy } = sel;
  if (!copy.enabled || !copy.text) return "";

  // 位置
  let positionPhrase = "";
  if (copy.position === "custom" && copy.customPosition) {
    positionPhrase = `positioned ${copy.customPosition}`;
  } else if (copy.position && copy.position !== "custom") {
    const label = POSITION_LABEL_MAP[copy.position];
    if (label) positionPhrase = `placed at the ${label}`;
  }

  const stylePhrase = copy.style ? ` in a ${copy.style} style` : "";
  const colorPhrase = copy.color ? ` (color ${copy.color})` : "";
  const positionSuffix = positionPhrase ? ` ${positionPhrase}` : "";
  return `Text overlay${stylePhrase}: "${copy.text}"${positionSuffix}${colorPhrase}.`;
}

// ============================================================
// Token 估算 · 词 × 1.3
// ============================================================

export function estimateTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.round(words * 1.3);
}
