"use client";
import { useState, useRef } from "react";
import { Upload, Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { analyzeReference } from "@/lib/mock-api";
import { useGenerateStore } from "@/lib/store";

/**
 * 参考图上传 · 整个流程的第一输入
 *
 * 拖拽 / 点击上传 → 调 analyzeReference → 回填 ReferenceLock
 * 用户上传后会看到锁定信息卡(由父组件渲染),可以编辑
 * v1 阶段支持 5 类参考图(product / scene / portrait / vintage_photo / other)
 */
export function ReferenceUpload() {
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const status = useGenerateStore((s) => s.status);
  const setStatus = useGenerateStore((s) => s.setStatus);
  const setReferenceLock = useGenerateStore((s) => s.setReferenceLock);

  const analyzing = status === "analyzing";

  async function handleFile(file: File) {
    setError(null);

    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setError("仅支持 JPG / PNG / WebP");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("文件大小不能超过 10MB");
      return;
    }

    setStatus("analyzing");
    try {
      const { referenceLock } = await analyzeReference(file);
      setReferenceLock(referenceLock);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "分析失败");
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  function handleClick() {
    fileInputRef.current?.click();
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={handleClick}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        disabled={analyzing}
        className={cn(
          "relative flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed glass p-8 transition-all",
          "hover:border-brand hover:bg-gold-800/20",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
          "border-gold-700/60",
          dragOver && "border-brand bg-gold-700/25",
          analyzing && "cursor-wait opacity-70",
          error && "border-danger bg-danger/5"
        )}
      >
        {analyzing ? (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-brand" />
            <div className="text-sm text-muted">正在识别参考图...</div>
          </>
        ) : (
          <>
            <Upload className="h-8 w-8 text-muted" />
            <div className="text-center">
              <div className="text-sm font-medium">拖拽参考图到此处</div>
              <div className="mt-1 text-xs text-muted">
                或点击上传 · JPG / PNG / WebP · ≤ 10MB
              </div>
            </div>
          </>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = "";
          }}
        />
      </button>
      {error && (
        <div className="flex items-center gap-2 text-xs text-danger">
          <AlertCircle className="h-3.5 w-3.5" />
          {error}
        </div>
      )}
    </div>
  );
}
