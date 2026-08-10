# Funme Image Studio frontend

The frontend is a Next.js 16 application for reference upload, typed visual direction, prompt inspection, poster creation and generation history.

Use the repository-level [README](../README.md) for complete setup, architecture, verification and contribution instructions.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

The local frontend runs at `http://localhost:3001` and expects the API at the URL configured by `NEXT_PUBLIC_API_BASE`.
