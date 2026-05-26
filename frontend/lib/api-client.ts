/**
 * 真 fetch 客户端 · 对接 backend FastAPI
 *
 * v1a Phase 2 完成后:5 个函数全部走真后端
 *   analyzeReference / generate / getHistory / toggleFavorite
 *   saveGeneration 退化为 noop(后端 generate router 已同步落库,见 mock-api.ts)
 *
 * 统一错误处理:后端返回的 envelope { error, message, requestId, detail } → ApiError
 */

import { ApiError } from "./types";
import type {
  AnalyzeReferenceResponse,
  ApiErrorEnvelope,
  DeleteHistoryItemResponse,
  GeneratedImage,
  GenerateRequest,
  GenerateResponse,
  GetHistoryParams,
  GetHistoryResponse,
  HistoryItem,
  ToggleFavoriteRequest,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ?? "http://localhost:8001";

/** 后端把上传图存到 /output/uploads/<uuid>.<ext>,前端展示时拼前缀 */
export function resolveBackendUrl(path: string): string {
  if (!path) return path;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("data:") || path.startsWith("blob:")) return path;
  if (path.startsWith("/")) return `${API_BASE}${path}`;
  return path;
}

function resolveImage(img: GeneratedImage): GeneratedImage {
  return {
    ...img,
    url: resolveBackendUrl(img.url),
    thumbUrl: img.thumbUrl ? resolveBackendUrl(img.thumbUrl) : img.thumbUrl,
  };
}

function resolveHistoryItem(item: HistoryItem): HistoryItem {
  return {
    ...item,
    images: item.images.map(resolveImage),
  };
}

async function parseError(resp: Response): Promise<never> {
  let envelope: ApiErrorEnvelope;
  try {
    envelope = (await resp.json()) as ApiErrorEnvelope;
  } catch {
    envelope = {
      error: "non_json_error",
      message: `HTTP ${resp.status} ${resp.statusText}`,
    };
  }
  throw new ApiError(envelope, resp.status);
}

// ============================================================
// 真 endpoint 实现
// ============================================================

export async function analyzeReferenceApi(
  file: File
): Promise<AnalyzeReferenceResponse> {
  const fd = new FormData();
  fd.append("file", file);

  const resp = await fetch(`${API_BASE}/api/reference/analyze`, {
    method: "POST",
    body: fd,
  });
  if (!resp.ok) return parseError(resp);

  const data = (await resp.json()) as AnalyzeReferenceResponse;
  // 后端给的 imageUrl 是相对路径 /output/uploads/xxx,前端展示要拼 API_BASE
  return {
    ...data,
    referenceLock: {
      ...data.referenceLock,
      imageUrl: resolveBackendUrl(data.referenceLock.imageUrl),
    },
  };
}

export async function generateApi(req: GenerateRequest): Promise<GenerateResponse> {
  if (!req.referenceImage) {
    throw new Error("generateApi: referenceImage is required");
  }

  const fd = new FormData();
  fd.append("referenceImage", req.referenceImage);

  // selection 里的 File 引用不能 JSON 化 — 序列化时剥掉
  const payload = {
    selection: stripFilesForJson(req.selection),
    mode: req.mode ?? "generate",
    editParentImageId: req.editParentImageId,
  };
  fd.append("payload", JSON.stringify(payload));

  // 额外参考图(可选,最多 3 张)
  for (const ri of req.referenceImages ?? []) {
    fd.append("referenceImages", ri);
  }

  const resp = await fetch(`${API_BASE}/api/generate`, {
    method: "POST",
    body: fd,
  });
  if (!resp.ok) return parseError(resp);

  const data = (await resp.json()) as GenerateResponse;
  // 后端 images[].url 是相对路径 /output/<batch>_<idx>.png,前端展示要拼 API_BASE
  return {
    ...data,
    images: data.images.map(resolveImage),
  };
}

export async function getHistoryApi(
  params: GetHistoryParams = {}
): Promise<GetHistoryResponse> {
  const qs = new URLSearchParams();
  if (params.page != null) qs.set("page", String(params.page));
  if (params.pageSize != null) qs.set("pageSize", String(params.pageSize));
  if (params.favoritedOnly) qs.set("favoritedOnly", "true");
  const url = `${API_BASE}/api/history${qs.toString() ? "?" + qs.toString() : ""}`;

  const resp = await fetch(url);
  if (!resp.ok) return parseError(resp);
  const data = (await resp.json()) as GetHistoryResponse;
  return {
    ...data,
    items: data.items.map(resolveHistoryItem),
  };
}

export async function toggleFavoriteApi(
  req: ToggleFavoriteRequest
): Promise<HistoryItem> {
  const resp = await fetch(
    `${API_BASE}/api/history/${encodeURIComponent(req.id)}/favorite`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    }
  );
  if (!resp.ok) return parseError(resp);
  const data = (await resp.json()) as HistoryItem;
  return resolveHistoryItem(data);
}

export async function deleteHistoryItemApi(
  id: string
): Promise<DeleteHistoryItemResponse> {
  const resp = await fetch(`${API_BASE}/api/history/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!resp.ok) return parseError(resp);
  return (await resp.json()) as DeleteHistoryItemResponse;
}

// ============================================================
// 工具
// ============================================================

/** 序列化 selection 时把 File 引用剥掉(File 不能 JSON.stringify) */
function stripFilesForJson<T>(sel: T): T {
  return JSON.parse(
    JSON.stringify(sel, (_k, v) => (v instanceof File ? undefined : v))
  ) as T;
}
