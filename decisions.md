# Funme Image Studio v2 · 项目决策书

**版本:** v1.0
**生成日期:** 2026-05-22
**作者:** Jie + Claude(共建)
**目的:** 把这一路对话中所有核心选择固化下来,作为后续开发不可偏离的共识基线。

> 老项目的 `docs/` 资料仅作教训参考。**v2 不继承任何 v1 数据 / 字段 / 配置 / 骨架 prompt**。

---

## 0.0 · 项目电梯陈述(对外/对新会话标准版)

> **Funme Image Studio v2 是一个参考图驱动的导演式 AI 图像工作台:**
> 先用 v1a 跑通"任意参考图 + 9 模块 → 高质量商业生成图",
> 再用 v1b/v1c 扩展到基于结果图或原图的 image-to-image 编辑闭环,
> 最终演进成团队多品牌和 SaaS 化的低成本视觉生产工具。

**这一段同步存在于 `CLAUDE.md` / `PRD.md §1.0` / `tasks.md` 顶部,任何对外/对新会话讲项目时直接复用这一段。**

3 个不可被压扁的关键点:**①** 参考图涵盖 5 类(product/scene/portrait/vintage_photo/other),不是"产品图工具" · **②** 9 模块同一套契约驱动 generate 和 edit · **③** v1a 三条硬约束同时达成才算真护城河(token ≤ 300 / 成本 ≤ $0.30 / 不变形 ≥ 7/8)。

---

## 0 · 为什么重做

老项目跑了 v1 ~ v1.4,前端到 9 模块阶段,但**两个核心问题让它崩了**:

### 0.1 Token 爆炸
- 单次出图 prompt 实测 **1200~1800 token**(text-in)
- 主因:重复语义(同一指令出现 4 次,如 "golden hour" / "fan 不被遮挡")
- 主因:产品锁定用 5 条 bullet list 平铺,占 95 词
- 主因:大量参数化字段进 prompt(`product occupies 70%` / `style strength 80/100` / `#F4B24E`),**GPT 完全不响应这些数字**
- 结果:单张 $0.26(是预算 $0.04 的 6 倍多),且 prompt 越长 attention 越被稀释

### 0.2 产品变形(风扇 → 折扇)
- 直接原因:`handheld fan` 这个通用 token 在没有强参考图约束下,被 GPT 退化到训练集最高频形态(中式折扇 / 团扇 / 纸扇)
- 根本原因:**上传图只存 URL,没真传 bytes 给模型**(`backend/app/image_gen.py` 拿不到参考图)
- 加重原因:产品几何描述是 5 条 bullet,模型没法同时满足全部约束

### 0.3 元凶:前端契约一直在变
- v1 → v1.4 任务清单刷了 3 次,字段加加减减
- 后端被迫跟着改 Pydantic / ORM,**两边都不稳**
- v2.1 BREAKDOWN 已经定好的方案(Semantic Compiler + Director Modes + Mode Templates)还没落地,工程就停滞了

---

## 1 · 核心决策(不可偏离)

### D1 · 前端先写死契约,后端慢慢补
- `frontend/lib/types.ts` 是**真理来源**,后端必须按这套字段填 Pydantic / ORM
- API 函数签名(`analyzeReference` / `generate` / `getHistory` / `saveGeneration` / `toggleFavorite`)**完全锁定**,后端只换函数体,组件零改动
- 即使后端没开工,前端通过 mock-api + localStorage 也能跑完整 happy path
- **后端要求加字段时:先回前端 types.ts 提案,通过后再实现**,反过来 = 禁止

### D2 · 参考图是第一输入,且必须真传 bytes
- **本工具是参考图驱动的,不是产品图工具**。"参考图" 包含 5 类:

| referenceType | 用户典型上传 | 通用字段(都填) | 类型专属字段 |
|---|---|---|---|
| **product** | 产品图(主流) | preservedSubject[] / forbiddenChanges[] / freeformDescription? | productType / colorScheme / logoText / screenText |
| **scene** | 风格 / 场景参考 | 同上 | sceneType / lightingMood / colorPalette / styleHint |
| **portrait** | 人像 / 模特图 | 同上 | subjectType / ageRange / gender / outfit / keyFeatures |
| **vintage_photo** | 老照片(待修复) | 同上 | era / damageType[] / restorationHints |
| **other** | 兜底 | 同上 | freeformDescription |

- ReferenceLock 实现采用**扁平 optional 字段**(类型 union 太复杂会拖累 store / Compiler),按 referenceType 选择性读取
- v1 阶段:**5 类共用同一套 UI**(字段标签随 type 切换),GPT-4V 自动识别类型,用户可手动覆盖
- 流程:**上传参考图 → 系统识别 / 锁定字段 → 选 9 模块 → 生成 OR 编辑**
- 参考图未上传时,生成按钮硬灰显,无 bypass
- API 协议:`POST /api/generate` 走 `multipart/form-data`,参考图作 `File` 上传
- 后端调模型时:参考图 bytes 必须作 `reference_images[0]` 真传给模型,**不允许只把 URL 写进 prompt 文本**

### D2c · [02] 产品方向 模块的语义扩展(重要)

模块名「**产品方向**」保留(不改 UI 文案),但**语义不再只服务于商品**:

| 当前 referenceType | 「产品方向」的实际含义 |
|---|---|
| `product` | 产品卖点 / 使用方式 / 产品占比 / 结构保留 |
| `scene` | 场景主体的表达方向(强调什么气质 / 留白多少) |
| `portrait` | 人像主体的表达方向(强调情绪 / 服饰 / 五官细节哪些保留) |
| `vintage_photo` | 修复方向 + 主体保留 + 变化幅度(只去划痕 / 还要润色 / 完全数码化) |
| `other` | 主体表达的自由方向 |

→ 「产品方向」 = 「**参考主体的表达方向**」。Compiler 端的 prompt 段头无论哪种 referenceType 都叫 `product` section 是历史名,实际拼出来的内容根据 referenceType 切换语义。

UI 上不动这个模块的标题,**只在 hint / placeholder 上隐式切换**(当用户上传的是人像时,提示文案会变成"主体表达方向"而不是"突出卖点")。

### D2b · generate + edit 双闭环(v1 P0)
- **generate 模式**:参考图 + 9 模块 → 全新出图(text-to-image)
- **edit 模式**(v1 直接做,不留 v2):用户上传原图或对结果细改 → image-to-image,覆盖 5 个子场景:
  - 修复老照片
  - 换背景
  - 添加元素
  - 风格化
  - 整图细改(对生成结果)
- **edit 两个入口**:
  1. 首页 mode 切换为「编辑」→ 上传原图 → 选 9 模块
  2. 任一结果卡点「✎ 细改」→ 自动取那张图作源图 → 改 1-2 个模块
- edit 模式 Compiler 输出 ≠ generate:prompt 末尾只追加 `Modify this image: {改动方向}.`,**不重述全局**(token 通常 ≤ 100)
- edit 结果在历史里保留 `parentImageId`(若是从结果细改),可形成"细改树"
- ReferenceLock + referenceImages 在 edit 中**继承不变**(主体不变形)
- **v1 不做局部 inpaint**(不能划区域),只能整图改

### D3 · 模块只产生短变量,Compiler 压成导演语
- 每个模块只产生 **1 个短英文短语**(≤ 20 词),不是模板段
- 后端 `semantic_compiler.py` 把 9 个短变量插值进 mode 模板,输出 ≤ 300 token 的完整 prompt
- **不再有"骨架 prompt + 多层 override + negative"三明治结构**

### D4 · 拍摄意图(intent)是 Compiler 的最高优先级
- 4 个 preset(`product_hero` / `lifestyle` / `mood` / `ecom_clean`)各对应一套完整 mode 模板
- 不同 intent → 完全不同的开场句、产品 persistence 句、anti-AI 措辞
- intent 可自定义(string),自定义时 Compiler 用 `lifestyle` 作底模板 + 把用户文本作为视觉气质 override

### D5 · 字段稀释清理(老项目最痛的一课)
- `advanced.backgroundBlur` / `advanced.styleStrength` 这种 0-100 数字 **永不进 prompt**
- 这些字段仅作 UI 微调展示 + audit log,GPT 对百分比不响应
- 任何新字段如果是 "数字 / 百分比 / hex 颜色 / 平台名",**默认不进 prompt**
- 进 prompt 的必须是**自然语言短句**(中英文都行)

### D6 · 每个模块都支持自定义(智能 fallback)
- 所有 ChipPicker 默认 `allowCustom={true}`
- preset 命中 → 用对应英文短语;自定义文本 → 直接当 phrase 拼进 prompt
- 类型从字面量 union 改成 `string`(除非真的只有 2-3 个互斥状态)
- 这样**永远不会让用户卡在"你的选项里没有我想要的"**

### D7 · Inspector 实时预览,防黑盒
- 右下浮窗常驻,默认收起(dev 可改默认展开)
- 改任一 picker → Inspector 立刻刷新 prompt + token 数(不等点生成)
- 显示 finalPrompt + 7 段分解 + droppedFields 列表
- **不读 lastResponse 历史快照**,永远是当前 selection 的实时编译(老项目这里踩过坑)

### D8 · localStorage 起步,函数名按真后端
- `getHistory` / `saveGeneration` / `toggleFavorite` 函数签名 = 真后端 API 签名
- v1 阶段 mock 走 localStorage,**每次生成自动归档**(不等用户点收藏)
- 后端 ready → 只换 `mock-api.ts` 实现,组件零改动

### D9 · 设计系统统一性 > 个别页面优化
- 选项框只有一种视觉(整段 glass-inset 容器 + 矩形 chip + 金色渐变选中)
- 设计规范见 `frontend/DESIGN_SYSTEM.md`,**任何视觉决策与该文档冲突 → 改文档不要改代码偏离**
- 反例:不要 chip 圆形 / chip 矩形 / chip 大卡 混搭

### D10 · 不写过满承诺
- 文案 / 验收 / 营销话术里**禁用**"永远不会变形" / "100% 保留产品" / "无差错出图" 这类绝对句
- 改成可验收的概率语言:**"显著降低变形概率,经验收指标验证"** / "≥ 80% 张次不变形"
- 老项目 0/8 不变形是基线,新项目目标是 ≥ 7/8,但**不写绝对保证**
- 任何后续文档加保证句前,都必须附带可量化验收方式

### D11 · v1 优先级分层(2026-05-22 新增,响应"先做扎实 generate")
- v1a 阶段(**当前焦点**):任意参考图 + 9 模块 → generate 模式跑通,优质可用,token 极少
- v1b 阶段(generate 稳定后再做):edit 基础能力(换背景 / 结果细改 2 个核心子场景)
- v1c 阶段(v1b 跑通后):老照片修复 / 添加元素 / 风格化
- **不要并行做 v1a + v1b** — generate 没拍稳之前不动 edit
- types.ts 里 GenerationMode / edit 字段 / 4 个 edit intent 等**接口先就位**(降低 v1b 改动量),但 v1a 阶段 UI 不暴露入口,Compiler edit 分支可临时空实现

### D12 · 图像模型升级 gpt-image-1 → gpt-image-2 + 速度约束放宽(2026-05-25 新增)
- **决策:** v1a 默认图像模型从 `gpt-image-1` 换成 `gpt-image-2`(`.env` IMAGE_MODEL + config 默认)。
- **为什么:** 整个 Phase 3 死磕的「edit 重绘 logo 崩」是 gpt-image-1 天花板,非 prompt 问题。单变量对比 logo **0.0→1.0**、几何 0.8→1.0、成本反降(肉眼坐实)。详见 `docs/PHASE3C_MODEL_UPGRADE.md`。
- **偏离了哪条核心约束:** PRD「4 张并行 ≤ 30s」。gpt-image-2 单图 60–80s,该约束**放宽到 ≤ 120s**。
- **为什么可以偏离:** 护城河三约束是 token≤300 / 成本≤$0.30 / 不变形≥7/8——gpt-image-2 **三条全更好**;「≤30s」是性能体验目标不在三条内。logo 像素级保真是命门,「快但崩」不如「稍慢但可发布」。长等待靠前端 loading 体验补。
- **参数差异:** gpt-image-2 / 1.5 自动 high fidelity,**不接受** `input_fidelity`;仅 gpt-image-1/mini 接受(`image_gen._accepts_input_fidelity` 门控)。
- **待核:** 成本 $0.027 是 litellm 估算价,写进正式预算前要核真实账单;gpt-image-1.5 性价比未测。

### D13 · 营销海报独立板块(2026-05-26 新增)
- **决策:** 新增独立「**海报**」板块(导航 `生成 / 海报 / 历史&收藏`)。产品图 + 文案要素 → `gpt-image-2` `image_edit` **一步出成品营销海报**(大标题 / 卖点列表 / 徽章 / 商标),对标用户手上两张标准答案海报。
- **独立契约:** 新建 `frontend/lib/poster/types.ts::PosterSelection`,**不并入**锁定的 9 模块 `ModuleSelection`(海报要素与 9 模块差异过大,硬并会污染 generate 流程)。复用现有 `image_edit` 链路与 `output/` 落盘。
- **字段:** 产品图(底图)/ 版式(16:9,9:16)/ 场景(preset+自定义)/ 带人物 / 主标题·副标语·徽章 / 商标 logo(开关默认关 + 四角位置)/ 卖点列表(2–4 项,只填文字,图标由 AI 按语义生成)。
- **logo 子决策:** 商标交给**模型融合**(进 prompt + 作附加参考图),**不程序精贴** —— 色差大时精贴是生硬方块,色彩/光影融合只有模型能做。真跑验证:gpt-image-2 放对角、文字形状保留、自动调色融入(非像素级,可接受)。prompt 引导「blend colors and lighting, keep text and shape recognizable」。
- **偏离了哪条:** **D11**「不要并行做 v1a + v1b,generate 没拍稳前不动 edit」—— 海报用 `image_edit`(edit 能力),等于把 edit 提前。**§9 已记录在案。**
- **为什么可偏离:** ① 独立板块,工程隔离,不动现有 generate 9 模块;② gpt-image-2 已真跑验证一步出成品海报(文字/卖点/徽章 medium 档清晰,logo 模型融合),见 `docs/PHASE3C_MODEL_UPGRADE.md` 同源结论 + `backend/scripts/probe_poster.py`;③ 用户真实需求,对标已有标准答案。
- **速度/成本:** 沿用 D12 放宽(medium 档 ~90s / ~$0.03,单图)。
- **历史&收藏:** 海报记录加 `type` 区分(`generate` / `poster`),共用历史页。
- **不写过满承诺(D10):** logo 融合 / 文字排版均为「≥ 经验证概率」,不写绝对保真。

---

## 2 · 9 模块结构(锁定)

### 2.0 · 模块命名锁定 ⚠️

v2 的 9 个模块**中文名是这 9 个,字段名是这 9 个**。**禁止**任何会话 / 文档 / 代码回退到 v1 / Image3 时期的老命名。

| 步骤 | ✅ v2 中文名(展示给用户) | ✅ v2 字段名(types.ts) | ❌ 禁用的 v1 / image3 老命名 |
|---|---|---|---|
| - | 参考图 + 参考锁定 | `referenceLock`(类型 `ReferenceLock`) | ~~产品锁定 / ProductLock(v0 命名,已废弃)~~ |
| 01 | **拍摄意图** | `intent` | ~~Style / 风格选择~~ |
| 02 | **产品方向** | `productDirection` | (无,v1 无对应模块) |
| 03 | **捕捉瞬间** | `moment` | ~~Pose / 姿态~~ |
| 04 | **主体呈现** | `subject` | ~~Person + Outfit / 人物 + 服装分两块~~ |
| 05 | **环境氛围** | `scene` | ~~Scene / 场景风格 单块~~ |
| 06 | **电影语言** | `cinematic` | (无,v1 无对应模块) |
| 07 | **字体排版** | `copy` | ~~Copy / 营销文案~~ |
| 08 | **输出比例** | `aspect` | ~~Aspect / 投放比例~~ |
| 09 | **高级控制** | `advanced` | ~~Advanced / 高级选项~~ |

**关键变化:**
- v1 的「Person + Outfit + Pose」三个独立模块 → v2 **合并进「主体呈现」**(subject)+「捕捉瞬间」(moment)
- v1 没有「拍摄意图」「产品方向」「电影语言」3 个独立模块 → v2 **新增**,这是 token 压缩的核心
- v1 的「风格 Style」概念 → v2 **降级吸收进「拍摄意图」**(intent 决定整张图的气质模板)

任何 PR / 代码 / 文档出现 `Style` / `Pose` / 单独的 `Person` / 单独的 `Outfit` 作为**模块顶层名** → 直接拒绝合并。

### 2.1 · 字段详表

| 步骤 | 模块 | 字段全路径 | 必填 | 自定义机制 |
|---|---|---|---|---|
| - | 参考图 + 参考锁定 | `referenceLock.{referenceType, imageUrl, imageFile, productType, colorScheme[], logoText?, screenText?, preservedStructure[], forbiddenDistortion[]}` | ✅ 全部必有 | analyzeReference mock 回填 + 内联可编辑 |
| 01 | 拍摄意图 | `intent` | ✅ | 4 preset + 自定义 string |
| 02 | 产品方向 | `productDirection.{highlightFeature?, usageMode?, scaleHint, mustSharp, forbidDistortion, customText?}` | scaleHint 默认空 | scaleHint 自由填 + customText 通用补充 |
| 03 | 捕捉瞬间 | `moment` | ✅(ecom_clean 时自动禁用) | 5 preset + 自定义 |
| 04 | 主体呈现 | `subject.{hasPerson, personType?, outfit?, handGesture?, productRelation?}` | hasPerson 必选 | personType / outfit / handGesture 各自定义 |
| 05 | 环境氛围 | `scene.{setting, season?, scenery[], festival?, customText?}` | setting 必选 | scenery 可"不指定" + customText 自由补充 |
| 06 | 电影语言 | `cinematic.{lens?, lighting?, depthOfField?, shootingStyle, filmGrain}` | 全部可选 | lens / lighting / shootingStyle 各 8 项 + 自定义 |
| 07 | 字体排版 | `copy.{enabled, text?, position?, customPosition?, style?, color?}` | enabled 开关 | position 7 项 + customPosition / style 8 项 + 自定义 |
| 08 | 输出比例 | `aspect` | ✅ | 5 preset + "WxH" px 自定义 |
| 09 | 高级控制 | `advanced.{n, realism, backgroundBlur?, styleStrength?, referenceImages[]}` | n + realism 必选 | realism 6 项 + 自定义 |

**字段稀释清理白名单(进 prompt):**
- intent / referenceLock.* / productDirection.* / moment / subject.* / scene.* / cinematic.* / copy.* / advanced.realism / advanced.referenceImages

**字段稀释清理黑名单(不进 prompt):**
- `advanced.n`(只是 API 参数)
- `advanced.backgroundBlur`
- `advanced.styleStrength`
- `aspect` 数字部分(只作 image generation 参数)

---

## 3 · 不继承(老项目什么不要用)

### 3.1 不继承数据
- ❌ `docs/moments_library_v1.0.json` — 8 个瞬间太"音乐节"导向,跟新工具的通用定位冲突
- ❌ `docs/ethnicities_library_v1.0.json` — 描述过长(每条 ~80 词),会稀释 prompt
- ❌ `docs/products_library_v1.0.json` — 锁死 funme 手持风扇单 SKU
- ❌ `docs/outfits_library_v1.0.json` / `scenes_library_v1.0.json` / `copy_presets_library_v1.0.json` / `platform_presets_library_v1.0.json` — 字段稀释源头
- ❌ `docs/director_modes_library_v1.0.yaml` — 模板挂"festival glow"特异性
- ❌ `styles/festival_glow/festival_glow_v1.1.txt` — 519 词骨架 prompt(就是 token 爆炸根源)

新项目所有 preset 数据**重写**,字段 → 短语,见 `frontend/lib/presets/*.ts`。

### 3.2 不继承架构
- ❌ "骨架 prompt + V2 控制段 + Lighting OVERRIDE + Scene OVERRIDE + Additional Negatives" 三明治结构
- ❌ 11 个 `[Section]` 头切断叙事的 prompt 风格
- ❌ 把数字百分比 / hex 色 / 平台名直接 dump 进 prompt
- ❌ "上传图只存 URL,模型看不到 bytes" 的假参考图逻辑
- ❌ "模特是主体,产品是道具" 的语义优先级

### 3.3 不继承业务定位
- ❌ 锁死 Funme 单一 SKU
- ❌ 锁死 Festival Glow 单一风格
- ❌ 用 "Coachella / 拉丁裔" 等强场景作为默认 — 新工具是**通用产品出图工具**,任何 SKU 都能用

---

## 4 · 保留(老项目什么值得继承)

### 4.1 保留思想
- ✅ **模块化 UI 思路** — 把出图分解成 9 个独立步骤
- ✅ **配置化数据源** — preset 用 JSON / yaml 存,代码不写死
- ✅ **历史 / 收藏 / 成本估算** — 产品决策正确,继续用
- ✅ **Inspector 调试视图** — 老项目 T45 设想就是对的,新项目把它做成默认展示
- ✅ **mock-first 开发流程** — 前端先跑完整流程,再接真后端

### 4.2 保留工程习惯
- ✅ Pydantic 严格 schema,字段同名同类型(等做后端时)
- ✅ Prompt Builder / Compiler 必须有单元测试(后端阶段)
- ✅ 真调出图前用 mock 跑通完整链路
- ✅ 用 audit log 记每次生成的 final_prompt(后端阶段)
- ✅ 用 feature flag 切新旧 Compiler(`USE_V21_COMPILER` 这种模式)

### 4.3 保留性能数字
- 单图实测成本 **~$0.26**(gpt-image-1,1024×1536),作为预算基线
- 4 张并行墙钟 ~20s(OpenAI 端有错峰排队)
- WebP 主背景图压缩率 ~92%(2.4MB → 200KB)

---

## 5 · 当前状态

### 5.1 已完成(前端 100%)
- 项目骨架 + 类型契约 + 9 模块 + 玻璃 UI + 历史页 + Inspector + 设计系统文档
- mock-api 走 localStorage,完整流程可跑
- 详见 `frontend/DESIGN_SYSTEM.md`

### 5.2 未开始(后端 0%)
- FastAPI 骨架
- `POST /api/reference/analyze`(GPT-4V 5 类识别 → 回填 ReferenceLock)
- `POST /api/generate`(对接 gpt-image-1,产品图 bytes 真传)
- Python `semantic_compiler.py`(对齐前端 `lib/compiler.ts` 输出形态)
- SQLite + ORM(取代 localStorage)
- 用户系统(v1 可缓,内部 token 即可)

### 5.3 暂缓不做(留 v2+)
- AI QA Agent(出图后二次审图,成本翻倍)
- Ranking Engine(N 张图自动排序)
- Story System(多图叙事)
- Multi-Agent Production Pipeline

---

## 6 · 下一步路径(后端 3 阶段)

### Phase 1 · 后端骨架(2-3 小时)
- 建 `backend/` FastAPI 项目
- 3 个空 endpoint(返回 mock 数据,跟前端 mock-api.ts 一样)
- 前端 `lib/mock-api.ts` 改 `fetch()` 调真 endpoint,函数签名不动
- 验收:点生成走 HTTP,Network 看到 200,组件零改动

### Phase 2 · 真生成核心(3-4 小时)
- `image_gen.py` 接 gpt-image-1 通过 litellm
- `semantic_compiler.py` 实现,**输出与前端 compiler.ts 对齐**(段顺序、措辞、droppedFields 集合一致)
- `POST /api/generate` 真出图,落 SQLite
- 加 `USE_COMPILER` env flag,关闭走旧链路(暂无)/ 开启走 v2 compiler
- 验收:真出 4 张图,token ≤ 300,单张成本 ≤ $0.30

### Phase 3 · 产品锁定 + 参考图真传(2-3 小时,**老项目最大缺口**)
- `POST /api/product/analyze` 接 GPT-4V,vision 真识别产品 6 字段
- 上传图 bytes 真传给 gpt-image-1 作 reference,**用模型支持的参考图入口**(不是 prompt 文本)
- 测试用例:上传"手持电动风扇" → 出图不会变成折扇(老项目的核心缺陷修复)
- 验收:同一产品图生成 8 张,不变形 ≥ 7 张

### Phase 4(可选)· 自定义 px 真生效
- gpt-image-1 不原生支持任意 px → Pillow 中心裁切到目标比例
- 4:5 / 2:3 / 自定义 WxH 都走裁切兜底
- 裁切后真写入 `output/{batch}_{idx}.png`

---

## 7 · 阅读指引

| 文件 | 用途 |
|---|---|
| `decisions.md`(本文件) | **项目共识基线,所有人必读** |
| `frontend/DESIGN_SYSTEM.md` | 视觉规范(暗金液态玻璃 / 选项框 / 玻璃 / 动效) |
| `frontend/lib/types.ts` | 字段契约,后端 Pydantic 必须照填 |
| `frontend/README.md` | 怎么跑前端 |
| `docs/*`(老项目) | 仅作教训参考,数据 / 配置 / 骨架 prompt **禁止继承** |

---

## 8 · 决策变更流程

任何对本文件 §1 核心决策的偏离,必须:
1. 在 PR 描述里明确写出**偏离的哪一条**
2. 写出**为什么偏离**(对应什么新约束 / 新场景)
3. 同步更新本文件,加 `## 9 · 已经偏离的决策` 章节记录在案

不要悄悄改代码偏离决策 — 这正是 v1 崩盘的方式。

---

## 9 · 已经偏离的决策(按 §8 记录)

### 9.1 · D11「edit 留 v1b」→ 海报板块提前用 edit(2026-05-26)
- **偏离的决策:** D11 —— generate 没拍稳前不动 edit,edit 能力留 v1b/v1c。
- **偏离形式:** 新增独立「海报」板块,用 `image_edit` 一步出成品营销海报。完整方案见 **D13**。
- **为什么:** ① 海报是工程隔离的独立板块,不动现有 generate 9 模块流程;② gpt-image-2 真跑验证一步出成品海报(文字/卖点/徽章 medium 档清晰,logo 模型融合),见 `backend/scripts/probe_poster.py`;③ 用户真实需求,对标手上两张标准答案海报。
- **影响范围控制:** 不改 `ModuleSelection` / 9 模块流程;海报走独立 `PosterSelection` 契约 + 独立 router。
- **v1a 收尾不受阻:** generate 的 200 张验收(Phase 5)与海报板块并行推进,互不阻塞。

---

**版本:** v1.0
**最后更新:** 2026-05-22
**下次修订触发条件:** 后端 Phase 1 完成后,根据真接的细节调整 D1-D9 中的具体接口契约
