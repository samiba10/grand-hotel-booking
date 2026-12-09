# Testing and coverage

```bash
mvn verify          # all backend tests + JaCoCo report per module
cd frontend && npm test -- --coverage
```

Coverage reports: `<module>/target/site/jacoco/index.html` (backend), `frontend/coverage/` (UI).

## What is tested

| Level | Examples |
|---|---|
| Unit (no Spring) | `Money` rounding / overflow, `JwtService` (expiry, foreign key, garbage), role -> permission resolution, `AccessGuard` own vs any, `StayDates`, `PriceCalculator` (per-night seasons, year-end wrap, compounding), mock FX provider bounds, token bucket |
| API / integration (MockMvc through the real security chain + H2) | every endpoint, every status code: 401 / 403 ownership / 404 / 409 double booking / 400 validation / 503 pricing down; audit rows with transaction + session id; tx/session headers |
| Concurrency | 8 threads book the same room at once -> exactly one booking (`ConcurrentBookingTest`) |
| Gateway | AuthN filter, route AuthZ, header spoofing, transaction id cannot be forged, session ping-pong, log-injection guard, CORS, 401 with transaction id |
| Frontend (Vitest + Testing Library) | SDK session ping-pong + error mapping, RBAC own/any, `<Can>`, stay validation, Hebrew switches `dir=rtl`; every page: `/search` (validation, pricing, staff-only guest field), `/booking/:id` (change dates, 409 message, cancel only after confirm, read-only without permission, 403 with reference), `/guest/:id` (history, upcoming count, 403), `/admin/audit` (filters, follow a transaction, my session), `/admin/settings` (save, region validation, 400 details), `/login` (required fields, demo users, redirect back, 401); `AuthProvider` (stored token checked with `/me`, fails closed, any 401 logs out), `CurrencyProvider` (region, user choice, fallback); route guards and layout links per role |
| End to end (browser) | Playwright (`e2e/`) against the full Docker stack, in the `docker` CI job: booking flow (search, book, change dates checked after a reload, cancel, dashboard), RBAC (guest 1 opening guest 2 -> backend 403 with a `GUEST_READ` reference; admin pages explain the missing permission), traceability (the guest's session id finds `BOOKING_CREATED` in the admin's audit log; its transaction id narrows the log to that one request) |
| End to end (API) | `scripts/smoke-test.sh` against the Docker stack |
| Load | k6, see [Performance](performance.md) |

Tests share one in-memory database per service, so each test uses its own date window: the suite
passes in any order.

## Results

**125 backend tests**, all green (`mvn verify` in CI, 9 Dec 2026): common-lib 52, auth-service 6,
fx-service 6, pricing-service 11, booking-service 33, gateway-service 17. (Earlier versions of these
docs said 99 before common-lib got its own tests; the real count then was 90.) **77 frontend tests** in 15 files (`npm test`).

Measured in CI, 9 Dec 2026:

| Module | Lines (own tests) | Branches | Floor (CI fails below) |
|---|---|---|---|
| auth-service | 97.0% (64/66) | 75.0% | 96% |
| fx-service | 95.5% (64/67) | 75.0% | 95% |
| pricing-service | 97.3% (108/111) | 83.3% | 97% |
| booking-service | 89.3% (384/430) | 78.0% | 89% |
| gateway-service | 95.2% (178/187) | 68.5% | 95% |
| common-lib | 85.6% (237/277) | 84.9% | 85% |
| **backend, all tests (aggregate)** | **93.8% (1068/1138)** | **80.7%** | - |
| **frontend** | **95.5%** | **89.7%** | lines 95%, branches 89%, functions 86% |

Frontend (45% -> 95.5% of lines on 9 Dec 2026): every page has its own test file, rendered
through the real route params with a fake SDK. `AuthProvider` runs against a stubbed `fetch`, so
the token checks go through the real HTTP client. `App.test.tsx` covers the route table, guards
and layout. What is left uncovered is mostly `sdk/index.ts` (one-line wrappers around the HTTP
client) and `main.tsx`.

`common-lib` (35% -> 85.6% of lines on 9 Dec 2026) used to be covered mostly by the services'
integration tests, which per-module reports do not credit. It now has its own unit tests for:
- the request context: id format, log-injection guard, the filter's MDC and response headers, a
  `DIRECT` type for calls that bypass the gateway, and an MDC that is cleared even on failure
- token relay to downstream services, including an explicit `Authorization` header that is not
  overwritten
- the JWT filter: valid, invalid and missing tokens
- every branch of the exception handler (no internals leak on a 500)
- the auto-configuration: default beans, a replaceable `PermissionResolver`, failing startup on a
  weak secret, Swagger's bearer button, and shared defaults as the lowest-priority source

What it does not unit-test is the servlet `SecurityFilterChain` bean. That one is covered by every
service's MockMvc tests through the real chain. The `coverage-report` module aggregates
everything: `coverage-report/target/site/jacoco-aggregate/index.html`.

## Coverage in CI

Every CI run shows the table above, built from the real reports:

- **Job summary**: the `coverage` job writes the table to the run's summary page.
- **PR comment**: the same table as one comment on the PR, updated in place on each push.
- **Badges**: on `main`, the job writes shields.io endpoint files (`backend.json`, `frontend.json`)
  to the `badges` branch; the README badges read them.
- **Fail on drop**: `mvn verify` runs `jacoco:check` against each module's floor
  (`coverage.line.min` in the module's `pom.xml`), and `npm test -- --coverage` checks the
  thresholds in `frontend/vite.config.ts`. A PR that lowers coverage below a floor turns CI red.

Floors are a ratchet: set just under the measured value. When tests are added, raise the floor in
the same PR; never lower it to make a build pass. The table comes from `scripts/coverage-summary.py`.

## Browser end-to-end tests

```bash
make up     # the full stack
make e2e    # installs Chromium once, runs e2e/tests against http://localhost:3000
```

CI runs the same tests in the `docker` job: `docker compose up --wait`, then Playwright, with the
rate limiter on. Stays start on a random date 400-3400 days ahead, so reruns against a local
database don't collide. On failure CI uploads the Playwright report, traces, videos and the last
200 log lines of every service. Set `E2E_BASE_URL` to run against another host.
