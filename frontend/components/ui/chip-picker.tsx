"use client";
import { useState, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Pencil, Check, X } from "lucide-react";

export interface ChipOption {
  id: string;
  labelZh: string;
  /** 编译进 prompt 的英文短语,也是 onChange 回传的值 */
  phraseEn: string;
}

interface ChipPickerProps {
  /** 当前值(phraseEn) */
  value: string;
  onChange: (value: string) => void;
  options: ChipOption[];
  /** 自定义占位符 */
  customPlaceholder?: string;
  /** 是否允许自定义,默认 true */
  allowCustom?: boolean;
  className?: string;
}

/**
 * Chip 选择器 · Segmented 风格统一版
 *
 * 视觉:整段玻璃容器 + 内部矩形 chip + 选中态金色渐变填充
 * 不再有浮动 ✓ 徽章(选中态填充本身已足够明显)
 * 支持自定义 chip(末尾虚线边框矩形)
 */
export function ChipPicker({
  value,
  onChange,
  options,
  customPlaceholder = "输入自定义内容",
  allowCustom = true,
  className,
}: ChipPickerProps) {
  const matched = options.find((o) => o.phraseEn === value);
  const isCustom = !matched && value.length > 0;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(isCustom ? value : "");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  function commit() {
    const trimmed = draft.trim();
    if (trimmed) onChange(trimmed);
    setEditing(false);
  }

  function startCustom() {
    setDraft(isCustom ? value : "");
    setEditing(true);
  }

  return (
    <div
      className={cn(
        "inline-flex flex-wrap rounded-xl glass-inset p-1 gap-1 max-w-full",
        className
      )}
    >
      {options.map((o) => {
        const selected = !isCustom && o.phraseEn === value;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => {
              onChange(o.phraseEn);
              setEditing(false);
            }}
            className={cn(
              "h-9 rounded-lg px-4 text-sm font-medium transition-all active:scale-95",
              selected
                ? "text-gold-50 bg-gradient-to-b from-gold-500/40 to-gold-700/45 border border-gold-300/50 shadow-[inset_0_1px_0_hsla(40,100%,85%,0.2),0_3px_12px_-3px_hsla(40,80%,50%,0.45)]"
                : "text-muted hover:text-gold-100 hover:bg-white/5 border border-transparent"
            )}
          >
            {o.labelZh}
          </button>
        );
      })}

      {allowCustom && (
        editing ? (
          <div className="inline-flex items-center gap-1">
            <Input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commit();
                if (e.key === "Escape") {
                  setDraft(isCustom ? value : "");
                  setEditing(false);
                }
              }}
              placeholder={customPlaceholder}
              className="h-9 w-60 text-xs rounded-lg"
            />
            <button
              type="button"
              onClick={commit}
              className="h-9 px-2 rounded-lg bg-brand/25 border border-brand/50 text-gold-100 hover:bg-brand/35 transition-colors inline-flex items-center"
              title="保存"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft("");
                setEditing(false);
              }}
              className="h-9 px-2 rounded-lg text-muted hover:text-fg hover:bg-white/5 transition-colors inline-flex items-center"
              title="取消"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={startCustom}
            className={cn(
              "h-9 rounded-lg px-4 text-sm font-medium transition-all active:scale-95 border-dashed border",
              "inline-flex items-center gap-1.5",
              isCustom
                ? "text-gold-50 bg-gradient-to-b from-gold-500/40 to-gold-700/45 border-gold-300/60 shadow-[inset_0_1px_0_hsla(40,100%,85%,0.2),0_3px_12px_-3px_hsla(40,80%,50%,0.45)]"
                : "text-muted border-gold-700/50 hover:border-gold-400/60 hover:text-gold-200"
            )}
            title={isCustom ? value : "添加自定义"}
          >
            <Pencil className="h-3 w-3" />
            <span className="max-w-[160px] truncate">
              {isCustom ? value : "自定义"}
            </span>
          </button>
        )
      )}
    </div>
  );
}
