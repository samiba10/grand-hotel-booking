---
name: docs-sync
description: Decide which docs, diagrams and numbers to update for a code change in this repo, and update them in the same commit. Use for every change, before committing.
---

# Keep the docs in step with the code

Sami's rule: every step updates the documentation in the same commit. The README stays short (run it, demo, highlights); detail lives in `docs/` (MkDocs site, published to GitHub Pages by `docs.yml`).

## Where things live

| If the change touches | Update |
|---|---|
| Any step | a new row in `docs/changelog.md` (Step, Code, Docs) |
| A design decision or trade-off | `docs/decisions.md` - new ADR (context, decision, alternatives, consequences) |
| Services, routes, request flow, schema | `docs/architecture.md` Mermaid diagrams (components, sequence, ERD) |
| AuthN / AuthZ / RBAC / permissions | `docs/security.md` (permission matrix) |
| Transaction / session id, audit rows | `docs/auditing.md` |
| Pricing, money, FX, currency | `docs/pricing-and-fx.md` |
| Endpoints or payloads | `docs/api.md` (Swagger comes from annotations - keep them accurate) |
| Tests or coverage numbers | `docs/testing.md` tables + the test count in README highlights |
| k6 results | `docs/performance.md` (+ README if headline numbers move) |
| CI/CD, Railway, Docker | `docs/deployment.md`, `docs/getting-started.md` |
| Run commands, demo users, URLs | `README.md` |
| New docs page | add it to `nav` in `mkdocs.yml` |
| UI changes visible in screenshots | retake the image in `docs/img/` |

## Rules
- Diagrams are Mermaid in Markdown (rendered by MkDocs and GitHub). Keep them matching the code.
- Numbers (tests, coverage %, p95, req/s) come from a real run in this session, never estimated.
- Check that `mkdocs build --strict` passes when docs structure or links change.
- English, plain and short. No marketing words.
