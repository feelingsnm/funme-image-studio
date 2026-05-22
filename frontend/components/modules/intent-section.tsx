"use client";
import { useState } from "react";
import { Section } from "@/components/ui/section";
import { PresetCard } from "@/components/ui/preset-card";
import { Textarea } from "@/components/ui/textarea";
import { INTENT_PRESETS, V1A_INTENT_PRESETS } from "@/lib/presets";
import { useGenerateStore } from "@/lib/store";
import { Camera, Heart, Film, Box, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, React.ReactNode> = {
  product_hero: <Camera className="h-7 w-7" />,
  lifestyle: <Heart className="h-7 w-7" />,
  mood: <Film className="h-7 w-7" />,
  ecom_clean: <Box className="h-7 w-7" />,
};

/** [1] 拍摄意图 · 4 张 preset 大卡 + 1 张自定义卡 */
export function IntentSection() {
  const intent = useGenerateStore((s) => s.selection.intent);
  const patch = useGenerateStore((s) => s.patchSelection);
  const patchNested = useGenerateStore((s) => s.patchNested);

  // v1a 阶段:UI 只显示 V1A_INTENT_PRESETS,匹配也按 INTENT_PRESETS(留 forward-compat)
  const matchedPreset = INTENT_PRESETS.find((p) => p.id === intent);
  const visiblePresets = V1A_INTENT_PRESETS;

  /** 切 intent 时附带的副作用 · 仅 UX 引导(用户可改回) */
  function pickIntent(id: string) {
    patch("intent", id);
    if (id === "ecom_clean") {
      // 电商干净图建议无主体 · 自动关 hasPerson(用户可手动再打开)
      patchNested("subject", "hasPerson", false);
    }
  }
  const isCustom = !matchedPreset; // intent 不在 preset 列表里 = 自定义态
  // 用户**主动展开**自定义输入区(即使 intent 还是 preset,也允许展开)
  const [customOpen, setCustomOpen] = useState(isCustom);
  const [customDraft, setCustomDraft] = useState(isCustom ? intent : "");

  // 自定义卡是否处于"激活态"
  const customActive = isCustom || customOpen;

  return (
    <Section
      step="01"
      title="拍摄意图"
      description="决定整张图的气质 —— 不同意图会用完全不同的导演模板"
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {visiblePresets.map((p) => (
          <PresetCard
            key={p.id}
            selected={p.id === intent}
            onClick={() => {
              pickIntent(p.id);
              setCustomOpen(false);
            }}
            label={p.labelZh}
            description={p.descriptionZh}
            visual={
              <div className="text-brand/70 group-hover:text-brand">
                {ICON_MAP[p.id]}
              </div>
            }
          />
        ))}

        {/* 自定义卡 */}
        <button
          type="button"
          onClick={() => {
            setCustomOpen(true);
            // 如果已经有 draft,立刻 patch;否则等用户输入
            if (customDraft.trim()) patch("intent", customDraft.trim());
          }}
          className={cn(
            "group relative flex flex-col items-start gap-2 rounded-xl p-3 text-left transition-all active:scale-[0.98] border-2 border-dashed",
            customActive
              ? "glass-selected scale-[1.02] border-gold-300/70"
              : "border-gold-700/40 hover:border-gold-400/60 hover:bg-gold-800/15"
          )}
        >
          <div className="w-full aspect-square rounded-lg glass-inset flex items-center justify-center">
            <Sparkles className={cn("h-7 w-7", customActive ? "text-brand" : "text-muted")} />
          </div>
          <div className="w-full">
            <span className={cn("text-sm font-medium", customActive ? "text-gold-100" : "text-fg")}>
              自定义
            </span>
            <p className="mt-0.5 text-xs text-muted line-clamp-2">
              {isCustom ? intent : "用一句话写出你想要的气质"}
            </p>
          </div>
        </button>
      </div>

      {/* 自定义文本输入区 · 点击自定义卡就展开 */}
      {customOpen && (
        <div className="mt-4 space-y-2">
          <div className="text-xs text-muted">自定义意图描述</div>
          <Textarea
            value={isCustom ? intent : customDraft}
            onChange={(e) => {
              const v = e.target.value;
              setCustomDraft(v);
              // 有内容才写入 store;空时回退到 lifestyle 避免 prompt 缺失
              patch("intent", v.trim() || "lifestyle");
              if (!v.trim()) setCustomOpen(true); // 保持展开
            }}
            placeholder="如:复古杂志大片质感 / 极简北欧静物 / 暗黑赛博朋克"
            rows={2}
            autoFocus
          />
          <p className="text-xs text-muted/70 italic">
            Compiler 会用 lifestyle 模板作底 + 把这段描述作为视觉气质 override
          </p>
        </div>
      )}
    </Section>
  );
}
