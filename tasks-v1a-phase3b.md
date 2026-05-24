# Funme Image Studio v2 · Phase 3b 任务清单 · Agentic 迭代生成闭环

**版本:** phase3b-tasks v1.0
**生成日期:** 2026-05-24
**适用范围:** **v1a · Phase 3b** —— 用「LLM 评判 + 多轮 image 修正」闭环逼近 GPT web 端出图质量
**前置:** Phase 1-4 已完成(代码),Phase 3 单次 image_edit 出图「主体不变形」未达标(见 `docs/PHASE3_VERIFICATION.md`)

---

## 0. 为什么开 Phase 3b

**核心认知:** GPT web 端(ChatGPT)出图强,不是因为模型不同(API 用的就是同一个 `gpt-image-1`),
而是它在模型外包了一层 **agentic 编排闭环**:

```
prompt → 生成草图 → GPT-4o 看图判断是否符合 → 输出修正指令 → image 再调整 → 再判断 → ...收敛
```

我们当前裸调一次 `images/edit`,只做了它的「第一步」,所以:
- 产品 logo / LCD 重绘必崩(自回归画文字 token 时会「创造性」重画,fidelity 只是软约束)
- prompt 矛盾信号(双产品位置 / 季节冲突)无人纠错 → 出双风扇等

**Phase 3b = 复刻这个闭环。** 零件齐全:`image_edit`(出图/修图) + `gpt-4o`(评判)。

**残酷的边界(诚实):**
- 我们和 web 用同一个 `gpt-image-1`,能逼近编排层,但 web 内部的多图 grounding / prompt 改写未必全通过 API 暴露 → **能显著提升,不保证 1:1 追平**。
- logo **像素级 100%** 仍需 2B 合成兜底(阶段 2,可选)。

---

## 1. 成本 / 约束影响(必须先认账)

单价基准:出图 medium+input_fidelity=high ≈ **$0.13/张**(实测);gpt-4o 评判(看 2 图+prompt)≈ **$0.012/次**。

| 轮数 N | 单图成本 | 单图时间(串行) | vs v1a「单图 ≤$0.30」 | vs v1a「4 张 ≤30s」 |
|---|---|---|---|---|
| 1(现状) | $0.14 | ~25s | ✅ | ✅ |
| 2 | $0.28 | ~55s | ≈卡线 | ❌ |
| 3 | $0.43 | ~80s | ❌ | ❌ |
| 5 | $0.71 | ~135s | ❌ | ❌ |

> **结论:agentic 闭环天然突破 v1a 原定的「$0.30 / 30s」两条硬约束**(那是按单次生成定的)。
> Phase 3b 验证通过后,需把 v1a 约束放宽为:**单图 ≤ ~$0.45 · 单图 ≤ ~90s(4 张并行墙钟 ≤ ~90s)**。
> 此放宽必须回写 `PRD.md §11.1.a` + `CLAUDE.md`,走 decisions 决策流程(不可偷改)。

---

## 2. 总策略:先验证,数据说话,再投入

```
阶段 0 最小闭环验证(半天) ──→ [GO/NO-GO 关口:质量提升是否值回成本?]
                                      │ GO
                                      ▼
阶段 1 闭环工程化(1-2 天) ──→ 接入 generate router + 批量 + 配置化
                                      │ logo 仍不达 100% 且业务要求像素级
                                      ▼
阶段 2 2B 合成兜底(可选,1-2 天) ──→ 真实产品 PNG 合成
```

**当前只承诺做到阶段 0。** 阶段 1/2 由阶段 0 的真实数据决定是否继续。

---

## 阶段 0 · 最小闭环验证(P0 · 半天)

> 目标:用最小代价跑通「生成→评判→修正→选最佳」,真出 3-5 张,量化「闭环比单次提升多少」,给 GO/NO-GO 决策。
> **不接前端、不动 router、不做批量** —— 纯后端脚本验证。

### T3b.0.1 · 图像评判函数 `image_critic.py`(90 分钟)

- 输入:生成图 bytes + 原产品图 bytes + 当前 final_prompt + selection 关键约束(referenceType / preservedSubject / forbiddenChanges)
- 输出:`backend/app/image_critic.py`
  - `critique_image(generated, reference, prompt, *, model=None) -> Critique`
  - `Critique` dataclass:`passed: bool` / `issues: list[str]` / `fix_instruction: str` / `scores: dict`(logo / geometry / prompt_adherence / duplicates 0-1)
  - 用 `litellm.completion`(vision_model)同时喂[生成图 + 产品图],结构化 JSON 输出(复用 `reference_analyzer` 的 vision 调用范式)
  - 评判维度(prompt 模板硬性列出):
    1. logo / 文字是否与产品图一致、无镜像无乱码
    2. 产品几何是否完整、无变形
    3. 是否出现**重复产品**(双风扇)等明显错误
    4. 人物 / 动作 / 场景是否符合 prompt
  - `passed` 判据:无 1/3 类致命问题 且 scores 各项 ≥ 阈值
- 验收:`tests/test_image_critic.py` mock litellm,验证 JSON→Critique 映射 + passed 判据 + 解析失败兜底(不抛)

### T3b.0.2 · 最小闭环编排脚本 `scripts/smoke_iterative.py`(90 分钟)

- 输入:T3b.0.1 + 现有 `image_gen.generate_one`
- 输出:`backend/scripts/smoke_iterative.py`
  - 串行闭环(单图,N 可调,默认 2):
    1. round 0:`generate_one(prompt, reference_images, quality, input_fidelity=high)`
    2. `critique_image(...)` → 通过则停
    3. 不通过:把 `fix_instruction` 拼到 prompt 末尾,`generate_one` 再出(以**上一版图**或**原产品图**为 edit 底,两种都试)
    4. 循环到 `passed` 或 `max_rounds`
    5. **保留历史评分最高的一版**(不是最后一版 —— image_edit 不保证单调收敛)
  - 落盘每轮图到 `output/iter/<run>_r<k>.png` + 打印每轮 Critique
- 验收:脚本能跑,产出每轮图 + 评判日志(此任务不烧 API 验证,跑在 T3b.0.3)

### T3b.0.3 · 真跑验证 + 对比报告(60 分钟 + 真 API)

- 输入:T3b.0.1 + T3b.0.2 + 真产品图
- 输出:`docs/PHASE3B_VERIFICATION.md`
  - 用同一产品图 + 同一干净 prompt,跑:① 单次(N=1) ② 闭环(N=2) ③ 闭环(N=3)
  - 各出 3-5 张,人工评分:logo 正确率 / 双产品消除率 / 可发布率
  - 记录实际成本 + 墙钟
- **GO/NO-GO 关口:**
  - GO 判据(建议):闭环 logo 正确率比单次提升 ≥ 30 个百分点,且单图成本/时间在可接受范围
  - 数据呈给用户,**由用户拍板**是否进阶段 1

---

## 阶段 1 · 闭环工程化(GO 后 · 1-2 天)

### T3b.1.1 · `iterative_generator.py` 编排模块(90 分钟)

- 把 T3b.0.2 脚本逻辑固化为 `backend/app/iterative_generator.py`
- `generate_iterative(prompt, reference_images, *, max_rounds, quality, input_fidelity) -> IterativeResult`
- `IterativeResult`:最佳图 bytes + 每轮 Critique + 总成本 + 总耗时 + 轮数
- 配置化:`Settings.max_critique_rounds`(默认 2)/ `Settings.critique_pass_threshold`
- 验收:`tests/test_iterative_generator.py` mock generate_one + critique,验证收敛 / 保留最佳 / max_rounds 截断

### T3b.1.2 · generate router 切迭代生成(60 分钟)

- `routers/generate.py`:`generate_batch` → 每张走 `generate_iterative`
- audit log 记录每张的轮数 / 每轮评判 / 最终是否 passed
- 4 张候选 = 4 条闭环链**并行编排**(`asyncio.gather`,墙钟 ≈ 单链)
- 验收:端到端 `POST /api/generate` 200,DB 落最佳图 + audit 有迭代记录

### T3b.1.3 · 约束放宽回写文档(30 分钟)

- `PRD.md §11.1.a` + `CLAUDE.md`:单图成本 ≤ $0.45 / 4 张墙钟 ≤ 90s(走 decisions 决策流程,写明偏离原因)
- 验收:文档一致,无残留旧约束

### T3b.1.4 · 前端迭代态展示(可选 · 45 分钟)

- 生成中显示「精修中 · 第 k 轮」(`status` 扩展或轮询)
- 验收:用户能看到闭环在工作,不是黑盒长等待

---

## 阶段 2 · 2B 合成兜底(可选 · logo 死磕 100% · 1-2 天)

> 仅当阶段 1 后 logo 仍达不到业务要求的像素级,且确实需要时才做。

### T3b.2.1 · 产品区域合成(90 分钟)

- 评判判定 logo / 产品崩 → 用**真实产品 PNG(已去背 RGBA)** 合成回生成图的产品区域
- 需:从生成图检测产品位置 / 大小 / 角度(gpt-4o vision 给 bbox)→ Pillow 缩放旋转 + alpha 合成
- 验收:合成后产品区域 = 真实像素,logo 100% 正确

### T3b.2.2 · 合成质量打磨(60 分钟)

- 边缘羽化 / 光照匹配(产品 PNG 调色贴合场景色温)
- 验收:合成痕迹不明显,可发布

---

## 验收标准(Phase 3b 整体)

- [ ] 阶段 0:闭环 vs 单次对比数据完整,GO/NO-GO 有结论
- [ ] (GO 后)闭环接入 generate,端到端真出图
- [ ] logo 正确率较单次显著提升(目标 ≥ 7/8 张可发布)
- [ ] 双产品 / 矛盾信号类错误基本消除
- [ ] 成本 / 速度在放宽后的约束内
- [ ] 约束放宽回写 PRD / CLAUDE

---

## 风险与对策

| 风险 | 对策 |
|---|---|
| gpt-4o 评判自身误判(说 logo 对其实崩) | 评判 prompt 硬性列维度 + 结构化打分;阶段 0 用人工复核校准评判可靠性 |
| image_edit 多轮不单调收敛(修了 logo 崩了手) | **保留历史评分最高版**,非最后一版 |
| 成本 / 时间翻 N 倍 | max_rounds 配置化(默认 2);评判 passed 即提前停 |
| logo 像素级仍达不到 | 阶段 2 合成兜底(产品图已去背,可行) |
| 与 web 仍有「最后一公里」差距 | 接受现实:目标是逼近 + 可发布,非 1:1 复刻 web |

---

## 依赖图

```
[阶段 0 验证]
T3b.0.1 critic ──┐
                 ├─ T3b.0.2 闭环脚本 ── T3b.0.3 真跑+对比 ──→ [GO/NO-GO]
T3b.0.1 ─────────┘                                              │ GO
                                                                ▼
[阶段 1 工程化]
T3b.1.1 iterative_generator ── T3b.1.2 router 接入
                                      ├─ T3b.1.3 约束回写
                                      └─ T3b.1.4 前端迭代态(可选)
                                              ↓ (logo 仍不够)
[阶段 2 合成兜底 · 可选]
T3b.2.1 产品合成 ── T3b.2.2 打磨
```

---

**文档版本:** phase3b-tasks v1.0
**最后更新:** 2026-05-24
**下次修订触发:** 阶段 0 验证出数据后,补 GO/NO-GO 结论 + 是否进阶段 1
