# Vendor Onboarding Tracker

## 1. Project Overview

**Vendor Onboarding Tracker** is a lightweight internal operations web application that replaces a shared regional onboarding spreadsheet. It tracks vendors across five sequential stages (`Contract Sent` → `Contract Signed` → `KYC Docs Received` → `KYC Verified` → `Active`), automatically surfaces stuck vendors without manual date entry, enforces valid stage transitions, and records an immutable, coordinator-attributed audit trail.

The entire application runs locally out of the box using an embedded SQLite database—**no external services, Docker containers, or cloud accounts are required**.

---

## 2. Spreadsheet Problems & How This Application Addresses Them

| #     | Spreadsheet Problem                                            | Operational Impact                                                                                                                                                       | How This Application Addresses It                                                                                                                                                                                                                                             |
| :---- | :------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1** | **Manual, untrustworthy `"Last Updated"` dates**               | Coordinators must remember to update dates by hand, and non-stage edits can overwrite them. Vendors sit in `KYC Docs Received` or `Contract Signed` for weeks unnoticed. | `stage_entered_at` is **system-managed** on the server. Elapsed duration and `isStuck` (`> 7 days` in non-`ACTIVE` stages) are computed automatically on read, sorted to the top of the queue, and highlighted via a one-click **Stuck** counter.                             |
| **2** | **In-place cell overwrites with zero audit history**           | Anyone can overwrite a `Stage` cell directly. When a record looks wrong, the team cannot tell _who_ changed it, _when_, _from which stage_, or _why_.                    | Direct cell editing is replaced by an explicit transition command (`PATCH /api/vendors/:id/stage`) that atomically updates current state and appends an immutable `vendor_stage_history` entry inside one SQLite `IMMEDIATE` transaction.                                     |
| **3** | **No workflow rules or multi-coordinator concurrency control** | Three coordinators work concurrently: someone can accidentally skip stages (`Contract Sent` → `Active`) or silently overwrite a colleague's update.                      | A shared state machine enforces `+1` sequential advances and `-1` audited rollbacks (requiring a reason note). **Optimistic locking** (`version` / `expectedVersion`) rejects stale writes with `409 Conflict`, reloads current state, and requires explicit re-confirmation. |

---

## 3. Features & Scope

### In Scope (Implemented)

- **Coordinator Sign-In:** Seeded coordinator picker backed by `HttpOnly` server session cookies (`8h` TTL) so every action is reliably attributed.
- **Operations Pipeline Dashboard:** Summary counters (`Total`, `In Progress`, `Stuck (> 7d)`, `Active`), ops-priority sorting, stage filter, and search across vendor name, region, or owner.
- **Validated Stage Transitions:** `+1` forward progression (optional note) and `-1` mistake-recovery rollback (mandatory reason note, preserving actual prior time spent in that stage when reverting an accidental advance).
- **Immutable Stage Audit History:** Per-vendor slide-over timeline displaying actor, timestamp, `previous_stage → new_stage`, transition/rollback badges, notes, and initial spreadsheet import markers.
- **Automatic Stuck Detection:** Visual row/badge highlighting for non-`ACTIVE` vendors exceeding the `7`-day threshold.

### Explicitly Out of Scope (Per Assignment Prompt)

- Vendor creation or deletion, and standalone CRUD on general vendor fields.
- User registration, password management, user administration, or production SSO.
- External Compliance review workflows, internal merchant activation systems, email/Slack notifications, real-time WebSocket push, or production deployment infrastructure.

---

## 4. Technology Stack

| Layer                          | Technology                                               | Purpose                                                                              |
| :----------------------------- | :------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| **Frontend (`apps/web`)**      | React 18, TypeScript, Vite, Tailwind CSS, TanStack Query | Single-page dashboard, cache invalidation, accessible modal & history drawer         |
| **Backend (`apps/api`)**       | Node.js, Express 4, TypeScript (`tsx`)                   | REST API, cookie session middleware, transactional service & SQLite repositories     |
| **Shared (`packages/shared`)** | Pure TypeScript, Zod                                     | Single source of truth for stages, transition table, stuck policy, schemas, and DTOs |
| **Database**                   | SQLite via `better-sqlite3` (WAL + Foreign Keys)         | Zero-setup persistent local storage + isolated `:memory:` integration test databases |
| **Quality & Testing**          | Vitest, Supertest, ESLint 9, Prettier                    | Unit, transactional service, modal conflict-state, and multi-session HTTP tests      |

---

## 5. Prerequisites & Quick Start

### Prerequisites

- **Node.js** `>= 20.0.0` (`v20.12+` for optional `.env` file loading; tested on `v22`)
- **npm** `>= 10`
- No external database or Docker service required.

### Install & Run

```bash
# 1. Install all workspace dependencies and build @vot/shared
npm ci

# 2. Start Express API (http://localhost:3001) and Vite Web UI (http://localhost:5173)
npm run dev
```

Open **http://localhost:5173** in your browser. On first startup, `apps/api/data/vendor-tracker.db` is created automatically and seeded with `3` coordinators and `8` representative vendors.

### Verification Commands

All commands run from the repository root:

```bash
npm run test        # Run all 53 unit, service, modal-state, and API integration tests
npm run lint        # Run ESLint across shared, api, and web workspaces
npm run typecheck   # Run strict TypeScript type-checking across all workspaces
npm run build       # Build production bundles for @vot/shared, @vot/api, and @vot/web
```

### Optional Database Reset (Destructive)

```bash
npm run db:reset
```

> **Destructive operation:** `npm run db:reset` permanently deletes `apps/api/data/vendor-tracker.db` (along with `-wal` and `-shm` files), erasing all local stage transitions and audit history before re-seeding fresh demo data relative to the current clock (or `FIXED_NOW` if configured in `.env`). Stop `npm run dev` before running `db:reset` on Windows so SQLite file handles are released.

---

## 6. Seeded Accounts & 2-Minute Demo Workflow

### Seeded Ops Coordinator Accounts

Select any account on the sign-in screen (no password required in demo mode):

| Display Name | Username | Assigned Seeded Vendors                                                                                                 |
| :----------- | :------- | :---------------------------------------------------------------------------------------------------------------------- |
| **Linh**     | `linh`   | _Company A_ (`Active`, 40d), _Company C_ (`Contract Signed`, 5d), _Company G_ (`Contract Sent`, 6d 18h)                 |
| **Huy**      | `huy`    | _Company B_ (`KYC Docs Received`, **15d 4h — Stuck**), _Company E_ (`KYC Docs Received`, **12d 2h — Stuck**)            |
| **Mai**      | `mai`    | _Company D_ (`KYC Verified`, 3d), _Company F_ (`Contract Sent`, 2d), _Company H_ (`Contract Signed`, **9d 6h — Stuck**) |

### Recommended Demo Workflow

1. **Sign in:** Open `http://localhost:5173` and sign in as **Linh**.
2. **Inspect stuck vendors:** Notice **Stuck (> 7d)** highlights `3` vendors (_Company B_, _Company E_, _Company H_) sorted to the top, while _Company A_ (`Active` for `40d`) is marked **Completed**, not stuck.
3. **Advance a stuck vendor:** Click the **Stuck (> 7d)** counter card, click **Update stage** on _Company B_, and advance to `KYC Verified` with note `"Re-uploaded business license approved"`. Its timer resets to `Just now`, its dashboard note updates, and the stuck badge clears.
4. **Verify audit history:** Click **History** on _Company B_ to view the attributed transition (`Linh`, timestamp, `KYC Docs Received → KYC Verified`, note) above the `Initial Spreadsheet Import` entry preserving the original spreadsheet note.
5. **Test concurrent update protection:** Open a second incognito window signed in as **Huy**. Open **Update stage** on the same vendor in both windows. Saving in Window 1 succeeds; saving in Window 2 returns `409 Conflict`, automatically loads the updated stage, clears the stale target selection, and asks **Huy** to re-select and confirm.

---

## 7. System Architecture & Workflow Diagrams

### High-Level Architecture

```mermaid
flowchart TB
  subgraph web["apps/web (React + Vite + TanStack Query)"]
    direction LR
    UI["LoginPage & VendorsPage"] --> Hooks["Query & Mutation Hooks"] --> Client["Fetch API Client"]
  end

  subgraph shared["packages/shared (Pure TypeScript + Zod)"]
    direction LR
    Workflow["Stages & Transition Rules"] --- Stuck["Stuck Policy & Duration"] --- Contracts["Zod Schemas & DTOs"]
  end

  subgraph api["apps/api (Express + better-sqlite3)"]
    Routes["Routes & Middleware"] --> AuthSvc["AuthService"]
    Routes --> VendorSvc["VendorService"]
    AuthSvc --> SessionStore["InMemorySessionStore (8h TTL)"]
    AuthSvc --> Repos["SQLite Repositories"]
    VendorSvc --> Repos
    Repos --> SQLite[("SQLite (WAL + Foreign Keys)")]
    SessionStore --> Clock["Injectable Clock"]
    VendorSvc --> Clock
  end

  Client -- "JSON + HttpOnly Session Cookie (/api)" --> Routes
  web -. "imports" .-> shared
  api -. "imports" .-> shared
```

### Vendor Stage State Machine

```mermaid
stateDiagram-v2
  [*] --> CONTRACT_SENT : Seeded / Deal Agreed
  CONTRACT_SENT --> CONTRACT_SIGNED : Advance (+1)
  CONTRACT_SIGNED --> KYC_DOCS_RECEIVED : Advance (+1)
  KYC_DOCS_RECEIVED --> KYC_VERIFIED : Advance (+1)
  KYC_VERIFIED --> ACTIVE : Advance (+1)

  CONTRACT_SIGNED --> CONTRACT_SENT : Rollback (-1, note required)
  KYC_DOCS_RECEIVED --> CONTRACT_SIGNED : Rollback (-1, note required)
  KYC_VERIFIED --> KYC_DOCS_RECEIVED : Rollback (-1, note required)
  ACTIVE --> KYC_VERIFIED : Rollback (-1, note required)
```

---

## 8. Database Model

Defined in [`apps/api/src/database/schema.sql`](apps/api/src/database/schema.sql) with `PRAGMA foreign_keys = ON` and SQL `CHECK` constraints:

```mermaid
erDiagram
  users ||--o{ vendors : "assigned owner (coordinator_id)"
  users |o--o{ vendor_stage_history : "actor (changed_by)"
  vendors ||--o{ vendor_stage_history : "audit trail (vendor_id)"

  users {
    TEXT id PK
    TEXT username UK
    TEXT name
  }

  vendors {
    TEXT id PK
    TEXT name
    TEXT region
    TEXT stage "CHECK 5 stages"
    TEXT stage_entered_at "UTC ISO-8601"
    TEXT coordinator_id FK
    TEXT notes "nullable"
    INTEGER version "CHECK >= 1"
  }

  vendor_stage_history {
    INTEGER id PK "AUTOINCREMENT"
    TEXT vendor_id FK
    TEXT previous_stage "NULL on initial import"
    TEXT new_stage "CHECK 5 stages"
    TEXT changed_by FK "NULL on initial import"
    TEXT note "nullable"
    TEXT changed_at "UTC ISO-8601"
  }
```

- **Storage invariants:** `vendors` is indexed on `(stage, stage_entered_at)`; `vendor_stage_history` is strictly append-only, enforces `CHECK ((previous_stage IS NULL) = (changed_by IS NULL))` so only initial seed imports omit `previous_stage` and `changed_by`, and is indexed on `(vendor_id, changed_at DESC, id DESC)`.

---

## 9. Technical Decisions & Assumptions

### Key Technical Decisions

1. **Current-State Projection + Append-Only Audit Table in One `IMMEDIATE` Transaction:** Keeps dashboard reads `O(1)` and enables simple row-version locking while guaranteeing `vendors` and `vendor_stage_history` can never diverge if a write fails partway through.
2. **Sequential `+1` Advance & `-1` Rollback With SLA Timer Preservation:** Blocks accidental multi-stage jumps (`422`), permits single-step mistake recovery only with a mandatory reason note, and reconstructs actual prior elapsed time spent in the target stage from audit history on rollback (excluding time spent in subsequent stages) so reverting an accidental advance neither erases stuck-vendor SLA visibility nor falsely counts later-stage time.
3. **Server-Derived Attribution:** Clients submit `{ newStage, expectedVersion, note? }` only; `changed_by`, `previous_stage`, and `changed_at` come strictly from the server session, persisted row state, and injected `Clock`.
4. **Shared Contracts & Embedded SQLite:** `@vot/shared` prevents frontend/backend drift on stage labels, rules, and DTOs, while `better-sqlite3` provides real ACID persistence without Docker setup friction.

### Business & Technical Assumptions

- **Failed KYC Review:** When Compliance rejects KYC documents, the vendor remains in `KYC Docs Received`—no stage transition occurs and `stage_entered_at` is unchanged, so vendors waiting too long on document re-upload (e.g., _Company B_) are flagged as stuck.
- **Stuck Threshold Semantics:** Stuck is defined as remaining in a non-`ACTIVE` stage for **strictly more than 7 days** (`elapsedMs > 7 * 86_400_000`). Exactly `7.0` days is not stuck; `ACTIVE` is a terminal completed state and is never stuck.
- **Queue Coverage Across Coordinators:** Each vendor displays an assigned owner (`coordinator_id`), while any authenticated coordinator can progress or roll back a vendor when covering the shared regional queue.
- **Honest Seed History:** Seeded vendors start with a single `"Imported from onboarding spreadsheet"` history marker (`previous_stage = NULL`, `changed_by = NULL`) rather than fabricated coordinator transitions.

---

## 10. Testing Strategy

Automated tests (`53` tests across `6` suites) focus on the highest-risk business rules, boundary conditions, and multi-coordinator failure modes:

| Area & Suite                                                                                               | What We Test                                                                                                                         | Why It Matters                                                                                                                        |
| :--------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| **Stage rules**<br>[`workflow.test.ts`](packages/shared/tests/workflow.test.ts)                            | All `25` `from → to` stage pairs: only `+1` advance or `-1` rollback (with a non-empty reason) is allowed                            | Skipped stages and unexplained reverts are the exact errors that corrupt the shared spreadsheet                                       |
| **Stuck boundaries**<br>[`stuck.test.ts`](packages/shared/tests/stuck.test.ts)                             | `7d - 1ms` and exact `7.0d` are not stuck; `7d + 1ms` is stuck; `Active` (`40d`) is never stuck                                      | Off-by-one stuck flags cause coordinators to miss real bottlenecks or chase completed vendors                                         |
| **Rollback timing & DB atomicity**<br>[`vendor.service.test.ts`](apps/api/tests/vendor.service.test.ts)    | Rollbacks preserve real time spent in the target stage (ignoring later-stage days); failed history writes roll back the stage update | Fixing a misclick must not hide a stuck vendor or falsely flag a healthy one, and current stage must never diverge from audit history |
| **Storage constraints**<br>[`database.test.ts`](apps/api/tests/database.test.ts)                           | Idempotent startup seeding and SQLite `CHECK` constraints on valid stages and transition attribution                                 | Protects stored audit integrity even if a future code path bypasses service validation                                                |
| **Auth, attribution & concurrency**<br>[`api.integration.test.ts`](apps/api/tests/api.integration.test.ts) | `401` guard, `8h` session expiry, server ignoring forged `changedBy`/`changedAt`, and two coordinators racing (`200` then `409`)     | Three coordinators share the queue—attribution must be trustworthy and concurrent edits must never silently overwrite each other      |
| **Conflict modal UX**<br>[`stage-modal-state.test.ts`](apps/web/tests/stage-modal-state.test.ts)           | Safe `+1` default selection (never pre-selecting rollback on `Active`) and clearing stale selection after a `409` refresh            | Prevents a coordinator from accidentally double-advancing a vendor based on stale screen data                                         |

_Not covered (3-hour scope trade-off): rendered React component DOM tests and browser E2E._

---

## 11. Limitations, Trade-Offs & Production Improvements

### Limitations & Trade-Offs (3-Hour Scope)

- **In-memory session store & passwordless picker:** Ideal for local multi-coordinator evaluation, but restarting the API clears active login cookies (SQLite vendor and audit rows remain persisted).
- **Single global `7`-day stuck threshold:** Configured globally (`STUCK_THRESHOLD_DAYS`) rather than per-stage SLAs.
- **Transition-coupled `vendors.notes`:** Notes update atomically during stage transitions; standalone note editing without a stage change was omitted to keep scope small and avoid muddying `stage_entered_at`.
- **Unit/integration tests over browser E2E:** Prioritized fast deterministic Vitest + Supertest suites and pure modal-state unit tests over Playwright browser setup.

### Production Improvements

1. **Per-stage SLA policy configuration** (e.g., `Contract Sent`: 3d, `KYC Docs Received`: 2d Compliance SLA) with warning ("approaching stuck") and breach states.
2. **Non-transition timeline events** (e.g., logging _"KYC rejected by Compliance — blurry ID"_ without changing stage or resetting `stage_entered_at`).
3. **Scheduled stuck-vendor alerts** via daily Slack/email digests grouped by region and assigned coordinator.
4. **OIDC SSO, CSRF/Origin hardening, RBAC, and PostgreSQL** with cursor pagination and server-side filtering for high vendor volume.
5. **Playwright E2E tests** automating the two-browser `409 Conflict` UI flow in CI.

---

## 12. Requirements Status

| Requirement                                          |  Status   | Notes                                                                                             |
| :--------------------------------------------------- | :-------: | :------------------------------------------------------------------------------------------------ |
| **1. Coordinator Login & Active User Attribution**   | Completed | Seeded coordinator picker + `HttpOnly` session cookie + `401` API guard                           |
| **2. View Vendors & Current Onboarding Status**      | Completed | `8` seeded vendors, stage badge (`1/5`–`5/5`), time in stage, owner, notes, filters               |
| **3. Update Vendor Stage & View Audit History**      | Completed | Validated `+1` / `-1` transitions, atomic SQLite audit log, slide-over history drawer             |
| **4. Automatically Identify Stuck Vendors (`> 7d`)** | Completed | System-managed `stage_entered_at`, automatic stuck badges, top-of-queue sorting                   |
| **Write-Up & Automated Tests**                       | Completed | Full architecture/trade-off write-up + `53` automated tests across `6` suites                     |
| **Incomplete Mandatory Requirements**                |   None    | All core assignment requirements are complete; out-of-scope production items listed in Section 11 |

---

## 13. AI-Assistance Disclosure

AI coding assistants were used for workspace scaffolding, UI/test boilerplate generation, code-review edge-case verification, and documentation refinement. All domain rules, SQLite schema constraints, transactional and optimistic-concurrency semantics, and automated test assertions were reviewed and verified end-to-end against the assignment requirements.
