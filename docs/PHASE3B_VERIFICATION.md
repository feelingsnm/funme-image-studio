# Phase 3b 验证记录 · 阶段 0 最小闭环真跑

**日期:** 2026-05-24
**任务:** T3b.0.3(最小验证版,N=1 单链 · 非完整 batch 对比)
**结论:** **管道通、评判可靠;但 logo 像素级是 gpt-image-1 重绘天花板,简单 prompt 闭环救不动。** 见 §3。

---

## 1. 验证配置

| 项 | 值 |
|---|---|
| 产品图 | `output/uploads/14e2b5e5...png`(funme 手持电动风扇,白底,带 logo + LCD "100/WIND SPEED/POWER") |
| prompt | smoke 默认:户外、年轻人手持风扇享受凉风的商业图(明确要求保留 logo/文字/几何) |
| image_model | gpt-image-1 · quality=medium · input_fidelity=high · size=1024x1024 |
| vision(评判) | gpt-4o |
| 脚本 | `scripts/smoke_iterative.py --max-rounds 1`,跑了 `--strategy prev` 与 `--strategy reference` 各一次 |

每次 = 2 个 attempt(round0 + 1 修正轮)。**critique 的 vision 真实契约首次真跑,无 502 类问题(对照当初 image_edit 传 tuple 的坑)。**

---

## 2. 两次真跑数据

| 策略 | 轮 | logo | geometry | prompt_adherence | duplicates | passed |
|---|---|---|---|---|---|---|
| prev | r0(以产品图为底) | **0.00** | 0.90 | 1.00 | 1.00 | ❌ |
| prev | r1(以上一版为底) | **0.00** | 0.80 ↓ | 1.00 | 1.00 | ❌ |
| reference | r0(以产品图为底) | **0.00** | 0.80 | 1.00 | 1.00 | ❌ |
| reference | r1(回原产品图为底) | **0.00** | 0.90 ↑ | 1.00 | 1.00 | ❌ |

- 成本:每次 ≈ $0.20(2 attempt)· 墙钟 ≈ 110s
- 评判 issues 四轮一致:`logo text does not match / printed text incorrect` —— 评判**没误判**(logo 确实崩)。

### 定性观察(看图)

- round0(两次):人物、手持动作、户外背景、光线、构图都**很好**,无双风扇 —— 一张除 logo 外可发布的商业图。
- logo 区:`funme` 被重绘成糊字 / 别的字母(reference 轮甚至变成 "CAIPA"),LCD 数字乱跳(100→88)。
- 问题**精确集中在 logo / LCD 这种像素级文字**,不在主体几何或场景。

---

## 3. 结论

1. **闭环管道可用** —— generate → critique → 拼 fix → regenerate → re-judge 全串通;`critique_image` 4 维结构化打分 + 兜底正常。✅
2. **评判可靠** —— gpt-4o 准确识别 logo/文字崩,4/4 给 logo=0.00,无误判(消除了"评判说对其实崩"的风险)。✅
3. **logo 修不动 = 模型天花板,非策略问题** —— prev / reference 两种 edit 底图、共 4 张,logo 全 0.00。把 `fix_instruction` 拼进 prompt 再 edit,gpt-image-1 仍**重绘** logo → 必崩。这印证 `PHASE3_VERIFICATION.md §3` 的根因。
4. **reference 比 prev 稳** —— reference 每轮回原图为底,geometry 0.80→0.90;prev 累积漂移,geometry 0.90→0.80。未来若用闭环,reference 底图更优。
5. **闭环的价值在"非文字"** —— prompt_adherence / duplicates 全程 1.00,geometry 0.8-0.9。换人/换动作/场景/防双产品都没问题,闭环能稳住这些,但**不是 logo 的解**。

---

## 4. GO / NO-GO

**就「logo 像素级」而言:纯 gpt-image-1 闭环 = NO-GO。** 简单的「评判→prompt 拼 fix→重 edit」补不上重绘式模型对精细文字的天花板。

**但闭环对非文字质量(几何 / 构图 / 防双产品)有效**,且评判零件可靠、可复用。

→ 要 logo 100% 像素级,两条路(待用户拍板):
- **阶段 2 · 2B 合成**:AI 生成人景(闭环保住一切非文字)+ 把**真实产品 PNG 合成回 logo 区**。100% 像素级。前置:产品图需去背 RGBA(当前 `14e2...` 是白底,需先去背)。
- **换一致性模型**:Flux Kontext / Gemini 2.5 Flash Image(litellm 已支持),一致性强很多但仍非像素级;需额外 key。

**样本说明:** 本次为 N=1 单链最小验证(非任务书 §T3b.0.3 的 N=1/2/3 × 3-5 张完整 batch)。但 4/4 一致 + logo=0.00 极端清晰,方向性结论可信;如需统计强度可后补完整 batch。

---

## 5. 端到端「正面约束生成 → 合成」验证(2026-05-24 追加)

用户提供去背透明产品图(纯黑橙 funme 风扇,RGBA 透明 73%)。跑 `scripts/smoke_composite_e2e.py`:正面强约束 prompt(产品正面 / 居中 / 竖直 / 完整)+ 以透明产品图为 edit 底 → 生成 → 检测 bbox → 合成 → 评判。

| 阶段 | logo | geometry | prompt_adherence | duplicates |
|---|---|---|---|---|
| 正面约束生成(合成前) | **0.80** | 0.90 | 1.00 | 1.00 |
| 2D 合成后 | 0.80 | 0.90 | 1.00 | 1.00 |

**两个关键发现:**
1. **正面约束生成本身是突破口** —— 生成图 logo 直接到 **0.80**(对比 §2 侧握图的 0.00)、几何 0.90、无双影。「强约束正面 + 透明产品图做 edit 底」让 gpt-image-1 把 logo / LCD 画得准多了。这很可能就是 v1a 产品保真的**实用解**。
2. **粗糙 2D 合成帮倒忙** —— bbox + contain 居中贴合精度不够,贴上去与生成产品错位(扇头错位、握把/LCD 重影,视觉比生成图更乱),logo 分没提升(0.8→0.8)。在 logo 已 0.8 时,粗糙合成得不偿失;要合成真正有用需**像素级对齐**(精确 bbox + 缩放 + 可能透视校正),远超 MVP 投入产出比。

**结论修正(覆盖 §4):** v1a 产品保真的实用路线是**「正面约束生成」**(把这套强约束固化进 compiler / 生成 prompt),而非 2B 粗糙合成。要把 logo 从 0.8 冲到接近 1.0,应靠**「多生成 + image_critic 选最佳」**(闭环的真正价值),而不是贴图。2B 精确合成性价比低,**搁置**。
