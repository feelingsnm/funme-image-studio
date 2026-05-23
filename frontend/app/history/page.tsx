"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Star, ArrowLeft, Clock, Sparkles } from "lucide-react";
import { TopNav } from "@/components/shell/top-nav";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getHistory, toggleFavorite } from "@/lib/mock-api";
import type { HistoryItem } from "@/lib/types";

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [favOnly, setFavOnly] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getHistory({ favoritedOnly: favOnly, pageSize: 50 }).then((r) => {
      if (alive) {
        setItems(r.items);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [favOnly]);

  async function handleFav(id: string, current: boolean) {
    await toggleFavorite({ id, favorited: !current });
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, isFavorited: !current } : it))
    );
  }

  const total = items.length;
  const favCount = items.filter((i) => i.isFavorited).length;

  return (
    <>
      <TopNav />
      <main className="mx-auto max-w-[1600px] px-6 py-8 space-y-6">
        {/* 标题区 · glass 面板 */}
        <section className="glass rounded-2xl p-6">
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-gold-200 transition-colors mb-3">
            <ArrowLeft className="h-3.5 w-3.5" />
            返回工作台
          </Link>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-gold-100">
                <span className="text-gold-glow">历史</span>
                <span className="mx-2 text-muted/60">&amp;</span>
                <span className="text-gold-glow">收藏</span>
              </h1>
              <p className="mt-1.5 text-sm text-muted">
                每次生成自动归档 · 后端 SQLite 存储 · 点 ⭐ 收藏可置顶
              </p>
              <div className="mt-3 flex items-center gap-3 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3 w-3 text-brand/70" />
                  共 <span className="text-gold-200 font-medium">{total}</span> 条
                </span>
                <span className="h-3 w-px bg-gold-700/40" />
                <span className="inline-flex items-center gap-1.5">
                  <Star className="h-3 w-3 text-brand/70" />
                  收藏 <span className="text-gold-200 font-medium">{favCount}</span> 条
                </span>
              </div>
            </div>

            {/* 筛选 · 仅收藏开关 */}
            <div className="flex items-center gap-2.5 glass-inset rounded-xl px-3 py-2">
              <Star className={cn("h-3.5 w-3.5", favOnly ? "text-brand fill-current" : "text-muted")} />
              <span className="text-sm text-fg/85">仅看收藏</span>
              <Switch checked={favOnly} onCheckedChange={setFavOnly} />
            </div>
          </div>
        </section>

        {/* 列表 */}
        {loading ? (
          <LoadingState />
        ) : items.length === 0 ? (
          <EmptyState favOnly={favOnly} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => (
              <HistoryCard key={item.id} item={item} onToggleFav={handleFav} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}

// ============================================================
// 历史卡片
// ============================================================

function HistoryCard({
  item,
  onToggleFav,
}: {
  item: HistoryItem;
  onToggleFav: (id: string, current: boolean) => void;
}) {
  const n = item.images.length;
  const gridCols = n === 1 ? "grid-cols-1" : "grid-cols-2";

  return (
    <article className="glass rounded-2xl overflow-hidden flex flex-col">
      {/* 缩略图网格 */}
      <div className={cn("grid gap-px bg-gold-800/40", gridCols)}>
        {item.images.slice(0, 4).map((img, i) => (
          <div key={i} className="relative aspect-square glass-inset p-1">
            <div className="relative h-full w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.url}
                alt={`#${i}`}
                className="absolute inset-0 w-full h-full object-contain"
                loading="lazy"
              />
            </div>
          </div>
        ))}
      </div>

      {/* 元信息 */}
      <div className="p-4 space-y-2.5 flex-1">
        <div className="flex items-center justify-between">
          <Badge variant="brand">{item.selection.intent}</Badge>
          <button
            type="button"
            onClick={() => onToggleFav(item.id, item.isFavorited)}
            className={cn(
              "rounded-md p-1.5 transition-colors",
              item.isFavorited
                ? "text-brand hover:text-gold-100"
                : "text-muted hover:text-gold-200"
            )}
            title={item.isFavorited ? "取消收藏" : "收藏"}
          >
            <Star className={cn("h-4 w-4", item.isFavorited && "fill-current")} />
          </button>
        </div>
        <div className="text-xs text-muted font-mono">
          {new Date(item.createdAt).toLocaleString("zh-CN")}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Badge variant="default">{item.selection.aspect}</Badge>
          <span className="text-muted">
            {item.images.length} 张 · <span className="text-gold-200/80">${item.costUsd.toFixed(2)}</span>
          </span>
        </div>
      </div>
    </article>
  );
}

// ============================================================
// 加载态 / 空态
// ============================================================

function LoadingState() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="glass rounded-2xl overflow-hidden">
          <div className="aspect-[4/3] glass-inset animate-shimmer" />
          <div className="p-4 space-y-2">
            <div className="h-4 w-24 glass-inset rounded animate-shimmer" />
            <div className="h-3 w-32 glass-inset rounded animate-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ favOnly }: { favOnly: boolean }) {
  return (
    <section className="glass rounded-2xl py-16 px-6 flex flex-col items-center text-center gap-6">
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 blur-3xl bg-gold-500/25 rounded-full scale-150" />
        <div className="absolute inset-0 blur-xl bg-gold-400/15 rounded-full scale-125" />
        <div className="relative h-24 w-24 rounded-full glass-inset border border-gold-500/30 flex items-center justify-center">
          {favOnly ? (
            <Star className="h-10 w-10 text-brand/80" />
          ) : (
            <Sparkles className="h-10 w-10 text-brand/80" />
          )}
        </div>
      </div>
      <div className="space-y-2">
        <div className="text-base font-semibold tracking-wide text-gold-200">
          {favOnly ? "还没有收藏" : "还没有生成记录"}
        </div>
        <div className="text-xs text-muted/70 leading-relaxed">
          {favOnly
            ? "在历史里点 ⭐ 把喜欢的归档到收藏夹"
            : "回到工作台,上传产品图 → 选模块 → 点生成,这里会自动累积"}
        </div>
      </div>
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-xl glass-inset border border-gold-500/30 px-4 py-2 text-sm text-gold-100 hover:border-brand/50 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        返回工作台
      </Link>
    </section>
  );
}
