"use client";
import { useState } from "react";
import { Section } from "@/components/ui/section";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Check, Maximize2 } from "lucide-react";
import { ASPECT_PRESETS } from "@/lib/presets";
import { useGenerateStore } from "@/lib/store";

/** 判断 aspect 字符串是不是 "WxH" px 格式 */
function parseCustomPx(s: string): { w: number; h: number } | null {
  const m = /^(\d{2,5})x(\d{2,5})$/.exec(s);
  if (!m) return null;
  return { w: Number(m[1]), h: Number(m[2]) };
}

/** [8] 输出比例 · 5 个 preset + 自定义 px */
export function AspectSection() {
  const aspect = useGenerateStore((s) => s.selection.aspect);
  const patch = useGenerateStore((s) => s.patchSelection);

  const customPx = parseCustomPx(aspect);
  const isCustom = !!customPx;
  const [draftW, setDraftW] = useState(customPx?.w ?? 1080);
  const [draftH, setDraftH] = useState(customPx?.h ?? 1350);

  function applyCustom(w: number, h: number) {
    if (w >= 64 && h >= 64 && w <= 4096 && h <= 4096) {
      patch("aspect", `${w}x${h}`);
    }
  }

  return (
    <Section
      step="08"
      title="输出比例"
      description="按目标投放平台选 · 或自定义任意像素尺寸"
    >
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
        {ASPECT_PRESETS.map((p) => {
          const selected = p.id === aspect;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => patch("aspect", p.id)}
              className={cn(
                "group relative flex flex-col items-center gap-2 rounded-xl p-3 transition-all border active:scale-[0.98]",
                selected
                  ? "glass-selected scale-[1.02]"
                  : "glass border-gold-700/30 hover:border-gold-400/50"
              )}
            >
              {selected && <Check className="gold-check h-4 w-4 stroke-[3.5]" />}
              <div className="w-full flex items-center justify-center h-20">
                <div
                  className={cn(
                    "rounded-md border-2 transition-colors",
                    selected
                      ? "border-brand bg-brand/20"
                      : "border-gold-700/40 bg-gold-900/30"
                  )}
                  style={{
                    aspectRatio: p.cssRatio,
                    height:
                      p.id === "16:9" || p.id === "1:1" ? "60%" : "100%",
                  }}
                />
              </div>
              <div className="text-center">
                <span className="text-sm font-medium">{p.id}</span>
                <div className="mt-0.5 text-xs text-muted">{p.platformHint}</div>
              </div>
            </button>
          );
        })}

        {/* 自定义 px */}
        <button
          type="button"
          onClick={() => {
            if (!isCustom) applyCustom(draftW, draftH);
          }}
          className={cn(
            "group relative flex flex-col items-center gap-2 rounded-xl p-3 transition-all border-2 border-dashed active:scale-[0.98]",
            isCustom
              ? "glass-selected scale-[1.02] border-gold-300/70"
              : "border-gold-700/50 hover:border-gold-400/60 hover:bg-gold-800/15"
          )}
        >
          {isCustom && <Check className="gold-check h-4 w-4 stroke-[3.5]" />}
          <div className="w-full flex items-center justify-center h-20">
            <Maximize2 className={cn("h-7 w-7", isCustom ? "text-brand" : "text-muted")} />
          </div>
          <div className="text-center">
            <span className={cn("text-sm font-medium", isCustom ? "text-gold-100" : "text-fg")}>
              自定义 px
            </span>
            <div className="mt-0.5 text-xs text-muted">
              {isCustom ? `${customPx.w}×${customPx.h}` : "宽 × 高"}
            </div>
          </div>
        </button>
      </div>

      {/* 自定义输入区(选中自定义时展开) */}
      {isCustom && (
        <div className="mt-4 flex items-end gap-3 flex-wrap">
          <div className="space-y-1.5">
            <label className="text-xs text-muted">宽 (px)</label>
            <Input
              type="number"
              min={64}
              max={4096}
              value={draftW}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDraftW(v);
                applyCustom(v, draftH);
              }}
              className="w-28"
            />
          </div>
          <span className="pb-2.5 text-muted">×</span>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">高 (px)</label>
            <Input
              type="number"
              min={64}
              max={4096}
              value={draftH}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDraftH(v);
                applyCustom(draftW, v);
              }}
              className="w-28"
            />
          </div>
          <div className="pb-2 text-xs text-muted italic">
            常用:1080×1350 (IG) / 1080×1920 (Story) / 1500×2000
          </div>
        </div>
      )}
    </Section>
  );
}
