# Changelog

All notable changes to this project are documented here. The project follows semantic versioning from the first public release.

## Unreleased

### Added

- Open-source project documentation and governance files.
- GitHub Actions checks for backend tests and frontend lint, type checking and builds.
- Issue forms, pull request guidance, dependency updates and CodeQL analysis.

### Changed

- Public setup examples now match the backend's default image model and runtime ports.
- Environment-variable ignore rules now cover production-style environment files while preserving safe examples.
- Next.js was upgraded from 15.1 to 16.3 to remove known production dependency vulnerabilities; linting now uses the ESLint CLI and flat config.
- Poster generation now uses the completed backend by default; the opt-in mock uses fictional-brand assets without third-party event marks.

## 0.1.0 — 2026-05-26

### Added

- Reference-image analysis for product, scene, portrait, vintage-photo and generic inputs.
- Nine-module prompt direction workflow and prompt inspector.
- OpenAI-compatible reference-image generation with crop, retry and concurrency controls.
- Marketing-poster generation workflow.
- SQLite history and favorites.
- Cross-language semantic compiler fixtures and backend regression tests.
