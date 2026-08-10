"use client";
import { useState, useEffect } from "react";
import { Pencil, X, Plus, RotateCcw, AlertTriangle } from "lucide-react";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useGenerateStore } from "@/lib/store";
import type { ReferenceLock, ReferenceType } from "@/lib/types";

/**
 * 参考锁定信息卡 · 上传后由 analyzeReference(GPT-4V)回填
 *
 * Phase 3 (T3.3 UI 收尾):字段随 referenceType 5 类切换,与 compiler 段落语义对齐。
 * - 类型可手动覆盖(GPT-4V 误判时,decisions §D2)
 * - confidence < 0.6 时显示提示让用户检查
 * - 通用字段(5 类都有):preservedSubject / forbiddenChanges / freeformDescription
 * - 类型专属字段按 referenceType 渲染
 */

const TYPE_OPTIONS: { id: ReferenceType; label: string }[] = [
  { id: "product", label: "产品" },
  { id: "scene", label: "场景 / 风格" },
  { id: "portrait", label: "人像" },
  { id: "vintage_photo", label: "老照片" },
  { id: "other", label: "其它" },
];

const LOW_CONFIDENCE = 0.6;

export function ReferenceLockCard() {
  const lock = useGenerateStore((s) => s.selection.referenceLock);
  const setReferenceLock = useGenerateStore((s) => s.setReferenceLock);
  const resetReferenceLock = useGenerateStore((s) => s.resetReferenceLock);

  if (!lock.imageUrl) return null;

  const refType: ReferenceType = lock.referenceType ?? "product";
  const lowConfidence =
    typeof lock.confidence === "number" && lock.confidence < LOW_CONFIDENCE;

  function update<K extends keyof ReferenceLock>(key: K, value: ReferenceLock[K]) {
    setReferenceLock({ ...lock, [key]: value });
  }

  return (
    <div className="rounded-2xl glass overflow-hidden">
      <div className="flex items-start gap-4 p-4">
        {/* 参考图缩略图 · 完整可见,不裁切 */}
        <div className="relative h-40 w-40 shrink-0 rounded-xl overflow-hidden glass-inset p-1.5">
          <div className="relative h-full w-full">
            <ReferenceThumbnail
              key={
                lock.imageFile instanceof File
                  ? `${lock.imageFile.name}-${lock.imageFile.size}-${lock.imageFile.lastModified}`
                  : lock.imageUrl
              }
              file={lock.imageFile instanceof File ? lock.imageFile : undefined}
              fallbackUrl={lock.imageUrl}
            />
          </div>
        </div>

        {/* 字段信息 */}
        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="brand">参考锁定</Badge>
              {typeof lock.confidence === "number" && (
                <span className="text-xs text-muted">
                  识别置信 {(lock.confidence * 100).toFixed(0)}%
                </span>
              )}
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

          {/* 类型选择器 · GPT-4V 自动识别,可手动覆盖 */}
          <div className="space-y-1.5">
            <div className="text-xs text-muted">参考类型(可改)</div>
            <div className="flex flex-wrap gap-1.5">
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update("referenceType", opt.id)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs transition-colors",
                    refType === opt.id
                      ? "bg-gradient-to-br from-gold-500/30 to-gold-600/20 text-gold-100 border border-gold-500/40"
                      : "glass-inset text-muted hover:text-fg"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 低置信提示 */}
          {lowConfidence && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                识别置信度较低,请检查下方字段与类型是否正确,必要时手动修正。
              </span>
            </div>
          )}

          {/* 类型专属文本字段 */}
          <TypeTextFields lock={lock} refType={refType} update={update} />
        </div>
      </div>

      <div className="border-t border-gold-800/30 glass-inset p-4 space-y-3">
        {/* 类型专属列表字段 */}
        <TypeListFields lock={lock} refType={refType} update={update} />

        {/* 通用字段(5 类都有) */}
        <EditableList
          label="必须保留的主体 / 结构 / 风格"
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
        <EditableText
          label="自由描述"
          value={lock.freeformDescription ?? ""}
          onChange={(v) => update("freeformDescription", v || undefined)}
          placeholder="对画面 / 主体的一句话补充"
        />
      </div>
    </div>
  );
}

function ReferenceThumbnail({
  file,
  fallbackUrl,
}: {
  file?: File;
  fallbackUrl: string;
}) {
  // 组件按文件 key 重建,初始化时创建 URL,卸载时释放;避免 effect 内同步 setState。
  const [objectUrl] = useState(() => (file ? URL.createObjectURL(file) : ""));

  useEffect(() => {
    if (!objectUrl) return;
    return () => URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  return (
    <Image
      src={objectUrl || fallbackUrl}
      alt="参考图"
      fill
      className="object-contain"
      unoptimized
    />
  );
}

// ============================================================
// 类型专属字段 · 随 referenceType 切换
// ============================================================

interface TypeFieldProps {
  lock: ReferenceLock;
  refType: ReferenceType;
  update: <K extends keyof ReferenceLock>(key: K, value: ReferenceLock[K]) => void;
}

/** 顶部文本字段(text input) */
function TypeTextFields({ lock, refType, update }: TypeFieldProps) {
  switch (refType) {
    case "product":
      return (
        <div className="space-y-2">
          <EditableText label="产品类型" value={lock.productType}
            onChange={(v) => update("productType", v)} placeholder="如 handheld electric fan" />
          <EditableText label="Logo 文字" value={lock.logoText ?? ""}
            onChange={(v) => update("logoText", v || undefined)} placeholder="留空表示无 logo" />
          <EditableText label="屏幕文字" value={lock.screenText ?? ""}
            onChange={(v) => update("screenText", v || undefined)} placeholder="如 100 / OFF / 留空" />
        </div>
      );
    case "scene":
      return (
        <div className="space-y-2">
          <EditableText label="场景类型" value={lock.sceneType ?? ""}
            onChange={(v) => update("sceneType", v || undefined)} placeholder="如 golden hour beach scene" />
          <EditableText label="光线情绪" value={lock.lightingMood ?? ""}
            onChange={(v) => update("lightingMood", v || undefined)} placeholder="如 warm amber rim light" />
          <EditableText label="风格提示" value={lock.styleHint ?? ""}
            onChange={(v) => update("styleHint", v || undefined)} placeholder="如 Vogue editorial film grain" />
        </div>
      );
    case "portrait":
      return (
        <div className="space-y-2">
          <EditableText label="主体类型" value={lock.subjectType ?? ""}
            onChange={(v) => update("subjectType", v || undefined)} placeholder="如 young East Asian woman" />
          <EditableText label="年龄段" value={lock.ageRange ?? ""}
            onChange={(v) => update("ageRange", v || undefined)} placeholder="如 20s / child" />
          <EditableText label="性别" value={lock.gender ?? ""}
            onChange={(v) => update("gender", v || undefined)} placeholder="如 female" />
          <EditableText label="服装" value={lock.outfit ?? ""}
            onChange={(v) => update("outfit", v || undefined)} placeholder="如 beige trench coat" />
        </div>
      );
    case "vintage_photo":
      return (
        <div className="space-y-2">
          <EditableText label="年代" value={lock.era ?? ""}
            onChange={(v) => update("era", v || undefined)} placeholder="如 1960s" />
          <EditableText label="修复方向" value={lock.restorationHints ?? ""}
            onChange={(v) => update("restorationHints", v || undefined)} placeholder="如 remove scratches, preserve sepia warmth" />
        </div>
      );
    default:
      // other · 无专属文本字段,主要靠下方"自由描述"
      return null;
  }
}

/** 列表字段(chip list) */
function TypeListFields({ lock, refType, update }: TypeFieldProps) {
  switch (refType) {
    case "product":
      return (
        <EditableList label="颜色 / 材质" values={lock.colorScheme}
          onChange={(v) => update("colorScheme", v)} placeholder="如 cream matte" />
      );
    case "scene":
      return (
        <EditableList label="配色" values={lock.colorPalette ?? []}
          onChange={(v) => update("colorPalette", v)} placeholder="如 warm orange" />
      );
    case "portrait":
      return (
        <EditableList label="关键五官 / 配饰" values={lock.keyFeatures ?? []}
          onChange={(v) => update("keyFeatures", v)} placeholder="如 almond eyes" />
      );
    case "vintage_photo":
      return (
        <EditableList label="损伤类型" values={lock.damageType ?? []}
          onChange={(v) => update("damageType", v)} placeholder="如 faded / scratched" />
      );
    default:
      return null;
  }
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
