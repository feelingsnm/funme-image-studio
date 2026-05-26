/**
 * 营销海报板块 · 独立契约(见 decisions D13)
 *
 * 刻意独立于 9 模块 ModuleSelection —— 海报要素与 9 模块差异过大,
 * 并入会污染现有 generate 流程。复用后端 image_edit 链路 + output 落盘。
 *
 * 规则同 lib/types.ts:文本要素进 PosterSelection;图片 bytes 走 multipart(请求层)。
 * 后端 Pydantic 必须照这套字段填。
 */

/** 版式比例 · 横 / 竖 */
export type PosterFormat = "16:9" | "9:16";

/** logo 叠放角 */
export type PosterCorner = "tl" | "tr" | "bl" | "br";

/** 单个卖点 · 只填文字,图标由模型按语义自动生成(见 D13) */
export interface PosterFeature {
  /** 主标签,如 "POWERFUL AIRFLOW" */
  title: string;
  /** 副标签,如 "Oversized blades",可空 */
  sub: string;
}

/** 海报输入要素(文本部分;产品图 / logo bytes 走 multipart 请求) */
export interface PosterSelection {
  /** 版式比例 */
  format: PosterFormat;
  /** 场景氛围 · 英文短语直接进 prompt(preset 命中或自定义) */
  scene: string;
  /** 画面是否带人物(模特手持产品) */
  withPerson: boolean;
  /** 主标题(可双行,逗号 / 换行分隔) */
  headline: string;
  /** 副标语(手写体小标语,可空) */
  subheadline: string;
  /** 徽章圆章文字(可空) */
  badge: string;
  /** 是否添加商标 logo(开关,默认 false) */
  logoEnabled: boolean;
  /** logo 叠放角 */
  logoCorner: PosterCorner;
  /** 卖点列表(2–4 项) */
  features: PosterFeature[];
}

/** Compiler 输出 · 送给 image_edit 的 prompt(海报不分 7 段,结构简单) */
export interface PosterCompiled {
  finalPrompt: string;
  estimatedTokens: number;
}

/** 出图结果单张 */
export interface PosterGeneratedImage {
  url: string;
  seed: number;
}

/**
 * POST /api/poster/generate · multipart/form-data
 * - selection:    JSON 字符串(PosterSelection)
 * - productImage: 产品底图 bytes(必填,作 image_edit 主图)
 * - logoImage:    商标 bytes(logoEnabled 时必填,作附加参考图,模型融合)
 */
export interface PosterGenerateRequest {
  selection: PosterSelection;
  productImage: File;
  logoImage?: File;
}

export interface PosterGenerateResponse {
  requestId: string;
  compiled: PosterCompiled;
  images: PosterGeneratedImage[];
  costUsd: number;
  elapsedSeconds: number;
}

/** 海报历史单条 · type 区分于 generate(见 D13 历史收纳) */
export interface PosterHistoryItem {
  id: string;
  type: "poster";
  /** 生成时间 ISO */
  createdAt: string;
  selection: PosterSelection;
  compiled: PosterCompiled;
  images: PosterGeneratedImage[];
  costUsd: number;
  isFavorited: boolean;
}
