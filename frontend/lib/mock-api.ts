/**
 * Mock API · v1 阶段全本地实现
 *
 * 函数签名必须与真后端一致 —— 后端 ready 后只换实现,组件零改动:
 *   analyzeReference(file)
 *   generate(req)
 *   getHistory(params)
 *   saveGeneration(req)
 *   toggleFavorite(req)
 *
 * 历史 / 收藏存 localStorage,key = "funme-image-history"
 */

import { compileSelection } from "./compiler";
import type {
  AnalyzeReferenceResponse,
  GenerateRequest,
  GenerateResponse,
  GeneratedImage,
  GetHistoryParams,
  GetHistoryResponse,
  HistoryItem,
  ReferenceLock,
  SaveGenerationRequest,
  ToggleFavoriteRequest,
} from "./types";

const HISTORY_KEY = "funme-image-history";
const IMAGE_UNIT_COST_USD = 0.26;

// ============================================================
// 产品分析 · mock 返回固定 funme 风扇结构,允许用户编辑
// ============================================================

export async function analyzeReference(file: File): Promise<AnalyzeReferenceResponse> {
  await delay(800); // 模拟网络延迟
  const imageUrl = await fileToDataUrl(file);

  const referenceLock: ReferenceLock = {
    referenceType: "product",
    imageUrl,
    imageFile: file,
    productType: "handheld electric fan",
    colorScheme: ["white", "cream matte"],
    logoText: "funme",
    screenText: "100",
    preservedSubject: [
      "3-blade propeller head fully visible",
      "compact handle body",
      "small LCD on the handle",
    ],
    forbiddenChanges: [
      "no paper fan or folding fan",
      "no melted or warped logo",
      "no mirrored LCD digits",
      "no hidden fan blades",
    ],
  };

  return {
    referenceLock,
    confidence: 0.72,
  };
}

// ============================================================
// 生成 · v1 mock 返回 N 张占位图,真后端来时替换实现
// ============================================================

export async function generate(req: GenerateRequest): Promise<GenerateResponse> {
  await delay(1500);
  const compiled = compileSelection(req.selection);
  const n = req.selection.advanced.n;

  // 占位图用 picsum,每张换 seed 让用户感觉每张都不同
  const images: GeneratedImage[] = Array.from({ length: n }, (_, i) => {
    const seed = Math.floor(Math.random() * 1_000_000);
    return {
      url: `https://picsum.photos/seed/${seed}/768/1024`,
      seed,
    };
  });

  return {
    requestId: cryptoRandomId(),
    mode: req.mode ?? "generate",
    compiled,
    images,
    costUsd: IMAGE_UNIT_COST_USD * n,
    elapsedSeconds: 1.5,
    parentImageId: req.editParentImageId,
  };
}

// ============================================================
// 历史 · v1 localStorage
// ============================================================

export async function getHistory(
  params: GetHistoryParams = {}
): Promise<GetHistoryResponse> {
  await delay(120);
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const all = readHistory();
  const filtered = params.favoritedOnly ? all.filter((i) => i.isFavorited) : all;
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
  };
}

export async function saveGeneration(req: SaveGenerationRequest): Promise<HistoryItem> {
  await delay(80);
  const item: HistoryItem = {
    id: cryptoRandomId(),
    createdAt: new Date().toISOString(),
    selection: stripFiles(req.selection),
    compiled: req.compiled,
    images: req.images,
    costUsd: req.costUsd,
    isFavorited: false,
  };
  const all = readHistory();
  all.unshift(item);
  writeHistory(all);
  return item;
}

export async function toggleFavorite(req: ToggleFavoriteRequest): Promise<HistoryItem> {
  await delay(60);
  const all = readHistory();
  const idx = all.findIndex((i) => i.id === req.id);
  if (idx < 0) throw new Error(`history item ${req.id} not found`);
  all[idx] = { ...all[idx], isFavorited: req.favorited };
  writeHistory(all);
  return all[idx];
}

// ============================================================
// 工具
// ============================================================

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function cryptoRandomId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function readHistory(): HistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as HistoryItem[];
  } catch (err) {
    console.error("[mock-api] readHistory parse failed:", err);
    return [];
  }
}

function writeHistory(items: HistoryItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch (err) {
    console.error("[mock-api] writeHistory failed:", err);
  }
}

/** localStorage 不能存 File,落盘前剥掉 */
function stripFiles<T extends { referenceLock: ReferenceLock; advanced: { referenceImages: unknown[] } }>(
  sel: T
): T {
  return {
    ...sel,
    referenceLock: { ...sel.referenceLock, imageFile: undefined },
    advanced: {
      ...sel.advanced,
      referenceImages: (sel.advanced.referenceImages as { file?: File }[]).map((r) => ({
        ...r,
        file: undefined,
      })),
    },
  } as T;
}
