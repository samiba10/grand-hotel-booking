# Grand Hotel Booking Platform

[![CI](https://github.com/samiba10/grand-hotel-booking/actions/workflows/ci.yml/badge.svg)](https://github.com/samiba10/grand-hotel-booking/actions/workflows/ci.yml)
[![Backend coverage](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/samiba10/grand-hotel-booking/badges/backend.json)](docs/testing.md)
[![Frontend coverage](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/samiba10/grand-hotel-booking/badges/frontend.json)](docs/testing.md)
[![Docs](https://img.shields.io/badge/docs-site-blue)](https://samiba10.github.io/grand-hotel-booking/)

A hotel booking platform built as microservices: Spring Boot 4 and Spring Cloud Gateway on the
backend, React + TypeScript + Tailwind on the frontend (English and Hebrew RTL), PostgreSQL, Docker.

**Origin:** built as a 5-hour take-home for a Senior Full-Stack role (submitted 4 Nov 2026), and
extended since as a portfolio project. Every step is in the [changelog](docs/changelog.md).

## The problem

A hotel sells each room once per night. The CRUD is the easy part. The hard parts are:

- **No double booking under load.** Many guests race for the last room; exactly one may win.
- **Money that stays exact.** Prices change by season and occupancy and are converted between
  ILS and USD, with no floating-point drift.
- **Access control across services.** A guest sees and changes only their own bookings, staff see
  everyone's, and every service checks this, not just the edge.
- **Traceability.** Any request can be followed from the browser through every service to the
  audit log.

| Search with live pricing (staff) | Change dates (guest) | Cancel (guest) |
|---|---|---|
| ![Search](docs/img/staff_search.png) | ![Change dates](docs/img/guest1_change_dates.png) | ![Cancel](docs/img/guest1_cancel.png) |

| RBAC feedback: guest 1 opens guest 2 (backend 403, with reference) | Hebrew (RTL) |
|---|---|
| ![Forbidden](docs/img/guest1_search_guest2.png) | ![RTL](docs/img/rtl.png) |

## Demo

[![Watch the demo video (2:43)](docs/img/demo-thumbnail.png)](https://samiba10.github.io/grand-hotel-booking/demo/)

2 min 43 s walkthrough on the docs site: sign in, search with live pricing, book, change dates,
cancel, and a guest trying to open another guest's booking (backend 403).

To try it yourself, [run it with Docker](#run-it-docker---the-supported-way); the demo users are
listed there. The hosted demo was retired in Dec 2026
([why](https://samiba10.github.io/grand-hotel-booking/decisions/#10-no-hosted-demo)).

## Architecture

```mermaid
flowchart LR
  FE[React SPA + API SDK] -->|JWT, session id| GW[gateway-service<br/>tx id, rate limit,<br/>AuthN, route AuthZ]
  GW --> AUTH[auth-service<br/>mock IdP, JWT]
  GW --> BK[booking-service<br/>rooms, bookings, audit<br/>AuthN + fine AuthZ]
  BK -->|same JWT + tx id| PR[pricing-service<br/>internal]
  PR --> FX[fx-service<br/>mock rates, internal]
  BK --> DB1[(bookingdb)]
  FX --> DB2[(fxdb)]
```

Pricing and FX have no gateway route; only booking-service calls them. Request sequence, data
model and the full component diagram: [Architecture](docs/architecture.md).

## Key decisions

1. **One transaction with a row lock against double booking.** Price first (a remote call, outside
   the lock), then `SELECT ... FOR UPDATE` on the room, an overlap check on `[checkIn, checkOut)`,
   and the insert, in one transaction. Optimistic locking would need retries in exactly the case
   that matters. The lock is per room, so other rooms never wait. ([ADR 4](docs/decisions.md))
2. **Money is an integer end to end.** BIGINT minor units, multipliers in basis points, FX rates
   in micro-units, overflow-checked math and one rounding rule. ([Pricing & FX](docs/pricing-and-fx.md))
3. **AuthN is separate from AuthZ, and code checks permissions, not roles.** The gateway
   authenticates and does coarse route checks; each service authenticates again and checks
   ownership on the loaded resource (IDOR guard). Adding a role is configuration. The frontend
   hides what you cannot do, but the backend always decides. ([Security](docs/security.md))
4. **Every request carries a transaction id and a session id.** The gateway generates the
   transaction id (a client cannot set it) and passes it, with the user's own JWT, to every
   downstream call. Both ids are on every log line and audit row. A production 500 was traced
   across gateway, booking and pricing with one id. ([Auditing](docs/auditing.md))
5. **Pricing is a pure function.** booking-service passes occupancy to pricing instead of pricing
   reading bookings, which avoids a circular dependency and keeps pricing easy to test.
   ([ADR 7](docs/decisions.md))

All ten decisions: [Decisions](docs/decisions.md).

## Numbers

| What | Result |
|---|---|
| Booking contention: 500 attempts from 50 virtual users for 10 room/date slots (k6, PostgreSQL) | exactly **10** bookings, 490 clean `409`s, **0** `5xx` |
| Availability search through gateway, booking, pricing, fx and the DB (ramp to 50 users) | p95 **79 ms**, p99 113 ms, 0% errors |
| Tests | **90** backend (unit, MockMvc through the real security chain, an 8-thread concurrency test), **77** frontend; CI runs them on every PR and fails if coverage drops below a module's floor |
| Bugs found by running the real stack | 5, each fixed in its own PR ([list](docs/time-management.md#found-by-integration-fixed-in-their-own-prs)) |

Load tests ran on a MacBook Pro (Intel) with Docker Desktop. Method and raw results:
[Performance](docs/performance.md). Coverage per module: [Testing](docs/testing.md).

## What I'd do next

- **Contention p95 is 755 ms**: losers call pricing before they find the room taken. Add a cheap
  unlocked overlap check so they fail fast, and keep the locked re-check for correctness.
- **End-to-end browser tests**: a Playwright run of the booking flow (login, search, book, change
  dates, cancel) in CI against the Docker stack. Today the pages are tested with a fake SDK.
- **Caching**: availability quotes and the FX rate are the hot path.
- **Real IdP** (OIDC, for example Keycloak): only `JwtService` changes.
- **Outbox and a queue** for notifications, when there is an async workflow to justify it.

## Run it (Docker - the supported way)

Prerequisites: Docker Desktop. Nothing else.

```bash
cp .env.example .env        # optional: real secrets
docker compose up --build   # first build ~5 min, then seconds
```

| What | URL |
|---|---|
| Web app | http://localhost:3000 |
| API (gateway) | http://localhost:8080 |
| Swagger - booking | http://localhost:8082/swagger-ui.html |
| Swagger - auth / pricing / fx | :8081 / :8083 / :8084 `/swagger-ui.html` |

Demo users (dev only):

| User | Password | Role | Can |
|---|---|---|---|
| `guest1` | `Guest123!` | GUEST (Dana Levi, guest #1) | search, book / view / edit / cancel **own** bookings |
| `guest2` | `Guest123!` | GUEST (John Smith, guest #2) | same, for guest #2 |
| `staff` | `Staff123!` | STAFF | everything above for **any** guest |
| `admin` | `Admin123!` | ADMIN | staff + **audit log** |

```bash
./scripts/smoke-test.sh     # end-to-end API check (needs curl + jq)
```

## Develop without Docker

Java 21, Maven 3.9+, Node 20+.

```bash
mvn install -DskipTests     # once: installs common-lib for single-module runs
mvn verify                  # all tests + coverage reports
```

Start `fx-service`, `pricing-service`, `booking-service`, `auth-service`, `gateway-service` with
`mvn -pl services/<name> spring-boot:run` (H2 in memory, no database needed).

<details>
<summary>Assignment notes (deliberate deviations)</summary>

| Assignment says | This project | Why |
|---|---|---|
| Entity Framework | **JPA / Hibernate + Flyway** (Java's ORM + migrations) | Same concepts on the Java/Spring stack ([ADR 1](docs/decisions.md)) |
| Static pricing, $100/night | **Base price = $100 equivalent** (370.00 ILS), then season x occupancy x live FX | Implements the *Pricing Microservice* bonus; set no seasons / one occupancy tier for static pricing |
| Bookings.TotalAmount | `total_amount_minor` (BIGINT) + `currency` + `fx_rate_used` | Integer money, no floating point ([Pricing & FX](docs/pricing-and-fx.md)) |
| Single microservice (Booking) | Booking + auth, pricing, fx behind a gateway | Gateway, pricing and RBAC bonuses; booking-service alone covers the core |

Full schema mapping: [Architecture - assignment mapping](docs/architecture.md#assignment-schema-mapping).

</details>

## Documentation

Everything else is in [`docs/`](docs/index.md) (served with `make docs`): architecture diagrams,
AuthN / AuthZ design, auditing, pricing & FX, API, tests, performance results, decisions.
