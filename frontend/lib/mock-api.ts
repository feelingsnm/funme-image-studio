/**
 * API 层 · v1a 阶段全部切真后端(T2.5 完成后)
 *
 * 函数签名锁定,与真后端 schema 对齐 —— 组件零改动:
 *   analyzeReference(file)     · 真 fetch → POST /api/reference/analyze
 *   generate(req)              · 真 fetch → POST /api/generate(同步落 SQLite)
 *   getHistory(params)         · 真 fetch → GET  /api/history
 *   saveGeneration(req)        · 退化为 noop · 后端 generate router 已自动落库;
 *                                返回值 id = lastResponse.requestId(= DB record_id)
 *   toggleFavorite(req)        · 真 fetch → POST   /api/history/{id}/favorite
 *   deleteHistoryItem(req)     · 真 fetch → DELETE /api/history/{id}(连带删磁盘图片)
 */

import {
  analyzeReferenceApi,
  deleteHistoryItemApi,
  generateApi,
  getHistoryApi,
  toggleFavoriteApi,
} from "./api-client";
import type {
  AnalyzeReferenceResponse,
  DeleteHistoryItemRequest,
  DeleteHistoryItemResponse,
  GenerateRequest,
  GenerateResponse,
  GetHistoryParams,
  GetHistoryResponse,
  HistoryItem,
  SaveGenerationRequest,
  ToggleFavoriteRequest,
} from "./types";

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
// 历史 · 真 fetch
// ============================================================

export async function getHistory(
  params: GetHistoryParams = {}
): Promise<GetHistoryResponse> {
  return getHistoryApi(params);
}

/**
 * saveGeneration · 退化为 noop
 *
 * 后端 generate router 已经在生成时同步落 SQLite,前端不再需要主动 save。
 * 但调用方(generate-button / result-grid)仍调这个函数 + 用返回的 id 做 toggleFavorite。
 *
 * 实现:用 lastResponse.requestId 作为 id 返回(后端 record_id 已统一为 requestId)。
 * 这样 toggleFavorite 直接拿到 SQLite 主键,组件零改动。
 */
export async function saveGeneration(req: SaveGenerationRequest): Promise<HistoryItem> {
  // 从 store 拿最近一次 generate 响应的 requestId(= DB record_id)
  // 动态 import 避免循环依赖
  const { useGenerateStore } = await import("./store");
  const last = useGenerateStore.getState().lastResponse;
  const id = last?.requestId ?? "";
  if (!id) {
    throw new Error("saveGeneration: no lastResponse · 必须先调 generate()");
  }
  return {
    id,
    createdAt: new Date().toISOString(),
    selection: req.selection,
    compiled: req.compiled,
    images: req.images,
    costUsd: req.costUsd,
    isFavorited: false,
  };
}

export async function toggleFavorite(
  req: ToggleFavoriteRequest
): Promise<HistoryItem> {
  return toggleFavoriteApi(req);
}

/**
 * deleteHistoryItem · 真 fetch → DELETE /api/history/{id}
 * 后端连同磁盘上的结果图 / 上传图一并删除。
 */
export async function deleteHistoryItem(
  req: DeleteHistoryItemRequest
): Promise<DeleteHistoryItemResponse> {
  return deleteHistoryItemApi(req.id);
}
