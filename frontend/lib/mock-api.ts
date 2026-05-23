/**
 * API 层 · v1a 阶段混合实现
 *
 * 函数签名锁定,与真后端 schema 对齐 —— 组件零改动:
 *   analyzeReference(file)     · 真 fetch → backend /api/reference/analyze
 *   generate(req)              · 真 fetch → backend /api/generate
 *   getHistory(params)         · localStorage(v1a),v1b+ 切真后端
 *   saveGeneration(req)        · localStorage
 *   toggleFavorite(req)        · localStorage
 *
 * 历史 / 收藏 key = "funme-image-history"。
 */

import {
  analyzeReferenceApi,
  generateApi,
} from "./api-client";
import type {
  AnalyzeReferenceResponse,
  GenerateRequest,
  GenerateResponse,
  GetHistoryParams,
  GetHistoryResponse,
  HistoryItem,
  ReferenceLock,
  SaveGenerationRequest,
  ToggleFavoriteRequest,
} from "./types";

const HISTORY_KEY = "funme-image-history";

// ============================================================
// 参考图分析 · 真 fetch
// ============================================================

export async function analyzeReference(
  file: File
): Promise<AnalyzeReferenceResponse> {
  const resp = await analyzeReferenceApi(file);
  // 后端响应里 imageFile 字段无法 JSON 化,前端把上传的 File 注回 lock,后续生成时一并传走
  return {
    ...resp,
    referenceLock: {
      ...resp.referenceLock,
      imageFile: file,
    },
  };
}

// ============================================================
// 生成 · 真 fetch
// ============================================================

export async function generate(req: GenerateRequest): Promise<GenerateResponse> {
  return generateApi(req);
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
