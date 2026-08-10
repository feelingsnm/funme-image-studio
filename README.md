# Funme Image Studio

[![CI](https://github.com/feelingsnm/funme-image-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/feelingsnm/funme-image-studio/actions/workflows/ci.yml)
[![CodeQL](https://github.com/feelingsnm/funme-image-studio/actions/workflows/codeql.yml/badge.svg)](https://github.com/feelingsnm/funme-image-studio/actions/workflows/codeql.yml)
[![GitHub release](https://img.shields.io/github/v/release/feelingsnm/funme-image-studio)](https://github.com/feelingsnm/funme-image-studio/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

[中文说明](docs/README.zh-CN.md) · [Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Governance](GOVERNANCE.md) · [Security](SECURITY.md)

Funme Image Studio is an open-source, reference-image-driven AI image workflow. It turns visual direction into short, inspectable prompts, preserves source-image intent through image editing, and keeps the generation pipeline testable from UI selection to backend execution.

The project is useful both as a working studio and as a reference implementation for teams building image-generation products with Next.js, FastAPI, and OpenAI-compatible image APIs.

> Status: public beta (`v0.1.x`). The core workflow is functional, but APIs can still change before `v1.0`.

## Why this project exists

Most image tools expose either a blank prompt box or a large collection of disconnected presets. Funme Image Studio models the decisions made by a visual director and compiles them into a deterministic, auditable instruction:

- classify five kinds of reference images: product, scene, portrait, vintage photo, and other;
- compose nine independent direction modules without accumulating prompt fragments;
- send reference-image bytes to the editing pipeline instead of reducing the image to text;
- inspect the compiled prompt before generation;
- generate campaign images and marketing posters;
- retain local generation history and favorites;
- keep the TypeScript and Python semantic compilers aligned through fixtures.

## Architecture

```text
Next.js studio
  -> typed module selection
  -> inspectable semantic compiler
  -> FastAPI multipart API
  -> reference analysis / image generation
  -> SQLite metadata + local image output
```

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Web | Next.js 16, React 19, TypeScript | Studio UI, prompt inspector, poster workflow, history |
| API | FastAPI, Pydantic | Validation, reference analysis, generation and history endpoints |
| Generation | LiteLLM, OpenAI-compatible image APIs | Text-to-image and reference-image editing |
| Persistence | SQLite, SQLAlchemy | Generation metadata and favorites |
| Quality | Pytest, TypeScript, compiler fixtures | Regression coverage without spending API credits |

See [the architecture guide](docs/ARCHITECTURE.md) for the data flow and extension points.

## Fictional demo assets

The opt-in poster mock ships with fictional branding and no third-party event marks. These examples were generated specifically for this open-source repository. Their generation prompts are recorded in [docs/DEMO_ASSETS.md](docs/DEMO_ASSETS.md).

| Landscape | Portrait |
| --- | --- |
| <img src="frontend/public/poster-demo-h.png" alt="Breeze Lab landscape demo poster" width="520"> | <img src="frontend/public/poster-demo-v.png" alt="Breeze Lab portrait demo poster" width="260"> |

## Quick start

### Requirements

- Node.js 20.9 or newer
- Python 3.11 or newer
- An OpenAI API key for live reference analysis and image generation

The automated test suite uses mocks and does **not** require an API key.

### 1. Configure the backend

```bash
cd backend
python -m venv .venv
```

On macOS or Linux:

```bash
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

On Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Set `OPENAI_API_KEY` in `backend/.env`, then start the API:

```bash
python -m uvicorn app.main:app --reload --port 8001
```

The health endpoint is available at `http://localhost:8001/health`.

### 2. Start the frontend

In a second terminal:

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

On Windows, replace the copy command with `Copy-Item .env.example .env.local`.
Open `http://localhost:3001`.

Windows users can also run `start.cmd` after installing both sets of dependencies.

## Verification

```bash
# Backend: 140 unit and contract tests
cd backend
python -m pytest -q

# Frontend
cd ../frontend
npm run lint
npm run typecheck
npm run build
```

Live API probes under `backend/scripts/` may consume credits. They are intentionally excluded from CI.

## Configuration

All secrets belong in local `.env` files, which are ignored by Git. Start from the committed examples:

- `backend/.env.example` for models, database, output and concurrency settings;
- `frontend/.env.example` for the API base URL.

The poster workflow calls the backend by default. Set `NEXT_PUBLIC_POSTER_MOCK=1` only when you intentionally want the bundled fictional-brand demo images.

Generated images are written to `backend/output/`; local metadata defaults to `backend/funme.db`. Neither is committed.

## Project scope

The repository currently focuses on a single-user local workflow. Authentication, multi-tenant storage, billing and hosted production deployment are outside the `v0.1` scope. See [ROADMAP.md](ROADMAP.md) for planned OSS work.

## Contributing

Bug reports, new reference-image fixtures, provider adapters, accessibility improvements and documentation fixes are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) before opening a pull request. Project decisions follow [GOVERNANCE.md](GOVERNANCE.md). Security issues should follow [SECURITY.md](SECURITY.md), not a public issue.

## Responsible use

You are responsible for API costs, rights to uploaded material, generated-content review and compliance with the model provider's policies. Do not upload secrets or images you are not authorized to process.

## License

Released under the [MIT License](LICENSE).

OpenAI and related product names are trademarks of their respective owners. This community project is not endorsed by or affiliated with OpenAI.
