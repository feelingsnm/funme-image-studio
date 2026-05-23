"use client";
import { Download, Maximize2, Star, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useGenerateStore } from "@/lib/store";
import { saveGeneration, toggleFavorite } from "@/lib/mock-api";
import { useState } from "react";

/** aspect 字符串(preset 或 "WxH") → CSS aspect-ratio 值 */
function aspectToCss(aspect: string): string {
  const m = /^(\d{2,5})x(\d{2,5})$/.exec(aspect);
  if (m) return `${m[1]} / ${m[2]}`;
  switch (aspect) {
    case "1:1": return "1 / 1";
    case "4:5": return "4 / 5";
    case "9:16": return "9 / 16";
    case "16:9": return "16 / 9";
    case "2:3": return "2 / 3";
    default: return "9 / 16";
  }
}

/**
 * 生成结果网格 · 1/2/4/8 动态布局
 *
 * 每张图 hover 显示 4 个按钮:下载 / 放大 / 收藏 / 用同参数再生成一组
 */
export function ResultGrid() {
  const response = useGenerateStore((s) => s.lastResponse);
  const status = useGenerateStore((s) => s.status);
  const aspect = useGenerateStore((s) => s.selection.aspect);
  const pendingN = useGenerateStore((s) => s.selection.advanced.n);

  if (status === "generating") return <div className="w-full"><LoadingGrid n={pendingN} /></div>;
  if (!response) return <EmptyState />;

  const n = response.images.length;
  // n>=2 一律 2 列,让每张图都铺满列宽,避免 4 列挤一团
  const gridCols = n === 1 ? "grid-cols-1" : "grid-cols-2";

  const cssRatio = aspectToCss(aspect);

  return (
    <div className="w-full space-y-4">
      <header className="flex items-center justify-center flex-wrap gap-2">
        <Badge variant="success">已生成 {n} 张</Badge>
        <span className="text-xs text-muted">
          ${response.costUsd.toFixed(2)} · {response.elapsedSeconds.toFixed(1)}s · {response.compiled.estimatedTokens} tokens
        </span>
      </header>
      <div className={cn("grid gap-3", gridCols)}>
        {response.images.map((img, i) => (
          <ResultCard key={i} url={img.url} seed={img.seed} cssRatio={cssRatio} />
        ))}
      </div>
    </div>
  );
}

// ============================================================
// 单张图卡
// ============================================================

interface ResultCardProps {
  url: string;
  seed: number;
  cssRatio: string;
}

function ResultCard({ url, seed, cssRatio }: ResultCardProps) {
  const [favorited, setFavorited] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const response = useGenerateStore((s) => s.lastResponse);
  const historyItemId = useGenerateStore((s) => s.lastHistoryItemId);
  const selection = useGenerateStore((s) => s.selection);

  async function handleFavorite() {
    let id = savedId ?? historyItemId ?? null;
    if (!id && response) {
      const saved = await saveGeneration({
        selection,
        compiled: response.compiled,
        images: response.images,
        costUsd: response.costUsd,
      });
      id = saved.id;
      setSavedId(id);
    }
    if (id) {
      await toggleFavorite({ id, favorited: !favorited });
      setFavorited(!favorited);
    }
  }

  async function handleDownload() {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `funme-${seed}.png`;
      a.click();
    } catch {
      window.open(url, "_blank");
    }
  }

  return (
    <div
      className="group relative w-full rounded-xl overflow-hidden glass-inset"
      style={{ aspectRatio: cssRatio }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={`结果 ${seed}`}
        className="absolute inset-0 w-full h-full object-cover"
        loading="lazy"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
          <code className="text-[10px] text-white/80 bg-black/40 px-1.5 py-0.5 rounded">
            #{seed}
          </code>
          <div className="flex gap-1">
            <IconBtn onClick={handleDownload} title="下载">
              <Download className="h-3.5 w-3.5" />
            </IconBtn>
            <IconBtn onClick={() => window.open(url, "_blank")} title="放大">
              <Maximize2 className="h-3.5 w-3.5" />
            </IconBtn>
            <IconBtn onClick={handleFavorite} title="收藏" active={favorited}>
              <Star className={cn("h-3.5 w-3.5", favorited && "fill-current")} />
            </IconBtn>
          </div>
        </div>
      </div>
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  title,
  active,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={cn(
        "rounded-md bg-black/40 backdrop-blur p-1.5 text-white hover:bg-black/60",
        active && "text-brand"
      )}
    >
      {children}
    </button>
  );
}

// ============================================================
// 空态 / Loading
// ============================================================

function EmptyState() {
  const steps = [
    { num: "01", label: "上传产品图" },
    { num: "02", label: "选择 9 个模块" },
    { num: "03", label: "点底部「生成」" },
  ];
  return (
    <div className="flex flex-col items-center text-center text-muted gap-8 px-6 py-12 w-full">
      {/* 大金光环 + 中心图标 */}
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 blur-3xl bg-gold-500/25 rounded-full scale-150" />
        <div className="absolute inset-0 blur-xl bg-gold-400/15 rounded-full scale-125" />
        <div className="relative h-24 w-24 rounded-full glass-inset border border-gold-500/30 flex items-center justify-center">
          <Sparkles className="h-10 w-10 text-brand/80" />
        </div>
      </div>

      {/* 标题 + 副标题 */}
      <div className="space-y-2">
        <div className="text-base font-semibold tracking-wide text-gold-200">
          等待出图
        </div>
        <div className="text-xs text-muted/70 leading-relaxed">
          在左侧完成 9 个模块,这里会出现 N 张候选图
        </div>
      </div>

      {/* 3 步引导 */}
      <div className="w-full max-w-[260px] space-y-2.5">
        {steps.map((s) => (
          <div
            key={s.num}
            className="flex items-center gap-3 rounded-lg glass-inset px-3 py-2.5 text-left"
          >
            <span className="text-[10px] font-mono tracking-widest text-brand/70 shrink-0 w-6">
              {s.num}
            </span>
            <span className="text-sm text-fg/80">{s.label}</span>
          </div>
        ))}
      </div>

      {/* 底部装饰金线 */}
      <div className="w-full flex items-center gap-2 mt-2">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gold-700/40 to-transparent" />
        <span className="text-[10px] font-mono tracking-widest text-muted/50">
          1 · 2 · 4 · 8 张可选
        </span>
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gold-700/40 to-transparent" />
      </div>
    </div>
  );
}

function LoadingGrid({ n }: { n: number }) {
  const aspect = useGenerateStore((s) => s.selection.aspect);
  const cssRatio = aspectToCss(aspect);
  const gridCols = n === 1 ? "grid-cols-1" : "grid-cols-2";

  return (
    <div className={cn("grid gap-3", gridCols)}>
      {Array.from({ length: n }).map((_, i) => (
        <div
          key={i}
          className="w-full rounded-xl glass-inset animate-shimmer"
          style={{ aspectRatio: cssRatio }}
        />
      ))}
    </div>
  );
}
