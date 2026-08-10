# Security Policy

## Supported versions

Security fixes are applied to the latest code on the default branch and the most recent tagged release. Older development snapshots are not supported.

## Reporting a vulnerability

Do not open a public issue for a suspected vulnerability.

Use the repository's **Security → Report a vulnerability** private advisory flow. If private reporting is unavailable, contact the repository owner through the private contact method listed on their GitHub profile and include:

- the affected endpoint, component and version;
- reproduction steps or a minimal proof of concept;
- expected impact and any known workarounds;
- whether credentials, user images or generated outputs may be exposed.

Please do not access data that is not yours, run destructive tests, or publish details before a fix is available. Maintainers will acknowledge a complete report as soon as practical and coordinate disclosure with the reporter.

## Security model

- The application is local-first and is not hardened for direct public-Internet exposure.
- API keys must stay in ignored environment files and must never be sent to the browser.
- Uploaded and generated images may contain sensitive information; operators control their storage and retention.
- SQLite is intended for a single trusted deployment in the current release.
- Production operators must add authentication, authorization, TLS, rate limiting, durable private storage and appropriate content controls.

See `.env.example` files for safe configuration boundaries.
