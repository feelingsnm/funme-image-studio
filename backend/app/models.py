"""Pydantic 模型 · 与 frontend/lib/types.ts 100% 对齐

字段命名与前端 camelCase 一致(用 Field alias),不做 snake_case 转换。
任何字段名 / 类型变更必须先回前端 types.ts 提案,通过后再改这里。

对齐表:
    types.ts                          → models.py
    ReferenceLock                     → ReferenceLock
    ProductDirection                  → ProductDirection
    SubjectDirection                  → SubjectDirection
    SceneDirection                    → SceneDirection
    CinematicDirection                → CinematicDirection
    CopyDirection                     → CopyDirection
    AdvancedControl                   → AdvancedControl
    ReferenceImage                    → ReferenceImage
    ModuleSelection                   → ModuleSelection
    CompiledPrompt                    → CompiledPrompt
    AnalyzeReferenceResponse          → AnalyzeReferenceResponse
    GenerateRequest                   → GenerateRequest
    GeneratedImage                    → GeneratedImage
    GenerateResponse                  → GenerateResponse
    HistoryItem / GetHistoryResponse  → HistoryItem / GetHistoryResponse
    SaveGenerationRequest             → SaveGenerationRequest
    ToggleFavoriteRequest             → ToggleFavoriteRequest
    ApiErrorEnvelope                  → ApiErrorEnvelope
"""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


# ============================================================
# 通用 mixin · camelCase by alias,允许按 alias / 字段名两种方式构造
# ============================================================

class _CamelModel(BaseModel):
    """所有契约模型继承这个。

    - populate_by_name: 允许后端代码用 snake_case 字段名构造
    - extra='ignore': 前端多送字段不报错(防止小版本契约漂移导致全栈崩)
    """
    model_config = ConfigDict(
        populate_by_name=True,
        extra="ignore",
    )


# ============================================================
# 枚举(对齐 types.ts)
# ============================================================

ReferenceType = Literal["product", "scene", "portrait", "vintage_photo", "other"]
SceneSetting = Literal["indoor", "outdoor"]
Season = Literal["spring", "summer", "autumn", "winter"]
SceneryTag = Literal[
    "street", "cafe", "beach", "party", "studio", "bedroom",
    "kitchen", "office", "park", "mall", "rooftop", "subway",
]
Festival = Literal[
    "lunar_new_year", "valentine", "summer_festival", "halloween",
    "thanksgiving", "christmas", "new_year",
]
TextPosition = Literal[
    "tl", "tr", "bl", "br", "center", "top_center", "bottom_center", "custom",
]
ReferenceKind = Literal["composition", "lighting", "style"]
GenerationMode = Literal["generate", "edit"]
GenerationCount = Literal[1, 2, 4, 8]


# ============================================================
# ReferenceLock · 5 类共用扁平 optional 字段
# ============================================================

class ReferenceLock(_CamelModel):
    # === 通用字段 ===
    reference_type: ReferenceType | None = Field(default="product", alias="referenceType")
    image_url: str = Field(alias="imageUrl")
    # imageFile 在前端是 File 引用,后端拿到的是 multipart bytes,不放进模型
    confidence: float | None = None
    preserved_subject: list[str] = Field(default_factory=list, alias="preservedSubject")
    forbidden_changes: list[str] = Field(default_factory=list, alias="forbiddenChanges")
    freeform_description: str | None = Field(default=None, alias="freeformDescription")

    # === product 专属 ===
    product_type: str = Field(default="", alias="productType")
    color_scheme: list[str] = Field(default_factory=list, alias="colorScheme")
    logo_text: str | None = Field(default=None, alias="logoText")
    screen_text: str | None = Field(default=None, alias="screenText")

    # === scene 专属 ===
    scene_type: str | None = Field(default=None, alias="sceneType")
    lighting_mood: str | None = Field(default=None, alias="lightingMood")
    color_palette: list[str] | None = Field(default=None, alias="colorPalette")
    style_hint: str | None = Field(default=None, alias="styleHint")

    # === portrait 专属 ===
    subject_type: str | None = Field(default=None, alias="subjectType")
    age_range: str | None = Field(default=None, alias="ageRange")
    gender: str | None = None
    outfit: str | None = None
    key_features: list[str] | None = Field(default=None, alias="keyFeatures")

    # === vintage_photo 专属 ===
    era: str | None = None
    damage_type: list[str] | None = Field(default=None, alias="damageType")
    restoration_hints: str | None = Field(default=None, alias="restorationHints")


# ============================================================
# 9 模块结构
# ============================================================

class ProductDirection(_CamelModel):
    highlight_feature: str | None = Field(default=None, alias="highlightFeature")
    usage_mode: str | None = Field(default=None, alias="usageMode")
    scale_hint: str = Field(default="", alias="scaleHint")
    must_sharp: bool = Field(default=True, alias="mustSharp")
    # types.ts 是字面量 true,这里用 bool 但默认 True,运行时校验
    forbid_distortion: bool = Field(default=True, alias="forbidDistortion")
    custom_text: str | None = Field(default=None, alias="customText")


class SubjectDirection(_CamelModel):
    has_person: bool = Field(alias="hasPerson")
    person_type: str | None = Field(default=None, alias="personType")
    outfit: str | None = None
    hand_gesture: str | None = Field(default=None, alias="handGesture")
    product_relation: str | None = Field(default=None, alias="productRelation")


class SceneDirection(_CamelModel):
    setting: SceneSetting
    season: Season | None = None
    scenery: list[SceneryTag] = Field(default_factory=list)
    festival: Festival | None = None
    custom_text: str | None = Field(default=None, alias="customText")


class CinematicDirection(_CamelModel):
    lens: str | None = None
    lighting: str | None = None
    depth_of_field: str | None = Field(default=None, alias="depthOfField")
    film_grain: bool = Field(default=False, alias="filmGrain")
    shooting_style: str = Field(default="", alias="shootingStyle")


class CopyDirection(_CamelModel):
    enabled: bool
    text: str | None = None
    position: TextPosition | None = None
    custom_position: str | None = Field(default=None, alias="customPosition")
    style: str | None = None
    color: str | None = None


class ReferenceImage(_CamelModel):
    url: str
    kind: ReferenceKind
    weight: float = 0.5
    # file 同样不放进模型,multipart 单独处理


class AdvancedControl(_CamelModel):
    n: GenerationCount = 4
    realism: str = ""
    background_blur: int | None = Field(default=None, alias="backgroundBlur")
    style_strength: int | None = Field(default=None, alias="styleStrength")
    reference_images: list[ReferenceImage] = Field(default_factory=list, alias="referenceImages")


class ModuleSelection(_CamelModel):
    intent: str
    product_direction: ProductDirection = Field(alias="productDirection")
    reference_lock: ReferenceLock = Field(alias="referenceLock")
    moment: str
    subject: SubjectDirection
    scene: SceneDirection
    cinematic: CinematicDirection
    copy: CopyDirection
    aspect: str
    advanced: AdvancedControl


# ============================================================
# Compiler 输出
# ============================================================

class CompiledSections(_CamelModel):
    intent: str
    product: str
    moment: str
    subject: str
    scene: str
    cinematic: str
    copy: str
    negative: str


class CompiledPrompt(_CamelModel):
    final_prompt: str = Field(alias="finalPrompt")
    template_id: str = Field(alias="templateId")
    estimated_tokens: int = Field(alias="estimatedTokens")
    sections: CompiledSections
    dropped_fields: list[str] = Field(default_factory=list, alias="droppedFields")


# ============================================================
# API 契约 · request / response
# ============================================================

class AnalyzeReferenceResponse(_CamelModel):
    reference_lock: ReferenceLock = Field(alias="referenceLock")
    confidence: float


# GenerateRequest 在 router 里手工拼:multipart File + JSON form。
# 这里只定义被前端用作 type 的 selection / mode / editParentImageId。
class GenerateRequestPayload(_CamelModel):
    """JSON 部分(multipart 中作 'payload' field 传入)"""
    selection: ModuleSelection
    mode: GenerationMode = "generate"
    edit_parent_image_id: str | None = Field(default=None, alias="editParentImageId")


class GeneratedImage(_CamelModel):
    url: str
    thumb_url: str | None = Field(default=None, alias="thumbUrl")
    seed: int


class GenerateResponse(_CamelModel):
    request_id: str = Field(alias="requestId")
    mode: GenerationMode = "generate"
    compiled: CompiledPrompt
    images: list[GeneratedImage]
    cost_usd: float = Field(alias="costUsd")
    elapsed_seconds: float = Field(alias="elapsedSeconds")
    parent_image_id: str | None = Field(default=None, alias="parentImageId")


class HistoryItem(_CamelModel):
    id: str
    created_at: str = Field(alias="createdAt")
    selection: ModuleSelection
    compiled: CompiledPrompt
    images: list[GeneratedImage]
    cost_usd: float = Field(alias="costUsd")
    is_favorited: bool = Field(alias="isFavorited")


class GetHistoryParams(_CamelModel):
    page: int = 1
    page_size: int = Field(default=20, alias="pageSize")
    favorited_only: bool = Field(default=False, alias="favoritedOnly")


class GetHistoryResponse(_CamelModel):
    items: list[HistoryItem]
    total: int


class SaveGenerationRequest(_CamelModel):
    selection: ModuleSelection
    compiled: CompiledPrompt
    images: list[GeneratedImage]
    cost_usd: float = Field(alias="costUsd")


class ToggleFavoriteRequest(_CamelModel):
    id: str
    favorited: bool


class ApiErrorEnvelope(_CamelModel):
    error: str
    message: str
    request_id: str | None = Field(default=None, alias="requestId")
    detail: Any | None = None


# ============================================================
# 工具:统一 by_alias dump,响应序列化时用
# ============================================================

def dump_camel(model: BaseModel) -> dict[str, Any]:
    """所有响应序列化用这个,确保 camelCase 出口对齐前端"""
    return model.model_dump(by_alias=True, exclude_none=False)
