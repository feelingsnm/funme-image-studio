# Funme Image Studio v2 · 前端

模块化 AI 出图工作台 · 前端写死契约,后端慢慢补。

## 启动

```bash
cd frontend
npm install
npm run dev
```

浏览器打开 http://localhost:3000

## 验证

- `npm run typecheck` · TS 类型检查
- `npm run build` · 生产构建

## 目录

```
frontend/
├── app/
│   ├── page.tsx          # 主工作台 · 上传产品图 + 9 模块 + 结果区
│   └── history/          # 历史 & 收藏(localStorage)
├── components/
│   ├── product/          # 产品上传 + 锁定信息卡
│   ├── modules/          # 9 个模块组件 · 各产生一个短变量
│   ├── result/           # 结果网格 + 生成按钮
│   ├── inspector/        # 右下浮动 Prompt Inspector
│   ├── shell/            # 顶部导航
│   └── ui/               # 原子组件
└── lib/
    ├── types.ts          # 全契约 · 后端必须按这填
    ├── presets/          # 9 模块本地数据
    ├── compiler.ts       # 前端预览版 Compiler
    ├── mock-api.ts       # mock 实现 · 后端 ready 后只换实现
    ├── store.ts          # zustand 全局 selection state
    └── utils.ts
```

## 后端接入时只需

1. `lib/mock-api.ts` 里 5 个函数(`analyzeProduct` / `generate` /
   `getHistory` / `saveGeneration` / `toggleFavorite`)替换为真 fetch,
   函数签名 / 返回类型不变
2. 后端实现自己的 `semantic_compiler.py`,输出形态必须与
   `lib/compiler.ts::compileSelection` 一致(Inspector 用前端版本兜底)
3. 字段约定见 `lib/types.ts` 顶部注释

## 9 模块清单

| # | 模块 | 产生的短变量 |
|---|---|---|
| - | 产品上传 | `productLock`(6 字段,可编辑) |
| 01 | 拍摄意图 | `intent` · product_hero / lifestyle / mood / ecom_clean |
| 02 | 产品方向 | `productDirection` |
| 03 | 捕捉瞬间 | `moment` |
| 04 | 主体呈现 | `subject`(hasPerson 开关 + 人物 / 服装 / 手部) |
| 05 | 环境氛围 | `scene`(室内/户外 + 标签) |
| 06 | 电影语言 | `cinematic`(镜头/光线/景深/胶片/风格) |
| 07 | 字体排版 | `copy`(开关 + 内容 + 位置 + 风格 + 颜色) |
| 08 | 输出比例 | `aspect` |
| 09 | 高级控制 | `advanced`(数量 / 真实感 / 参考图 + 折叠微调) |

## 关键设计

- **产品图是第一输入** · 不上传无法点击生成按钮
- **模块只产生短变量,不堆 prompt** · Compiler 编译时丢弃 `@uiOnly` 字段
- **参考图必须传 File bytes** · 不只是 URL(老项目踩过的坑)
- **Inspector 常驻右下** · 默认收起,展开可看完整 prompt + request body
- **历史 / 收藏先 localStorage** · 函数名按真后端,后端 ready 直接切

## 后续路线

- v1.1: 后端 FastAPI · `POST /api/product/analyze` 用 GPT-4V 真识别产品
- v1.2: 后端 Semantic Compiler 与前端版本对齐 · 真生成走 gpt-image-1
- v1.3: SQLite 替代 localStorage · 历史 / 收藏迁库
