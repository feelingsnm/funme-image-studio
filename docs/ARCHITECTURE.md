# Architecture

## Design goals

Funme Image Studio separates user-facing creative choices from provider-specific prompt and API details. The primary design goals are:

1. keep every generation request inspectable;
2. keep reference images as first-class binary inputs;
3. make UI selections stable even when providers change;
4. test most behavior without calling paid APIs;
5. preserve a clear boundary between local runtime data and source code.

## Request flow

```text
Reference image
  -> POST /api/reference/analyze
  -> editable ReferenceLock
  -> nine typed direction modules
  -> TypeScript preview compiler
  -> POST /api/generate (multipart/form-data)
  -> Python semantic compiler
  -> image generation/edit provider
  -> local output + SQLite record
  -> result grid and history
```

The frontend compiler provides immediate feedback. The backend compiler is authoritative. Fixture-based tests compare their output so changes to prompt semantics are deliberate and reviewable.

## Backend modules

- `app/routers/reference.py`: reference upload and five-class visual analysis.
- `app/semantic_compiler.py`: provider-neutral semantic compilation.
- `app/image_gen.py`: image API boundary, concurrency, retries and crop handling.
- `app/image_critic.py`: optional quality evaluation building block.
- `app/routers/generate.py`: generation orchestration, moderation and persistence.
- `app/routers/poster.py`: isolated marketing-poster workflow.
- `app/routers/history.py`: local history and favorite state.

## Frontend modules

- `components/reference/`: upload and editable reference lock.
- `components/modules/`: the nine visual-direction inputs.
- `lib/compiler.ts`: live semantic preview.
- `components/inspector/`: compiled prompt inspection.
- `components/result/`: generation state and result display.
- `app/poster/`: marketing-poster workflow.
- `app/history/`: local generation archive.

## Extension points

### Add a provider

Keep the public request/response types stable and implement the provider boundary in `backend/app/image_gen.py`. Add mocked contract tests before adding a live probe.

### Add a module preset

Update the typed preset in `frontend/lib/presets/`, then update the Python compiler and compiler fixtures. A pull request should show the compiled instruction change explicitly.

### Add an evaluation fixture

Use redistributable or synthetic assets only. Never commit customer images, private uploads, API responses containing personal data, or generated files with unclear rights.

## Data and secret boundaries

- API keys live only in ignored `.env` files.
- Uploaded and generated images live under ignored `backend/output/`.
- SQLite runtime state is ignored globally.
- CI uses mocked API behavior and requires no OpenAI credentials.
