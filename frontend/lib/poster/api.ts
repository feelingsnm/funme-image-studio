/**
 * 海报 API · 对接后端 POST /api/poster/generate(multipart/form-data)
 *
 * 函数签名锁定,与后端 schema 对齐(对齐项目 D1/D8:组件零改动)。
 * 后端 endpoint ready 前默认走 mock(返回已真跑的 demo 海报);
 * 设环境变量 NEXT_PUBLIC_POSTER_MOCK=0 切真 fetch。
 */
import { ApiError } from "@/lib/types";
import type { ApiErrorEnvelope } from "@/lib/types";
import { resolveBackendUrl } from "@/lib/api-client";
import { compilePoster } from "./compiler";
import type { PosterGenerateRequest, PosterGenerateResponse } from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ?? "http://localhost:8001";

// 后端 /api/poster/generate ready 后,设 NEXT_PUBLIC_POSTER_MOCK=0 走真 fetch
const USE_MOCK = process.env.NEXT_PUBLIC_POSTER_MOCK !== "0";

async function mockGeneratePoster(
  req: PosterGenerateRequest
): Promise<PosterGenerateResponse> {
  const compiled = compilePoster(req.selection);
  await new Promise((r) => setTimeout(r, 1600));
  const url = req.selection.format === "16:9" ? "/poster-demo-h.png" : "/poster-demo-v.png";
  return {
    requestId: `mock_${Date.now().toString(36)}`,
    compiled,
    images: [{ url, seed: 0 }],
    costUsd: 0.03,
    elapsedSeconds: 1.6,
  };
}

export async function generatePoster(
  req: PosterGenerateRequest
): Promise<PosterGenerateResponse> {
  if (USE_MOCK) return mockGeneratePoster(req);

  if (!req.productImage) throw new Error("generatePoster: productImage is required");

  const fd = new FormData();
  fd.append("productImage", req.productImage);
  if (req.logoImage) fd.append("logoImage", req.logoImage);
  fd.append("payload", JSON.stringify({ selection: req.selection }));

  const resp = await fetch(`${API_BASE}/api/poster/generate`, {
    method: "POST",
    body: fd,
  });
  if (!resp.ok) {
    let envelope: ApiErrorEnvelope;
    try {
      envelope = (await resp.json()) as ApiErrorEnvelope;
    } catch {
      envelope = { error: "non_json_error", message: `HTTP ${resp.status} ${resp.statusText}` };
    }
    throw new ApiError(envelope, resp.status);
  }

  const data = (await resp.json()) as PosterGenerateResponse;
  return {
    ...data,
    images: data.images.map((img) => ({ ...img, url: resolveBackendUrl(img.url) })),
  };
}
