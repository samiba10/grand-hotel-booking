# Changelog

Documentation is updated in the same commit as the code it describes.
| Step | Code | Docs |
|---|---|---|
| 1 | Project skeleton: root POM, ignore files | README, docs site, decisions, time management |
| 2 | common-lib: JWT (AuthN), permission resolver + AccessGuard (AuthZ), request context (tx/session ids), Money, ApiError, auto-configuration | security, auditing |
| 3 | service-parent (shared servlet deps) + auth-service: demo users, BCrypt, login, /me with permissions | README demo users |
| 4 | fx-service: rates as BIGINT micros with history, pluggable provider (mock random walk), no rate constant in code | - |
| 5 | pricing-service: per-night price = base x season x occupancy, FX conversion, stale fallback / 503 | pricing & FX |
| 6 | booking-service: 6 required endpoints, rooms/guests/bookings/AuditLog schema, own/any AuthZ, room row lock, request + business audit | API |
| 7 | gateway: typed transaction id per request, session ping-pong, rate limit, AuthN, route-level AuthZ, routing (pricing/fx internal) | architecture (components, request sequence, ERD) |
| 8 | coverage-report: JaCoCo aggregate across modules (common-lib is exercised by service tests) | testing (coverage table) |
| 9 | Frontend scaffold (Vite, React, TS, Tailwind, Vitest) + SDK: single API handler, session ping-pong, ApiError with transaction id | - |
| 10 | Frontend RBAC from backend permissions (<Can>, guards, canOn own/any), EN/HE i18n with dir=rtl, RTL-safe style components | security (FE RBAC) |
| 11 | Pages: /search, /booking/:id, /guest/:id, /admin/audit, /login - responsive, validation, loading states | architecture (frontend structure) |
| 12 | Docker: one Dockerfile for all Java services, nginx frontend, compose with Postgres + healthchecks, smoke test | getting started |
| 13 | k6: availability (p95 79 ms, 0% errors) and booking contention (exactly 10/500 created, 0 x 5xx); Makefile | performance (results + analysis) |
| 14 | CI: GitHub Actions - backend verify + coverage artifact, frontend lint/test/build, docker compose build | README badge |
| 15 | README screenshots + highlights; integration bugs table | README, time management |
| 15.1 | README gallery: search, change dates, cancel, 403 feedback, Hebrew RTL | README |
| 17 | System settings (ADMIN): offered currencies, default, region -> currency; per-request currency; user region on /me | API, security matrix, pricing & FX (currency selection) |
| 18 | Frontend: currency dropdown, region default, /admin/settings | security (FE RBAC) |
| 19 | Docs: deliberate deviations (EF -> JPA, static -> dynamic pricing, TotalAmount), assignment schema mapping | README, architecture, index |
| 21 | CD to Railway: deploy after green CI on main, setup script, nginx template, smoke test vs production | deployment |
| 20 | Frontend coverage in testing.md; mobile screenshot | testing, README |
| 22 | Demo video (README player + docs page), docs site on GitHub Pages | README, demo |
| 23 | Live demo link; first-deploy lessons (Railway) | README, deployment |
| 24 | nginx resolves the gateway per request; frontend deploys after the backend | deployment |
| 25 | Repo guidance for Claude Code: CLAUDE.md (stack, layout, commands, invariants, workflow) and skills `verify`, `ship-pr`, `docs-sync` in `.claude/skills/` | changelog |
| 26 | Hosted demo retired (Railway trial ended): deploy workflow manual only, live links removed | README, decisions (ADR 10), deployment, demo, CLAUDE.md |
| 27 | README rewritten as a case study: problem, one architecture diagram, 5 key decisions, measured numbers, next steps; origin stated (5-hour take-home, Nov 2026). Test count corrected to 90 backend + 25 frontend | README, testing |
| 28 | Coverage in CI: `coverage` job (job summary, PR comment updated in place, badge data on the `badges` branch); fail on drop via `jacoco:check` per-module floors and Vitest thresholds | testing (real per-module numbers + floors), README badges, CLAUDE.md |
| 29 | README demo: placeholder replaced by a thumbnail (`docs/img/demo-thumbnail.png`, from an app screenshot) linking to the video on the docs site | README |
| 30 | Frontend tests for every page, `AuthProvider`, `CurrencyProvider`, route guards and layout: 25 -> 77 tests, lines 45% -> 95.5%; thresholds raised; admin test fixture matches the backend's ADMIN permissions | testing, README |
| 31 | Playwright E2E (`e2e/`): booking flow, RBAC, traceability via session and transaction ids; run against the full Docker stack in the `docker` CI job; `make e2e` | testing, README, getting started, CLAUDE.md |
| 32 | Flaky frontend test fixed: the settings page fills its form in a `useEffect` after the data loads, and the tests now wait for that render before reading or clicking | changelog |
| 33 | common-lib unit tests: request context, context filter, token relay, JWT filter, exception handler, ApiError, identity and properties, auto-configuration, shared defaults. 17 -> 52 tests, lines 35.4% -> 85.6%; floor raised to 85% | testing, README |
| 34 | `Perf` workflow: k6 contention (2 warm-up + 5 measured runs) and availability against the Docker stack on a GitHub runner, results table in the job summary, fails on correctness only. Baseline over 10 runs: contention p50 325 ms, p95 694 ms (medians) | performance, CLAUDE.md |
| 35 | Fail fast on a taken slot: unlocked overlap pre-check before pricing in create/update; the locked re-check still decides. Contention p50 325 -> 168 ms, p95 694 -> 508 ms (CI, 10 runs each side), still exactly 10 created | performance, README |
