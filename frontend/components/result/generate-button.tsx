"use client";
import { useMemo } from "react";
import { Loader2, Sparkles, Coins, Clock, Hash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGenerateStore } from "@/lib/store";
import { generate, saveGeneration } from "@/lib/mock-api";
import { compileSelection } from "@/lib/compiler";
import { estimateBatch, formatDuration } from "@/lib/estimate";

/** 生成大按钮 · 唯一触发出图的入口 */
export function GenerateButton() {
  const status = useGenerateStore((s) => s.status);
  const selection = useGenerateStore((s) => s.selection);
  const setStatus = useGenerateStore((s) => s.setStatus);
  const setResponse = useGenerateStore((s) => s.setResponse);
  const setError = useGenerateStore((s) => s.setError);
  const setLastHistoryItemId = useGenerateStore((s) => s.setLastHistoryItemId);

  const ready = selection.referenceLock.imageUrl && status !== "generating";
  const generating = status === "generating";

  // 预估:token(编译当前 selection)+ 花费 + 墙钟时间(随张数变)
  const estimatedTokens = useMemo(
    () => compileSelection(selection).estimatedTokens,
    [selection]
  );
  const n = selection.advanced.n;
  const est = useMemo(() => estimateBatch(n), [n]);

  async function handleGenerate() {
    if (!ready) return;
    setStatus("generating");
    setError(undefined);
    try {
      const referenceFile = selection.referenceLock.imageFile;
      if (!referenceFile) throw new Error("参考图缺失,请重新上传");
      const refFiles = selection.advanced.referenceImages
        .map((r) => r.file)
        .filter((f): f is File => !!f);
      const resp = await generate({
        selection,
        referenceImage: referenceFile,
        referenceImages: refFiles,
      });
      // 必须先 setResponse,saveGeneration 内部从 store 读 lastResponse.requestId 作 id
      setResponse(resp);
      const saved = await saveGeneration({
        selection,
        compiled: resp.compiled,
        images: resp.images,
        costUsd: resp.costUsd,
      });
      setLastHistoryItemId(saved.id);
      setStatus("ready");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "生成失败");
    }
  }

  return (
    <div className="space-y-2">
      <Button
        size="lg"
        onClick={handleGenerate}
        disabled={!ready}
        className="w-full h-14 text-base font-semibold tracking-wide"
      >
        {generating ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            正在生成 {n} 张... · {formatDuration(est.seconds)}
          </>
        ) : !selection.referenceLock.imageUrl ? (
          "请先上传参考图"
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            生成 {n} 张 · ${est.costUsd.toFixed(2)}
          </>
        )}
      </Button>

      {/* 预估 · token / 花费 / 时间(gpt-image-2 真跑校准,实际随负载浮动) */}
      <div className="flex items-center justify-center gap-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1" title="编译后导演指令的预估 token">
          <Hash className="h-3 w-3 text-gold-500/70" />
          {estimatedTokens} tokens
        </span>
        <span className="h-3 w-px bg-gold-700/40" />
        <span className="inline-flex items-center gap-1" title="预估花费 · litellm 估算价,待真实账单核对">
          <Coins className="h-3 w-3 text-gold-500/70" />
          ${est.costUsd.toFixed(2)}
        </span>
        <span className="h-3 w-px bg-gold-700/40" />
        <span className="inline-flex items-center gap-1" title="预估墙钟 · 限并发 4,波数 = 张数/4 向上取整">
          <Clock className="h-3 w-3 text-gold-500/70" />
          {formatDuration(est.seconds)}
        </span>
      </div>
    </div>
  );
}
