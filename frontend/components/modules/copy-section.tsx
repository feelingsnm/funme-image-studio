"use client";
import { Section } from "@/components/ui/section";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { ChipPicker } from "@/components/ui/chip-picker";
import { cn } from "@/lib/utils";
import {
  COPY_POSITION_PRESETS,
  COPY_STYLE_PRESETS,
  COPY_EXAMPLES,
} from "@/lib/presets";
import { useGenerateStore } from "@/lib/store";
import type { TextPosition } from "@/lib/types";

const COUNT_LIMIT = 30;

/** [7] 字体排版 · 位置支持 7 个 preset + 自定义,风格 8 个 + 自定义 */
export function CopySection() {
  const copy = useGenerateStore((s) => s.selection.copy);
  const patchNested = useGenerateStore((s) => s.patchNested);

  function patchCopy<K extends keyof typeof copy>(key: K, value: (typeof copy)[K]) {
    patchNested("copy", key, value);
  }

  const isCustomPos = copy.position === "custom";

  return (
    <Section
      step="07"
      title="字体排版"
      description="是否在图上叠加营销文案"
      action={
        <Switch
          checked={copy.enabled}
          onCheckedChange={(v) => patchCopy("enabled", v)}
        />
      }
    >
      <div
        className={
          copy.enabled
            ? "space-y-5"
            : "space-y-5 opacity-40 pointer-events-none"
        }
      >
        {/* 文案内容 */}
        <Field label="文案内容">
          <div className="space-y-2">
            <Input
              value={copy.text ?? ""}
              onChange={(e) => patchCopy("text", e.target.value.slice(0, COUNT_LIMIT))}
              placeholder="Stay Cool, Shine Bright"
              maxLength={COUNT_LIMIT}
            />
            <div className="flex items-center justify-between">
              <div className="flex flex-wrap gap-1.5">
                {COPY_EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => patchCopy("text", ex)}
                    className="text-xs rounded-full glass-inset border border-gold-700/30 px-2 py-0.5 text-muted hover:border-brand/50 hover:text-gold-200"
                  >
                    {ex}
                  </button>
                ))}
              </div>
              <span className="text-xs text-muted">
                {(copy.text ?? "").length} / {COUNT_LIMIT}
              </span>
            </div>
          </div>
        </Field>

        {/* 位置 */}
        <Field label="位置">
          <div className="space-y-2">
            <div className="inline-flex flex-wrap rounded-xl glass-inset p-1 gap-1 max-w-full">
              {COPY_POSITION_PRESETS.map((p) => {
                const selected = p.id === copy.position;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => patchCopy("position", p.id)}
                    className={cn(
                      "h-9 rounded-lg px-4 text-sm font-medium transition-all active:scale-95 border",
                      selected
                        ? "text-gold-50 bg-gradient-to-b from-gold-500/40 to-gold-700/45 border-gold-300/50 shadow-[inset_0_1px_0_hsla(40,100%,85%,0.2),0_3px_12px_-3px_hsla(40,80%,50%,0.45)]"
                        : "text-muted hover:text-gold-100 hover:bg-white/5 border-transparent"
                    )}
                  >
                    {p.labelZh}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => patchCopy("position", "custom" as TextPosition)}
                className={cn(
                  "h-9 rounded-lg px-4 text-sm font-medium border border-dashed transition-all active:scale-95 inline-flex items-center gap-1.5",
                  isCustomPos
                    ? "text-gold-50 bg-gradient-to-b from-gold-500/40 to-gold-700/45 border-gold-300/60 shadow-[inset_0_1px_0_hsla(40,100%,85%,0.2),0_3px_12px_-3px_hsla(40,80%,50%,0.45)]"
                    : "text-muted border-gold-700/50 hover:border-gold-400/60 hover:text-gold-200"
                )}
              >
                ✎ 自定义位置
              </button>
            </div>
            {isCustomPos && (
              <Input
                value={copy.customPosition ?? ""}
                onChange={(e) => patchCopy("customPosition", e.target.value)}
                placeholder="如 沿对角线右下 / 紧贴右边缘 / 在产品下方"
                className="h-9 text-xs"
              />
            )}
          </div>
        </Field>

        {/* 风格 */}
        <Field label="文案风格">
          <ChipPicker
            value={copy.style ?? ""}
            onChange={(v) => patchCopy("style", v)}
            options={COPY_STYLE_PRESETS}
            customPlaceholder="如 大字粗黑体 + 阴影 / 复古印章质感"
          />
        </Field>

        {/* 颜色 */}
        <Field label="颜色">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={copy.color ?? "#D4A574"}
              onChange={(e) => patchCopy("color", e.target.value)}
              className="h-8 w-12 cursor-pointer rounded border border-gold-700/50 bg-transparent"
            />
            <code className="text-xs text-muted font-mono">
              {copy.color ?? "#D4A574"}
            </code>
          </div>
        </Field>
      </div>
    </Section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[100px_1fr] items-start gap-3">
      <span className="text-sm text-muted pt-1.5 tracking-wide">{label}</span>
      <div>{children}</div>
    </div>
  );
}
