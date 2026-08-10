# Contributing

Thank you for helping improve Funme Image Studio. Small, focused pull requests with a clear verification story are easiest to review.

## Before you start

- Search existing issues before opening a new one.
- Open an issue before large UI changes, API changes, new providers or prompt-semantic changes.
- Never include API keys, private images, customer data, local databases or generated output in an issue or pull request.

## Development setup

Follow the root [README](README.md). You can run all automated checks without an API key.

Create a topic branch from the default branch:

```bash
git switch -c fix/short-description
```

Use `feat/`, `fix/`, `docs/`, `test/` or `chore/` prefixes where practical.

## Required checks

```bash
cd backend
python -m pytest -q

cd ../frontend
npm run lint
npm run typecheck
npm run build
```

If a change touches compiler semantics, update or add fixtures under `backend/tests/fixtures/compiler/`. If it touches a live provider, add mocked coverage and describe any manual API probe separately; maintainers should not need paid credentials to review the pull request.

## Pull request expectations

- Explain the user or maintainer problem.
- Keep unrelated formatting and refactors out of the patch.
- Include screenshots for visible UI changes.
- State exactly which checks were run.
- Call out API cost, privacy, migration or compatibility effects.
- Update documentation and the changelog when behavior changes.

By contributing, you agree that your contribution is licensed under this repository's MIT License.

## Community standards

Be respectful, specific and constructive. Critique code and ideas rather than people. Harassment, discrimination, disclosure of private information and intentionally disruptive behavior are not accepted. Maintainers may edit or remove content and restrict participation when needed to keep the project safe and productive.
