# Funme Image Studio v2 · 项目入口

> **每个新 Claude 会话先读这一份,30 秒对齐共识,再读 PRD / decisions / DESIGN_SYSTEM 三份契约文档。**

---

## 项目一句话(电梯陈述 · 对外/对新会话标准版)

> **Funme Image Studio v2 是一个参考图驱动的导演式 AI 图像工作台:**
> 先用 v1a 跑通"任意参考图 + 9 模块 → 高质量商业生成图",
> 再用 v1b/v1c 扩展到基于结果图或原图的 image-to-image 编辑闭环,
> 最终演进成团队多品牌和 SaaS 化的低成本视觉生产工具。

### 三个容易被一句话压扁、但必须澄清的关键点

1. **"参考图"不限于产品图** — GPT-4V 自动识别 5 类(product / scene / portrait / vintage_photo / other),所以这不是"产品图工具",定位更宽
2. **9 模块 = 同一套契约驱动 generate 和 edit** — 不是两套系统,这是 edit 阶段(v1b/v1c)能快速落地的工程前提
3. **v1a 的硬约束是三条同时达成,缺一条就退化成"又一个套壳"**:
   - token ≤ 300/张(老项目 1200-1800,降 4 倍)
   - 单图成本 ≤ $0.30
   - 主体不变形 ≥ 7/8 张(老项目 0/8)

---

## 当前阶段:**v1a · 优质生成**

只做这一件事 → **任意参考图 + 9 模块 → generate 模式出新图**

**v1a 期间禁止做:**
- ❌ edit 模式(image-to-image)— 留 v1b/v1c
- ❌ 局部 inpaint / 抠图
- ❌ 视频 / 多主体同框
- ❌ 用户系统 / 多品牌 / 配额(留 v2+)
- ❌ 在 generate 没拍稳前并行做 v1b

**v1a 完成标准** → 见 `PRD.md §11.1.a`,核心 3 条:
1. "手持电动风扇" 出 8 张图,不变形 ≥ 7 张
2. 单图 token ≤ 300
3. 4 张并行 ≤ 120 秒(Phase 3c 换 gpt-image-2 后从 30s 放宽,换 logo 保真)

---

## 必读文档(按优先级)

| 优先级 | 文件 | 用途 | 行数 |
|---|---|---|---|
| P0 | `decisions.md` | 项目共识 / 命名锁定 / 反模式 | ~280 |
| P0 | `PRD.md` | 产品需求 / 路线图 / 验收 | ~500 |
| P1 | `frontend/DESIGN_SYSTEM.md` | 视觉规范 / 选项框 / 玻璃 | ~600 |
| P1 | `frontend/lib/types.ts` | **字段契约**(后端必照填) | ~370 |
| P2 | `tasks.md` | 当前可执行任务清单 | (本次新建) |
| P2 | `frontend/README.md` | 前端跑起来 | ~70 |

---

## 9 模块命名锁定(永不可改)

| # | 中文名 | 字段名 |
|---|---|---|
| - | 参考图 + 参考锁定 | `referenceLock` (类型 `ReferenceLock`) |
| 01 | 拍摄意图 | `intent` |
| 02 | 产品方向 | `productDirection`(语义已扩展,见 `decisions.md §D2c`) |
| 03 | 捕捉瞬间 | `moment` |
| 04 | 主体呈现 | `subject` |
| 05 | 环境氛围 | `scene` |
| 06 | 电影语言 | `cinematic` |
| 07 | 字体排版 | `copy` |
| 08 | 输出比例 | `aspect` |
| 09 | 高级控制 | `advanced` |

**禁用的老命名:** `Style` / `Pose` / 单独的 `Person` / 单独的 `Outfit` / `ProductLock` / `analyzeProduct`

---

## 三条绝不可破的工程约束

1. **前端契约是真理来源** — 后端必须按 `frontend/lib/types.ts` 填 Pydantic / ORM,反向加字段 = 禁止(详 `decisions.md §D1`)
2. **参考图必须真传 bytes** — 上传图绝不能只存 URL(老项目最大缺口,详 `decisions.md §D2`)
3. **设计规范不可偏离** — 任何视觉决策与 `DESIGN_SYSTEM.md` 冲突 → 改文档不要改代码偏离(详 `decisions.md §D9`)

---

## 字段稀释清理(进 prompt 白名单)

✅ **进 prompt**:`intent / referenceLock.* / productDirection.* / moment / subject.* / scene.* / cinematic.* / copy.* / advanced.realism / advanced.referenceImages`

❌ **不进 prompt**(只 UI / audit):
- `advanced.backgroundBlur / styleStrength`(GPT 不响应百分比)
- `advanced.n`(API 参数)
- `aspect` 数字部分(图像生成 API 参数,不是 prompt)

---

## 项目结构速查

```
生成图片程序v2/
├── 📄 CLAUDE.md             ← 你正在读
├── 📄 PRD.md
├── 📄 decisions.md
├── 📄 tasks.md              ← 当前任务清单
└── 📁 frontend/             ← Next.js 15 + React 19 + TS strict
    ├── 📄 DESIGN_SYSTEM.md
    ├── 📁 app/              ← page.tsx (主) + history/
    ├── 📁 components/
    │   ├── modules/         ← 9 个业务 section(对应 9 模块)
    │   ├── ui/              ← 13 个原子组件
    │   ├── reference/       ← 参考图上传 + 锁定卡
    │   ├── result/          ← 生成按钮 + 结果网格
    │   ├── inspector/       ← Prompt Inspector 浮窗
    │   └── shell/           ← 顶导
    ├── 📁 lib/
    │   ├── types.ts         ← 全契约
    │   ├── compiler.ts      ← 前端 Semantic Compiler
    │   ├── mock-api.ts      ← 5 个 API · localStorage 实现
    │   ├── store.ts         ← zustand
    │   ├── utils.ts
    │   └── presets/         ← 10 个 preset 数据文件
    └── 📁 public/
        └── bg-seasons.webp  ← 主背景图
```

后端目录 `backend/` 还没建,Phase 1 第一件事就是建它。

---

## 常用命令

### 前端
```powershell
cd frontend
npm install               # 首次
npm run dev               # 起 dev server(localhost:3001)
npx tsc --noEmit          # 类型检查
npm run build             # 完整生产构建
```

### 后端(待 Phase 1 建)
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8001
.\.venv\Scripts\python.exe -m pytest -q
```

### 项目级
```powershell
# 清前端 dev 缓存(改完 globals.css / tailwind.config 可能需要)
Remove-Item frontend\.next -Recurse -Force
Remove-Item frontend\tsconfig.tsbuildinfo -Force -ErrorAction SilentlyContinue
```

---

## 当前状态

| 模块 | 状态 |
|---|---|
| 前端 9 模块 + UI | ✅ 100% |
| types.ts 契约 | ✅ 锁定 |
| compiler.ts 前端预览 | ✅ 跑通 |
| DESIGN_SYSTEM.md | ✅ 完整 |
| PRD.md + decisions.md | ✅ 完整 |
| **后端 FastAPI 骨架** | ✅ Phase 1 (2026-05-23) |
| **Python semantic_compiler.py** | ✅ Phase 2 · 与前端逐字 diff 通过 (36 tests) |
| **真出图(litellm + gpt-image-2)** | ✅ Phase 3c (2026-05-25) 升级 gpt-image-2 · 单图 ~$0.027 / 单图墙钟 ~60-80s(比 gpt-image-1 慢 ~1.5-2x,见下) |
| **SQLite + ORM(GenerationRecord)** | ✅ Phase 2 |
| **History 真接 SQLite + 收藏 toggle** | ✅ Phase 2 |
| **参考图 GPT-4V 5 类识别 + bytes 真传** | ✅ Phase 3 代码完成;主体保真 blocker 由 Phase 3c 换 gpt-image-2 解除(logo 0.0→1.0,见 `docs/PHASE3C_MODEL_UPGRADE.md`) |
| **自定义 px 兜底(Pillow 中心裁切)** | ✅ Phase 4 (2026-05-24) |
| v1a 验收(200 张评分) | ⏳ Phase 5 · 主体保真阻塞已由 Phase 3c 换模型解除,可重启;但需先定「≤30s 速度约束」去留(gpt-image-2 单图已超 30s) |

详见 `tasks.md`。

---

## 反模式速查(踩过的坑)

| 反模式 | 在哪写过 | 不可重蹈 |
|---|---|---|
| 长骨架 prompt + 多层 override | 老项目 v1 | token 爆炸,attention 稀释 |
| 上传图只存 URL | 老项目 v1 | 风扇变折扇 |
| 数字百分比进 prompt | 老项目 v1 / image3 | GPT 不响应,稀释关键信号 |
| 前端字段一直变,后端追着改 | 老项目 v1 → v1.4 | 工程崩盘 |
| 拼贴风格 / 多套选项框视觉 | image3 阶段 | 用户认知负担 |
| Modal blur 蒙层 | (避免) | 移动端眩晕 |
| 写"永远不会变形"过满承诺 | (避免) | 改成可验收的概率语言 |

---

## 改文档 / 改代码的决策流程

任何对 §1 核心约束的偏离,必须:
1. PR 描述里写明"偏离哪一条"
2. 写明"为什么偏离"
3. 同步更新对应文档(PRD / decisions / DESIGN_SYSTEM)

**禁止悄悄改代码偏离决策** — 这正是 v1 崩盘的方式。

---

**版本:** v1.0
**最后更新:** 2026-05-22
**下次修订:** Phase 1 后端骨架完成后,补"后端目录结构 + 常用命令"
