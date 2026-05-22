"use client";
import { useState, useMemo } from "react";
import {
  Code2,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useGenerateStore } from "@/lib/store";
import { compileSelection } from "@/lib/compiler";

/**
 * Prompt Inspector · 右下浮动面板
 *
 * - 默认收起(dev 阶段可改 defaultOpen)
 * - 实时编译当前 selection,显示 finalPrompt + 7 段分解 + 估算 token
 * - 同时展示完整 RequestBody(给后端联调用)
 *
 * 关键:这是"防黑盒"的眼睛 —— 模块怎么变成 prompt 一目了然
 */
interface PromptInspectorProps {
  defaultOpen?: boolean;
}

export function PromptInspector({ defaultOpen = false }: PromptInspectorProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [tab, setTab] = useState<"prompt" | "request">("prompt");

  const selection = useGenerateStore((s) => s.selection);

  // 始终实时编译当前 selection,模块改动立刻反映在 Inspector
  // 不读 lastResponse.compiled,避免生成一次后卡在历史快照
  const compiled = useMemo(() => compileSelection(selection), [selection]);

  return (
    <aside
      className={cn(
        "fixed bottom-4 right-4 z-40 w-[min(560px,calc(100vw-2rem))] rounded-2xl glass-strong overflow-hidden",
        "transition-all"
      )}
    >
      {/* Header */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-brand" />
          <span className="text-sm font-medium">Prompt Inspector</span>
          <Badge variant="brand">{compiled.estimatedTokens} tokens</Badge>
          <Badge variant="muted">{compiled.templateId}</Badge>
        </div>
        {open ? (
          <ChevronDown className="h-4 w-4 text-muted" />
        ) : (
          <ChevronUp className="h-4 w-4 text-muted" />
        )}
      </button>

      {open && (
        <div className="border-t border-gold-700/30">
          {/* Tabs */}
          <div className="flex items-center gap-1 px-3 pt-2 border-b border-gold-800/30">
            <TabBtn active={tab === "prompt"} onClick={() => setTab("prompt")}>
              Final Prompt
            </TabBtn>
            <TabBtn active={tab === "request"} onClick={() => setTab("request")}>
              Request Body
            </TabBtn>
          </div>

          <div className="max-h-[50vh] overflow-y-auto scrollbar-thin p-4">
            {tab === "prompt" ? (
              <PromptView />
            ) : (
              <RequestView />
            )}
          </div>
        </div>
      )}
    </aside>
  );
}

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "bg-brand/10 text-brand"
          : "text-muted hover:text-fg hover:bg-surface"
      )}
    >
      {children}
    </button>
  );
}

// ============================================================
// Prompt 视图
// ============================================================

function PromptView() {
  const selection = useGenerateStore((s) => s.selection);
  const [copied, setCopied] = useState(false);

  // 始终实时编译,模块改动立刻反映
  const compiled = useMemo(() => compileSelection(selection), [selection]);

  function copyAll() {
    navigator.clipboard.writeText(compiled.finalPrompt).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted">完整 prompt(发给图像模型)</span>
        <button
          type="button"
          onClick={copyAll}
          className="inline-flex items-center gap-1 text-xs text-brand hover:underline"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3" /> 已复制
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" /> 复制
            </>
          )}
        </button>
      </div>

      <pre className="rounded-lg glass-inset p-3 text-xs whitespace-pre-wrap font-mono leading-relaxed text-fg/90">
        {compiled.finalPrompt}
      </pre>

      {/* 分段视图 */}
      <details className="text-xs">
        <summary className="cursor-pointer text-muted hover:text-fg select-none">
          分段视图(7 段)
        </summary>
        <div className="mt-2 space-y-2">
          {Object.entries(compiled.sections).map(([key, value]) =>
            value ? (
              <div key={key}>
                <div className="text-[10px] font-mono text-brand uppercase">
                  [{key}]
                </div>
                <div className="text-xs mt-0.5">{value}</div>
              </div>
            ) : null
          )}
        </div>
      </details>

      {compiled.droppedFields.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted hover:text-fg select-none">
            被丢弃的字段 ({compiled.droppedFields.length})
          </summary>
          <ul className="mt-2 space-y-1 text-muted">
            {compiled.droppedFields.map((f) => (
              <li key={f} className="font-mono text-[11px]">· {f}</li>
            ))}
          </ul>
          <p className="mt-2 italic text-muted/80">
            这些字段不进 prompt,只用于 UI 显示 / audit。GPT 对它们不响应。
          </p>
        </details>
      )}
    </div>
  );
}

// ============================================================
// Request 视图
// ============================================================

function RequestView() {
  const selection = useGenerateStore((s) => s.selection);

  // 剥掉 File 对象,只显示结构
  const body = JSON.stringify(
    {
      selection: {
        ...selection,
        referenceLock: {
          ...selection.referenceLock,
          imageFile: selection.referenceLock.imageFile
            ? `<File ${selection.referenceLock.imageFile.name}>`
            : undefined,
        },
        advanced: {
          ...selection.advanced,
          referenceImages: selection.advanced.referenceImages.map((r) => ({
            ...r,
            file: r.file ? `<File ${r.file.name}>` : undefined,
          })),
        },
      },
    },
    null,
    2
  );

  return (
    <pre className="rounded-lg glass-inset p-3 text-[11px] whitespace-pre font-mono leading-relaxed overflow-x-auto text-fg/90">
      {body}
    </pre>
  );
}
