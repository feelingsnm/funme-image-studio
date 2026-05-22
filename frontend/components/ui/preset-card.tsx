"use client";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface PresetCardProps {
  selected: boolean;
  onClick: () => void;
  label: string;
  description?: string;
  /** 卡片左侧的图标 / 缩略图 / 大字 */
  visual?: ReactNode;
  className?: string;
  /** 卡片右上角的标记(如 "推荐") */
  pill?: string;
}

/** 9 模块通用的选择卡片(液态玻璃) */
export function PresetCard({
  selected,
  onClick,
  label,
  description,
  visual,
  className,
  pill,
}: PresetCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex flex-col items-start gap-2 rounded-xl p-3 text-left transition-all active:scale-[0.98]",
        selected
          ? "glass-selected scale-[1.02] ring-2 ring-brand/40 ring-offset-2 ring-offset-bg/0"
          : "glass hover:border-gold-500/40 hover:scale-[1.02] hover:shadow-[0_4px_18px_-4px_hsla(40,70%,40%,0.3)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
        className
      )}
    >
      {pill && (
        <span className="absolute top-2 right-2 text-[10px] font-medium text-gold-200 bg-gold-700/40 border border-gold-500/30 px-1.5 py-0.5 rounded">
          {pill}
        </span>
      )}
      {visual && (
        <div className="w-full aspect-square rounded-lg glass-inset flex items-center justify-center overflow-hidden">
          {visual}
        </div>
      )}
      <div className="w-full">
        <div className="flex items-center justify-between">
          <span className={cn("text-sm font-medium", selected ? "text-gold-100" : "text-fg")}>
            {label}
          </span>
          {selected && <Check className="h-4 w-4 text-brand" />}
        </div>
        {description && (
          <p className="mt-0.5 text-xs text-muted line-clamp-2">{description}</p>
        )}
      </div>
    </button>
  );
}
