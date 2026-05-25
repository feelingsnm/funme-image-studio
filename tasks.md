# Funme Image Studio v2 · v1a 任务清单

**版本:** v1a-tasks v1.0
**生成日期:** 2026-05-22
**适用范围:** **v1a · 优质生成阶段**(v1b / v1c 不在本文件,留各自阶段建)
**总工时估算:** ~12-16 小时 + 真用测试 1-2 周

> 每个任务 30-90 分钟可独立完成、可独立验证。按 ID 顺序执行。

---

## 项目电梯陈述(每个 Phase 开工前先对齐一遍)

> **Funme Image Studio v2 是一个参考图驱动的导演式 AI 图像工作台:**
> 先用 v1a 跑通"任意参考图 + 9 模块 → 高质量商业生成图",
> 再用 v1b/v1c 扩展到基于结果图或原图的 image-to-image 编辑闭环,
> 最终演进成团队多品牌和 SaaS 化的低成本视觉生产工具。

**v1a 任务的三条硬约束**(贯穿 Phase 1-5,每个 Phase 完成时回头比对):
1. token ≤ 300/张(老项目 1200-1800,降 4 倍)
2. 单图成本 ≤ $0.30
3. 主体不变形 ≥ 7/8 张(老项目 0/8)

---

## 阶段总览(对应 PRD §12 Phase 1-5)

| Phase | 主题 | 任务数 | 工时 | 状态 |
|---|---|---:|---:|---|
| 0 | 前端基线 | - | - | ✅ DONE |
| 1 | 后端骨架(空 endpoint + mock) | 6 | 2-3h | ✅ DONE (2026-05-23) |
| 2 | 真生成核心(litellm + Image API + SQLite) | 5 | 3-4h | ✅ DONE (2026-05-23) |
| 3 | 参考图分析 + bytes 真传 | 4 | 2-3h | ✅ 代码完成;主体保真 blocker 由 Phase 3c 换模型解除 |
| 3b/3c | 主体保真攻坚(agentic 闭环 → 换 gpt-image-2) | - | - | ✅ 已解决 (2026-05-25) · 见下「§ Phase 3b/3c 归档」 |
| 4 | 自定义 px 兜底 | 2 | 1-2h | ✅ DONE (2026-05-24) |
| 5 | v1a 收尾 + 长期验证 | 3 | 1-2 周(真用) | ⏳ 阻塞已解除,可重启 |

### 已完成的核心实测数据(2026-05-25 更新 · 切 gpt-image-2 后)

| 验收 | 目标 | 实测 |
|---|---|---|
| 单图 token | ≤ 300 | 147(典型)/ 298-302(满 selection 边界) |
| 单图成本 | ≤ $0.30 | **$0.027**(gpt-image-2,litellm 估算,待真实账单核对) |
| 出图墙钟 | 放宽到 ≤120s(4 张)| n=1 ~57s / n=4 ~136s / **n=8 ~245s**(限并发 4) |
| 主体不变形 / logo | ≥ 7/8 张 | ✅ **gpt-image-2 logo 0.0→1.0**(见 docs/PHASE3C_MODEL_UPGRADE.md);Phase 5 补 200 张统计 |

> 速度从原「4 张 ≤30s」放宽到「≤120s」:gpt-image-2 高保真较慢,保真 > 速度(走 decisions D12)。

---

## Phase 1 · 后端骨架(2-3h)

> 目标:建 backend/ FastAPI 项目,3 个 endpoint 走 HTTP 但返回 mock(跟前端 mock-api.ts 行为完全一致),前端 `lib/mock-api.ts` 切真 fetch,**组件零改动**。

### T1.1 · backend/ 项目初始化(30 分钟)

- 输入:无
- 输出:
  - `backend/pyproject.toml` 或 `requirements.txt`(fastapi / uvicorn / pydantic / sqlalchemy / python-dotenv / pillow / litellm / pytest / httpx)
  - `backend/.venv/` 虚拟环境
  - `backend/app/main.py`(FastAPI 实例 + `/health` 端点返回 `{status: "ok"}`)
  - `backend/app/config.py`(从 .env 读 OPENAI_API_KEY / DATABASE_URL / CORS_ORIGINS / LOG_LEVEL)
  - `backend/.env.example`
- 验收:`uvicorn app.main:app --reload` 启动,`curl http://localhost:8000/health` 返回 200

### T1.2 · Pydantic schema 对齐 frontend/lib/types.ts(45 分钟)

- 输入:T1.1 + `frontend/lib/types.ts`(必须字段对字段照填)
- 输出:`backend/app/models.py`
  - `ReferenceLock`(通用 7 字段 + 5 类专属字段,扁平 optional)
  - `ModuleSelection`(9 模块嵌套结构)
  - `GenerateRequest` / `GenerateResponse`
  - `AnalyzeReferenceResponse`
  - `HistoryItem` / `GetHistoryResponse`
  - `CompiledPrompt`
- 验收:`pytest backend/tests/test_models.py -q`,每个模型至少 1 个 `model_validate` 用例,字段名跟前端 100% 一致

### T1.3 · 中间件层(30 分钟)

- 输入:T1.1
- 输出:
  - `backend/app/middleware.py`:`RequestIDMiddleware` + `AccessLogMiddleware`
  - `backend/app/exceptions.py`:全局错误 envelope `{error, message, request_id, detail?}`
  - `main.py` 挂 CORS(允许 `http://localhost:3000`)+ 两个中间件 + 异常 handler
- 验收:任意响应带 `X-Request-ID` 头;故意 raise 一个异常 → 500 + envelope 格式;CORS preflight 通过

### T1.4 · 3 个空 endpoint(mock 数据)(45 分钟)

- 输入:T1.2 + T1.3
- 输出:`backend/app/routers/`
  - `reference.py`:`POST /api/reference/analyze` → multipart 接 file,返回 mock `ReferenceLock`(跟前端 mock-api.ts 的固定 funme 风扇结构一致)+ confidence: 0.72
  - `generate.py`:`POST /api/generate` → multipart 接 file + form fields,返回 mock `GenerateResponse`(N 张 picsum 占位 + mock compiled + cost)
  - `history.py`:`GET /api/history` → 暂返回空数组 `{items: [], total: 0}`
- main.py 注册三个 router
- 验收:
  - curl 三个 endpoint 都返回 200
  - 响应字段 100% 匹配 `frontend/lib/types.ts` 类型
  - mock 行为跟 `frontend/lib/mock-api.ts` 一致

### T1.5 · 前端 mock-api.ts 切真 fetch(45 分钟)

- 输入:T1.4 + `frontend/lib/mock-api.ts`
- 输出:
  - `frontend/lib/api-client.ts`(新建,真 fetch 实现):`analyzeReference / generate / getHistory / saveGeneration / toggleFavorite`
  - `lib/mock-api.ts` 改成默认 export 切 api-client(localStorage 部分:history / saveGeneration / toggleFavorite v1a 阶段**继续走 localStorage**,只把 analyze / generate 切真 fetch)
  - `frontend/.env.local` 加 `NEXT_PUBLIC_API_BASE=http://localhost:8000`
- 验收:
  - dev server + uvicorn 同时起 → 浏览器上传参考图 → DevTools Network 看到 `POST /api/reference/analyze` 200
  - 点生成 → Network 看到 `POST /api/generate` 200
  - 组件代码零改动(import 路径不变,函数签名不变)

### T1.6 · Phase 1 端到端 smoke 测试(30 分钟)

- 输入:T1.1-T1.5
- 输出:`docs/PHASE1_SMOKE.md`(checklist)
- 验收清单:
  - [ ] 起前后端,浏览器打开 `/`
  - [ ] 上传一张图 → 锁定卡填出
  - [ ] 选 9 模块 → Inspector 实时刷新
  - [ ] 点生成 → 1.5s 后 4 张 picsum 图出现
  - [ ] 历史页 → 看到刚生成的(localStorage)
  - [ ] 后端 access log 三条 200

---

## Phase 2 · 真生成核心(3-4h)

> 目标:用 litellm 接 OpenAI Image API 真出 4 张图,落 SQLite,前端看到真生成的图。**这一步暂时跳过"产品图变形"问题**(用 prompt-only,不传 bytes),Phase 3 才补 bytes 传输。

### T2.1 · Python semantic_compiler.py 对齐前端(60 分钟)

- 输入:`frontend/lib/compiler.ts`(契约样板)
- 输出:`backend/app/semantic_compiler.py`
  - `compile_selection(sel: ModuleSelection) -> CompiledPrompt`
  - 段顺序 / 措辞 / droppedFields **完全照搬前端**
  - INTENT_OPENINGS / INTENT_PRODUCT_PERSISTENCE / INTENT_NEGATIVES 4 个 GenerateIntentId
  - 字段稀释清理白名单(详见 `decisions.md §D5`)
- 验收:`backend/tests/test_semantic_compiler.py`
  - 4 个 mode 各跑 1 用例,assert final_prompt 包含 intent 关键短语 + 不含 `{{`
  - 跟前端同一 selection 跑出来的 prompt 字符串**完全一致**(逐字 diff)

### T2.2 · image_gen.py 接 litellm(60 分钟)

- 输入:`OPENAI_API_KEY` 配在 `.env`
- 输出:
  - `backend/app/image_gen.py`:
    - `generate_one(prompt, model, aspect_ratio, seed?) -> bytes`
    - `generate_batch(prompt, n=4, ...) -> List[ImageResult]`(asyncio + `asyncio.to_thread` 并行)
    - `ImageResult{url, file_path, file_size, cost_usd}` dataclass
    - 模型名从 `Settings.image_model`(默认 `gpt-image-1`,可改)
  - `backend/scripts/smoke_test_image.py`:`python scripts/smoke_test_image.py --batch --n 4 --prompt "test"` → 落 `output/{batch_id}_{idx}.png`
- 验收:
  - smoke 跑过,4 张 PNG 落盘,PNG header 合法
  - 单图成本 ≤ $0.30(litellm response.usage 算)
  - 4 张并行墙钟 ≤ 30s

### T2.3 · SQLite + ORM(45 分钟)

- 输入:T1.2 + T2.2
- 输出:
  - `backend/app/db.py`:engine + session
  - `backend/app/db_models.py`:`GenerationRecord` ORM
    - 字段:id / created_at / selection_json / compiled_json / image_urls(JSON) / cost_usd / elapsed_seconds / model / is_favorited
    - 留接口:`reference_image_url` / `parent_image_id`(v1b 用,v1a 阶段为空)
  - `backend/scripts/init_db.py`
- 验收:`python scripts/init_db.py` 后 sqlite 表存在,字段类型正确

### T2.4 · POST /api/generate 真出图串联(60 分钟)

- 输入:T2.1 + T2.2 + T2.3
- 输出:`backend/app/routers/generate.py` 替换 mock 实现:
  - 接 multipart `referenceImage` File + `selection` JSON
  - 调 `compile_selection(selection)` → final_prompt
  - 调 `generate_batch(final_prompt, n=selection.advanced.n, ...)` → N 张图
  - 落库 `GenerationRecord`(image_urls 是 `/output/<batch_id>_<idx>.png`)
  - 落 audit log JSON line(`backend/logs/generate_audit.log`,TimedRotatingFileHandler daily rotate 保留 90 天)
  - 返回 `GenerateResponse`
- 验收:浏览器点生成 → 真出 4 张图(从 picsum 占位换成真 OpenAI 出图)+ 单次成本 ~$1.04 + `output/` 真落盘 + DB 真有一行

### T2.5 · GET /api/history 真接 SQLite(30 分钟)

- 输入:T2.3 + 前端历史页
- 输出:
  - `backend/app/routers/history.py` 替换:`SELECT * FROM generation_record ORDER BY created_at DESC` + 分页 + favoritedOnly 过滤
  - 前端 `lib/api-client.ts::getHistory` 切真 fetch(`saveGeneration` 仍 localStorage,因为生成 router 已经落库;`toggleFavorite` 后端加 endpoint)
  - 新加 `POST /api/history/{id}/favorite` 端点
- 验收:点完一次生成 → 历史页有那条记录(从 SQLite 来,不是 localStorage)+ ⭐ 收藏 / 取消能 toggle

---

## Phase 3 · 参考图分析 + bytes 真传(2-3h,**老项目最大缺口**)

> 目标:GPT-4V 识别 referenceType + 参考图 bytes 真传给图像模型 → 风扇不再变折扇。

### T3.1 · POST /api/reference/analyze 接 GPT-4V(60 分钟)· 🚧 代码完成

> **实现:** `app/reference_analyzer.py`(litellm.completion + vision_model + json_object 输出)
> + `routers/reference.py` 替换 mock。`tests/test_reference_analyzer.py` 15 用例(mock litellm,不烧 API)全绿。
> **验收待跑:** `.\.venv\Scripts\python.exe scripts\smoke_test_reference.py <5类图...>` → 准确率 ≥ 80%。

- 输入:T1.4 mock 版本 + GPT-4V API
- 输出:`backend/app/routers/reference.py` 替换 mock:
  - 用 litellm 调 `gpt-4o`(或 vision-capable)分析图片
  - prompt 模板:让模型按 5 类 referenceType 分类,返回结构化 JSON(productType / scene 字段 / portrait 字段...)
  - 解析成 `ReferenceLock` Pydantic + confidence(0-1)
  - 落地到 `output/uploads/<uuid>.<ext>`,bytes 留存(供 generate 阶段调用)
- 验收:
  - 上传 5 类不同的图(产品 / 风格 / 人像 / 老照片 / 其它)
  - referenceType 识别准确率 ≥ 80%
  - confidence < 0.6 时前端 UI 显示提示

### T3.2 · 参考图 bytes 真传给图像模型(60 分钟)· 🚧 代码完成

> **实现:** `image_gen.py` 的 `generate_one`/`generate_batch` 加 `reference_images: list[ReferenceFile]`,
> 非空 → 走 `litellm.image_edit`(image-to-image,bytes 真传),空 → 回退 `image_generation`。
> `routers/generate.py` 把主参考图 bytes(+ 可选额外图)构造成 `(filename, bytes, mime)` tuple 传下去,
> audit log 加 `image_mode=edit` / `reference_count`。`tests/test_image_gen.py` 3 用例(mock litellm)。
> **验收待跑:** 浏览器上传"手持电动风扇"产品图出 8 张 → 不变形 ≥ 7 张。

- 输入:T2.4 + T3.1
- 输出:
  - `image_gen.py::generate_one` 新增 `reference_image_bytes: Optional[bytes]` 参数
  - 调 litellm 时,主参考图 bytes 作 `image` 字段(用 image variation / edit endpoint,而不是纯 text-to-image)
  - 额外参考图(`selection.advanced.referenceImages`)按 kind 类型分别传(composition / lighting / style)
  - generate router:从 `output/uploads/` 读 bytes 传下去
- 验收:
  - 上传"手持电动风扇"产品图,出 8 张图
  - **不变形 ≥ 7 张**(老项目 0/8 → 新项目目标)
  - 人工评分表:产品几何完整 / logo 不崩 / LCD 文字正确

### T3.3 · 字段对齐 + Compiler 端 product section 引用 ReferenceLock(45 分钟)· ✅ 完成

> **实现:** 前端 `compiler.ts::buildProductSection` + 后端 `semantic_compiler.py::_build_product_section`
> 同步加 5 类 referenceType 分支(product 分支字节不变 → 旧 5 fixture 零 diff)。
> dump 脚本加 4 个新 fixture(ref_scene/portrait/vintage/other),`test_semantic_compiler` 逐字 diff **9 fixture 全过**(100 passed)。
> **已验收(逐字一致):** product→"The featured product is..."、scene→"The reference scene shows..."、
> portrait→"The reference portrait shows..."、vintage→"The reference is a vintage photo of..."、other→"The reference image shows..."。
> 已知小瑕疵(非本次引入):forbidden 断言模板硬编码 "NOT a {x}",对复数/不可数名词冠词不准(如 "NOT a added people")。

- 输入:T3.1 + T3.2
- 输出:
  - `backend/app/semantic_compiler.py` 的 `buildProductSection` 严格按 `referenceLock.referenceType` 切换段落语义:
    - product → 现有"The featured product is..."
    - scene → "The reference scene shows..."
    - portrait → "The reference portrait shows..."
    - vintage_photo → "The reference is a vintage photo of..."
    - other → freeformDescription
  - 字段引用换成 `preservedSubject` / `forbiddenChanges`(通用,跨 5 类都用)
- 验收:每类 referenceType 出图 1 张,prompt 段落语义不写错(产品图不会被当人像描述)

### T3.4 · Phase 3 真用验证(30 分钟)· ✅ 已解决(2026-05-25 · 换模型)

> **见 `docs/PHASE3_VERIFICATION.md`(原始 logo 崩诊断)→ `docs/PHASE3C_MODEL_UPGRADE.md`(最终解)。**
> bytes 真传 + input_fidelity 链路早已跑通;gpt-image-1 edit「重绘而非粘贴」导致 logo 崩,
> 试过 agentic 闭环(Phase 3b)、正面约束、2D 合成都救不动 —— 根因是 gpt-image-1 模型天花板。
> **方案二最终选 2A「换模型」:gpt-image-2 一步把 logo 0.0→1.0、几何满分、成本反降。** 详见归档段。

- 输入:T3.1-T3.3
- 输出:`docs/PHASE3_VERIFICATION.md`
- 验收清单:
  - [ ] 8 张产品图 ≥ 7 张不变形 · **未达标(模型本质,待方案二)**
  - [~] 5 类 referenceType 识别准确率 ≥ 80% · 待批量跑 smoke
  - [x] confidence < 0.6 时 UI 提示用户检查 · reference 卡片已实现

---

## Phase 3b/3c 归档 · 主体保真攻坚(已解决 · 2026-05-25)

> 原 `tasks-v1a-phase3b.md` / `tasks-v1a-phase3c.md` 已并入此段并删除。完整数据见
> `docs/PHASE3B_VERIFICATION.md` + `docs/PHASE3C_MODEL_UPGRADE.md`。

**问题:** Phase 3 单次 `image_edit` 出图,gpt-image-1 把产品 logo/LCD 重绘成乱码(评分 0.0),「不变形 ≥7/8」卡死。

**走过的弯路(都没救动 logo,确认是 gpt-image-1 天花板):**
- **Phase 3b · agentic 闭环** —— 复刻 ChatGPT「生成→gpt-4o 评判→修正」多轮闭环。前提假设「web 用同款 gpt-image-1,只是多了编排层」**后被证伪**。真跑:侧握图 logo 4/4 仍 0.0。产出可复用零件:`image_critic.py`(4 维评判,保留)。
- **正面约束生成** —— 强约束正面/居中 + 透明产品图做 edit 底,logo 0.0→0.80,有提升但不到位。
- **2D 合成(2B)** —— `compositor.py` 把真实产品 PNG 贴回生成图,粗糙 bbox 对齐错位反而更乱,搁置(代码保留备用)。

**最终解(T3c.0 · 换模型):** 读 OpenAI 文档发现 litellm 已支持 `gpt-image-2`(自动 high fidelity),我们 `.env` 还配着旧 `gpt-image-1`。单变量对比一锤定音:

| 模型 | logo | geometry | 单图成本 |
|---|---|---|---|
| gpt-image-1(旧) | 0.00 | 0.80 | $0.13 |
| **gpt-image-2**(新) | **1.00** | **1.00** | **$0.027** |

→ 已切换 + 端到端验证 + 限并发/重试加固(n=8 稳出)。**根因=模型版本差,不是 prompt。教训:出图遇瓶颈先查新模型。**

**遗留(Phase 5 前可选):** ① 成本真实账单核对 ② gpt-image-1.5 性价比未测 ③ 「选最佳」(generate-N + critic)优先级下调,需要再说。

---

## Phase 4 · 自定义 px 兜底(1-2h)

### T4.1 · Pillow 中心裁切(45 分钟)· ✅ 完成

> **实现:** `image_gen.py` 加 `resolve_target_size(aspect)` + `_crop_to_aspect(raw,w,h)`(cover-crop+LANCZOS),
> `generate_batch` 落盘前应用。preset 映射精确比例(4:5→1024x1280 等),自定义 "WxH" 直接解析,auto/未知不裁。
> `tests/test_crop.py` 16 用例(纯函数 + generate_batch 落盘集成,均不烧 API)。


- 输入:T2.4 + 前端 aspect="WxH" 自定义格式
- 输出:
  - `backend/app/image_gen.py` 加 `_crop_to_aspect(image_bytes, target_w, target_h) -> bytes`
  - 用 Pillow `Image.thumbnail` + 中心裁切
  - 在 generate_batch 落盘前应用
- 验收:`1080×1350` / `1500×2000` 等任意尺寸真出图,文件像素比例正确

### T4.2 · 自定义 px 真用验证(15 分钟)

- 验收:
  - 前端选自定义 `1080×1350` → 出 4 张图都是 1080×1350 像素

---

## Phase 5 · v1a 收尾 + 长期验证(1-2 周)

### T5.1 · 200 张真出图评分表(持续 1-2 周)

- 输入:T1-T4 全跑通
- 输出:`docs/v1a_quality_log.md`
  - 每天跑 10-20 张,各种参考图类型 + 各种意图
  - 评分维度:不变形率 / token 数 / 成本 / 主观可发布性
  - 1-2 个测试者并行用
- 验收:累计 200 张图,数据完整入 log

### T5.2 · 修联调 bug(滚动)

- 输入:T5.1 真用反馈
- 输出:逐条修
- 验收:`docs/v1a_bugs_log.md` 全勾

### T5.3 · v1a 最终验收(1 小时)

- 输入:T5.1 + T5.2
- 输出:`docs/V1A_RELEASE_NOTE.md`
- 验收清单(对应 `PRD.md §11.1.a`):
  - [ ] "手持电动风扇" 8 张图 ≥ 7 张不变形
  - [ ] 5 类 referenceType 识别 ≥ 80% 准确率
  - [ ] 单图 token ≤ 300
  - [ ] 单图成本 ≤ $0.30
  - [ ] 4 张并行 ≤ 30 秒
  - [ ] 出图可直接发布到投放渠道(无需 PS)
  - [ ] Inspector 改模块立刻刷新
  - [ ] 历史自动归档
  - [ ] 设计规范 100% 一致

→ 全勾后,**v1a 完成,进入 v1b 准备**(新建 `tasks-v1b.md`)。

---

## 任务依赖图

```
[Phase 1 后端骨架]
T1.1 init ──┬─ T1.2 schema ─┐
            ├─ T1.3 middleware
            └─────────────────┴─ T1.4 mock endpoints
                                      ├─ T1.5 前端切真 fetch
                                      └─ T1.6 smoke
                                            ↓
[Phase 2 真生成]
T2.1 compiler ─┐
T2.2 image_gen ┼─ T2.4 generate router 串联
T2.3 SQLite ───┘     ↓
                  T2.5 history 接 SQLite
                        ↓
[Phase 3 参考图真用]
T3.1 GPT-4V analyze ──┐
T3.2 bytes 真传      ┤── T3.3 compiler product section 5 类切换
                      └── T3.4 真用验证
                              ↓
[Phase 4 自定义 px]
T4.1 Pillow crop ── T4.2 真出图验证
                              ↓
[Phase 5 收尾]
T5.1 200 张评分 ── T5.2 修 bug ── T5.3 v1a 验收
```

---

## 工时汇总

| Phase | T 任务数 | 工时(开发) | 验证(真用) |
|---|---:|---:|---:|
| Phase 1 | 6 | 2-3h | 30 min smoke |
| Phase 2 | 5 | 3-4h | 1h 验证 |
| Phase 3 | 4 | 2-3h | 30 min 5 类 |
| Phase 4 | 2 | 1-2h | 15 min |
| Phase 5 | 3 | 1h(纯收尾) | 1-2 周真用 |
| **合计** | **20** | **9-13h** | **+1-2 周真用** |

---

## 启动顺序(下一个会话直接照做)

1. 读 `CLAUDE.md`(本会话已在)
2. 读 `PRD.md` §11.1.a + §12 Phase 1
3. 读 `decisions.md` §D1 / §D2 / §D5(契约 / 参考图 / 字段稀释)
4. 读 `frontend/lib/types.ts`(后端 Pydantic 照填)
5. 从 **T1.1 backend/ 项目初始化** 开始干

---

**文档版本:** v1a-tasks v1.1(2026-05-25 合并 phase3b/3c 两个分文件 → 单一 task 文件)
**最后更新:** 2026-05-25
**下次修订触发:** 每个 T 任务完成后打勾,Phase 完成后总结 lessons;下一步 Phase 5(200 张验收)
