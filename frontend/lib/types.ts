/**
 * 全契约 · 锁版
 *
 * 9 个模块 + ReferenceLock + Generate / History / Reference API。
 * 后端必须按这套字段填,前端组件零改动。
 *
 * 规则:
 * - 进 prompt 的字段在 ModuleSelection 里
 * - 不进 prompt 只入 audit / UI 的字段标 @uiOnly
 * - 改这里 = 改全栈契约,慎之
 */

// ============================================================
// 枚举
// ============================================================

/** [1] 拍摄意图 · 决定 Compiler 选哪个模板,最高优先级
 *  preset id: product_hero / lifestyle / mood / ecom_clean
 *  自定义时存任意字符串,Compiler 走 lifestyle fallback + custom 段
 */
export type Intent = string;

/** [3] 捕捉瞬间 · 自由文本(preset 提供常用值,可自定义) */
export type Moment = string;

/** [5] 场景设置 */
export type SceneSetting = "indoor" | "outdoor";

/** [5] 季节 · 单选 */
export type Season = "spring" | "summer" | "autumn" | "winter";

/** [5] 场景地点 tag · 多选 */
export type SceneryTag =
  | "street"
  | "cafe"
  | "beach"
  | "party"
  | "studio"
  | "bedroom"
  | "kitchen"
  | "office"
  | "park"
  | "mall"
  | "rooftop"
  | "subway";

/** [5] 节日 · 单选 */
export type Festival =
  | "lunar_new_year"
  | "valentine"
  | "summer_festival"
  | "halloween"
  | "thanksgiving"
  | "christmas"
  | "new_year";

/** [6] 拍摄风格 · 自由文本(由 preset 提供常用值,也可自定义) */
export type ShootingStyle = string;

/** [7] 文案位置 · "custom" 时读 customPosition */
export type TextPosition =
  | "tl"
  | "tr"
  | "bl"
  | "br"
  | "center"
  | "top_center"
  | "bottom_center"
  | "custom";

/** [7] 文案风格 · 自由文本(preset 提供常用值,也可自定义) */
export type CopyStyle = string;

/** [8] 输出比例 · preset 或 "WxH" 自定义像素(如 "1080x1350") */
export type AspectRatio = string;

/** [9] 生成数量 */
export type GenerationCount = 1 | 2 | 4 | 8;

/** [9] 真实感档位 · preset id 或自定义文本 */
export type RealismLevel = string;

/** [9] 产品占比提示 · 自由文本(中文 / 英文均可) */
export type ScaleHint = string;

/** 额外参考图用途 */
export type ReferenceKind = "composition" | "lighting" | "style";

/** 主参考图类型 · 由 GPT-4V 自动识别,用户可手动覆盖 · 5 类
 *  - product:        产品图(主流),用户上传想出图的产品本身
 *  - scene:          风格 / 场景参考图,想模仿的画面气质
 *  - portrait:       人像 / 模特图
 *  - vintage_photo:  老照片(待修复)
 *  - other:          兜底
 */
export type ReferenceType =
  | "product"
  | "scene"
  | "portrait"
  | "vintage_photo"
  | "other";

// ============================================================
// 参考图锁定 · 上传后由 analyzeReference 回填,用户可编辑
// v1 阶段:5 类共用同一套 UI(字段标签随 referenceType 切换)
// 采用扁平 optional 字段,不嵌套子对象(避免拖累 store / Compiler)
// ============================================================

export interface ReferenceLock {
  // === 通用字段(所有 referenceType 都有) ===

  /** 主参考图类型 · 默认 "product" */
  referenceType?: ReferenceType;
  /** 上传图后端落盘 URL(本地 dataURL or blob URL 在前端阶段) */
  imageUrl: string;
  /** 上传文件原 File 引用(发送时作 multipart body) */
  imageFile?: File;
  /** Vision 分析的自信度 0-1,< 0.6 时 UI 提示用户检查 */
  confidence?: number;
  /** 必须保留的主体 / 结构 / 风格特征(通用,5 类都用) */
  preservedSubject: string[];
  /** 禁止变形 / 偏离点(通用,5 类都用) */
  forbiddenChanges: string[];
  /** 自由描述兜底(主要给 other 类型用,也可作为补充) */
  freeformDescription?: string;

  // === product 专属字段(referenceType=product) ===

  /** 产品类型,如 "handheld electric fan" */
  productType: string;
  /** 颜色 / 材质 / 主调色,如 ["white", "cream matte"] / ["sepia", "warm amber"] */
  colorScheme: string[];
  /** logo 文字 */
  logoText?: string;
  /** 屏幕 / 显示文字 */
  screenText?: string;

  // === scene 专属字段(referenceType=scene) ===

  /** 场景类型,如 "golden hour beach scene" */
  sceneType?: string;
  /** 光线情绪,如 "warm amber rim light" */
  lightingMood?: string;
  /** 配色,如 ["warm orange", "cyan shadow"] */
  colorPalette?: string[];
  /** 风格提示,如 "Vogue editorial film grain" */
  styleHint?: string;

  // === portrait 专属字段(referenceType=portrait) ===

  /** 主体类型,如 "young East Asian woman" */
  subjectType?: string;
  /** 年龄段,如 "20s" / "child" / "elderly" */
  ageRange?: string;
  /** 性别 / 性别表达 */
  gender?: string;
  /** 服装描述 */
  outfit?: string;
  /** 关键五官 / 配饰特征 */
  keyFeatures?: string[];

  // === vintage_photo 专属字段(referenceType=vintage_photo) ===

  /** 照片年代,如 "1960s" / "early 2000s" */
  era?: string;
  /** 损伤类型,如 ["faded", "scratched", "color shift"] */
  damageType?: string[];
  /** 修复方向提示,如 "remove scratches, preserve sepia warmth" */
  restorationHints?: string;
}

// ============================================================
// 9 模块 · ModuleSelection
// ============================================================

/** [2] 产品方向 · 用户对产品的指令意图 */
export interface ProductDirection {
  /** 突出卖点(自由文本),如 "便携 / 静音 / 长续航" */
  highlightFeature?: string;
  /** 使用方式 */
  usageMode?: string;
  /** 产品占比提示 */
  scaleHint: ScaleHint;
  /** 必须清晰(默认 true) */
  mustSharp: boolean;
  /** 禁止变形(锁死 true,用户不可关) */
  forbidDistortion: true;
  /** 通用自定义补充 · 可填产品/人物/其它任意指令 */
  customText?: string;
}

/** [4] 主体呈现 */
export interface SubjectDirection {
  /** 是否有人(ecom_clean 默认 false) */
  hasPerson: boolean;
  /** 人物类型,如 "young East Asian woman in her 20s" */
  personType?: string;
  /** 服装 */
  outfit?: string;
  /** 手部姿态 */
  handGesture?: string;
  /** 人物与产品关系,如 "holding close to cheek" */
  productRelation?: string;
}

/** [5] 环境氛围 */
export interface SceneDirection {
  setting: SceneSetting;
  /** 季节 · 单选,可空 */
  season?: Season;
  /** 场景地点 tag · 多选 */
  scenery: SceneryTag[];
  /** 节日 · 单选,可空 */
  festival?: Festival;
  /** 自定义补充(可选,会拼到末尾) */
  customText?: string;
}

/** [6] 电影语言 */
export interface CinematicDirection {
  /** 镜头,如 "85mm telephoto" / "35mm wide" */
  lens?: string;
  /** 光线,如 "warm golden hour rim light" */
  lighting?: string;
  /** 景深,如 "shallow depth of field with bokeh" */
  depthOfField?: string;
  /** 胶片感开关 */
  filmGrain: boolean;
  /** 拍摄风格 */
  shootingStyle: ShootingStyle;
}

/** [7] 字体排版 */
export interface CopyDirection {
  enabled: boolean;
  text?: string;
  position?: TextPosition;
  /** position = "custom" 时使用 */
  customPosition?: string;
  style?: CopyStyle;
  color?: string;
}

/** [9] 高级控制 */
export interface AdvancedControl {
  /** 生成数量 */
  n: GenerationCount;
  /** 真实感 */
  realism: RealismLevel;
  /**
   * 背景虚化 0-100
   * @uiOnly · GPT 不响应百分比,不进 prompt,只入 audit
   */
  backgroundBlur?: number;
  /**
   * 风格强度 0-100
   * @uiOnly · 同上
   */
  styleStrength?: number;
  /** 最多 3 张参考图(构图 / 光线 / 风格) */
  referenceImages: ReferenceImage[];
}

/** 参考图 */
export interface ReferenceImage {
  url: string;
  file?: File;
  kind: ReferenceKind;
  /** 权重 0-1,默认 0.5 */
  weight: number;
}

/** 出图模式 · v1 P0
 *  - generate: 主流程,参考图 + 9 模块从 0 出图
 *  - edit:     对生成结果细改,image-to-image,只描述改动方向
 */
export type GenerationMode = "generate" | "edit";

/** 9 模块汇总 · 一次生成的完整输入 */
export interface ModuleSelection {
  /** [1] */ intent: Intent;
  /** [2] */ productDirection: ProductDirection;
  /** 参考图锁定(机器回填,用户可改) */ referenceLock: ReferenceLock;
  /** [3] */ moment: Moment;
  /** [4] */ subject: SubjectDirection;
  /** [5] */ scene: SceneDirection;
  /** [6] */ cinematic: CinematicDirection;
  /** [7] */ copy: CopyDirection;
  /** [8] */ aspect: AspectRatio;
  /** [9] */ advanced: AdvancedControl;
}

// ============================================================
// Compiler 输出 · Prompt Inspector 渲染用
// ============================================================

export interface CompiledPrompt {
  /** 完整 prompt(送给图像模型的) */
  finalPrompt: string;
  /** 用了哪个 mode 模板 */
  templateId: Intent;
  /** 估算 token 数 */
  estimatedTokens: number;
  /** 7 段分解,Inspector 用来高亮各段 */
  sections: {
    intent: string;
    product: string;
    moment: string;
    subject: string;
    scene: string;
    cinematic: string;
    copy: string;
    negative: string;
  };
  /** 哪些字段被丢弃了(字段稀释清理) */
  droppedFields: string[];
}

// ============================================================
// API 契约 · 后端必须照填
// ============================================================

/** POST /api/reference/analyze · 上传一张参考图 → ReferenceLock(自动识别 5 类) */
export interface AnalyzeReferenceRequest {
  file: File;
}

export interface AnalyzeReferenceResponse {
  referenceLock: ReferenceLock;
  /** 模型自信度 0-1,低于 0.6 时提示用户检查 */
  confidence: number;
}

/** POST /api/generate · generate 模式(主流程) OR edit 模式(原图编辑 / 细改) */
export interface GenerateRequest {
  selection: ModuleSelection;
  /** 出图模式 · 默认 "generate" */
  mode?: GenerationMode;
  /** 主参考图 bytes,multipart 上传 · 两种模式都必填 */
  referenceImage: File;
  /** 额外参考图 bytes 列表(最多 3 张:composition / lighting / style) */
  referenceImages: File[];
  /** edit 模式 · 源图所属的 history item id(从结果细改时填,直接上传原图时为空) */
  editParentImageId?: string;
}

export interface GeneratedImage {
  url: string;
  /** 缩略图 url,可选 */
  thumbUrl?: string;
  /** 种子(provider 支持时) */
  seed: number;
}

export interface GenerateResponse {
  requestId: string;
  /** 本次出图的模式(同 request.mode,默认 generate) */
  mode: GenerationMode;
  /** Compiler 编译出来的最终 prompt,给 Inspector 显示 */
  compiled: CompiledPrompt;
  images: GeneratedImage[];
  costUsd: number;
  elapsedSeconds: number;
  /** edit 模式:被细改的源图 history item id */
  parentImageId?: string;
}

/** 历史记录单条 */
export interface HistoryItem {
  id: string;
  /** 生成时间 ISO */
  createdAt: string;
  /**
   * 记录类型 · generate(9 模块)/ poster(海报板块,见 lib/poster)
   * 缺省视为 generate(兼容历史旧数据)。poster 项的 selection 实为 PosterSelection,
   * 历史页按 type 分支渲染。
   */
  type?: "generate" | "poster";
  /** 完整 selection 快照(可重放) */
  selection: ModuleSelection;
  /** 编译结果快照 */
  compiled: CompiledPrompt;
  /** 出图结果 */
  images: GeneratedImage[];
  /** 单次成本 */
  costUsd: number;
  /** 是否收藏 */
  isFavorited: boolean;
}

/** GET /api/history · v1a Phase 2 起接 SQLite */
export interface GetHistoryParams {
  page?: number;
  pageSize?: number;
  favoritedOnly?: boolean;
}

export interface GetHistoryResponse {
  items: HistoryItem[];
  total: number;
}

/** POST /api/history · 保存一次生成结果 */
export interface SaveGenerationRequest {
  selection: ModuleSelection;
  compiled: CompiledPrompt;
  images: GeneratedImage[];
  costUsd: number;
}

/** POST /api/history/:id/favorite · toggle */
export interface ToggleFavoriteRequest {
  id: string;
  favorited: boolean;
}

/** DELETE /api/history/:id · 删除一条历史记录(连同磁盘上的图片文件) */
export interface DeleteHistoryItemRequest {
  id: string;
}

export interface DeleteHistoryItemResponse {
  id: string;
  deleted: boolean;
}

// ============================================================
// 错误 envelope · 与后端统一
// ============================================================

export interface ApiErrorEnvelope {
  error: string;
  message: string;
  requestId?: string;
  detail?: unknown;
}

export class ApiError extends Error {
  constructor(
    public envelope: ApiErrorEnvelope,
    public status: number
  ) {
    super(envelope.message);
    this.name = "ApiError";
  }
}
