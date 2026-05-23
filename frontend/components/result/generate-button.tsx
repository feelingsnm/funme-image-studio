"use client";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGenerateStore } from "@/lib/store";
import { generate, saveGeneration } from "@/lib/mock-api";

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

  const cost = (0.26 * selection.advanced.n).toFixed(2);

  return (
    <Button
      size="lg"
      onClick={handleGenerate}
      disabled={!ready}
      className="w-full h-14 text-base font-semibold tracking-wide"
    >
      {generating ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          正在生成 {selection.advanced.n} 张...
        </>
      ) : !selection.referenceLock.imageUrl ? (
        "请先上传参考图"
      ) : (
        <>
          <Sparkles className="h-4 w-4" />
          生成 {selection.advanced.n} 张种草图 · ${cost}
        </>
      )}
    </Button>
  );
}
