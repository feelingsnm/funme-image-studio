# Funme Image Studio v2 · Phase 3c 任务清单 · 正面约束生成工程化

**版本:** phase3c-tasks v1.0
**生成日期:** 2026-05-24(作为**明天开工**的工作计划)
**前置:** Phase 3b 验证完成 → `docs/PHASE3B_VERIFICATION.md`(尤其 §5)

---

## 0. 为什么开 Phase 3c(今天真跑验证得出的结论)

Phase 3b 烧了真钱跑出三条结论(数据见 `PHASE3B_VERIFICATION.md`):

1. **单次 / 简单 prompt 闭环修不动 logo** —— 侧握图 logo 0.00,prev/reference 两策略 4/4 一致。
2. **正面约束生成是突破口** —— 强约束「产品正面 / 居中 / 竖直 / 完整」+ **用透明产品图做 edit 底** → 生成图 logo 直接 **0.0 → 0.80**、几何 0.9、无双影、单步 ~$0.11。
3. **粗糙 2D 合成帮倒忙** —— logo 已 0.8 时贴图错位反而更乱(0.8→0.8),精确合成要像素级对齐、性价比低 → **搁置**。

→ **Phase 3c = 把「正面约束生成」固化进程序,并用 generate-N + critic 选最佳把 logo 从 0.8 推向接近 1.0。**

---

## ⚡ 0.5 头号线索(2026-05-24 晚发现)· 可能一步解决:换模型

读 OpenAI 官方 `images-vision` 文档发现:现在有更新的图像模型梯队,litellm 1.85.1 **已全部支持**:

- `gpt-image-2`(`gpt-image-2-2026-04-21`,最新)/ `gpt-image-1.5`(`2025-12-16`)/ `gpt-image-1`(**我们在用的旧的**)/ `gpt-image-1-mini`
- 还有别名 **`chatgpt-image-latest`** —— 极可能就是 ChatGPT web 端用的模型。
- 关键:**gpt-image-2 自动以 high fidelity 处理每一张输入图**(API 不让调,默认全高保真)→ 产品 / logo / 文字一致性应远强于 gpt-image-1。

**推断:图一(我们 · gpt-image-1)vs 图二(ChatGPT web)产品保真差一个量级,最可能的根因就是「模型版本差」** —— web 用新模型,我们 `.env` 还配着 2025 年的 gpt-image-1。我们怎么调 prompt 都追不上,是因为撞的是旧模型上限。**用户确认图二是 ChatGPT web 端出的 = 同厂模型,更印证只是版本差。**

**这条线索比下面的「正面约束 / prompt-rewrite / 选最佳」优先级都高 —— 可能一步解决,明天先验证它。**

今晚已备好(未跑):
- `backend/scripts/smoke_model_compare.py` · 同 prompt + 同产品图,只换 model 单变量对比(已处理 gpt-image-2 不接受 `input_fidelity` 的差异:`_accepts_input_fidelity`)
- `backend/output/festival_prompt.txt` · 用户实测崩的那套「音乐节夜景」氛围 prompt
- 对比产品图:`backend/output/uploads/4a28006d037d46ca99b804f6a2b26dd4.png`(图一同款)
- 价格:gpt-image-2 / 1.5 与 gpt-image-1 同量级(单图约 $0.2–0.4,不爆炸)

---

## 1. 关键资产(今天已就绪,明天直接用)

| 资产 | 用途 |
|---|---|
| `backend/app/image_critic.py` · `critique_image` | 4 维打分评判器 —— 选最佳的核心 |
| `backend/scripts/smoke_composite_e2e.py` · `FRONT_PROMPT` | 实测 logo 0.8 的那段正面约束 prompt(明天往 compiler 搬的参考) |
| `backend/output/product_ref.png` | 已去背透明 RGBA 产品图(黑橙 funme 风扇) |
| `backend/app/compositor.py` | 2B 合成(搁置,保留备用,别删) |
| `docs/PHASE3B_VERIFICATION.md` | 全部真跑数据 + 结论 |

---

## 2. 任务清单

### T3c.0 · 【最高优先 · 明天第一锤】模型升级验证
- 跑:`scripts/smoke_model_compare.py output/uploads/4a28006d037d46ca99b804f6a2b26dd4.png --prompt-file output/festival_prompt.txt --models gpt-image-1,gpt-image-2`(可加 `gpt-image-1.5`)
- 看 gpt-image-2 的产品保真(logo / geometry / colors)是否大幅超过 gpt-image-1、逼近图二。
- **若是 → 切模型(改动很小):**
  - `Settings.image_model` 默认改 `gpt-image-2`(或 `gpt-image-1.5` 看性价比)
  - `image_gen.py` 处理 `input_fidelity`:gpt-image-2 / 1.5 **不接受**该参数,只 gpt-image-1 / mini 传(逻辑见脚本 `_accepts_input_fidelity`)
  - 成本重新标定 + 回写 PRD/CLAUDE 约束(走 decisions 流程)
  - 真跑确认端到端 `POST /api/generate` 用新模型出图
- **若 gpt-image-2 也不行 → 再回落到下面 T3c.1~T3c.4 的 prompt / 选最佳路线。**

### T3c.1 · 把正面约束固化进 compiler(**走严格工作流**)
- 当 `referenceType=product` 时,compiler 输出加入「产品正面 / 居中 / 竖直 / 完整朝镜头」导演约束。
- **必须走 compiler 工作流**(memory `project_compiler_change_workflow`):
  前端 `compiler.ts` 先改 → dump 脚本重生成 fixture → Python `semantic_compiler.py` 逐字镜像 → pytest 守门。**Python 端禁止凭空改措辞。**
- token 预算 ≤300/张:正面约束要精炼,别撑爆,挤掉低价值短语。
- 验收:compiler 输出含正面约束;前后端逐字 diff 通过;36+ compiler 测试绿。

### T3c.2 · 确认生成链路以产品图做 edit 底(基本现状)
- 确认 generate router 对 product 类参考图走 `image_edit` + `input_fidelity=high`(已是现状)。
- 验收:端到端 `POST /api/generate` 出的图,产品正面、logo ≈ 0.8。

### T3c.3 · generate-N + critic 选最佳(把 logo 推向 1.0)
- 一批 N 张(如 4)正面生成 → 各 `critique_image` → 返回 logo / min_score 最高那张。
- 复用 image_critic;并行编排(`asyncio.gather`)。
- 配置化:`Settings.pick_best_of`(默认 4)。
- ⚠️ 成本:N 张生成 + N 次评判,破 v1a 原「$0.30 / 30s」→ 需回写 PRD/CLAUDE,走 decisions 流程。
- 验收:选最佳后 logo 稳定 ≥ 0.8,目标多数 ≥ 0.9;记录成本 / 墙钟。

### T3c.4 · 真跑对比 + GO/NO-GO
- 同产品图跑「正面约束 + 选最佳」出多张,人工评分(logo 正确率 / 可发布率),对标 GPT web(用户图一)。
- GO/NO-GO:logo 可发布率是否达 v1a 验收(≥ 7/8 张)。

---

## 3. 开工前重读(开工仪式)

- `CLAUDE.md` / `decisions.md` / `PRD.md` 约束
- memory:`project_compiler_change_workflow`(改 compiler 强制工作流)、`feedback_verify_external_api_before_done`(声称完成前真跑)、`feedback_phase_kickoff_ritual`
- `docs/PHASE3B_VERIFICATION.md` §5(今天结论)

---

**明天第一锤:** T3c.1 —— 从前端 `compiler.ts` 起,把 `FRONT_PROMPT` 里验证过的正面约束精炼进 product 段落,走 fixture → Python 镜像 → pytest。
