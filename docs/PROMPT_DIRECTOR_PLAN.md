# Prompt 导演调度层改进方案 · v1a 质感对标 GPT Web

**创建日期:** 2026-05-23
**触发观察:** Jie 用同一份 9 模块 prompt 对比 GPT Web 出图 vs 我们 API 出图,质感 / 构图 / 主体准确度差距明显
**当前状态:** Phase 1+2 已完成,基础链路通,**质感与变形问题进入修复阶段**
**目标:** 在 v1a 范围内(generate 模式 + 不改 9 模块顶层命名),把出图质感和主体准确度抬到"商业可用"

---

## 0 · 一句话定位

> **"字段模块化" ≠ "权重模块化"。**
> 我们已经会把 9 个模块拆开,但还没做"模块调度":谁优先?谁让路?谁不能同时出现?
> 这份方案补的就是**导演调度层**。

---

## 1 · 问题观察

### 1.1 实测对比

| 维度 | GPT Web 出图 | 我们 API 出图(Phase 2 mock 数据) |
|---|---|---|
| 构图 | 中近景 / 侧脸 / 风扇靠脸 / 黄金分割 | 正脸 / 风扇举前 / 居中无主张 |
| 光线 | 逆光打头发轮廓 / 暖色琥珀边缘 | 平光 / 无方向感 |
| 主体准确度 | funme 圆罩风扇 + LED 100 + 长把手 | 草编扇 / 麦秆扇头(完全偏离) |
| 皮肤质感 | 真实有光泽 + 自然汗光 | 塑料感 / 平涂 |
| 整体质感 | 商业可发布 | 一眼 AI / 不可发 |

### 1.2 用户 prompt 诊断(Jie 提出,本方案完整保留)

1. **模块抢权重** — 9 个模块同时下指令,API 没自动导演,attention 被平均
2. **negative 词写太重** — `forbiddenChanges` 4 条让模型 attend 到错误对象的正向语义
3. **模块只是拼接** — 没有去重 / 降权 / 合并同义词
4. **缺构图锁定** — 9 模块里没有 composition 字段
5. **字体排版不该默认参与** — copy 模块即使关闭也可能干扰

### 1.3 用户漏诊的 3 件大事(本方案补充)

| # | 漏的根因 | 影响占比 | 当前位置 |
|---|---|---|---|
| **A** | `quality = "low"` hardcoded | 质感差距 30-40% | `backend/app/routers/generate.py` |
| **B** | prompt-only · **没传参考图 bytes** | 变形主因 80% | Phase 3 才修(T3.2) |
| **C** | 套用 `[SECTION]` 总控模板可能反而更差 | gpt-image-1 是图像模型不是 chat 模型,要自然连续描述 | 设计原则层 |

---

## 2 · 修复路线总览

按 ROI(修复效果 / 改动成本)排序:

| 优先级 | 改动 | 工时 | 破契约? | 预期改善 |
|---|---|---:|---|---|
| **P0-A** | Compiler 内部调优(段落顺序 / negative 精简 / intent 独占规则) | 1-2h | ✅ 不改 types | 20-30% |
| **P0-B** | `quality` 配置化 · 默认升 `medium` | 30min | ✅ 不改 types | 30-40% |
| **P0-C** | 中断验证 · 对比改善幅度 | 30min | - | (决策点) |
| **P1** | 新增 `composition` 模块字段(走 D1 流程) | 3-4h | ❌ 改 types.ts 改前后端 | 30-50% |
| **P2** | Phase 3 · bytes 真传 + GPT-4V 5 类识别 | 2-3h | ❌ 重做 generate router | **变形 80% 修复** |

**核心建议:** 不要一上来全改 — 反模式速查的"前端字段一直变 + 后端追着改"就是这么死的。**严格按 P0 → 验证 → P1/P2 顺序**。

---

## 3 · P0-A · Compiler 内部调优(不破契约)

### 3.1 改动点 1 · 精简 `forbiddenChanges` 写入策略

**位置:** `backend/app/semantic_compiler.py::_build_product_section`(~第 230 行,`if rl.forbidden_changes` 块)
**问题:** 当前直接把 4 条 forbidden 全 join 写进 prompt,gpt-image-1 在 transformer 内 attend 到这些"错误对象"的正向语义。
**修法:** **最多取 2 条最致命的** + 用"反向断言"句式而不是"否定列表"句式。

```python
# 改前(违反 negative 反激活原则)
if rl.forbidden_changes:
    parts.append(
        f"The product must never appear as: {', '.join(rl.forbidden_changes)}."
    )

# 改后(只取前 2 条 + 反向断言)
if rl.forbidden_changes:
    top = rl.forbidden_changes[:2]   # 最多 2 条
    if top:
        parts.append(
            f"Critical: this is NOT a {top[0]}"
            + (f" or {top[1]}" if len(top) > 1 else "")
            + "."
        )
```

**用户侧不感知** — UI 仍可填多条,Compiler 自动截断 + 重写句式。

### 3.2 改动点 2 · 段落顺序重排 · 主体 / 构图前置

**位置:** `backend/app/semantic_compiler.py::compile_selection`(~第 130 行 paragraphs 列表)
**问题:** 当前顺序 `intent → product → moment → subject → scene → cinematic → copy → negative`,**intent 排第一吃掉了 attention 头部**,实际最影响"图像形态"的主体描述被推到后面。
**修法:** 改成 **product → subject → cinematic → scene → moment → intent → copy → negative**(主体形态先锁住,情绪 / 意图最后做染色)。

```python
# 改前
paragraphs = [
    intent_section,
    product_section,
    moment_section,
    subject_section,
    scene_section,
    cinematic_section,
    copy_section,
    negative_section,
]

# 改后(主体形态优先,意图最后染色)
paragraphs = [
    product_section,     # 1. 主体形态 · 最高 attention 优先级
    subject_section,     # 2. 人物形态(若有)
    cinematic_section,   # 3. 镜头 / 光线 / 景深 · 视觉骨架
    scene_section,       # 4. 环境
    moment_section,      # 5. 瞬间(动作)
    intent_section,      # 6. 整体气质染色
    copy_section,        # 7. 文字叠加(若有)
    negative_section,    # 8. 反向断言(已精简)
]
```

**重要:** `sections` dict 的 7 段命名**保持不变**(Inspector 展示用),只改 join 顺序。**TS 端 compiler.ts 也要同步改顺序**,跑一次 `dump-compiler-fixtures.ts` 重新生成 fixture,Python 端 36 个测试自动验证逐字对齐。

### 3.3 改动点 3 · intent 互斥规则(导演权)

**位置:** `backend/app/semantic_compiler.py::compile_selection` 顶部
**问题:** intent 现在只决定开场句,没有"指挥其他模块"的权力。
**修法:** 加 `INTENT_MUTE_RULES` 表,Compiler 根据 intent 自动 mute / 降权某些模块。

```python
# 新增
INTENT_MUTE_RULES: dict[str, dict[str, str]] = {
    "lifestyle": {
        # 情绪流图 · 自动 mute text overlay(破调性)+ 降权产品 persistence
        "mute_copy": "lifestyle 情绪流图不适合文字叠加",
        "soften_product_persistence": True,
    },
    "mood": {
        "mute_copy": "mood 大片同上",
        "soften_product_persistence": True,
    },
    "product_hero": {
        # 产品优先 · 反过来:压制 moment / 人物情绪
        "soften_moment": True,
        "soften_subject_emotion": True,
    },
    "ecom_clean": {
        # 已经在 _build_subject_section / _build_moment_section 实现了
        # 这里仅声明,作为文档
    },
}

# 在 compile_selection 里应用:
rules = INTENT_MUTE_RULES.get(intent_id, {})
if rules.get("mute_copy") and sel.copy.enabled:
    dropped_fields.append(f"copy.* (auto-muted by intent={intent_id})")
    copy_section = ""   # 强制空
```

**用户侧的影响:** Inspector 浮窗会显示 "auto-muted by intent=lifestyle",用户能看到为什么自己开的 copy 没生效。不破坏用户预期。

### 3.4 改动点 4 · 同义词降权(可选)

**位置:** `backend/app/semantic_compiler.py::_build_cinematic_section`
**问题:** `cinematic.shootingStyle` 默认值是 `"candid documentary feel with slight framing imperfections"`,如果用户在 cinematic.lighting / advanced.realism 里再填 `documentary` 风格关键词,会**重复堆叠近义词**。
**修法:** 加一个**关键词冲突检测**,出现重复时取最强一项。

```python
# 新增辅助
_SYNONYM_GROUPS = [
    {"candid", "documentary", "naturalistic", "believable", "realistic"},
    {"editorial", "magazine", "commercial", "polished"},
    {"cinematic", "film-like", "moody", "atmospheric"},
]

def _dedupe_synonyms(text: str) -> str:
    """对每个同义词组,只保留第一次出现的"""
    for group in _SYNONYM_GROUPS:
        seen = False
        for word in group:
            if word in text.lower():
                if seen:
                    text = re.sub(rf"\b{word}\b", "", text, flags=re.IGNORECASE)
                else:
                    seen = True
    # 清多余空格 / 逗号
    text = re.sub(r"\s+,", ",", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text
```

**风险:** 简单字符串匹配可能误伤 — `cinematic` 单独出现 vs 在 `cinematic.lighting` 字段里出现都会被匹配。**P0 阶段先不实装,只在文档里登记**;如果 P0-A 前 3 项做完仍有同义词堆积问题再做。

---

## 4 · P0-B · `quality` 配置化

### 4.1 改动

**位置 1:** `backend/app/config.py` Settings 加字段
```python
image_quality: str = Field(default="medium", description="auto / low / medium / high")
```

**位置 2:** `backend/.env.example` 加
```
# 图像质量 · low ($0.011/张) / medium ($0.042) / high ($0.167) / auto
IMAGE_QUALITY=medium
```

**位置 3:** `backend/app/routers/generate.py` 改硬编码
```python
# 改前
quality="low",  # v1a smoke 阶段默认 low 省钱

# 改后
quality=settings.image_quality,
```

**位置 4:** `backend/scripts/smoke_test_image.py` 默认值同步改 `medium`(目前是 low)。

### 4.2 成本影响速查

| quality | 单图成本 | 4 张总成本 | v1a 月预算 30 张测试 |
|---|---|---|---|
| low | $0.011 | $0.044 | $0.33 |
| **medium(新默认)** | $0.042 | $0.168 | $1.26 |
| high | $0.167 | $0.668 | $5.01 |

**仍在 PRD §9.4 "单人月 $30" 预算内**(月生成 50 张 high quality 也才 $25)。

---

## 5 · P0-C · 中断验证(决策点)

### 5.1 验证方法

1. 用同一张 funme 风扇上传图,同一份 9 模块 selection
2. 跑 4 张 generate
3. 与"P0 修复前的图 2"对比
4. 评分维度:
   - 主体形态(草编 / 真 funme)
   - 构图(平 / 有主张)
   - 光线(平光 / 有方向)
   - 皮肤质感(塑料 / 真实)
   - 整体可发布度(0-10 分)

### 5.2 决策树

| P0 后改善 | 下一步 |
|---|---|
| ≥ 50% | 直接进 **P2(Phase 3 bytes 真传)** — 变形修复是更大杠杆 |
| 30-50% | 先做 **P1(加 composition 字段)** 再进 P2 |
| < 30% | 重新审视方案 — 可能需要 fine-tune / 换模型(Flux Kontext) |

---

## 6 · P1 · 新增 `composition` 模块字段(走 D1 流程)

### 6.1 D1 流程提醒

按 `decisions.md §D1`:
> 后端要求加字段时:先回前端 types.ts 提案,通过后再实现,反过来 = 禁止

**步骤:**
1. 先写 types.ts 提案 PR,Jie review 通过
2. 同步改 backend Pydantic models.py
3. 改前端 / 后端 Compiler
4. 跑 dump-compiler-fixtures 重新生成 fixture
5. pytest 全过

### 6.2 字段设计 · 加在 `cinematic` 下作子字段(避免顶层模块改名)

**为什么不新建一个第 10 模块?** —— `CLAUDE.md` 锁了 9 模块顶层名,不能加第 10。`cinematic`("电影语言")在语义上是镜头 + 构图的合集,扩字段最自然。

**新增字段(types.ts):**

```typescript
export interface CinematicDirection {
  lens?: string;
  lighting?: string;
  depthOfField?: string;
  filmGrain: boolean;
  shootingStyle: ShootingStyle;

  // === 新增 · composition lock(P1 改进)===
  /** 取景框 · medium_close_up / full_shot / wide / extreme_close_up */
  framing?: string;
  /** 主体角度 · front / side_profile / three_quarter / back / top_down */
  subjectAngle?: string;
  /** 产品在画面里的位置 · hero_left / hero_right / held_to_face / tabletop / centered */
  productPlacement?: string;
  /** 光线方向 · backlit / side_light / front / rim_light / top_down */
  lightDirection?: string;
}
```

### 6.3 默认值 / preset

| 字段 | 默认 | 推荐 preset(给用户挑) |
|---|---|---|
| framing | `medium_close_up` | medium_close_up / full_shot / wide / extreme_close_up |
| subjectAngle | `three_quarter` | front / side_profile / three_quarter / back / top_down |
| productPlacement | `held_to_face` | hero_left / hero_right / held_to_face / tabletop / centered |
| lightDirection | `side_light` | backlit / side_light / front / rim_light / top_down |

**重要:** 默认值必须**复现 GPT Web 那张图 1** 的构图(`medium_close_up` + `side_profile` + `held_to_face` + `backlit`),让用户开箱就能拿到接近 Web 端的构图。

### 6.4 Compiler 输出 · 嵌入自然语句

**反面教材**(违反 §1.3 漏 C):
```
[COMPOSITION LOCK]
framing: medium close-up
subject_angle: side profile
...
```

**正面写法**(嵌进 cinematic section):
```
Captured using 85mm telephoto with shallow depth of field, framed as a medium close-up with the subject in side profile,
product held close to the face, lit by warm backlight outlining the hair, subtle 35mm film grain.
```

---

## 7 · P2 · Phase 3 · bytes 真传 + GPT-4V 5 类识别

### 7.1 已在 `tasks.md §Phase 3` 详细列了 T3.1-T3.4

本文件**不重复**,只提醒 P2 是变形问题的**根本修复**,前面 P0 / P1 都是"在 prompt 层抢质感",P2 是"让模型真的看到你的产品"。

### 7.2 关键提醒(Phase 3 实装时)

- 用 OpenAI **`/v1/images/edits`** endpoint(不是 generations)
- 原图 bytes 走 multipart `image` 字段
- 额外参考图(`advanced.referenceImages`)按 `kind` 类型分别传(composition / lighting / style)
- 不做局部 inpaint(v1 决策)
- ReferenceLock 在 edit 中**继承不变**

---

## 8 · 验收对齐 · v1a §11.1.a

本方案不动 PRD §11.1.a 三条硬约束,但**补充新维度**作 P0-C 决策依据:

| 现有验收 | 状态 | 本方案补充 |
|---|---|---|
| 单图 token ≤ 300 | ✅ Phase 2 已达 | — |
| 单图成本 ≤ $0.30 | ✅ 当前 $0.011 (low) / $0.042 (medium) | quality 升 medium 后仍 < $0.30 |
| 4 张并行 ≤ 30s | ✅ 当前 15s | quality 升 medium 后实测一次确认 |
| 主体不变形 ≥ 7/8 | ❌ 待 Phase 3 | P0 / P1 是辅助,Phase 3 是主修 |
| **新增:商业可发布度 ≥ 7/10**(主观打分) | — | P0-C 决策依据 · Jie 评分 |

---

## 9 · 跟现有文档的关系

完成各阶段后**必须同步更新**:

| 阶段完成 | 更新文档 |
|---|---|
| P0-A 完成 | `decisions.md` 加一条 D12 · "Compiler 段落顺序:主体 → 构图 → 场景 → 镜头 → 意图染色" |
| P0-B 完成 | `CLAUDE.md` 常用命令补 `IMAGE_QUALITY` env;`PRD.md §9.4` 补 quality 档位成本表 |
| P1 完成 | `decisions.md` 加一条 D13 · "composition 字段加在 cinematic 下,不破 9 模块顶层"<br>`CLAUDE.md` "9 模块" 段加 cinematic 子字段说明<br>`tasks.md` Phase 2 后补充 "P1 composition 加字段" 子任务 |
| P2 完成 | 按 `tasks.md §Phase 3` 已经覆盖 |

---

## 10 · 反模式提醒(必须遵守)

1. **不要并行做** — P0/P1/P2 严格串行 + 每段中断验证
2. **不要悄悄改 types.ts** — P1 必须走 D1 流程,先提案后实装
3. **不要把 `[SECTION HEADER]` 模板硬塞给 gpt-image-1** — 它不是 chat 模型,要自然连续描述
4. **不要写过满承诺** — "P0 改完图就像 GPT Web 了" → 改成 "P0 后主观可发布度从 X 涨到 Y(P0-C 实测)"
5. **不要忘了同步前端 compiler.ts** — P0-A 段落顺序改了 TS 端要同步,否则 36 个 cross-language 测试全挂

---

## 11 · 执行清单(给下次会话直接照做)

### P0-A · Compiler 内部调优 · ✅ 2026-05-23 完成

- [x] **P0-A.1** 改 `_build_product_section` 的 forbidden 写入(取前 2 条 + 自动剥 "no" 前缀 + "NOT a X" 反向断言)
- [x] **P0-A.2** 改 `compile_selection` 段落顺序(product → subject → cinematic → scene → moment → intent → copy → negative)
- [x] **P0-A.3** 加 `INTENT_MUTE_COPY` 集合(lifestyle / mood 自动 mute copy,droppedFields 显示原因)
- [x] **P0-A.X** 前端 `frontend/lib/compiler.ts` 同步上面 3 项
- [x] **P0-A.Y** 重生 fixture(`npx --yes tsx scripts/dump-compiler-fixtures.ts`)
- [x] **P0-A.Z** 跑 `pytest backend/tests/test_semantic_compiler.py -q` → **36 passed**

**实测改善**:
- lifestyle: 290 → 260 tokens(-30,因 mute copy)
- mood: 302 → 272 tokens(-30,同上)
- product_hero: 302 → 299(回到 300 边界内)
- 满 selection 不再越界

### P0-B · quality 配置化 · ⬜ 待做

- [ ] P0-B.1 `backend/app/config.py` 加 `image_quality: str = Field(default="medium")`
- [ ] P0-B.2 `backend/.env.example` 加 `IMAGE_QUALITY=medium`
- [ ] P0-B.3 `backend/app/routers/generate.py` 改 `quality=settings.image_quality`
- [ ] P0-B.4 `backend/scripts/smoke_test_image.py` 默认改 `medium`

### P0-C · 中断验证 + 决策 · ⬜ 待做

- [ ] 起 server + 用 funme 风扇上传图实际跑 4 张(quality=medium)
- [ ] 与 Phase 2 旧图对比 · Jie 0-10 评分
- [ ] 按 §5.2 决策树:改善 ≥50% 直进 P2(bytes 真传);30-50% 插 P1(composition);<30% 重新审视

### P1 / P2 · ⬜ 待 P0-C 决策

- [ ] P1 提案 → review → 实装(若 P0-C 决策需要)
- [ ] P2 Phase 3 实装(参考 `tasks.md §Phase 3`)

---

**文档版本:** v1.1
**最后更新:** 2026-05-23 · P0-A 完成 · token 实测降 30 / fixture 36 测试全过
**触发条件下次修订:** P0-B 完成后填实测 quality 成本;P0-C 验证完成后填决策树命中分支
