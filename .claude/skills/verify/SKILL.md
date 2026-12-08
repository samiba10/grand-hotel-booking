---
name: verify
description: Run the checks CI runs (backend verify + coverage, frontend lint/test/build) before saying a change is done, and report real numbers.
---

# Verify a change

Never say "done", "fixed" or "passing" without running the matching checks in this session and reading the output.

## Pick the checks by what changed

| Changed | Run |
|---|---|
| One backend module | `mvn -B -ntp -pl <module> -am verify` |
| `libs/common-lib` or `pom.xml` | `mvn -B -ntp verify` (every service uses common-lib) |
| `frontend/` | `cd frontend && npm ci && npm run lint && npm test -- --coverage && npm run build` |
| Dockerfile, compose, nginx | `docker compose build` (and `make up && make smoke` if Docker can run here) |
| Docs / mkdocs.yml | `pip install -r docs/requirements.txt && mkdocs build --strict` |
| Booking flow, locking, pricing | also make sure `ConcurrentBookingTest` ran and passed |

These mirror `.github/workflows/ci.yml`. If CI changes, update this table.

## Report
- Test counts and failures straight from the output (Surefire summary, Vitest summary).
- Coverage when it changed: backend `<module>/target/site/jacoco/index.html` (or `coverage-report`), frontend `frontend/coverage/`.
- If a number in `docs/testing.md`, `docs/performance.md` or the README changed, update it (see `docs-sync`).
- If something cannot run here (no Docker, no network), say exactly which check was skipped. Do not guess its result.
