# Funme Image Studio v2 · 产品需求文档(PRD)

**版本:** v1.0
**作者:** Jie + Claude
**日期:** 2026-05-22
**配套文档:**
- `decisions.md` — 项目决策书(架构 / 命名 / 不继承)
- `frontend/DESIGN_SYSTEM.md` — 设计规范

---

## 1 · 一句话定义(项目最核心)

### 1.0 · 电梯陈述(对外/对新会话标准版)

> **Funme Image Studio v2 是一个参考图驱动的导演式 AI 图像工作台:**
> 先用 v1a 跑通"任意参考图 + 9 模块 → 高质量商业生成图",
> 再用 v1b/v1c 扩展到基于结果图或原图的 image-to-image 编辑闭环,
> 最终演进成团队多品牌和 SaaS 化的低成本视觉生产工具。

**三个容易被一句话压扁的关键点:**
1. **"参考图"不限于产品图** — 5 类自动识别(product / scene / portrait / vintage_photo / other),所以这不是"产品图工具"
2. **9 模块 = 同一套契约驱动 generate 和 edit** — 不是两套系统,这是 v1b/v1c 能快速落地的工程前提
3. **v1a 三条硬约束必须同时达成**(token ≤ 300 / 成本 ≤ $0.30 / 不变形 ≥ 7/8),缺一条就退化成"又一个套壳"

### 1.1 · 完整描述

> **用户上传任意参考图,选择拍摄意图,程序用 9 个导演模块把参考内容编译成稳定、短、精准的生成或细改指令。用户可以从 0 生成新图,也可以基于已有图片进行修复、换背景、添加元素、风格化或继续细改,直到结果满意。**

展开:
- **任意参考图** — 不是"产品图工具",而是**参考图驱动的工具**。参考图可以是:产品 / 风格参考 / 人像 / 老照片 / 想编辑的原图。GPT-4V 自动识别类型(产品 / 风格 / 人像 / 老照片 / 通用场景),用户可手动覆盖。参考图 bytes 真传给模型,不只是 prompt 文本
- **拍摄意图** — 9 模块的最高优先级,决定整张图的气质模板(种草 / 干净电商 / 情绪大片 / 自定义)
- **9 个导演模块** — 把"导演的脑回路"代码化,详见 `decisions.md §2`
- **稳定、短、精准** — token ≤ 300 / 单图 ≤ $0.30 / 4 张并行 ≤ 120s(Phase 3c 换 gpt-image-2 后从 30s 放宽,换 logo 像素级保真,见 `docs/PHASE3C_MODEL_UPGRADE.md`)
- **输出优质可用** — 主体 / 风格不变形,可以直接发布到投放渠道
- **生成 + 编辑双闭环**:
  - **generate 模式** — 用参考图 + 9 模块从 0 出图
  - **edit 模式** — 修复 / 换背景 / 添加元素 / 风格化 / 细改,基于上传图或结果图(image-to-image,同一套 9 模块)

核心 USP:**"GPT 能完成的大部分商业视觉生成与图片编辑任务,本工具都能通过参考图 + 9 模块更稳定、更低成本地完成 —— 单图 token 是 GPT Web 的 1/4,主体变形概率显著降低(经验收指标验证)。"**

> **v1 阶段优先级**(详见 §10):v1a 只做 generate 模式,把"任意参考图 + 9 模块 → 优质生成"做扎实;edit 模式拆到 v1b/v1c,等 generate 稳定后再启动。

---

## 2 · 为什么做(背景)

### 2.1 行业现状
当前出图工具分两极:
- **MJ / SD / DALL-E** 类:能力强,但要写好 prompt 是技术活,非技术用户被劝退
- **模板素材库 / Canva** 类:零门槛,但风格固定,产品图换汤不换药,无法体现品牌差异

**没有第三条路:让"懂业务但不会写 prompt"的人,也能用导演级 prompt 出图。**

### 2.2 老项目踩坑(已固化进 `decisions.md` §0)
- v1 长骨架 prompt + 多层 override → 单图 1200-1800 token,$0.26/张,attention 被稀释
- v1 上传图只存 URL,模型看不到 bytes → 风扇被画成竹折扇
- v1 前端字段一直变,后端追着改,工程崩盘

### 2.3 这个工具的本质

**把"经验丰富的视觉导演的脑回路"代码化** — 用户上传一张图(任意类型),选 9 个导演决策(意图 / 瞬间 / 主体 / 场景 / 镜头 / 文案 / 比例...),系统翻译成模型听得懂的 ≤300 token 指令,出 N 张图。

**两个工作流 · 同一套 9 模块**:

| 模式 | 触发入口 | 输入 | 模型 endpoint | 用途 |
|---|---|---|---|---|
| **generate** | 首页"生成"按钮 | 参考图 + 9 模块 | text-to-image | 出全新的图(产品种草 / 电商主图 / 广告大片) |
| **edit** | 首页 mode 切换 "编辑" OR 任一结果卡点「✎ 细改」 | 原图 bytes + 9 模块 | image-to-image | 修复老照片 / 换背景 / 添加元素 / 风格化 / 整图细改 |

edit 模式的设计哲学:**用户不需要重新生成 —— 在原图上改,主体 / 满意的部分都保留**。

**edit 模式的子场景(都用同一套 9 模块控制):**
- **老照片修复**:上传褪色 / 划痕老照片 → intent=lifestyle + cinematic.realism=enhanced → 修复
- **换背景**:上传产品图或人像 → scene 改成"海边 / 工作室 / 节日街头" → 主体不变背景变
- **添加元素**:scene.customText="桌面上放一杯热咖啡" → 在原图上叠加元素
- **风格化**:cinematic.shootingStyle=film → 把数码图变胶片质感
- **结果细改**:对生成结果某张点「细改」→ 改 1-2 个模块 → 不重出整批,只改这一张



---

## 3 · 产品定位 + 三段式演进

| 阶段 | 时间 | 用户 | 商业模式 | 关键里程碑 |
|---|---|---|---|---|
| **v1 · 自用测试** | 当前 ~ +1 月 | 我 + 1-2 个亲信测试者 | 无 | 后端真生成跑通 / 产品图防变形验证 |
| **v2 · 团队多品牌** | +1 ~ +3 月 | Funme 团队 5-30 人,含 2-3 个品牌部门 | 内部成本中心(月度账单) | 用户系统 / 品牌隔离 / 配额管理 |
| **v3 · SaaS 售卖** | +3 ~ +12 月 | 跨境独立站 / 海外 KOL / 中小品牌 | 订阅制 + 按图计费 | 公开注册 / 支付 / 合规 / 多语言 |

**架构原则:** v1 设计时**为 v3 预留接口**(用户表 / 品牌表 / 配额表 schema 可以为空,但 ORM 字段先定),但 v1 阶段**只做自用闭环**,不实装。

---

## 4 · 用户画像

### 4.1 v1 · 自用测试者(主用户)
- **画像:** 我自己 + 团队中 1-2 个最早期测试者
- **目标:** 验证"上传产品图 + 选模块"能否稳定产出可用图
- **痛点:** 在 ChatGPT 网页 / API 之间反复对比,API 出图永远不如网页版
- **关键期待:**
  - 产品图不变形(老项目最大缺口)
  - token 实测 ≤ 300/张
  - 选模块的过程比写 prompt 快 5 倍以上

### 4.2 v2 · 团队多品牌用户
- **画像:** Funme 海外营销 + 1-2 个合作品牌的运营 / 市场 / 设计师助理
- **目标:** 每周稳定产出 6-10 条社媒内容 + 2-3 个新品上架主图
- **痛点:** 设计师产能跟不上;摄影外包贵且慢;模板素材太眼熟
- **关键期待:**
  - 同品牌出图风格一致(放进 INS 网格看出是同品牌)
  - 不同品牌账号隔离(品牌 A 的素材库不会污染品牌 B)
  - 每月成本可预测(配额 + 预算守门)

### 4.3 v3 · SaaS 用户(远期)
- **画像:** 跨境独立站 owner / 海外 KOL / 中小品牌创始人(注重出图质量但不会写 prompt)
- **目标:** 用 1/10 的设计师预算拿到 80% 的出图质量
- **痛点:** Midjourney 月费 + 自己不会写 prompt,实际产出率低
- **关键期待:**
  - 注册 → 上传产品图 → 30 秒出图
  - 不需要学习 prompt 语法
  - 单图成本可控,可见(账单透明)

---

## 5 · 核心价值主张

### 5.1 四条护城河

| 护城河 | 老项目 | 本项目 |
|---|---|---|
| **导演视角 Compiler** | 长骨架 prompt + 一堆 override | 9 个模块选择 → ≤300 token 精准指令(老项目 1/4) |
| **参考图驱动 + 真约束** | 上传图只存 URL,模型看不到 | 任意参考图(产品 / 风格 / 人像 / 老照片) bytes 真传 + Vision 自动识别类型 + 字段强锁 |
| **generate + edit 双闭环** | 只能 text-to-image,出图不满意只能重出 | text-to-image + image-to-image(同一套 9 模块),覆盖修复 / 换背景 / 添元素 / 风格化 / 细改 |
| **全场景覆盖** | 锁死 Festival Glow 单风格 | 4 个 intent × 任意模块组合 + 任意参考图类型 = 覆盖商业视觉的大部分需求 |

### 5.2 关键差异化:**"模块化关键词" vs "拼接长 prompt"**

每个模块只产出 **1 个短英文短语**(≤ 20 词),Compiler 把 9 个短变量插值进 mode 模板。

```
拍摄意图: lifestyle  →  "The image feels like a naturally captured lifestyle moment..."
捕捉瞬间: in_use     →  "actively using the product in a believable way"
主体:    east_asian → "a young East Asian woman in her 20s"
...
                    ↓
            ≤300 token 完整 prompt
                    ↓
            参考图 bytes + 额外参考图 同时传给模型
                    ↓
                  N 张图(generate)
            或 N 张细改后的图(edit)
```

---

## 6 · 使用场景(参考图 + 9 模块 → 各类商业视觉)

商业视觉生成与编辑的主流任务,本工具都应该能稳定完成。不锁定单一平台 / 比例 / 风格。

### 6.1 generate 模式场景

| 场景 | 推荐 intent | 推荐 aspect | 关键模块 |
|---|---|---|---|
| 社媒种草图(INS / TikTok / 小红书) | `lifestyle` / `mood` | 9:16 / 4:5 | subject + scene + cinematic |
| 电商平台主图(Amazon / 独立站) | `ecom_clean` | 1:1 / 自定义 px | subject.hasPerson=false |
| 广告大片 / 品牌主视觉 | `mood` | 16:9 / 2:3 | cinematic + scene festival + copy |
| 详情页场景图 | `product_hero` | 1:1 / 4:5 | moment + subject + scene |
| 节日营销 | 任意 + festival | 任意 | scene.festival |
| 季节限定 | 任意 + season | 任意 | scene.season |

### 6.2 edit 模式场景

| 场景 | 输入 | 关键模块改动 |
|---|---|---|
| **老照片修复** | 模糊 / 褪色 / 划痕老照片 | intent=lifestyle + advanced.realism=enhanced + cinematic.shootingStyle=documentary |
| **换背景** | 任意带主体的图 | scene.setting / scenery / customText |
| **添加元素** | 静物图 / 人像 | scene.customText="桌面放一杯热咖啡" |
| **风格化** | 数码原图 | cinematic.shootingStyle=film + cinematic.filmGrain=true |
| **整图细改**(对生成结果) | 上一轮的某张结果图 | 用户改 1-2 个模块,其余继承 |

**重要:**
- 不在产品里硬编码"推荐组合",所有组合都是用户自由选择的结果,工具只保证**任意组合都能编译出合理 prompt**
- edit 模式的所有子场景**用同一套 9 模块控制**,UI 上不为每个子场景单独做表单

---

## 7 · 用户故事

### 7.1 主流程 · 「上传产品图,快速拿到 4 张可发图」

> **作为** 品牌运营
> **我希望** 上传一张产品图,选 5-9 个模块,~2 分钟内拿到 4 张高保真候选图
> **以便** 当天就能发出去,不用等设计排期

> 注:Phase 3c 换 gpt-image-2 后出图从 ~20s 放宽到 ~80s/批,换来 logo/产品像素级保真(原 gpt-image-1 logo 崩)。这是「快但崩」vs「稍慢但可发布」的取舍,见 `docs/PHASE3C_MODEL_UPGRADE.md`。

**Happy Path:**
```
1. 打开工作台 (3s)
2. 拖一张产品图 (10s,含 mock 分析 800ms)
3. 选拍摄意图 → 选捕捉瞬间 → 选场景 → 调比例 (30s)
4. 点生成 → 等 ~80s 真出图(gpt-image-2 高保真,Phase 3c 起)
5. 在 4 张里挑 1 张收藏 / 下载 (10s)
─────────────────
总计 ≈ 135 秒
```

### 7.2 异常 path

| 场景 | 期望行为 |
|---|---|
| 没上传产品图就点生成 | 按钮硬灰显 + tooltip "请先上传产品图" |
| 上传非图片文件 | 红色错误提示 + 不进入分析流程 |
| 产品分析置信度 < 60% | UI 提示用户检查锁定字段是否准确 |
| 真出图超时 / 失败 | 报错可重试 + 不扣预算 + 不落脏记录 |
| 月度预算撞顶 | 拒绝生成 + 提示"本月已用 $X / $Y" |
| 自定义 px 比例模型不支持 | 后端 Pillow 中心裁切到目标尺寸 |
| 参考图超过 3 张 | 前端禁止上传 + 提示上限 |

---

## 8 · 功能需求

### 8.1 参考图分析(P0,v1a)

**API:** `POST /api/reference/analyze`(前端 `analyzeReference`)
**输入:** 1 张主参考图(JPG / PNG / WebP,≤ 10MB)
**处理:** 调 GPT-4V 自动识别图片类型,5 类,**通用字段 + 类型专属字段** 双层结构:

#### 通用字段(所有 referenceType 都填)

| 字段 | 含义 |
|---|---|
| `referenceType` | 5 类之一(product / scene / portrait / vintage_photo / other) |
| `imageUrl` | 后端落盘 URL |
| `imageFile` | 上传 File 引用(发送时作 multipart body) |
| `confidence` | 0-1 自信度,< 0.6 时 UI 提示用户检查 |
| `preservedSubject[]` | 必须保留的主体 / 结构 / 风格 / 主体特征 |
| `forbiddenChanges[]` | 禁止变形 / 偏离点 |
| `freeformDescription?` | 自由描述兜底(主要给 `other` 用) |

#### 类型专属字段

| referenceType | 专属字段 |
|---|---|
| **product** | `productType` / `colorScheme[]` / `logoText?` / `screenText?` |
| **scene** | `sceneType` / `lightingMood` / `colorPalette[]` / `styleHint` |
| **portrait** | `subjectType` / `ageRange` / `gender` / `outfit` / `keyFeatures[]` |
| **vintage_photo** | `era` / `damageType[]` / `restorationHints` |
| **other** | — (用通用 freeformDescription) |

**输出:** `ReferenceLock` 对象(通用 + 专属字段合并)+ confidence

**关键约束:**
- 分析时间 ≤ 3 秒
- confidence < 0.6 时 UI 提示用户检查
- 上传文件 **bytes 必须保留**到生成阶段,不是只存 URL(老项目最大缺口)
- 用户可以**手动覆盖**自动识别的类型(比如上传了产品图但想当风格参考用)
- v1 阶段:**所有类型用同一套 ReferenceLock UI**(字段标签随 type 切换),不为每个 type 做独立表单
- ReferenceLock 在 types.ts 里采用**扁平 optional 字段**实现(不嵌套 productSpec / sceneSpec 对象),避免拖累 store / Compiler

### 8.1b · [02] 产品方向 模块语义扩展(P0)

「产品方向」模块名**保留**(UI 不动),但**语义不再只服务于商品**。根据 referenceType 切换:

| referenceType | 「产品方向」实际含义 | placeholder 切换 |
|---|---|---|
| `product` | 产品卖点 / 使用方式 / 产品占比 | "如:便携 / 静音 / 长续航" |
| `scene` | 场景主体的表达方向 | "如:留白多 / 强调氛围 / 主体居中" |
| `portrait` | 人像主体的表达方向 | "如:情绪优先 / 五官细节保留 / 服饰强调" |
| `vintage_photo` | 修复方向 + 主体保留 | "如:只去划痕 / 还要润色 / 主体不动" |
| `other` | 主体自由表达 | "如:任意补充指令" |

**实现方式:** UI 标题不变,**只在 placeholder / hint 上隐式切换**(根据 referenceLock.referenceType 取不同 placeholder)。详见 `decisions.md §1.D2c`。

### 8.2 9 模块输入(P0)

详见 `decisions.md §2.1 字段详表`。所有模块**支持自定义**。

**关键约束:**
- 每模块仅产生 1 个英文短语(≤ 20 词)
- UI 选项框样式必须统一(详见 `DESIGN_SYSTEM.md §6`)
- ecom_clean intent 自动禁用 moment / subject 模块

### 8.3 Semantic Compiler(P0)

**输入:** ModuleSelection(9 模块 + ProductLock)
**输出:** finalPrompt (≤ 300 token) + 7 段分解 + droppedFields[]

**关键约束:**
- 总 token ≤ 300(实测 ≥ 280 时打 audit warning)
- 字段稀释清理:`advanced.backgroundBlur / styleStrength` 永不进 prompt
- 前端 `lib/compiler.ts` 是契约样板,后端 Python 必须输出**完全一致**的形态(段顺序、措辞、droppedFields 集合)

### 8.4 真实生成 + 编辑(P0)

**模型选择:** v1 阶段对接 OpenAI Image API(具体型号在 Phase 2 锁定,留弹性 — 可能是 gpt-image-1 / GPT-Image v2 / 或 Flux 系列)。Compiler 层 provider-agnostic,换模型只需改 backend `image_gen.py`。

#### 8.4.a generate 模式

**API:** `POST /api/generate?mode=generate`
**输入:** ModuleSelection + 主参考图 bytes + 额外参考图 bytes[]
**处理:**
- 调 text-to-image endpoint
- 4 / 8 张时 asyncio 并行
- 主参考图作 reference image **真传 bytes**(不是 prompt 文本)
- 额外参考图(最多 3 张)按 kind 类型分别传:`composition` / `lighting` / `style`
- 自定义 px 比例 Pillow 中心裁切兜底
**输出:** N 张图 url + 实测成本 + 耗时 + finalPrompt 快照

#### 8.4.b edit 模式

**两个入口:**
1. **首页 mode 切换为「编辑」** → 上传原图 → 选 9 模块 → 生成(覆盖修复 / 换背景 / 添元素 / 风格化场景)
2. **任一结果卡 hover 后点「✎ 细改」** → 自动用那张图作源图 → 改 1-2 个模块 → 生成(整图细改)

**API:** `POST /api/generate?mode=edit`
**输入:** ModuleSelection + 源图 bytes(直接上传 OR 从结果区 fetch)+ 可选 `editParentImageId`
**处理:**
- 调 image-to-image endpoint(`/v1/images/edits` 或同等)
- Compiler 输出的 prompt 在末尾加 `Modify this image: {改动方向}.`,**只描述改动,不重述全局**
- 一次默认 1 张,可选 2 / 4 张
- 修改 token 通常 ≤ 100,所以 edit 更便宜
**输出:** N 张图 url + `mode: edit` + `parentImageId`(若是细改自结果)

**关键约束:**
- edit 结果在历史里保留 `parentImageId`(若有),可形成"细改树"
- ReferenceLock 在 edit 中继承不变(主体仍然不能变形)
- 直接上传原图进入 edit 时,`editSourceImage` 必须真传 bytes,不能只传 URL
- v1 阶段不支持局部 inpaint(用户不能划区域),只能整图改 — 局部编辑留 v2+

**关键约束:**
- 4 张并行墙钟 ≤ 120s(Phase 3c 换 gpt-image-2 后从 30s 放宽;旧 gpt-image-1 ~20s 但 logo 崩,见 `docs/PHASE3C_MODEL_UPGRADE.md`)
- 单图成本 ≤ $0.30(gpt-image-2 实测 ~$0.027,litellm 估算待真实账单核对)
- 任一子任务失败:整批回滚,不落部分成功记录
- 每次生成必落 audit log(request_id / final_prompt / seed / cost / image_urls)

### 8.5 历史 / 收藏(P1)

**v1 阶段:** localStorage,每次生成自动归档
**v2 阶段:** SQLite(team 隔离)
**v3 阶段:** Postgres + 品牌隔离 + 配额表

**关键约束:**
- 函数签名跨阶段不变(详见 `decisions.md §1.D8`)
- 仅收藏筛选 / 风格筛选 / 日期范围(v2+)

### 8.6 Prompt Inspector(P1)

**功能:** 右下浮窗,实时显示当前 selection 的 compile 结果
**默认:** 收起;dev 模式可改默认展开
**展示内容:**
- finalPrompt(完整)
- 7 段分解(intent / product / moment / subject / scene / cinematic / copy / negative)
- 估算 token 数
- droppedFields[](哪些字段不进 prompt 的原因)
- 复制 prompt 按钮

**关键约束:**
- **改任一 picker 立刻刷新**,不等点生成(老项目踩过缓存 lastResponse 的坑)

### 8.7 用户系统(v2 P0,v1 不实装)
- v2:简单 email + magic link
- v3:OAuth + 团队工作区 + 角色权限(owner / editor / viewer)

### 8.8 配额 / 预算(v2 P0,v1 不实装)
- 月度预算撞顶 → `/api/generate` 返回 429
- 团队级别预算池,可分配给各品牌
- 实时显示"本月已用 $X / $Y"

---

## 9 · 非功能需求

### 9.1 性能
- 首屏 LCP ≤ 1.5s(4G 网络)
- 模块切换 → Inspector 刷新 ≤ 50ms
- 产品图分析 ≤ 3s
- 4 张图真出图墙钟 ≤ 120s(Phase 3c gpt-image-2;长等待靠前端 loading 体验补)

### 9.2 可访问性
- WCAG 2.1 AA(详见 `DESIGN_SYSTEM.md` 附录 B)
- 所有交互元素键盘可达(Tab / Enter / Esc)
- 暗色主题对比度 ≥ 4.5

### 9.3 浏览器支持
- Chrome / Edge / Firefox / Safari **最新 2 个版本**
- 移动端 Safari iOS 16+(响应式,但**单屏不优化**,主用户场景是桌面)
- 不支持 IE / 低版本 Android Browser

### 9.4 成本控制
- v1:**单人月成本 ≤ $30**(不上量,验证用)
- v2:**单品牌月成本 ≤ $200**(配额硬限)
- v3:订阅计费 + 超量按 $0.30/张

### 9.5 安全
- 上传文件 mime 白名单 + magic bytes 校验
- 文件名 UUID 化(防路径穿越 + 中文乱码)
- v2+ 用户图存独立 bucket,品牌隔离
- v3+ 合规审计(GDPR / 美区数据保留)

### 9.6 可观测
- 每次生成落 audit log(JSON line,daily rotate,保留 90 天)
- v2+ 接 Sentry(前端 + 后端 error)
- v3+ 接 Posthog / Mixpanel(用户行为)

---

## 10 · v1 范围分层 + 不做项

### 10.1 v1 分三层启动(2026-05-22 新增,避免实现爆炸风险)

| 阶段 | 范围 | 启动条件 | 验收门槛 |
|---|---|---|---|
| **v1a · 优质生成**(当前焦点) | 任意参考图 + 9 模块 + generate 模式跑通 | 即刻 | §11.1.a 全部达成 |
| **v1b · 基础编辑** | edit 模式接入,只做"换背景"+"对结果细改"2 个核心子场景 | v1a 验收通过 + 30 天稳定运行 | §11.1.b 全部达成 |
| **v1c · 编辑扩展** | 老照片修复 / 添加元素 / 风格化 3 个 edit 子场景 | v1b 验收通过 | §11.1.c 全部达成 |

**v1a 期间的工程约束:**
- types.ts 的 GenerationMode / edit 相关字段 / 4 个 edit-oriented intent(restore / replace_background / add_object / stylize)**接口先就位**(降低 v1b 改动量),但:
- UI 上**不暴露 edit 入口**(首页只有「生成」按钮 / ResultCard 不显示「细改」)
- Compiler 的 edit 分支可临时空实现(`throw new Error("v1a 暂不支持 edit")`)
- 不允许并行做 v1b 功能 — generate 没拍稳之前 edit 一律不动

### 10.2 v1 不做项(永久砍掉,或留 v2+)

- ❌ 用户系统 / 注册登录
- ❌ 支付 / 订阅 / 积分
- ❌ 多品牌隔离
- ❌ 团队协作 / 角色权限
- ❌ AI QA Agent(出图后二次审图)
- ❌ Ranking Engine(N 张图自动排序)
- ❌ Story System(多图叙事)
- ❌ 移动端 App(响应式可用即可)
- ❌ 多语言界面(v1 只中文)
- ❌ **局部编辑 / 涂抹 inpaint / 抠图**(v1 只能整图改,不能划区域)
- ❌ 视频生成
- ❌ 多主体同框出图

留给 v2 / v3 / v4+。

---

## 11 · 成功指标

### 11.1 v1 分层验收(必须达成,按层级解锁)

#### 11.1.a · v1a 优质生成验收(当前焦点)

- ✅ 上传产品图(如手持电动风扇),generate 8 张图,**不变形 ≥ 7/8 张**(老项目 0/8)
- ✅ 上传人像 / 老照片 / 场景参考图,自动识别 referenceType ≥ 80% 准确率(5 类)
- ✅ 单图 token ≤ 300(老项目 1200-1800,**token 是老项目的 1/4 以内**)
- ✅ 单图成本 ≤ $0.30
- ✅ 4 张图墙钟 ≤ 120 秒(Phase 3c 换 gpt-image-2 从 30s 放宽,详见 `docs/PHASE3C_MODEL_UPGRADE.md` §5)
- ✅ 出图**可直接发布到投放渠道**(无需 PS 修复)
- ✅ Inspector 改模块立刻刷新 prompt
- ✅ 历史自动归档,不需要主动收藏
- ✅ 设计规范 100% 一致

#### 11.1.b · v1b 基础编辑验收(v1a 通过后启动)

- ✅ **换背景**:上传产品图 → 改 scene 到海边 → 主体保留 ≥ 7/8 张,背景换成海边
- ✅ **结果细改**:对任一 generate 结果点「细改」→ 改 1 个模块 → 整图微调
- ✅ edit token ≤ 100(只描述改动,不重述全局)
- ✅ edit 成本 ≤ $0.20
- ✅ 同一源图可反复 edit 3+ 次,主体不退化

#### 11.1.c · v1c 编辑扩展验收(v1b 通过后启动)

- ✅ **老照片修复**:上传褪色 / 划痕老照片 → intent=`restore` → 清晰度提升,主体不变,损伤明显减少
- ✅ **添加元素**:上传静物图 → scene.customText="桌面放一杯咖啡" → 原图加咖啡,其它不变
- ✅ **风格化**:数码原图 → intent=`stylize` + cinematic.shootingStyle=film → 整图变胶片质感,主体不变

### 11.2 v2 验收
- 3 个品牌账号并行使用 1 个月,出图数据完全隔离
- 单品牌月成本不超过配额
- 团队产能提升:从设计师 1 天 1 张 → 运营 1 小时 4 张

### 11.3 v3 验收(SaaS)
- 100 个付费用户
- NPS ≥ 40
- 月留存 ≥ 60%
- 单用户月均出图成本 ≤ $5,定价 ≥ $15

---

## 12 · 上线路线图

### Phase 0 · 前端基线 ✅ 已完成(2026-05-22)
- Next.js + 9 模块 + 暗金液态玻璃 UI
- mock API + localStorage + Inspector
- `decisions.md` + `DESIGN_SYSTEM.md` 文档完整

### Phase 1 · 后端骨架(预计 2-3 小时)
- FastAPI + 3 个空 endpoint(mock 数据)
- 前端 `mock-api.ts` 切真 fetch
- **验收:** Network 看到 200,组件零改动

### Phase 2 · 真生成核心(预计 3-4 小时)
- `image_gen.py` 接 OpenAI Image API(具体型号 Phase 2 锁定)
- Python `semantic_compiler.py` 对齐前端 compiler.ts
- SQLite + ORM
- **验收:** 真出 4 张图,token ≤ 300,单张 ≤ $0.30

### Phase 3 · 参考图分析 + 真传 bytes(预计 2-3 小时,**老项目最大缺口** · v1a P0)
- `POST /api/reference/analyze` 接 GPT-4V,5 类自动识别(product / scene / portrait / vintage_photo / other)
- 参考图 bytes 真传给图像模型(generate 走 text-to-image)
- **验收:** "手持电动风扇"出 8 张图不变形 ≥ 7 张 + 5 类识别准确率 ≥ 80%

### Phase 4 · 自定义 px 兜底(预计 1-2 小时 · v1a P0)
- Pillow 中心裁切到目标比例
- **验收:** `1080×1350` 等任意尺寸真出图

### Phase 5 · v1a 收尾 + 长期运行验证(预计 1-2 周)
- 自己 + 1-2 个测试者真用 2 周
- 累计 200 张 generate 图 + 评分表
- 修联调 bug
- **验收:** §11.1.a 全部达成 → 进入 v1b 准备

---

### Phase 6 · v1b · edit 基础(预计 3-4 小时,v1a 通过后启动)
- `POST /api/generate?mode=edit` 接 image-to-image endpoint
- 前端首页加 mode 切换 tab(generate / edit)
- ResultCard hover 加「✎ 细改」按钮
- Compiler 加 edit 模式分支:prompt 仅追加 `Modify this image: {改动}.`
- 历史层加 `parentImageId` 字段
- 只做"换背景" + "结果细改" 2 个子场景
- **验收:** §11.1.b 全部达成

### Phase 7 · v1c · edit 扩展(预计 2-3 小时,v1b 通过后启动)
- 老照片修复 / 添加元素 / 风格化 3 个子场景
- 4 个 edit-oriented intent(restore / replace_background / add_object / stylize)接入 Compiler
- **验收:** §11.1.c 全部达成

---

### Phase 8+ · v2 团队版(预计 1 个月)
- 用户系统 / 多品牌 / 配额 / 预算
- 详见后续 PRD v2.0 版本

---

## 13 · 风险 + 应对

| 风险 | 概率 | 影响 | 应对 |
|---|---|---|---|
| 主图像模型涨价 / 退役 | 中 | 高 | Compiler 设计成 provider-agnostic,Phase 2 同步接 Flux backup |
| 产品图变形仍不达标 | 中 | 致命 | Phase 3 失败 → 引入 LoRA 微调 / Try Flux Kontext 多图 input |
| token 实测仍超 300 | 低 | 中 | Compiler 加硬截断 + audit warning,持续优化 mode 模板 |
| 用户觉得"还是不如自己写 prompt" | 中 | 中 | Inspector 是核心,**让用户随时看到生成的 prompt** + 一键复制改写 |
| 我自己中途没动力做完 | 高 | 致命 | 每个 Phase 都设硬验收点,跑完一个 Phase 才开下一个 |
| v2 团队推广受阻 | 中 | 中 | v1 先做出 ≥ 50 张真出图证据,再去推团队;不靠"概念"推 |
| v3 SaaS 竞品(MJ Web / Krea / Midjourney 官方 UI)碾压 | 高 | 中 | 差异化:产品图驱动 + 模块化关键词,不跟它们卷"创意自由度" |

---

## 14 · 开放问题(等 v1 验证后再回答)

1. **multi-product**:一次能不能上传多个产品同框?(v3 SaaS 高频需求)
2. **视频出图**:Sora API 出来后要不要做?(v4)
3. **风格预设包**:有没有可能让用户上传"我的风格参考图集",训练成个人 LoRA?(v3+)
4. **批量生成**:一次跑 50 张图 + 自动 ranking?(v2+,看真用频次)
5. **API 开放**:Funme 内部自动化(Zapier / N8N)是否要给我们的 API?(v2+)

---

**文档版本:** v1.0
**最后更新:** 2026-05-22
**下次修订触发条件:** Phase 3 完成后,根据真接的产品分析结果调整 §8.1
