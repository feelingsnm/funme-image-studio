# Phase 3 验证记录 · 参考图分析 + bytes 真传

**日期:** 2026-05-24
**结论:** 代码全部完成,链路跑通;但**核心验收「主体不变形 ≥ 7/8」未达标** —— 见 §3。

---

## 1. 已完成(代码 + 真 API 验证)

| 任务 | 实现 | 验证 |
|---|---|---|
| T3.1 GPT-4V 5 类识别 | `reference_analyzer.py` + `reference.py` 替换 mock | 15 mock 单测;真 API image 链路跑通 |
| T3.2 参考图 bytes 真传 | `image_gen` 走 `litellm.image_edit`,主图+额外图 tuple→BytesIO | 端到端 `POST /api/generate` 返回 200,真出 edit 图 |
| T3.3 Compiler 5 类段落切换 | 前后端 compiler 同步,逐字 diff 9 fixtures | `pytest` 60 passed |
| input_fidelity=high | `Settings.image_input_fidelity`(默认 high) | 真跑对比:black/orange 风扇形态明显改善 |

### 修复的 bug
- **BytesIO bug(502)**:`image_edit` 要 file-like,原传 tuple → 每次生成都 502。改为 fresh BytesIO。
- **input_fidelity 缺失**:gpt-image-1 edit 默认低保真,logo 镜像乱码。设 high。
- **性别代词**:moment/gesture preset 硬编码 "her",中性化。
- **forbidden 冠词**:`NOT a {x}` 对复数/不可数病句,去冠词。

---

## 2. 验收清单(对齐 tasks.md T3.4)

- [ ] 8 张产品图 ≥ 7 张不变形 → **未达标(见 §3)**
- [~] 5 类 referenceType 识别准确率 ≥ 80% → 待用户批量跑 `scripts/smoke_test_reference.py`
- [x] confidence < 0.6 时 UI 提示 → reference 卡片已实现低置信告警

---

## 3. 未达标项:产品像素级保真(关键)

**现象:** 即使 bytes 真传 + `input_fidelity=high`,gpt-image-1 edit 出图里 "funme" logo 仍镜像/乱码、LCD 数字糊、扇叶走样。

**根因(模型本质,非 bug):** gpt-image-1 的 edit 是「看着参考图**重新画一张**」,它在**重绘**产品而非**粘贴**产品。logo 文字 / LCD 这类精细图案,模型重绘时必崩。`input_fidelity=high` 只能减轻不能根治。**任何纯生成/纯 edit 模型都无法保证产品像素级不变。**

**连带问题:** 当前「产品图驱动整图 edit」让模型陷入两难——既要像产品参考图、又要自由生成人物/动作,导致 ① logo 崩 ② 换人/换动作放不开。二者同根。

### 方案二(待用户决策)

| 方案 | 产品保真 | 换人/动作 | 工程量 | 依赖 |
|---|---|---|---|---|
| 2A 换一致性模型(Flux Kontext / Gemini 2.5 Flash Image) | 强很多,仍非像素级 | 好 | 小 | 需 BFL / Google key |
| 2B 分层合成(AI 生成人景 + 真实产品 PNG 合成) | **100% 像素级** | 最自由 | 大 | 仅 OpenAI |
| 2C mask inpainting(锁产品区只换背景) | 基本不变 | 不能换姿势 | 中 | OpenAI |

- 产品参考图**已是去背透明 PNG**(RGBA),2B 合成无需抠图。
- litellm 已支持 `black_forest_labs/flux-kontext-pro`、`gemini/gemini-2.5-flash-image`。

→ **方案二已定:换 gpt-image-2(2A),一步解掉 logo。见 `docs/PHASE3C_MODEL_UPGRADE.md` + `tasks.md` § Phase 3b/3c 归档。**
