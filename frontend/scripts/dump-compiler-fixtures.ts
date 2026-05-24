/**
 * Cross-language fixture dumper
 *
 * 跑 4 个 generate intent + 1 个自定义 intent 的 ModuleSelection,
 * 输出 input.json + expected.json,Python 端用这些做逐字 diff 验收。
 *
 * 用法:cd frontend && npx --yes tsx scripts/dump-compiler-fixtures.ts
 * 输出到:../backend/tests/fixtures/compiler/<id>.{input,expected}.json
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { compileSelection } from "../lib/compiler";
import type { ModuleSelection } from "../lib/types";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const OUT_DIR = join(__dirname, "..", "..", "backend", "tests", "fixtures", "compiler");

mkdirSync(OUT_DIR, { recursive: true });

// 共用基础 selection(没填 referenceLock 的 imageFile,JSON 化时它会被剥掉)
function baseSelection(intent: string): ModuleSelection {
  return {
    intent,
    productDirection: {
      scaleHint: "",
      mustSharp: true,
      forbidDistortion: true,
    },
    referenceLock: {
      referenceType: "product",
      imageUrl: "blob:fixture",
      productType: "handheld electric fan",
      colorScheme: ["white", "cream matte"],
      logoText: "funme",
      screenText: "100",
      preservedSubject: [
        "3-blade propeller head fully visible",
        "compact handle body",
      ],
      forbiddenChanges: [
        "no paper fan or folding fan",
        "no melted logo",
      ],
    },
    moment: "actively using the product in a believable way",
    subject: {
      hasPerson: true,
      personType: "a young East Asian woman in her 20s",
      outfit: "light summer casual outfit in earth tones",
      handGesture: "holding the product with a natural relaxed grip",
    },
    scene: {
      setting: "outdoor",
      season: "summer",
      scenery: ["street", "park"],
      festival: "valentine",
      customText: "with a warm street vendor scene in the background",
    },
    cinematic: {
      lens: "85mm telephoto lens with natural compression",
      lighting: "warm golden-hour light with amber rim highlights",
      depthOfField: "shallow depth of field with creamy bokeh",
      filmGrain: true,
      shootingStyle: "candid documentary feel with slight framing imperfections",
    },
    copy: {
      enabled: true,
      text: "Stay Cool, Shine Bright",
      position: "bottom_center",
      style: "trendy modern editorial style",
      color: "warm white",
    },
    aspect: "4:5",
    advanced: {
      n: 4,
      realism: "enhanced",
      backgroundBlur: 60,
      styleStrength: 80,
      referenceImages: [],
    },
  };
}

// ecom_clean 不带 person(intent 内置的预期场景)
function ecomCleanSelection(): ModuleSelection {
  const s = baseSelection("ecom_clean");
  s.subject = { hasPerson: false };
  s.moment = "";
  s.copy = { enabled: false };
  return s;
}

// 自定义 intent(走 lifestyle fallback + 追加 intent override)
function customIntentSelection(): ModuleSelection {
  const s = baseSelection("a dreamy 90s film aesthetic");
  // 删一些字段测试稀疏 selection
  s.subject = {
    hasPerson: true,
    personType: "a young woman in her 20s",
  };
  s.scene = { setting: "indoor", scenery: [] };
  s.cinematic = { filmGrain: false, shootingStyle: "" };
  s.copy = { enabled: false };
  s.advanced.realism = "raw";
  return s;
}

// === Phase 3 T3.3 · 非 product referenceType 的段落语义切换 ===
// 每个只换 referenceLock(referenceType + 类型专属字段),其余沿用 baseSelection,
// 验证 product section 头随 5 类切换、不会把场景/人像当产品描述。

function sceneSelection(): ModuleSelection {
  const s = baseSelection("lifestyle");
  s.referenceLock = {
    referenceType: "scene",
    imageUrl: "blob:fixture",
    productType: "",
    colorScheme: [],
    sceneType: "golden hour beach scene",
    lightingMood: "warm amber rim light",
    colorPalette: ["warm orange", "cyan shadow"],
    styleHint: "Vogue editorial film grain",
    preservedSubject: ["wide open horizon", "soft sunset gradient"],
    forbiddenChanges: ["no harsh midday sun"],
  };
  return s;
}

function portraitSelection(): ModuleSelection {
  const s = baseSelection("mood");
  s.referenceLock = {
    referenceType: "portrait",
    imageUrl: "blob:fixture",
    productType: "",
    colorScheme: [],
    subjectType: "a young East Asian woman",
    ageRange: "20s",
    gender: "female",
    outfit: "beige trench coat",
    keyFeatures: ["almond eyes", "gold hoop earrings"],
    preservedSubject: ["face geometry", "natural skin texture"],
    forbiddenChanges: ["no changed identity", "no plastic skin"],
  };
  return s;
}

function vintagePhotoSelection(): ModuleSelection {
  const s = baseSelection("lifestyle");
  s.referenceLock = {
    referenceType: "vintage_photo",
    imageUrl: "blob:fixture",
    productType: "",
    colorScheme: [],
    freeformDescription: "a family standing in front of a house",
    era: "1960s",
    damageType: ["faded", "scratched", "color shift"],
    restorationHints: "remove scratches, preserve sepia warmth",
    preservedSubject: ["original poses", "two adults and one child"],
    forbiddenChanges: ["no added people"],
  };
  return s;
}

function otherSelection(): ModuleSelection {
  const s = baseSelection("lifestyle");
  s.referenceLock = {
    referenceType: "other",
    imageUrl: "blob:fixture",
    productType: "",
    colorScheme: [],
    freeformDescription: "an abstract colorful paint texture",
    preservedSubject: ["dominant teal-and-gold swirl"],
    forbiddenChanges: ["no readable text"],
  };
  return s;
}

const fixtures: { id: string; selection: ModuleSelection }[] = [
  { id: "product_hero", selection: baseSelection("product_hero") },
  { id: "lifestyle", selection: baseSelection("lifestyle") },
  { id: "mood", selection: baseSelection("mood") },
  { id: "ecom_clean", selection: ecomCleanSelection() },
  { id: "custom_intent", selection: customIntentSelection() },
  { id: "ref_scene", selection: sceneSelection() },
  { id: "ref_portrait", selection: portraitSelection() },
  { id: "ref_vintage", selection: vintagePhotoSelection() },
  { id: "ref_other", selection: otherSelection() },
];

for (const { id, selection } of fixtures) {
  const expected = compileSelection(selection);
  const inputPath = join(OUT_DIR, `${id}.input.json`);
  const expectedPath = join(OUT_DIR, `${id}.expected.json`);
  writeFileSync(inputPath, JSON.stringify(selection, null, 2), "utf-8");
  writeFileSync(expectedPath, JSON.stringify(expected, null, 2), "utf-8");
  console.log(`✓ ${id}  tokens=${expected.estimatedTokens}`);
}

console.log(`\nDumped ${fixtures.length} fixtures to ${OUT_DIR}`);
