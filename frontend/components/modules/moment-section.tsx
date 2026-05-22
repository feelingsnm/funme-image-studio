"use client";
import { useState } from "react";
import { Section } from "@/components/ui/section";
import { ChipPicker } from "@/components/ui/chip-picker";
import { MOMENT_PRESETS } from "@/lib/presets";
import { useGenerateStore } from "@/lib/store";
import { ChevronDown, ChevronRight } from "lucide-react";

/** [3] 捕捉瞬间 · 5 个 preset + 自定义
 *  ecom_clean intent 下默认折叠(不禁用),用户主动点开仍可修改
 */
export function MomentSection() {
  const moment = useGenerateStore((s) => s.selection.moment);
  const intent = useGenerateStore((s) => s.selection.intent);
  const patch = useGenerateStore((s) => s.patchSelection);

  // ecom_clean 时默认折叠(语义上"通常不需要"),但保留用户主动展开的能力
  const isEcomClean = intent === "ecom_clean";
  const [open, setOpen] = useState(!isEcomClean);

  return (
    <Section
      step="03"
      title="捕捉瞬间"
      description="选一个产品出现的姿态,可以自由输入自定义动作"
      hint={isEcomClean ? "电商干净图通常不需要动作描述 · 已自动折叠,可展开修改" : undefined}
      action={
        isEcomClean ? (
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="inline-flex items-center gap-1 text-xs text-muted hover:text-gold-200"
          >
            {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            {open ? "折叠" : "展开"}
          </button>
        ) : undefined
      }
    >
      {(!isEcomClean || open) && (
        <ChipPicker
          value={moment}
          onChange={(v) => patch("moment", v)}
          options={MOMENT_PRESETS}
          customPlaceholder="如 慢慢摇晃手中的产品 / 把产品举高对着阳光"
        />
      )}
    </Section>
  );
}
