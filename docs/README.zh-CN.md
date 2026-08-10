# Funme Image Studio

[English README](../README.md) · [贡献指南](../CONTRIBUTING.md) · [路线图](../ROADMAP.md) · [治理规则](../GOVERNANCE.md) · [安全策略](../SECURITY.md)

Funme Image Studio 是一个开源的“参考图驱动”AI 图像工作流。它把视觉导演决策编译成短而可检查的生成指令，并通过参考图编辑尽量保留原图主体，使从 UI 选择到后端生成的整个链路都可以测试和复现。

> 当前状态：公开测试版（`v0.1.x`）。核心流程已可用，但 `v1.0` 前接口仍可能调整。

## 核心能力

- 自动识别产品、场景、人像、老照片和其他五类参考图；
- 用九个独立导演模块描述意图、主体、场景、镜头、文案和比例；
- 语义编译器生成可审计的短指令，Inspector 可在出图前查看；
- 参考图以真实文件字节进入编辑流程，而不是只提取文字描述；
- 支持营销图片、成品海报、历史记录和收藏；
- 前后端编译器由共享夹具约束，后端已有 140 项自动化测试。

仓库内的可选 Mock 海报使用专门为开源演示生成的虚构品牌素材，不包含第三方活动商标。真实海报接口默认连接后端；只有设置 `NEXT_PUBLIC_POSTER_MOCK=1` 才使用示例图。

## 快速开始

需要 Node.js 20.9+、Python 3.11+。只有真实分析和出图需要 OpenAI API Key，自动化测试不需要。

### 后端

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

在 `backend/.env` 填写 `OPENAI_API_KEY`，然后运行：

```powershell
python -m uvicorn app.main:app --reload --port 8001
```

### 前端

```powershell
cd frontend
npm ci
Copy-Item .env.example .env.local
npm run dev
```

打开 `http://localhost:3001`。Windows 用户完成依赖安装后也可以直接运行根目录的 `start.cmd`。

## 验证

```powershell
cd backend
python -m pytest -q

cd ..\frontend
npm run lint
npm run typecheck
npm run build
```

## 贡献与安全

欢迎提交缺陷修复、参考图测试夹具、模型适配器、无障碍改进和文档。请先阅读 [CONTRIBUTING.md](../CONTRIBUTING.md)。安全问题请按 [SECURITY.md](../SECURITY.md) 私下报告，不要创建公开 Issue。

## 许可证

本项目采用 [MIT License](../LICENSE)。使用者需要自行承担 API 成本，并确保有权处理上传的素材和审查生成内容。
