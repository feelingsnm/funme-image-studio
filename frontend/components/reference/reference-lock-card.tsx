"use client";
import { useState } from "react";
import { Pencil, X, Plus, RotateCcw } from "lucide-react";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useGenerateStore } from "@/lib/store";
import type { ReferenceLock } from "@/lib/types";

/**
 * 参考锁定信息卡 · 上传后由 analyzeReference 回填
 *
 * 默认渲染只读视图;点字段右侧 ✏️ 进入编辑态,改完 Enter 或失焦保存
 * v1 阶段 product 类型必填字段:productType / colorScheme / logoText / screenText
 * 5 类共用的通用字段:preservedSubject / forbiddenChanges
 */
export function ReferenceLockCard() {
  const lock = useGenerateStore((s) => s.selection.referenceLock);
  const setReferenceLock = useGenerateStore((s) => s.setReferenceLock);
  const resetReferenceLock = useGenerateStore((s) => s.resetReferenceLock);

  if (!lock.imageUrl) return null;

  function update<K extends keyof ReferenceLock>(key: K, value: ReferenceLock[K]) {
    setReferenceLock({ ...lock, [key]: value });
  }

  return (
    <div className="rounded-2xl glass overflow-hidden">
      <div className="flex items-start gap-4 p-4">
        {/* 参考图缩略图 · 完整可见,不裁切 */}
        <div className="relative h-40 w-40 shrink-0 rounded-xl overflow-hidden glass-inset p-1.5">
          <div className="relative h-full w-full">
            <Image
              src={lock.imageUrl}
              alt="参考图"
              fill
              className="object-contain"
              unoptimized
            />
          </div>
        </div>

        {/* 字段信息 */}
        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Badge variant="brand">参考锁定</Badge>
              <span className="text-xs text-muted">
                字段可编辑 · 这是给模型的硬约束
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={resetReferenceLock}
              className="text-muted"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置
            </Button>
          </div>

          <EditableText
            label="产品类型"
            value={lock.productType}
            onChange={(v) => update("productType", v)}
            placeholder="如 handheld electric fan"
          />

          <EditableText
            label="Logo 文字"
            value={lock.logoText ?? ""}
            onChange={(v) => update("logoText", v || undefined)}
            placeholder="留空表示无 logo"
          />

          <EditableText
            label="屏幕 / 显示文字"
            value={lock.screenText ?? ""}
            onChange={(v) => update("screenText", v || undefined)}
            placeholder="如 100 / OFF / 留空"
          />
        </div>
      </div>

      <div className="border-t border-gold-800/30 glass-inset p-4 space-y-3">
        <EditableList
          label="颜色 / 材质"
          values={lock.colorScheme}
          onChange={(v) => update("colorScheme", v)}
          placeholder="再加一个,如 cream matte"
        />
        <EditableList
          label="必须保留的结构"
          values={lock.preservedSubject}
          onChange={(v) => update("preservedSubject", v)}
          placeholder="如 3-blade head"
        />
        <EditableList
          label="禁止变形点"
          values={lock.forbiddenChanges}
          onChange={(v) => update("forbiddenChanges", v)}
          placeholder="如 no paper fan"
          tone="danger"
        />
      </div>
    </div>
  );
}

// ============================================================
// 单字段内联编辑
// ============================================================

interface EditableTextProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}

function EditableText({ label, value, onChange, placeholder }: EditableTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  function commit() {
    onChange(draft.trim());
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="grid grid-cols-[100px_1fr] items-center gap-2">
        <span className="text-xs text-muted">{label}</span>
        <Input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") {
              setDraft(value);
              setEditing(false);
            }
          }}
          placeholder={placeholder}
          className="h-8 text-xs"
        />
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      className="grid grid-cols-[100px_1fr_auto] items-center gap-2 text-left w-full hover:bg-surface/50 rounded-lg px-1 py-0.5 -mx-1 group"
    >
      <span className="text-xs text-muted">{label}</span>
      <span className="text-sm truncate">
        {value || <span className="text-muted/60 italic">{placeholder}</span>}
      </span>
      <Pencil className="h-3 w-3 text-muted opacity-0 group-hover:opacity-100" />
    </button>
  );
}

// ============================================================
// 列表字段(chip list)
// ============================================================

interface EditableListProps {
  label: string;
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  tone?: "default" | "danger";
}

function EditableList({
  label,
  values,
  onChange,
  placeholder,
  tone = "default",
}: EditableListProps) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");

  function addItem() {
    const trimmed = draft.trim();
    if (trimmed && !values.includes(trimmed)) {
      onChange([...values, trimmed]);
    }
    setDraft("");
    setAdding(false);
  }

  return (
    <div>
      <div className="text-xs text-muted mb-1.5">{label}</div>
      <div className="flex flex-wrap items-center gap-1.5">
        {values.map((v, i) => (
          <Badge
            key={`${v}-${i}`}
            variant={tone === "danger" ? "danger" : "default"}
            className="gap-1 pr-1 group"
          >
            {v}
            <button
              type="button"
              onClick={() => onChange(values.filter((_, j) => j !== i))}
              className="rounded-full hover:bg-fg/10 p-0.5"
              aria-label={`移除 ${v}`}
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </Badge>
        ))}
        {adding ? (
          <Input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={addItem}
            onKeyDown={(e) => {
              if (e.key === "Enter") addItem();
              if (e.key === "Escape") {
                setDraft("");
                setAdding(false);
              }
            }}
            placeholder={placeholder}
            className="h-6 w-44 text-xs"
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed px-2 py-0.5 text-xs text-muted hover:border-brand hover:text-brand"
          >
            <Plus className="h-3 w-3" />
            添加
          </button>
        )}
      </div>
    </div>
  );
}
