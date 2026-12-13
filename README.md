# StagePass — Event Ticket Booking System

A full-stack Event Ticket Booking System built for the **Incubyte TDD Kata: Event Ticket Booking System** assessment using Node.js, TypeScript, Express, PostgreSQL, Prisma ORM, React, Vite, and Tailwind CSS, developed strictly with Test-Driven Development (Red-Green-Refactor) and row-level PostgreSQL concurrency control.

---

## 1. Project Overview

**StagePass** enables event organizers (Admins) to publish and manage upcoming events, adjust capacities, and monitor ticket inventory, while attendees (Users) can discover upcoming events, filter by category/venue/price/date, reserve tickets atomically, review historical booking receipts, and cancel eligible bookings before an event begins.

## 2. Problem Statement

Ticket booking systems must protect against race conditions, inconsistent capacity state, unauthorized mutations, and historical price tampering. When two users simultaneously request the last remaining seats, naive read-then-write database logic can oversell capacity (`available_seats < 0`). Similarly, double-clicks on cancellation can restore seats twice, and later ticket price edits must never alter already-confirmed receipts. StagePass solves these invariants at both the application transaction layer and the PostgreSQL schema constraint layer.

## 3. Key Features

- **JWT Authentication & RBAC**: Secure registration (`bcrypt`), login (`jsonwebtoken`), password normalization, rate-limited auth routes, and backend-enforced `USER` / `ADMIN` role authorization.
- **Event Discovery & Advanced Search**: Upcoming-only public listings by default, pagination, sorting, keyword search, category pills, venue matching, price-range, and date-range filters validated with Zod.
- **Transactional Ticket Booking**: Atomic seat validation and deduction inside PostgreSQL row-locked (`SELECT ... FOR UPDATE`) transactions, saving immutable `totalPrice` snapshots.
- **Safe Booking Cancellation**: Owner-only, pre-start cancellation guarded against double-cancellation and seat over-restoration.
- **Admin Management Console**: Overview metrics, event creation/editing/deletion (preserving booking history via `ON DELETE RESTRICT` + `409` guard), capacity validation, and atomic seat additions.
- **Modern Responsive SPA**: Built with React, TypeScript, Tailwind CSS, React Query, React Hook Form, Zod, Axios, and Lucide icons.

## 4. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Node.js 20, TypeScript, Express.js, PostgreSQL 16, Prisma ORM, `jsonwebtoken`, `bcrypt`, `zod`, `helmet`, `cors`, `express-rate-limit` |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Axios, Lucide React |
| **Testing** | Vitest, Supertest, React Testing Library, `@testing-library/user-event`, Playwright |
| **Tooling** | Git, ESLint, Prettier, Docker Compose |

## 5. Architecture Explanation

The backend (`backend/src/`) enforces clean layered separation of concerns:

```
HTTP Request
   │
   ▼
Routes (src/routes/)             ── Endpoint definitions & middleware wiring
   │
   ▼
Middleware (src/middleware/)     ── JWT auth, RBAC authorize, Zod validation, rate limiting, error handling
   │
   ▼
Controllers (src/controllers/)   ── HTTP request parsing & standardized JSON response formatting
   │
   ▼
Services (src/services/)         ── Domain rules & DTO mapping
   │
   ▼
Repositories (src/repositories/) ── Prisma & PostgreSQL row-locked transactional data access
   │
   ▼
PostgreSQL 16 (Prisma ORM)
```

Detailed architectural notes are also documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 6. Database Schema

Defined in [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma) and [`backend/prisma/migrations/20261213132148_init/migration.sql`](backend/prisma/migrations/20261213132148_init/migration.sql):

- **`users`**: `id` (UUID PK), `name`, `email` (unique, normalized lowercase), `password_hash`, `role` (`USER` | `ADMIN`), `created_at`, `updated_at`.
- **`events`**: `id` (UUID PK), `event_code` (unique), `name`, `description`, `venue`, `category`, `date_time` (indexed), `ticket_price` (`DECIMAL(10, 2)`), `total_seats`, `available_seats`, `created_at`, `updated_at`.
  - PostgreSQL `CHECK` constraints: `total_seats > 0`, `available_seats >= 0 AND available_seats <= total_seats`, `ticket_price >= 0`.
- **`bookings`**: `id` (UUID PK), `user_id` (FK -> `users.id`, `ON DELETE RESTRICT`), `event_id` (FK -> `events.id`, `ON DELETE RESTRICT`), `tickets`, `total_price` (`DECIMAL(10, 2)`), `status` (`CONFIRMED` | `CANCELLED`), `booked_at`, `cancelled_at`, `created_at`, `updated_at`.
  - PostgreSQL `CHECK` constraints: `tickets >= 1`, `total_price >= 0`, `(status = 'CONFIRMED' AND cancelled_at IS NULL) OR (status = 'CANCELLED' AND cancelled_at IS NOT NULL)`.

## 7. API Documentation

All endpoints return a consistent JSON envelope:

- **Success**: `{ "success": true, "message": "...", "data": { ... } }`
- **Error**: `{ "success": false, "message": "...", "error": { "code": "...", "details": [...] } }`

### Authentication

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public (Rate-limited) | Register a regular `USER` account |
| `POST` | `/api/auth/login` | Public (Rate-limited) | Authenticate and receive JWT + user profile |
| `GET` | `/api/auth/me` | Authenticated | Return current authenticated user |

### Events

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | Public (`includePast` Admin-only) | List upcoming events with pagination & sorting |
| `GET` | `/api/events/search` | Public | Filter by `q`, `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `GET` | `/api/events/:id` | Public | Get event details by UUID |
| `GET` | `/api/events/stats` | Admin only | Aggregate dashboard metrics |
| `POST` | `/api/events` | Admin only | Create event with unique `eventCode` |
| `PUT` | `/api/events/:id` | Admin only | Update event; preserves booking capacity & historical booking totals |
| `DELETE` | `/api/events/:id` | Admin only | Delete eligible event; returns `409 EVENT_HAS_BOOKINGS` if bookings exist |
| `POST` | `/api/events/:id/add-seats` | Admin only | Atomically increment `totalSeats` and `availableSeats` |

### Bookings

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/events/:id/book` | Authenticated | Book `tickets` (`>= 1` integer) in an atomic row-locked transaction |
| `GET` | `/api/bookings/me` | Authenticated | Retrieve authenticated user's bookings (newest first) |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel before event start and atomically restore seats |

## 8. Authentication & Authorization

- Passwords are hashed with `bcrypt` (10 salt rounds) and never exposed in any API response.
- Public registration strictly assigns `Role.USER` regardless of client payload.
- JWT tokens (`Authorization: Bearer <token>`) are verified on every protected request, and `authenticate` re-verifies the user record in PostgreSQL.
- `authorize('ADMIN')` protects all administrative mutation and stats endpoints on the backend (`403 Forbidden` for regular users).
- **First Admin Initialization**: Admins are never registered publicly. Instead, configure `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `backend/.env` and run `npm --prefix backend run seed`.

## 9. Booking Workflow

1. Authenticated user selects ticket quantity (`>= 1` whole number) and confirms in the modal.
2. Backend validates UUID and positive integer payload via Zod.
3. Inside `prisma.$transaction`, PostgreSQL acquires `FOR UPDATE` on the `events` row.
4. Verifies event exists (`404`), `date_time > NOW()` (`409 PAST_EVENT`), and `available_seats >= tickets` (`409 INSUFFICIENT_SEATS`).
5. Atomically decrements `available_seats`, calculates `total_price = ticket_price * tickets` using exact `Prisma.Decimal` arithmetic, and inserts a `CONFIRMED` booking.

## 10. Cancellation Workflow

1. Booking owner clicks **Cancel Booking** in `My Bookings` and confirms in the dialog.
2. Inside `prisma.$transaction`, PostgreSQL acquires `FOR UPDATE` on the `bookings` row first, then the parent `events` row.
3. Verifies booking exists (`404`), caller owns booking (`403 FORBIDDEN`), booking is not already `CANCELLED` (`409 BOOKING_ALREADY_CANCELLED`), and event has not started (`409 EVENT_ALREADY_STARTED`).
4. Marks booking `CANCELLED` with `cancelled_at = NOW()` and atomically restores `tickets` to `available_seats` while asserting `available_seats <= total_seats`.

## 11. Transaction & Concurrency Strategy

To eliminate Time-Of-Check-to-Time-Of-Use (TOCTOU) race conditions:

- **Pessimistic Row-Level Locking (`SELECT ... FOR UPDATE`)**: Concurrent booking transactions targeting the *same* event serialize at the PostgreSQL row lock without blocking bookings for other events. When 5 seats remain and User A requests 4 while User B requests 3 simultaneously, PostgreSQL allows one transaction to commit (`available_seats = 1`) and forces the waiting transaction to read the committed row and fail cleanly with `409 INSUFFICIENT_SEATS`.
- **Consistent Lock Ordering**: Cancellation acquires locks in `bookings -> events` order, while booking/editing acquires only `events`, eliminating lock-cycle deadlocks.
- **Database-Level `CHECK` Constraints**: Even if a bug were introduced in application code, PostgreSQL physically prevents `available_seats < 0`, `available_seats > total_seats`, or `tickets < 1`.

## 12. TDD Methodology

Development followed **Red-Green-Refactor** cycles with tests written and executed to verify failure (`RED`) before implementing features (`GREEN`) and cleaning up (`REFACTOR`), reflected directly in the Git commit history:

1. `test: add user registration integration tests` (RED) -> `feat: implement user registration endpoint` (GREEN)
2. `test: add login, JWT, and RBAC middleware tests` (RED) -> `feat: implement JWT authentication and RBAC middleware` (GREEN)
3. `test: add event management integration tests` (RED) -> `feat: implement event management APIs` (GREEN)
4. `test: add booking, cancellation, and concurrency integration tests` (RED) -> `feat: implement transactional ticket booking and cancellation` (GREEN)

## 13. Testing Instructions

Ensure PostgreSQL is running and both development (`event_booking`) and test (`event_booking_test`) databases are migrated:

```bash
# Backend unit, integration, and real PostgreSQL concurrency tests
npm --prefix backend test
npm --prefix backend run test:coverage

# Frontend Vitest + React Testing Library tests
npm --prefix frontend test
npm --prefix frontend run test:coverage

# Full-stack Playwright End-to-End tests (starts backend & frontend automatically)
npm run test:e2e

# Linting & Production Builds
npm run lint
npm run build
```

## 14. Actual Test Results

All suites passed after the final code changes (full details in [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md)):

- **Backend (`vitest run --coverage`)**: **6 test files passed, 41/41 tests passed** (Statements: **88.18%**, Branches: **80.91%**, Functions: **96.10%**, Lines: **88.18%**).
- **Frontend (`vitest run --coverage`)**: **5 test files passed, 15/15 tests passed** (Statements: **74.62%**, Branches: **70.40%**, Functions: **47.40%**, Lines: **74.62%**).
- **End-to-End (`playwright test`)**: **1/1 suite passed** verifying all 17+ live workflow steps (Dark/Light theme toggle, Admin create/add-seats, User register/login, search, interactive seat selection `/events/:id/seats`, booking modal, My Bookings, cross-user 403, cancel + seat restoration, double-cancel 409, concurrent live overbooking guard, mobile viewport).
- **Lint & Builds**: `eslint .` (0 errors/warnings) and `tsc` + `vite build` passed cleanly across both packages.

## 15. Installation Prerequisites

- Node.js `v20.x` or higher & npm `v10+`
- PostgreSQL `16+` (or Docker Desktop / Docker Compose)
- Google Chrome (for Playwright E2E tests)

## 16. Environment Configuration

Copy the example environment files and customize values:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

`backend/.env.example` variables:
- `DATABASE_URL` — PostgreSQL connection string
- `JWT_SECRET` — Minimum 16-character secret key for JWT signing
- `JWT_EXPIRES_IN` — Token lifetime (e.g. `1d`)
- `PORT` — Backend HTTP port (`5000`)
- `NODE_ENV` — `development`, `test`, or `production`
- `CLIENT_URL` — Allowed CORS origin (`http://localhost:5173`)
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` — Initial admin credentials for seeding

For backend integration tests, create `backend/.env.test` pointing to a separate test database (e.g., `event_booking_test`).

## 17. Database Setup & Migrations

### Option A: Docker Compose (Recommended)

```bash
docker compose up -d
```

### Option B: Local PostgreSQL

Create databases `event_booking` and `event_booking_test` and point `DATABASE_URL` in `backend/.env` and `backend/.env.test` accordingly.

### Run Migrations & Seed

```bash
# Install all dependencies
npm run install:all

# Apply migrations & generate Prisma Client
npm --prefix backend run prisma:migrate:deploy
npm --prefix backend run prisma:generate

# Initialize the first Admin account only:
npm --prefix backend run seed

# Or initialize Admin + 6 sample upcoming demo events:
npm --prefix backend run seed:demo
```

## 18. Backend & Frontend Execution

Run in separate terminals from the repository root:

```bash
# Terminal 1: Start Express API (http://localhost:5000)
npm run dev:backend

# Terminal 2: Start Vite React SPA (http://localhost:5173)
npm run dev:frontend
```

## 19. Screenshots of the Application

### Event Discovery Homepage (Desktop — Light Theme)
![Homepage Event Discovery Light Theme](screenshots/01-homepage-discovery.png)

### Event Discovery Homepage (Desktop — Dark Theme)
![Homepage Event Discovery Dark Theme](screenshots/02-homepage-dark.png)

### Event Details & Interactive Booking CTA
![Event Details](screenshots/03-event-details.png)

### Interactive Seat Selection Map
![Interactive Seat Selection](screenshots/04-seat-selection.png)

### Booking Confirmation Modal
![Booking Confirmation Modal](screenshots/05-booking-confirm-modal.png)

### My Bookings & Cancellation View
![My Bookings](screenshots/06-my-bookings.png)

### Admin Management Dashboard
![Admin Dashboard](screenshots/07-admin-dashboard.png)

### Mobile Responsive Layout (390px)
![Mobile Homepage](screenshots/08-mobile-homepage.png)

---

## My AI Usage

### AI Tools Used
- **Antigravity (Gemini)**: Used as an AI software engineering assistant throughout the assessment inside the local workspace.

### How AI Assisted Development
- **Requirements & Architecture**: Extracted and cross-checked requirements from the assessment PDF into `docs/REQUIREMENTS_CHECKLIST.md` and `docs/ARCHITECTURE.md`, structured the layered backend (`routes -> controllers -> services -> repositories`) and Prisma schema.
- **TDD Implementation**: Authored failing Vitest/Supertest integration tests (`RED`) before generating repository, service, validator, and controller layers (`GREEN`) for Auth, Events, Bookings, Cancellations, and Concurrency.
- **Frontend Engineering**: Generated reusable Tailwind UI components, React Hook Form + Zod forms, TanStack Query hooks, and React Testing Library tests.
- **Documentation & Verification**: Assisted with generating Playwright end-to-end verification tests, compiling `README.md`, and documenting test reports.

### Manual Review, Debugging & Limitations Encountered
- **Windows Native Build Issue (`bcrypt`)**: Initial `npm install` failed on `bcrypt@5.1.1` because `node-pre-gyp` hit `ECONNRESET` downloading Windows prebuilt binaries and lacked local C++ build tools. Investigated npm metadata and switched to `bcrypt@^6.0.0`, which uses `node-gyp-build` with prebuilt N-API binaries bundled in the npm tarball.
- **IPv6 DNS Resolution & Schannel CRL Checks**: Local Windows TLS/IPv6 network behavior caused curl CRL revocation errors and slow npm fetches; resolved by using IPv4-first DNS resolution and `--ssl-no-revoke` when fetching local PostgreSQL binaries.
- **TypeScript Strict Type Refinement**: `validate.ts` initially used `ZodSchema<T>`, causing `tsc` errors when schemas used `.default()` or `.transform()`. Refined the middleware signature to `z.ZodType<T, z.ZodTypeDef, unknown>`.
- **Testing & Visual Verification**: Fixed React Testing Library label ambiguity caused by password visibility toggle buttons, fixed Playwright strict-mode locators inside modal dialogs, and visually inspected captured screenshots to refine above-the-fold hero spacing and prevent line-wrapping in Admin table seat/price columns.

### Validation & Impact Reflection
- Every generated endpoint, PostgreSQL constraint, concurrency guarantee, and frontend workflow was validated by running real tests (`Vitest`, `Supertest`, `React Testing Library`, `Playwright`) against a live PostgreSQL 16.6 server.
- AI acceleration was strongest for boilerplate scaffolding, comprehensive edge-case test generation, and systematic refactoring, while strict TDD assertions, visual screenshot review, and compiler checks ensured correctness rather than blindly trusting initial generated code.

---

## 20. Known Limitations

- **Single-Node Rate Limiting**: `express-rate-limit` currently uses the default in-memory store; horizontally scaled deployments should plug in a shared Redis store.
- **Currency Formatting**: Frontend displays prices in USD (`$`) via `Intl.NumberFormat('en-US', ...)`; multi-currency localization can be added via a currency field on `Event`.
- **Event Deletion Policy**: Events with existing bookings (`CONFIRMED` or `CANCELLED`) return `409 EVENT_HAS_BOOKINGS` instead of cascading deletes so historical booking receipts remain intact.
