# Phase 3c · 模型升级 gpt-image-1 → gpt-image-2(产品/logo 保真天花板大跨越)

**日期:** 2026-05-25
**任务:** T3c.0(已并入 `tasks.md` § Phase 3b/3c 归档)· 模型单变量对比 + 端到端验证 + 切换
**结论:** **换模型一步解掉整个 Phase 3 死磕的产品 logo 保真 blocker,且更便宜;代价是单图慢 ~1.5–2x。**

---

## 1. 背景 · 为什么怀疑是模型版本差

整个 Phase 3 死磕「gpt-image-1 edit 重绘 logo 崩」:侧握图 logo 评分 0.00,正面强约束最多到 0.80,简单/闭环 prompt 都救不动(见 `PHASE3B_VERIFICATION.md`)。

2026-05-24 晚读 OpenAI `images-vision` 文档发现:litellm 1.85.1 已支持更新梯队 `gpt-image-2`(2026-04-21)/ `gpt-image-1.5` / 别名 `chatgpt-image-latest`,**新模型自动以 high fidelity 处理每张输入图**。推断:ChatGPT web(用户对比的「图二」产品保真强一个量级)用的是新模型,我们 `.env` 还配着旧 `gpt-image-1` —— prompt 怎么调都追不上,是撞旧模型上限。

## 2. 单变量对比(`scripts/smoke_model_compare.py`)

同一套 prompt(`output/festival_prompt.txt` 音乐节夜景)+ 同一张产品图 + size 1024x1536 + quality medium,只换 model:

| 模型 | logo | geometry | prompt_adherence | duplicates | 单图成本(litellm 估) | 墙钟 |
|---|---|---|---|---|---|---|
| gpt-image-1(旧) | **0.00** | 0.80 | 0.90 | 1.00 | $0.1317 | 44s |
| **gpt-image-2**(新) | **1.00** | **1.00** | **1.00** | 1.00 | **$0.0268** | 61s |

**肉眼复核坐实**(非 critic 误判):gpt-image-2 把 `funme` logo / LCD 画准、几何完美、无双影;gpt-image-1 把 logo 重绘成乱码("GOOY Plaqd" 之类)。critic(gpt-4o)四维打分与肉眼一致。

## 3. 端到端验证(`scripts/smoke_generate_endpoint.py`)

切换后真打 `POST /api/generate`(TestClient 进程内走完整 router + 真 litellm,n=1,参考图 = funme 风扇,fixture = product_hero):

- HTTP 200 · `mode=edit model=gpt-image-2` · **未传 input_fidelity**(门控生效,无报错)
- token ≈ 298(≤300 达标)· 成本 $0.0271 · 墙钟 80.7s · 4:5 Pillow 裁切已应用
- 成品图可发布:人物/握姿/扇头+LCD/暖金光/文案全对,logo 区干净无糊

## 4. 改了什么

| 文件 | 改动 |
|---|---|
| `backend/.env` | `IMAGE_MODEL=gpt-image-1` → `gpt-image-2` |
| `backend/app/config.py` | `image_model` 默认 → `gpt-image-2`;`input_fidelity` 描述改为模型相关 |
| `backend/app/image_gen.py` | 新增 `_accepts_input_fidelity(model)`;`generate_one` 仅对接受的模型(gpt-image-1/mini)传 `input_fidelity`,gpt-image-2/1.5 自动 high fidelity 不传 |
| `backend/tests/test_image_gen.py` | 原测试钉死 gpt-image-1 验证传参;新增 gpt-image-2 不传 input_fidelity 的测试 |

143 后端单测全绿。

## 5. Trade-off / 待核

1. **⚠️ 速度退化(核心约束冲突)** —— gpt-image-2 单图 61–80s vs gpt-image-1 44s(~1.5–2x)。v1a 硬约束「4 张并行 ≤ 30s」**几乎肯定破**(单图就超 30s)。需用户拍板:放宽该约束 / 调 quality / 接受为已知退化。
2. **⚠️ 成本数字待真实账单核对** —— $0.027 是 litellm 对全新模型的**估算价**,brand-new 模型 pricing 表可能不准。质量结论不受影响,但写进 PRD 预算前要核真实账单。
3. **gpt-image-1.5 未测** —— 可能也够好且更快/更便宜,值得后补对比再定档(本次按"决定性胜出 + 直接切"跳过)。
4. **样本 N 小** —— 对比 N=1、端到端 N=1。结果极清晰(logo 0→1 + 肉眼坐实),方向可信;Phase 5 验收需补完整 batch 统计强度。

## 6. 后续

- T3c.1~T3c.4(正面约束进 compiler / generate-N 选最佳)**优先级下调** —— 换模型已基本解掉 logo,prompt 工程不再是主战场。
- Phase 5(v1a 验收 200 张评分)的主体保真阻塞**解除**,可重启。

## 7. 并发可靠性修复(2026-05-25 追加 · 因切 gpt-image-2 变慢引发)

切 gpt-image-2 后用户报「生不了图」。审计日志定位到两类失败,都源于新模型慢 + 全并发:

1. **超时** —— 单图调用超时硬编码 90s,但 gpt-image-2 单图 60-90s,n 并行更慢 → 撞穿 → 整批失败。
2. **连接掉线 + 整批回滚** —— n=8 全并发时 OpenAI 掐其中一条连接(`Server disconnected`),而 `gather(return_exceptions=False)` 让一个失败炸掉整批。

**修复(全部配置化,见 `config.py`):**
- `image_timeout_seconds=180`:超时从 90s 放宽到 180s。
- `image_max_concurrency=4`:`generate_batch` 用信号量把同时在飞的请求压到 4,n 超出分波跑 —— 既降连接掉线,又让每张更快。
- `image_max_retries=2`:`generate_one` 对瞬时错误(掉线/超时/5xx)退避重试,永久错误(审核/4xx)不重试。
- router 把审核拦截 / 超时 包成清晰用户提示(400 / 504),而非笼统 502。

**实测墙钟(产品图 edit · 1024x1536 · medium · 限并发 4):**

| n | 波数 | 总墙钟 | 总成本 |
|---|---|---|---|
| 1 | 1 | ~57s | $0.027 |
| 4 | 1 | ~136s | $0.108 |
| 8 | 2 | **244.6s** | $0.217 |

→ 前端 `lib/estimate.ts` 据此校准「token / 花费 / 时间」预估,显示在生成按钮下。
→ n=8 ~4 分钟,远超 PRD「4 张 ≤120s」原线;速度让位于可靠出 8 张,符合 §5 的「保真/可靠 > 速度」取舍。
