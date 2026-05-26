"use client";
/**
 * 海报板块 · 营销海报工作区
 *
 * 产品图 + 文案要素 → gpt-image-2 image_edit 一步出成品海报。
 * 契约 lib/poster/types.ts · 编译 lib/poster/compiler.ts · 出图 lib/poster/api.ts
 *
 * 本页用本地 state,刻意不接 9 模块的 zustand store,避免污染现有「生成」流程。
 * 出图默认走 mock(api.ts · 后端 /api/poster/generate ready 后切真);UI 与数据流一致。
 */
import { useState, useMemo, useRef } from "react";
import { TopNav } from "@/components/shell/top-nav";
import { Section } from "@/components/ui/section";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Input } from "@/components/ui/input";
import { ChipPicker } from "@/components/ui/chip-picker";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  Upload, Loader2, Plus, Trash2, Sparkles, Download, Star, RefreshCw,
  ImageOff, Wand2, User, FlaskConical, X, BadgeCheck, AlertCircle,
} from "lucide-react";
import { compilePoster } from "@/lib/poster/compiler";
import { generatePoster } from "@/lib/poster/api";
import { SCENE_PRESETS } from "@/lib/poster/presets";
import type {
  PosterSelection, PosterFeature, PosterFormat, PosterCorner, PosterGenerateResponse,
} from "@/lib/poster/types";

const DEFAULT_FEATURES: PosterFeature[] = [
  { title: "POWERFUL AIRFLOW", sub: "Oversized blades" },
  { title: "10000mAh BATTERY", sub: "53H runtime" },
  { title: "4 SPEEDS", sub: "Custom cool" },
  { title: "POWER BANK", sub: "On the go" },
];

export default function PosterPage() {
  const [productFile, setProductFile] = useState<File | null>(null);
  const [productPreview, setProductPreview] = useState<string | null>(null);
  const [format, setFormat] = useState<PosterFormat>("16:9");
  const [scene, setScene] = useState<string>(SCENE_PRESETS[0].phraseEn);
  const [withPerson, setWithPerson] = useState(false);
  const [headline, setHeadline] = useState("POWERFUL WIND.");
  const [subheadline, setSubheadline] = useState("Stay Cool. Stay Wild.");
  const [badge, setBadge] = useState("COACHELLA READY");
  const [logoEnabled, setLogoEnabled] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoCorner, setLogoCorner] = useState<PosterCorner>("tl");
  const [features, setFeatures] = useState<PosterFeature[]>(DEFAULT_FEATURES);

  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<PosterGenerateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selection: PosterSelection = useMemo(
    () => ({ format, scene, withPerson, headline, subheadline, badge, logoEnabled, logoCorner, features }),
    [format, scene, withPerson, headline, subheadline, badge, logoEnabled, logoCorner, features]
  );
  const compiled = useMemo(() => compilePoster(selection), [selection]);

  async function handleGenerate() {
    if (!productFile) {
      setError("请先上传产品图");
      return;
    }
    setGenerating(true);
    setError(null);
    setResult(null);
    try {
      const res = await generatePoster({
        selection,
        productImage: productFile,
        logoImage: logoEnabled ? logoFile ?? undefined : undefined,
      });
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "生成失败");
    } finally {
      setGenerating(false);
    }
  }

  function updateFeature(idx: number, patch: Partial<PosterFeature>) {
    setFeatures((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  }

  return (
    <>
      <TopNav />
      <main className="mx-auto max-w-[1600px] px-6 py-8">
        <div className="mb-5 flex items-center gap-2.5 rounded-xl glass-inset border border-gold-700/40 px-4 py-2.5 text-xs text-muted">
          <FlaskConical className="h-3.5 w-3.5 text-brand/80 shrink-0" />
          <span>
            <span className="text-gold-200">海报工作区</span> · 出图默认 mock(展示已真跑的 gpt-image-2 成品图);后端就绪后设 NEXT_PUBLIC_POSTER_MOCK=0 切真出图。
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_640px] gap-6">
          {/* 左:海报要素表单 */}
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-gold-100">
                <span className="text-gold-glow">营销海报</span> · 产品图 + 文案要素 → 成品图
              </h1>
              <p className="mt-1 text-sm text-muted">
                一步出带大标题 / 卖点列表 / 徽章的成品海报 · gpt-image-2 image_edit · 单图约 90s / $0.03
              </p>
            </div>

            <Section step="A" title="产品图" description="做 image_edit 的底图 · 保住 logo / 屏显不变">
              <ImageDrop
                preview={productPreview}
                onPick={(f, p) => { setProductFile(f); setProductPreview(p); }}
                title="拖拽产品图到此处"
                hint="或点击上传 · 干净产品图最佳 · JPG / PNG / WebP"
                readyText="产品图已就绪 · 作为底图保持原样"
              />
            </Section>

            <Section step="B" title="版式 & 场景" description="决定画幅比例与海报背景氛围">
              <div className="space-y-4">
                <Field label="版式">
                  <Segmented
                    value={format}
                    onChange={(v) => setFormat(v)}
                    options={[
                      { value: "16:9", label: "横版 16:9" },
                      { value: "9:16", label: "竖版 9:16" },
                    ]}
                  />
                </Field>
                <Field label="场景氛围">
                  <ChipPicker value={scene} onChange={setScene} options={SCENE_PRESETS} customPlaceholder="描述自定义场景(英文更准)" />
                </Field>
                <label className="flex items-center justify-between rounded-lg glass-inset px-3.5 py-2.5">
                  <span className="inline-flex items-center gap-2 text-sm text-fg/85">
                    <User className="h-3.5 w-3.5 text-brand/70" />
                    画面带人物(模特手持产品)
                  </span>
                  <Switch checked={withPerson} onCheckedChange={setWithPerson} />
                </label>
              </div>
            </Section>

            <Section step="C" title="文案" description="标题 / 副标语 / 徽章 / 商标 · 模型直接画进海报">
              <div className="space-y-4">
                <Field label="主标题" hint="可写两行,用逗号或换行分隔">
                  <Input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="POWERFUL WIND." />
                </Field>
                <Field label="副标语" hint="手写体小标语,可留空">
                  <Input value={subheadline} onChange={(e) => setSubheadline(e.target.value)} placeholder="Stay Cool. Stay Wild." />
                </Field>
                <Field label="徽章" hint="圆形印章文字,可留空">
                  <Input value={badge} onChange={(e) => setBadge(e.target.value)} placeholder="COACHELLA READY" />
                </Field>
                <Field label="商标 Logo" hint="模型融合色彩光影 · 保留文字形状">
                  <div className="space-y-3">
                    <label className="flex items-center justify-between rounded-lg glass-inset px-3.5 py-2.5">
                      <span className="inline-flex items-center gap-2 text-sm text-fg/85">
                        <BadgeCheck className="h-3.5 w-3.5 text-brand/70" />
                        添加商标 Logo
                      </span>
                      <Switch checked={logoEnabled} onCheckedChange={setLogoEnabled} />
                    </label>
                    {logoEnabled && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <LogoDrop
                            preview={logoPreview}
                            onPick={(f, p) => { setLogoFile(f); setLogoPreview(p); }}
                          />
                          <div>
                            <div className="mb-1 text-[11px] text-muted/70">叠放位置</div>
                            <Segmented
                              size="sm"
                              value={logoCorner}
                              onChange={(v) => setLogoCorner(v)}
                              options={[
                                { value: "tl", label: "左上" },
                                { value: "tr", label: "右上" },
                                { value: "bl", label: "左下" },
                                { value: "br", label: "右下" },
                              ]}
                            />
                          </div>
                        </div>
                        {logoPreview && (
                          <p className="text-[11px] text-muted/60">
                            模型会把 logo 融入海报光影色调(非像素级原样),并尽量保留文字与形状
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </Field>
              </div>
            </Section>

            <Section
              step="D"
              title="卖点列表"
              description="2–4 个卖点 · 只填文字,图标由 AI 按语义自动生成"
              action={
                features.length < 4 ? (
                  <Button variant="outline" size="sm" onClick={() => setFeatures((p) => [...p, { title: "", sub: "" }])}>
                    <Plus className="h-3.5 w-3.5" />
                    添加
                  </Button>
                ) : undefined
              }
            >
              <div className="space-y-2.5">
                {features.map((f, i) => (
                  <FeatureRow
                    key={i}
                    feature={f}
                    onChange={(patch) => updateFeature(i, patch)}
                    onRemove={() => setFeatures((p) => p.filter((_, idx) => idx !== i))}
                  />
                ))}
                {features.length === 0 && (
                  <p className="text-xs text-muted/70 italic py-2">没有卖点 → 海报只出标题。点右上「添加」加卖点。</p>
                )}
              </div>
            </Section>

            <Button variant="primary" size="lg" className="w-full" onClick={handleGenerate} disabled={generating}>
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {generating ? "正在合成海报…" : "生成海报"}
            </Button>
            {error && (
              <div className="flex items-center gap-2 text-xs text-danger">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {error}
              </div>
            )}
          </div>

          {/* 右:预览 + 导演指令 */}
          <aside className="xl:sticky xl:top-20 xl:self-start space-y-4">
            <ResultPanel format={format} generating={generating} result={result} productMissing={!productFile} />
            <PromptPreview prompt={compiled.finalPrompt} tokens={compiled.estimatedTokens} />
          </aside>
        </div>
      </main>
    </>
  );
}

// ============================================================
// 字段包装
// ============================================================
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline gap-2">
        <span className="text-xs font-medium text-gold-200/90">{label}</span>
        {hint && <span className="text-[11px] text-muted/60">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

// ============================================================
// 产品图上传(大 · 本地预览 + 回传 File)
// ============================================================
function ImageDrop({
  preview, onPick, title, hint, readyText,
}: {
  preview: string | null;
  onPick: (file: File | null, preview: string | null) => void;
  title: string;
  hint: string;
  readyText: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  function handleFile(file: File) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return;
    const reader = new FileReader();
    reader.onload = (e) => onPick(file, e.target?.result as string);
    reader.readAsDataURL(file);
  }

  if (preview) {
    return (
      <div className="flex items-center gap-4">
        <div className="relative h-28 w-28 shrink-0 rounded-xl glass-inset p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="产品图" className="h-full w-full object-contain" />
        </div>
        <div className="space-y-2">
          <div className="text-sm text-gold-100">{readyText}</div>
          <Button variant="secondary" size="sm" onClick={() => onPick(null, null)}>
            <RefreshCw className="h-3.5 w-3.5" />
            换一张
          </Button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f); }}
      className={cn(
        "relative flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed glass p-8 transition-all",
        "hover:border-brand hover:bg-gold-800/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
        dragOver ? "border-brand bg-gold-700/25" : "border-gold-700/60"
      )}
    >
      <Upload className="h-8 w-8 text-muted" />
      <div className="text-center">
        <div className="text-sm font-medium">{title}</div>
        <div className="mt-1 text-xs text-muted">{hint}</div>
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }} />
    </button>
  );
}

// ============================================================
// 商标上传(小方块 · 本地预览 + 回传 File)
// ============================================================
function LogoDrop({
  preview, onPick,
}: {
  preview: string | null;
  onPick: (file: File | null, preview: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFile(file: File) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return;
    const reader = new FileReader();
    reader.onload = (e) => onPick(file, e.target?.result as string);
    reader.readAsDataURL(file);
  }

  if (preview) {
    return (
      <div className="relative h-16 w-16 shrink-0 rounded-xl glass-inset p-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={preview} alt="商标" className="h-full w-full object-contain" />
        <button
          type="button"
          onClick={() => onPick(null, null)}
          title="移除商标"
          className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full bg-danger/90 text-white shadow hover:bg-danger"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="grid h-16 w-16 shrink-0 place-items-center rounded-xl border-2 border-dashed border-gold-700/60 glass-inset text-muted hover:border-brand hover:text-gold-200 transition-colors"
        title="上传商标"
      >
        <Plus className="h-5 w-5" />
      </button>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }} />
    </>
  );
}

// ============================================================
// 卖点行(图标交给 AI · UI 不再指定)
// ============================================================
function FeatureRow({
  feature, onChange, onRemove,
}: {
  feature: PosterFeature;
  onChange: (patch: Partial<PosterFeature>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-lg glass-inset p-2">
      <div
        className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-dashed border-gold-700/40 text-brand/60"
        title="图标由 AI 按文字语义自动生成"
      >
        <Sparkles className="h-3.5 w-3.5" />
      </div>
      <Input value={feature.title} onChange={(e) => onChange({ title: e.target.value })} placeholder="主标签 如 POWERFUL AIRFLOW" className="flex-1" />
      <Input value={feature.sub} onChange={(e) => onChange({ sub: e.target.value })} placeholder="副标签 如 Oversized blades" className="flex-1" />
      <button type="button" onClick={onRemove} title="删除" className="grid h-10 w-9 shrink-0 place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10 transition-colors">
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// ============================================================
// 结果面板
// ============================================================
function ResultPanel({
  format, generating, result, productMissing,
}: {
  format: PosterFormat;
  generating: boolean;
  result: PosterGenerateResponse | null;
  productMissing: boolean;
}) {
  const frame = format === "16:9" ? "aspect-[3/2] w-full" : "aspect-[2/3] max-w-[360px] mx-auto w-full";
  const url = result?.images[0]?.url ?? null;

  return (
    <div className="glass flex min-h-[calc(100vh-14rem)] flex-col rounded-2xl p-5">
      <div className="flex shrink-0 items-center justify-center gap-3">
        <div className="h-px w-12 bg-gradient-to-r from-transparent to-gold-500/60" />
        <h2 className="text-sm font-semibold tracking-[0.25em] text-gold-200">海报预览</h2>
        <div className="h-px w-12 bg-gradient-to-r from-gold-500/60 to-transparent" />
      </div>

      <div className="flex flex-1 flex-col items-center justify-center pt-6">
        {generating ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-brand" />
            <div className="space-y-1">
              <div className="text-sm text-gold-100">正在合成海报…</div>
              <div className="text-xs text-muted/70">大标题 + 卖点排版 + 徽章一次画出 · 真出图约 90s</div>
            </div>
          </div>
        ) : url ? (
          <div className="w-full space-y-4">
            <div className={cn("relative overflow-hidden rounded-xl glass-inset", frame)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="海报" className="absolute inset-0 h-full w-full object-contain" />
            </div>
            <div className="flex items-center justify-between text-xs text-muted">
              <span className="font-mono">
                {format} · {result ? `${result.elapsedSeconds.toFixed(0)}s · $${result.costUsd.toFixed(3)}` : ""}
              </span>
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm"><Star className="h-3.5 w-3.5" />收藏</Button>
                <Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" />下载</Button>
              </div>
            </div>
            <p className="text-center text-[11px] text-muted/60">生成结果会自动归档到「历史 & 收藏」</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-5 text-center">
            <div className="relative flex items-center justify-center">
              <div className="absolute inset-0 scale-150 rounded-full bg-gold-500/20 blur-3xl" />
              <div className="relative grid h-24 w-24 place-items-center rounded-full glass-inset border border-gold-500/30">
                <ImageOff className="h-9 w-9 text-brand/70" />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-base font-semibold tracking-wide text-gold-200">还没有海报</div>
              <div className="text-xs text-muted/70 leading-relaxed max-w-[260px]">
                {productMissing ? "上传产品图,填好要素,点「生成海报」" : "填好要素,点「生成海报」预览成品"}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// 导演指令预览(呼应项目「≤300 token」理念)
// ============================================================
function PromptPreview({ prompt, tokens }: { prompt: string; tokens: number }) {
  const over = tokens > 300;
  return (
    <div className="glass rounded-2xl p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gold-200">
          <Sparkles className="h-3 w-3 text-brand/80" />
          导演指令预览
        </span>
        <span className={cn("font-mono text-[11px]", over ? "text-danger" : "text-muted")}>
          ~{tokens} token{over ? " · 偏长" : ""}
        </span>
      </div>
      <p className="font-mono text-[11px] leading-relaxed text-fg/70 whitespace-pre-wrap break-words">{prompt}</p>
    </div>
  );
}
