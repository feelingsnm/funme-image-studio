"use client";
import { Section } from "@/components/ui/section";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { ChipPicker } from "@/components/ui/chip-picker";
import {
  LENS_PRESETS,
  LIGHTING_PRESETS,
  DEPTH_PRESETS,
  SHOOTING_STYLE_PRESETS,
} from "@/lib/presets";
import { useGenerateStore } from "@/lib/store";

/** [6] 电影语言 · 镜头 / 光线 / 拍摄风格 都支持 6-8 项 + 自定义 */
export function CinematicSection() {
  const c = useGenerateStore((s) => s.selection.cinematic);
  const patchNested = useGenerateStore((s) => s.patchNested);

  return (
    <Section
      step="06"
      title="电影语言"
      description="决定这张图的「摄影味」· 翻译成导演语,不写参数"
    >
      <div className="space-y-5">
        <Field label="镜头">
          <ChipPicker
            value={c.lens ?? ""}
            onChange={(v) => patchNested("cinematic", "lens", v)}
            options={LENS_PRESETS}
            customPlaceholder="如 50mm soft focus / Petzval bokeh"
          />
        </Field>

        <Field label="光线">
          <ChipPicker
            value={c.lighting ?? ""}
            onChange={(v) => patchNested("cinematic", "lighting", v)}
            options={LIGHTING_PRESETS}
            customPlaceholder="如 backlit doorway with dust beams"
          />
        </Field>

        <Field label="景深">
          <Segmented
            value={c.depthOfField ?? ""}
            onChange={(v) =>
              patchNested("cinematic", "depthOfField", v || undefined)
            }
            options={DEPTH_PRESETS.map((p) => ({
              value: p.phraseEn,
              label: p.labelZh,
            }))}
            size="sm"
          />
        </Field>

        <Field label="拍摄风格">
          <ChipPicker
            value={c.shootingStyle}
            onChange={(v) => patchNested("cinematic", "shootingStyle", v)}
            options={SHOOTING_STYLE_PRESETS}
            customPlaceholder="如 Wes Anderson symmetric / Moody Annie Leibovitz"
          />
        </Field>

        <Field label="胶片感">
          <div className="flex items-center gap-2 h-9">
            <Switch
              checked={c.filmGrain}
              onCheckedChange={(v) => patchNested("cinematic", "filmGrain", v)}
            />
            <span className="text-sm text-muted">
              {c.filmGrain ? "开启 35mm 胶片颗粒" : "数码干净"}
            </span>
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
