"use client";
import { Section } from "@/components/ui/section";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Lock } from "lucide-react";
import { useGenerateStore } from "@/lib/store";

/** [2] 产品方向 · 用户对产品的"指令意图" */
export function ProductDirectionSection() {
  const direction = useGenerateStore((s) => s.selection.productDirection);
  const patchNested = useGenerateStore((s) => s.patchNested);

  return (
    <Section
      step="02"
      title="产品方向"
      description="告诉模型这次拍摄要突出什么 · 产品的清晰度和防变形已锁死"
    >
      <div className="space-y-4">
        {/* 突出卖点 */}
        <Field label="突出卖点(可选)">
          <Input
            value={direction.highlightFeature ?? ""}
            onChange={(e) =>
              patchNested("productDirection", "highlightFeature", e.target.value)
            }
            placeholder="如:便携 / 静音 / 一键启动 / 长续航"
          />
        </Field>

        {/* 使用方式 */}
        <Field label="使用方式(可选)">
          <Input
            value={direction.usageMode ?? ""}
            onChange={(e) =>
              patchNested("productDirection", "usageMode", e.target.value)
            }
            placeholder="如:户外随身携带 / 桌面办公"
          />
        </Field>

        {/* 产品占比 · 自由填写 */}
        <Field label="产品占比">
          <div className="space-y-1.5">
            <Input
              value={direction.scaleHint ?? ""}
              onChange={(e) =>
                patchNested("productDirection", "scaleHint", e.target.value)
              }
              placeholder="如:占画面 1/3 / 自然融入背景 / 占满画面 / 产品是绝对主角"
            />
            <p className="text-xs text-muted/70 italic">
              用一句话描述产品在画面里的存在感 · GPT 对自然语言比百分比响应更好
            </p>
          </div>
        </Field>

        {/* 通用自定义补充(产品/人物/其它) */}
        <Field label="自定义补充(可选)">
          <div className="space-y-1.5">
            <Textarea
              value={direction.customText ?? ""}
              onChange={(e) =>
                patchNested(
                  "productDirection",
                  "customText",
                  e.target.value || undefined
                )
              }
              placeholder="可填关于产品 / 人物 / 道具 / 故事背景的任意补充指令,例如:她和朋友在车里 / 产品下方有一杯热咖啡 / 模特是哺乳期妈妈"
              rows={3}
            />
            <p className="text-xs text-muted/70 italic">
              这块不限主题 — 产品、人物、道具、情境都可以补充
            </p>
          </div>
        </Field>

        {/* 锁死项 */}
        <div className="flex flex-wrap gap-2 pt-3 border-t border-gold-800/30">
          <Badge variant="brand" className="gap-1">
            <Lock className="h-3 w-3" />
            产品必须清晰
          </Badge>
          <Badge variant="danger" className="gap-1">
            <Lock className="h-3 w-3" />
            禁止变形 · 锁死
          </Badge>
        </div>
      </div>
    </Section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_1fr] items-start gap-3">
      <span className="text-sm text-muted pt-2">{label}</span>
      {children}
    </div>
  );
}
