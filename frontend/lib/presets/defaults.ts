/** 默认 ModuleSelection 工厂 · 新会话初始化用 */
import type { ModuleSelection, ReferenceLock } from "../types";

/** 一个空 ReferenceLock,参考图未上传时占位 */
const EMPTY_REFERENCE_LOCK: ReferenceLock = {
  referenceType: "product",
  imageUrl: "",
  productType: "",
  colorScheme: [],
  preservedSubject: [],
  forbiddenChanges: [],
};

/** 默认 selection · intent=lifestyle(最通用),无人物时由 intent 自动覆盖 */
export function createDefaultSelection(): ModuleSelection {
  return {
    intent: "lifestyle",
    productDirection: {
      scaleHint: "",
      mustSharp: true,
      forbidDistortion: true,
    },
    referenceLock: { ...EMPTY_REFERENCE_LOCK },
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
      scenery: ["street"],
    },
    cinematic: {
      lens: "85mm telephoto lens with natural compression",
      lighting: "warm golden-hour light with amber rim highlights",
      depthOfField: "shallow depth of field with creamy bokeh",
      filmGrain: true,
      shootingStyle: "candid documentary feel with slight framing imperfections",
    },
    copy: {
      enabled: false,
    },
    aspect: "9:16",
    advanced: {
      n: 4,
      realism: "enhanced",
      referenceImages: [],
    },
  };
}
