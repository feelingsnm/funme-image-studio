/**
 * 全局 store · zustand
 *
 * - selection: 9 模块 + ReferenceLock 的当前值,9 个 section 共同读写
 * - generationStatus: 生成中 / 完成 / 失败
 * - lastResponse: 最近一次 GenerateResponse(给 ResultGrid + Inspector 读)
 *
 * 用 immer 风格的 updater(无需 zustand/middleware/immer,手动 spread)
 */

import { create } from "zustand";
import type {
  GenerateResponse,
  ModuleSelection,
  ReferenceLock,
  ReferenceImage,
} from "./types";
import { createDefaultSelection } from "./presets";

type Status = "idle" | "analyzing" | "generating" | "ready" | "error";

interface GenerateStore {
  selection: ModuleSelection;
  status: Status;
  errorMessage?: string;
  lastResponse?: GenerateResponse;
  lastHistoryItemId?: string;

  // 参考图上传相关
  setReferenceLock: (lock: ReferenceLock) => void;
  resetReferenceLock: () => void;

  // 通用 patch · 任一 section 修改自己那块
  patchSelection: <K extends keyof ModuleSelection>(
    key: K,
    value: ModuleSelection[K]
  ) => void;
  patchNested: <
    K extends keyof ModuleSelection,
    F extends keyof ModuleSelection[K],
  >(
    key: K,
    field: F,
    value: ModuleSelection[K][F]
  ) => void;

  // 参考图
  addReferenceImage: (ref: ReferenceImage) => void;
  removeReferenceImage: (index: number) => void;
  updateReferenceImage: (index: number, patch: Partial<ReferenceImage>) => void;

  // 状态管理
  setStatus: (status: Status) => void;
  setError: (msg?: string) => void;
  setResponse: (resp?: GenerateResponse) => void;
  setLastHistoryItemId: (id?: string) => void;

  // 重置整个会话
  reset: () => void;
}

export const useGenerateStore = create<GenerateStore>((set) => ({
  selection: createDefaultSelection(),
  status: "idle",

  setReferenceLock: (lock) =>
    set((s) => ({ selection: { ...s.selection, referenceLock: lock } })),

  resetReferenceLock: () =>
    set((s) => ({
      selection: {
        ...s.selection,
        referenceLock: {
          imageUrl: "",
          productType: "",
          colorScheme: [],
          preservedSubject: [],
          forbiddenChanges: [],
        },
      },
    })),

  patchSelection: (key, value) =>
    set((s) => ({ selection: { ...s.selection, [key]: value } })),

  patchNested: (key, field, value) =>
    set((s) => ({
      selection: {
        ...s.selection,
        [key]: {
          ...(s.selection[key] as object),
          [field]: value,
        },
      },
    })),

  addReferenceImage: (ref) =>
    set((s) => ({
      selection: {
        ...s.selection,
        advanced: {
          ...s.selection.advanced,
          referenceImages: [...s.selection.advanced.referenceImages, ref],
        },
      },
    })),

  removeReferenceImage: (index) =>
    set((s) => ({
      selection: {
        ...s.selection,
        advanced: {
          ...s.selection.advanced,
          referenceImages: s.selection.advanced.referenceImages.filter(
            (_, i) => i !== index
          ),
        },
      },
    })),

  updateReferenceImage: (index, patch) =>
    set((s) => ({
      selection: {
        ...s.selection,
        advanced: {
          ...s.selection.advanced,
          referenceImages: s.selection.advanced.referenceImages.map((r, i) =>
            i === index ? { ...r, ...patch } : r
          ),
        },
      },
    })),

  setStatus: (status) => set({ status }),
  setError: (msg) => set({ errorMessage: msg }),
  setResponse: (resp) => set({ lastResponse: resp }),
  setLastHistoryItemId: (id) => set({ lastHistoryItemId: id }),

  reset: () =>
    set({
      selection: createDefaultSelection(),
      status: "idle",
      errorMessage: undefined,
      lastResponse: undefined,
      lastHistoryItemId: undefined,
    }),
}));
