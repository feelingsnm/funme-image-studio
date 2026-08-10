# Governance

Funme Image Studio currently uses a maintainer-led governance model suitable for an early-stage public project.

## Roles

- **Contributors** submit issues, discussions, documentation, fixtures or code.
- **Reviewers** are trusted contributors who regularly provide accurate review and triage.
- **Core maintainers** can merge changes, manage releases and respond to security reports.
- The **primary maintainer** is accountable for project direction, access and continuity.

The initial primary maintainer is the public GitHub repository owner. Named maintainers and contact links will be added when the repository is published.

## Decision making

Small fixes are decided through pull-request review. Changes to public APIs, prompt semantics, provider boundaries, privacy behavior or governance require a public issue or discussion before implementation.

Maintainers seek evidence-based consensus. When consensus is not possible, the primary maintainer records the decision and rationale in the relevant issue, pull request or `decisions.md`.

## Merge and release policy

- Required CI checks must pass before merge.
- Authors do not approve their own substantial changes when another maintainer is available.
- Security-sensitive changes may be developed privately and disclosed after a fix.
- Releases use semantic versions and summarize notable changes in `CHANGELOG.md`.
- Breaking changes require migration notes and should be reserved for planned milestones.

## Becoming a maintainer

Maintainer access is earned through sustained, constructive contributions, sound review judgment, respect for security and privacy boundaries, and reliable follow-through. Existing maintainers nominate and approve new maintainers publicly.

## Inactivity and continuity

A maintainer who expects extended inactivity should document active risks and hand off release or security responsibilities. Access may be removed after prolonged inactivity to protect the project; prior contributors remain credited.
