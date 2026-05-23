# Funme Image Studio v2 · 前端

参考图驱动的导演式 AI 图像工作台 · 前端写死契约,后端慢慢补。

> 完整电梯陈述见根目录 `CLAUDE.md`,字段契约见 `lib/types.ts`,视觉规范见 `DESIGN_SYSTEM.md`。

## 启动

```bash
cd frontend
npm install
npm run dev
```

浏览器打开 http://localhost:3000

## 验证

- `npx tsc --noEmit` · TS 类型检查
- `npm run build` · 生产构建

## 目录

```
frontend/
├── app/
│   ├── page.tsx          # 主工作台 · 上传参考图 + 9 模块 + 结果区
│   └── history/          # 历史 & 收藏(v1a localStorage,v1b+ 切后端)
├── components/
│   ├── reference/        # 参考图上传 + ReferenceLock 锁定卡
│   ├── modules/          # 9 个模块组件 · 各产生一个短变量
│   ├── result/           # 结果网格 + 生成按钮
│   ├── inspector/        # 右下浮动 Prompt Inspector
│   ├── shell/            # 顶部导航
│   └── ui/               # 13 个原子组件
└── lib/
    ├── types.ts          # 全契约 · 后端必须按这填
    ├── presets/          # 9 模块本地数据(10 个 preset 文件)
    ├── compiler.ts       # 前端预览版 Compiler · 后端必须输出一致形态
    ├── mock-api.ts       # mock 实现 · 后端 ready 后只换实现
    ├── store.ts          # zustand 全局 selection state
    └── utils.ts
```

## 后端接入时只需

1. `lib/mock-api.ts` 里 5 个函数(`analyzeReference` / `generate` /
   `getHistory` / `saveGeneration` / `toggleFavorite`)替换为真 fetch,
   函数签名 / 返回类型不变(详见 `tasks.md` T1.5)
2. 后端实现自己的 `semantic_compiler.py`,输出形态必须与
   `lib/compiler.ts::compileSelection` 一致(逐字 diff 通过)
3. 字段约定见 `lib/types.ts` 顶部注释 —— 后端 Pydantic 必须照填

## 9 模块清单(锁定命名,不可改)

| # | 模块 | 字段名 | 短变量产物 |
|---|---|---|---|
| - | 参考图 + 参考锁定 | `referenceLock`(类型 `ReferenceLock`) | 5 类自动识别 + 通用字段 + 类型专属字段 |
| 01 | 拍摄意图 | `intent` | product_hero / lifestyle / mood / ecom_clean 或自定义 |
| 02 | 产品方向 | `productDirection` | 主体表达方向(语义随 referenceType 切换,见 decisions §D2c) |
| 03 | 捕捉瞬间 | `moment` | preset 或自定义短语 |
| 04 | 主体呈现 | `subject` | hasPerson 开关 + personType / outfit / handGesture |
| 05 | 环境氛围 | `scene` | setting + scenery + season + festival |
| 06 | 电影语言 | `cinematic` | lens / lighting / depthOfField / shootingStyle |
| 07 | 字体排版 | `copy` | enabled + text + position + style + color |
| 08 | 输出比例 | `aspect` | preset 或 "WxH" px 自定义 |
| 09 | 高级控制 | `advanced` | n + realism + referenceImages(最多 3 张) |

## 关键设计

- **参考图是第一输入** · 未上传时生成按钮硬灰显,无 bypass
- **参考图必须传 File bytes** · 不只是 URL(老项目 v1 最大缺口)
- **模块只产生短变量,不堆 prompt** · Compiler 编译时丢弃 `@uiOnly` 字段
- **5 类参考图共用同一套 UI** · 字段标签随 referenceType 切换
- **Inspector 常驻右下** · 默认收起,改任一 picker 立刻刷新 prompt
- **历史 / 收藏先 localStorage** · 函数名按真后端,后端 ready 直接切

## 后续路线(详见 `tasks.md` + `PRD.md §12`)

- Phase 1 · 后端 FastAPI 骨架 + 3 个 mock endpoint(2-3h)
- Phase 2 · 真生成核心:litellm + OpenAI Image API + SQLite(3-4h)
- Phase 3 · 参考图分析(GPT-4V 5 类识别)+ bytes 真传(2-3h,**v1 核心缺口**)
- Phase 4 · 自定义 px 兜底(Pillow 中心裁切,1-2h)
- Phase 5 · v1a 收尾 + 200 张真用验证(1-2 周)
