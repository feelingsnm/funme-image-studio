"use client";
import { Section } from "@/components/ui/section";
import { Switch } from "@/components/ui/switch";
import { ChipPicker } from "@/components/ui/chip-picker";
import {
  PERSON_PRESETS,
  OUTFIT_PRESETS,
  HAND_GESTURE_PRESETS,
} from "@/lib/presets";
import { useGenerateStore } from "@/lib/store";

/** [4] 主体呈现 · 人物 / 服装 / 手部 都用 ChipPicker(支持自定义) */
export function SubjectSection() {
  const subject = useGenerateStore((s) => s.selection.subject);
  const intent = useGenerateStore((s) => s.selection.intent);
  const patchNested = useGenerateStore((s) => s.patchNested);

  const isEcomClean = intent === "ecom_clean";
  // PERSON_PRESETS 里有一个 id="custom" phraseEn="",过滤掉(ChipPicker 自己提供自定义)
  const personOptions = PERSON_PRESETS.filter((p) => p.id !== "custom");

  return (
    <Section
      step="04"
      title="主体呈现"
      description="谁在使用产品 · 关闭「是否有人」则切到无人氛围镜头"
      hint={
        isEcomClean
          ? "电商干净图建议无主体 · 已默认关闭,可自行打开"
          : undefined
      }
      action={
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted">是否有人</span>
          <Switch
            checked={subject.hasPerson}
            onCheckedChange={(v) => patchNested("subject", "hasPerson", v)}
          />
        </div>
      }
    >
      <div
        className={
          !subject.hasPerson
            ? "opacity-40 pointer-events-none space-y-5"
            : "space-y-5"
        }
      >
        {/* 人物类型 */}
        <Field label="人物类型">
          <ChipPicker
            value={subject.personType ?? ""}
            onChange={(v) => patchNested("subject", "personType", v)}
            options={personOptions}
            customPlaceholder="如 a middle-aged man with greying hair"
          />
        </Field>

        {/* 服装 */}
        <Field label="服装风格">
          <ChipPicker
            value={subject.outfit ?? ""}
            onChange={(v) => patchNested("subject", "outfit", v)}
            options={OUTFIT_PRESETS}
            customPlaceholder="如 oversized denim jacket / 民族风长裙"
          />
        </Field>

        {/* 手部姿态 */}
        <Field label="手部姿态">
          <ChipPicker
            value={subject.handGesture ?? ""}
            onChange={(v) => patchNested("subject", "handGesture", v)}
            options={HAND_GESTURE_PRESETS}
            customPlaceholder="如 用拇指轻按开关 / 手指略蜷曲"
          />
        </Field>

        <p className="text-xs text-muted/70 italic">
          提示:描述动作 / 情绪比描述外貌更能让出图变好
        </p>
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
