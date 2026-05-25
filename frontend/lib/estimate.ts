/**
 * 出图成本 / 时间预估 · gpt-image-2
 *
 * 基于 2026-05-25 真跑数据校准(产品图 edit · 1024x1536 · medium):
 *   - 单图成本 $0.0271
 *   - n=1 ~57s(单波无争抢)/ n=4 ~136s(1 波 4 并发)/ n=8 ~245s(2 波,限并发 4)
 * 后端 image_max_concurrency=4:同时在飞最多 4 张,超出排队 → 波数 = ceil(n/4)。
 *
 * ⚠️ 预估值,实际受 OpenAI 负载波动影响;成本是 litellm 估算价,待真实账单核对。
 */

export const PER_IMAGE_COST_USD = 0.027;

const MAX_CONCURRENCY = 4; // 与后端 settings.image_max_concurrency 对齐
const SOLO_SECONDS = 60; // 单张无并发争抢的墙钟
const FULL_WAVE_SECONDS = 120; // 满波(≥4 并发)争抢后的单波墙钟

export interface BatchEstimate {
  /** 预估总花费(USD) */
  costUsd: number;
  /** 预估总墙钟(秒) */
  seconds: number;
}

/** 估算一批 n 张的总花费与墙钟时间。 */
export function estimateBatch(n: number): BatchEstimate {
  const safeN = Math.max(1, Math.floor(n));
  const waves = Math.ceil(safeN / MAX_CONCURRENCY);
  const lastWaveSize = safeN - (waves - 1) * MAX_CONCURRENCY; // 1..MAX_CONCURRENCY

  // 单波墙钟随波内并发度从 SOLO 线性升到 FULL_WAVE(并发争抢越满越慢)
  const waveSeconds = (size: number) =>
    SOLO_SECONDS +
    (FULL_WAVE_SECONDS - SOLO_SECONDS) * ((size - 1) / (MAX_CONCURRENCY - 1));

  // 前面的波都是满波,最后一波按其实际大小插值
  const seconds = (waves - 1) * FULL_WAVE_SECONDS + waveSeconds(lastWaveSize);

  return {
    costUsd: safeN * PER_IMAGE_COST_USD,
    seconds: Math.round(seconds),
  };
}

/** 把秒数格式化成「约 X 分 Y 秒 / 约 X 秒」。 */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `约 ${seconds} 秒`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return s === 0 ? `约 ${m} 分钟` : `约 ${m} 分 ${s} 秒`;
}
