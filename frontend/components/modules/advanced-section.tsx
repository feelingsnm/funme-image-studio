"use client";
import { useRef } from "react";
import { Section } from "@/components/ui/section";
import { Segmented } from "@/components/ui/segmented";
import { ChipPicker } from "@/components/ui/chip-picker";
import { Slider } from "@/components/ui/slider";
import { Collapsible } from "@/components/ui/collapsible";
import { Select } from "@/components/ui/select";
import { Plus, X } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import {
  COUNT_OPTIONS,
  REALISM_OPTIONS,
  REFERENCE_KIND_OPTIONS,
  MAX_REFERENCE_IMAGES,
} from "@/lib/presets";
import { useGenerateStore } from "@/lib/store";
import type { ReferenceKind } from "@/lib/types";

/** [9] 高级控制 · 数量 / 真实感 / 参考图 + 折叠的虚化/强度 slider */
export function AdvancedSection() {
  const advanced = useGenerateStore((s) => s.selection.advanced);
  const patchNested = useGenerateStore((s) => s.patchNested);
  const addRef = useGenerateStore((s) => s.addReferenceImage);
  const removeRef = useGenerateStore((s) => s.removeReferenceImage);
  const updateRef = useGenerateStore((s) => s.updateReferenceImage);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleUploadRef(file: File) {
    if (advanced.referenceImages.length >= MAX_REFERENCE_IMAGES) return;
    const url = URL.createObjectURL(file);
    addRef({ url, file, kind: "composition", weight: 0.5 });
  }

  return (
    <Section
      step="09"
      title="高级控制"
      description="数量 / 真实感是核心,其余微调藏在折叠面板里"
    >
      <div className="space-y-5">
        {/* 生成数量 */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted">生成数量</span>
            <span className="text-xs text-muted">
              单价 $0.26 · 本次预估 ${(0.26 * advanced.n).toFixed(2)}
            </span>
          </div>
          <Segmented
            value={advanced.n}
            onChange={(v) => patchNested("advanced", "n", v)}
            options={COUNT_OPTIONS.map((o) => ({
              value: o.value,
              label: o.labelZh,
            }))}
          />
        </div>

        {/* 真实感 · 6 项 + 自定义 */}
        <div>
          <div className="text-sm text-muted mb-2">真实感</div>
          <ChipPicker
            value={advanced.realism}
            onChange={(v) => patchNested("advanced", "realism", v)}
            options={REALISM_OPTIONS.map((o) => ({
              id: o.id,
              labelZh: o.labelZh,
              phraseEn: o.id,
            }))}
            customPlaceholder="如 蜡像感人像 / 高对比硬光 / 老照片复古颗粒"
          />
        </div>

        {/* 参考图 */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted">
              参考图 · 构图 / 光线 / 风格
            </span>
            <span className="text-xs text-muted">
              {advanced.referenceImages.length} / {MAX_REFERENCE_IMAGES}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {advanced.referenceImages.map((ref, i) => (
              <div
                key={i}
                className="relative rounded-xl glass overflow-hidden"
              >
                <div className="relative w-full aspect-square glass-inset p-2">
                  <div className="relative h-full w-full">
                    <Image
                      src={ref.url}
                      alt={`参考图 ${i + 1}`}
                      fill
                      className="object-contain"
                      unoptimized
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeRef(i)}
                    className="absolute top-1.5 right-1.5 rounded-full bg-black/70 backdrop-blur p-1 text-white hover:bg-black/90 border border-white/10"
                    aria-label="移除参考图"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <Select
                  value={ref.kind}
                  onChange={(e) =>
                    updateRef(i, { kind: e.target.value as ReferenceKind })
                  }
                  className="h-8 rounded-none text-xs border-x-0 border-b-0 border-t border-gold-800/40"
                >
                  {REFERENCE_KIND_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.labelZh}
                    </option>
                  ))}
                </Select>
              </div>
            ))}

            {advanced.referenceImages.length < MAX_REFERENCE_IMAGES && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "flex flex-col items-center justify-center gap-2 aspect-square rounded-xl border-2 border-dashed border-gold-700/50",
                  "hover:border-brand hover:bg-brand/5 transition-colors"
                )}
              >
                <Plus className="h-5 w-5 text-muted" />
                <span className="text-xs text-muted">添加参考图</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUploadRef(file);
                    e.target.value = "";
                  }}
                />
              </button>
            )}
          </div>
        </div>

        {/* 折叠 · 微调 */}
        <Collapsible
          title="微调控制"
          hint="意图已自动控制,展开可手动微调(实验性)"
        >
          <div className="space-y-4 pt-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-muted">背景虚化</span>
                <span className="text-xs">{advanced.backgroundBlur ?? 0}</span>
              </div>
              <Slider
                value={advanced.backgroundBlur ?? 0}
                onChange={(v) => patchNested("advanced", "backgroundBlur", v)}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-muted">风格强度</span>
                <span className="text-xs">{advanced.styleStrength ?? 0}</span>
              </div>
              <Slider
                value={advanced.styleStrength ?? 0}
                onChange={(v) => patchNested("advanced", "styleStrength", v)}
              />
            </div>
            <p className="text-xs text-muted italic">
              注:GPT 对百分比参数响应不稳定,这两个值不会进入 prompt,只作记录
            </p>
          </div>
        </Collapsible>
      </div>
    </Section>
  );
}
