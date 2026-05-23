# Phase 1 · 后端骨架端到端 smoke checklist

**Phase 1 范围:** T1.1 → T1.6,目标是把后端 FastAPI 骨架 + 3 个 mock endpoint + 前端切真 fetch 跑通,**组件零改动**。

**生成日期:** 2026-05-23
**对应任务:** `tasks.md` Phase 1

---

## 自动化自检(已通过)

### 后端单元 / 集成

| # | 自检项 | 命令 | 期望 | 实测 |
|---|---|---|---|---|
| 1 | Pydantic 模型契约对齐 | `pytest backend/tests/test_models.py -q` | 22 passed | ✅ 22 passed |
| 2 | `/health` 端点 | `curl http://localhost:8000/health` | 200 + `{status:ok, ...}` | ✅ |
| 3 | `X-Request-ID` 头存在 | `curl -i /health` | header 有 `x-request-id: req_xxx` | ✅ |
| 4 | 错误 envelope 格式 | `curl /__debug/boom` | 500 + `{error, message, requestId}` | ✅ |
| 5 | CORS preflight | `curl -X OPTIONS -H "Origin: http://localhost:3000"` | 200 + ACAO header | ✅ |
| 6 | `POST /api/reference/analyze` | multipart 上传 tiny.png | 200 + 完整 `referenceLock` + `confidence: 0.72` | ✅ |
| 7 | `POST /api/generate` | multipart + JSON payload | 200 + N 张 picsum + mock `compiled` | ✅ |
| 8 | `GET /api/history` | curl | 200 + `{items:[], total:0}` | ✅ |
| 9 | 字段 camelCase 出口 | 所有响应 JSON | `referenceLock` / `requestId` / `costUsd` 等 | ✅ |

### 前端

| # | 自检项 | 命令 | 期望 | 实测 |
|---|---|---|---|---|
| 10 | TypeScript 严格类型检查 | `npx tsc --noEmit` | 0 errors | ✅ |
| 11 | `mock-api.ts` 函数签名不变 | grep export | 5 个函数签名 = 真后端契约 | ✅ |
| 12 | `api-client.ts` 错误 envelope 解析 | parseError → ApiError | 抛 ApiError instance | ✅ |
| 13 | `.env.local` API_BASE 配置 | cat .env.local | `NEXT_PUBLIC_API_BASE=http://localhost:8000` | ✅ |

---

## 浏览器手工 smoke(用户最后一步)

**前置条件:**
1. 后端起:`& backend\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000 --app-dir backend`
2. 前端起:`cd frontend && npm run dev` → http://localhost:3000

**checklist:**

- [ ] 打开 http://localhost:3000,主工作台正常渲染
- [ ] 拖一张图(任意 JPG/PNG/WebP,< 10 MB)→ ReferenceLock 卡片填出 mock 风扇数据
  - DevTools Network 看到 `POST /api/reference/analyze` 200
  - response.referenceLock.imageUrl 是 `http://localhost:8000/output/uploads/<uuid>.png`
  - 文件真落盘到 `backend/output/uploads/`
- [ ] 在 ReferenceLock 卡里改任一字段 → store 立即更新
- [ ] 选 9 模块(intent / scene / cinematic 等)→ Inspector 右下浮窗实时刷新 prompt
- [ ] 点「生成 4 张」→ 不到 2 秒看到 4 张 picsum 占位图
  - DevTools Network 看到 `POST /api/generate` 200
  - 响应 `requestId` 形如 `req_xxx`
  - 响应 `compiled.finalPrompt` 包含 `[mock lifestyle]` 前缀(标记是 mock 阶段)
- [ ] 历史页 → 看到刚生成的一条(从 localStorage,不是后端)
- [ ] 后端 console 有 3 条 access log:`POST /api/reference/analyze -> 200`、`POST /api/generate -> 200`、`GET /api/history -> 200`(如访问历史页)

---

## 已知边界

- `/api/history` 当前返回空数组 —— **设计如此**,v1a 阶段前端仍走 localStorage,T2.5 才接 SQLite
- `compiled.finalPrompt` 是 mock 字符串 —— T2.1 后会被 Python `semantic_compiler.py` 替换,输出与前端 `compiler.ts::compileSelection` 逐字一致
- 上传图当前只是落盘,**bytes 不进生成链路** —— Phase 3(T3.2)才真传给图像模型
- `costUsd` 是按 $0.26/张 静态算的 —— Phase 2 接 litellm 后会从 `response.usage` 拿真值

---

## 进入下一阶段

✅ Phase 1 全部完成 → 进入 **Phase 2 · 真生成核心(T2.1-T2.5)**

Phase 2 顺序:`semantic_compiler.py` → `image_gen.py`(litellm) → SQLite → generate router 串联 → history router 接 SQLite。详见 `tasks.md` §Phase 2。
