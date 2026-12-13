# Automated Test & Verification Report

All test suites were executed against real PostgreSQL 16.6 databases (`event_booking` and `event_booking_test`) after the final code edit.

## 1. Summary

| Suite | Tooling | Files | Passed | Failed | Duration |
| :--- | :--- | ---: | ---: | ---: | ---: |
| Backend Unit, Integration & Concurrency | Vitest + Supertest + PostgreSQL | 6 | 41 | 0 | 26.12s |
| Frontend Component & Flow Tests | Vitest + React Testing Library | 5 | 15 | 0 | 16.18s |
| Full-Stack End-to-End (17 Scenarios) | Playwright + Chrome + Live Stack | 1 | 1 | 0 | 38.5s |

## 2. Backend Test Suite (`npm --prefix backend run test:coverage`)

- **Command**: `vitest run --coverage`
- **Test Files**:
  - `tests/unit/auth.middleware.test.ts` — 3 passed (RBAC `authorize` middleware allow/403/401 paths)
  - `tests/integration/auth.register.test.ts` — 6 passed (email normalization, bcrypt hashing, hash omission, duplicate rejection, validation, admin-elevation prevention)
  - `tests/integration/auth.login.test.ts` — 8 passed (JWT issuance, wrong password/email 401, payload validation, `/api/auth/me`, missing/malformed/expired token handling)
  - `tests/integration/events.test.ts` — 12 passed (admin create/update/delete/add-seats, non-admin 403, duplicate event code 409, search & filters, pagination, past-event exclusion, capacity-vs-booking consistency, booking-history deletion guard, stats & detail endpoints)
  - `tests/integration/bookings.test.ts` — 9 passed (single/multi-ticket booking, historical price retention after event price updates, invalid/negative/decimal ticket rejection, insufficient seats 409, past event 409, unauthenticated 401, `GET /api/bookings/me` isolation, owner cancellation, intruder 403, double-cancel 409, post-start cancel 409, mid-transaction rollback)
  - `tests/integration/concurrency.test.ts` — 3 passed (5 available seats with concurrent 4 + 3 requests -> strictly `[201, 409]`; 3 available seats with 10 simultaneous 1-ticket requests -> strictly 3 confirmed, 7 rejected; 5 simultaneous cancellations on one booking -> strictly 1 confirmed, 4 rejected, seats restored once)
- **V8 Coverage**:
  - Statements: **88.18%**
  - Branches: **80.91%**
  - Functions: **96.10%**
  - Lines: **88.18%**

## 3. Frontend Test Suite (`npm --prefix frontend run test:coverage`)

- **Command**: `vitest run --coverage`
- **Test Files**:
  - `src/test/AuthPages.test.tsx` — 3 passed (registration validation & mismatched passwords, successful registration redirect, login validation & API error banner)
  - `src/test/HomePage.test.tsx` — 3 passed (loading skeleton -> event cards, sold-out disabled Book button, search/category query execution, API error alert)
  - `src/test/BookingFlows.test.tsx` — 4 passed (disabled booking when unauthenticated, disabled booking when sold out, Event Details → SeatSelectionPage interactive seat toggling/disabled occupied seats/dynamic total/confirmation, My Bookings history & cancellation confirmation dialog)
  - `src/test/AdminRouteAndDashboard.test.tsx` — 3 passed (unauthenticated redirect to login, regular USER blocked with Access Restricted, ADMIN stats & event table rendering)
  - `src/test/ThemeToggle.test.tsx` — 2 passed (light/dark toggle, `html.dark` class updates, `localStorage` persistence & mount restoration)
- **V8 Coverage**:
  - Statements: **74.62%**
  - Branches: **70.40%**
  - Functions: **47.40%**
  - Lines: **74.62%**

## 4. End-to-End Playwright Verification (`npm run test:e2e`)

- **Spec**: `e2e/app.spec.ts` running against Express (`localhost:5000`), PostgreSQL 16.6, and Vite React (`localhost:5173`) in Google Chrome.
- **Verified Flow**:
  1. Homepage discovery & mobile responsive menu (`390x844` and `1440x900`).
  2. Admin login, event creation (`E2E-*`), and seat expansion (`+5` -> `15 / 15`).
  3. Regular user registration, login, and `/admin` RBAC restriction check.
  4. Event search, event detail inspection, redirect to interactive seat map (`/events/:id/seats`), selecting 4 available seats (`$500.00` total), booking confirmation modal, and verifying `11 / 15` open + `4` occupied seats.
  5. `My Bookings` display with historical total (`$500.00`) and `CONFIRMED` status.
  6. Cross-user cancellation denial (`403`), regular-user event creation denial (`403`).
  7. Owner cancellation via confirmation dialog (`CANCELLED`, `4 seats restored`, `15 / 15` remaining) and double-cancellation rejection (`409`).
  8. Simultaneous live HTTP overbooking check (`9` + `8` on `15` available seats -> `[201, 409]`).

## 5. Build, Lint & Formatting Checks

- `npm --prefix backend run lint` — Passed (0 errors, 0 warnings)
- `npm --prefix frontend run lint` — Passed (0 errors, 0 warnings)
- `npm run build` (`tsc -p tsconfig.json` + `tsc -b && vite build`) — Passed
- `npm --prefix backend run format:check` & `npm --prefix frontend run format:check` — Passed
