/**
 * 海报 Prompt Compiler · 前端真理来源
 *
 * 把 PosterSelection 编译成送给 gpt-image-2 image_edit 的 prompt。
 * 后端 poster_compiler.py 必须**逐字镜像**这套措辞(对齐项目 compiler 工作流:
 * 前端先改 → 后端镜像 → 逐字 diff 守门)。
 *
 * 设计:
 *  - 商标 logo 进 prompt(模型融合,见 D13),不程序精贴
 *  - 卖点只给文字,图标交给模型按语义生成
 *  - 数字 / 比例不进 prompt(D5);format 只决定 image API 的 size
 */
import type { PosterSelection, PosterCompiled, PosterCorner } from "./types";

const CORNER_LABEL: Record<PosterCorner, string> = {
  tl: "top-left",
  tr: "top-right",
  bl: "bottom-left",
  br: "bottom-right",
};

/** 估算 token · 与前端 lib/compiler.ts 同口径(词数 × 1.33) */
export function estimatePosterTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.round(words * 1.33);
}

/** 把海报要素编译成 image_edit prompt */
export function compilePoster(sel: PosterSelection): PosterCompiled {
  const layout = sel.format === "16:9" ? "horizontal" : "vertical";
  const parts: string[] = [];

  parts.push(`Design a ${layout} advertising poster for the product shown.`);
  parts.push(
    "Keep the product EXACTLY as shown — same shape, logo and any on-device display must stay sharp and unchanged."
  );
  if (sel.withPerson) parts.push("A model holds the product naturally in the scene.");
  if (sel.scene.trim()) parts.push(`Background: ${sel.scene.trim()}.`);
  if (sel.headline.trim()) parts.push(`Bold headline text: "${sel.headline.trim()}".`);
  if (sel.subheadline.trim()) parts.push(`A script-style subtitle: "${sel.subheadline.trim()}".`);

  const feats = sel.features.filter((f) => f.title.trim());
  if (feats.length) {
    const list = feats
      .map((f) => (f.sub.trim() ? `"${f.title.trim()}" (${f.sub.trim()})` : `"${f.title.trim()}"`))
      .join(", ");
    parts.push(`A row of clean, consistent minimal line icons — each auto-matched to its label: ${list}.`);
  }
  if (sel.badge.trim()) parts.push(`A round stamp badge reading "${sel.badge.trim()}".`);

  if (sel.logoEnabled) {
    parts.push(
      `Composite the provided brand logo at the ${CORNER_LABEL[sel.logoCorner]} corner — ` +
        "blend its colors and lighting to match the poster, but keep its text and shape clearly recognizable."
    );
  }

  parts.push("Commercial poster layout, crisp legible typography, high contrast.");

  const finalPrompt = parts.join(" ");
  return { finalPrompt, estimatedTokens: estimatePosterTokens(finalPrompt) };
}
