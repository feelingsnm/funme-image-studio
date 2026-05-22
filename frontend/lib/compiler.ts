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
  const copySection = sel.copy.enabled ? buildCopySection(sel) : "";
  const negs = INTENT_NEGATIVES[intentId];
  const negativeSection = negs.length ? negs.join(", ") + "." : "";

  if (!sel.subject.hasPerson) {
    droppedFields.push("subject.* (hasPerson=false)");
  }

  const paragraphs = [
    intentSection,
    productSection,
    momentSection,
    subjectSection,
    sceneSection,
    cinematicSection,
    copySection,
    negativeSection,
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

function buildProductSection(sel: ModuleSelection, intentId: GenerateIntentId): string {
  const { referenceLock, productDirection } = sel;
  const parts: string[] = [];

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

  // 产品占比 · 用户填了就用用户原文,否则走 intent 默认 persistence
  const scaleHint = productDirection.scaleHint?.trim();
  if (scaleHint) {
    parts.push(`Product presence: ${scaleHint}.`);
  } else {
    parts.push(INTENT_PRODUCT_PERSISTENCE[intentId]);
  }

  // 禁止变形(锁死)
  if (referenceLock.forbiddenChanges.length) {
    parts.push(
      `The product must never appear as: ${referenceLock.forbiddenChanges.join(", ")}.`
    );
  }

  return parts.join(" ");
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
