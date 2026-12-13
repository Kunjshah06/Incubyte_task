# Requirements-to-Implementation Checklist

Derived from the **Incubyte TDD Kata: Event Ticket Booking System Assessment PDF** (primary source of truth) and project engineering specifications.

## 1. Database & Persistence (PostgreSQL + Prisma ORM)
- [x] Persistent PostgreSQL database (no in-memory database)
- [x] Prisma schema with `User`, `Event`, and `Booking` models + `Role` (`USER`, `ADMIN`) and `BookingStatus` (`CONFIRMED`, `CANCELLED`) enums
- [x] Unique constraints on `User.email` and `Event.eventCode`
- [x] Foreign key relationships (`Booking.userId -> User.id`, `Booking.eventId -> Event.id`) with `ON DELETE RESTRICT` to protect historical booking records
- [x] Exact `DECIMAL(10, 2)` precision for `Event.ticketPrice` and `Booking.totalPrice`
- [x] PostgreSQL `CHECK` constraints (`total_seats > 0`, `available_seats >= 0 AND available_seats <= total_seats`, `ticket_price >= 0`, `tickets >= 1`, `total_price >= 0`, cancellation consistency)
- [x] Performance indexes on `email`, `event_code`, `date_time`, `category`, `venue`, `ticket_price`, `user_id`, `event_id`, `status`
- [x] Prisma migration (`backend/prisma/migrations/20261213132148_init`) checked into repository
- [x] Historical booking total (`totalPrice`) remains immutable even if `Event.ticketPrice` changes later

## 2. Authentication & Authorization
- [x] `POST /api/auth/register`: validates `name`, `email`, `password`; normalizes email; rejects duplicates (`409`); hashes with `bcrypt`; omits hash; enforces `USER` role
- [x] `POST /api/auth/login`: validates credentials; verifies with `bcrypt`; issues JWT; handles invalid credentials safely (`401`)
- [x] `GET /api/auth/me`: returns authenticated user profile
- [x] Security middleware: JWT verification, RBAC (`authorize`), Helmet, configured CORS, auth rate limiting, centralized error handler
- [x] Secure admin initialization via seeded script (`backend/prisma/seed.ts`) reading env vars

## 3. Event Management APIs
- [x] `POST /api/events` (Admin only) with duplicate `eventCode` rejection (`409`)
- [x] `GET /api/events`: upcoming events by default, pagination, sorting, search, filters (`includePast=true` honored only for authenticated admins)
- [x] `GET /api/events/search`: search/filter by `name`, `venue`, `category`, `q`, `startDate`, `endDate`, `minPrice`, `maxPrice`, validated with Zod
- [x] `GET /api/events/:id` and `GET /api/events/stats` (Admin only)
- [x] `PUT /api/events/:id` (Admin only): duplicate code guard, capacity-vs-confirmed-bookings guard, historical booking price preservation
- [x] `DELETE /api/events/:id` (Admin only): deletes eligible events (`200`), blocks deletion when booking history exists (`409 EVENT_HAS_BOOKINGS`)
- [x] `POST /api/events/:id/add-seats` (Admin only): atomic `totalSeats` + `availableSeats` increment

## 4. Booking & Cancellation APIs + Concurrency
- [x] `POST /api/events/:id/book`: positive integer check, past-event guard, row-level `SELECT ... FOR UPDATE` lock + atomic seat decrement + booking record
- [x] `GET /api/bookings/me`: authenticated user's bookings only, ordered newest first, with event details & cancellation metadata
- [x] `POST /api/bookings/:id/cancel`: owner-only check (`403`), pre-start check (`409`), double-cancel guard (`409`), atomic seat restoration

## 5. Frontend SPA (React + TypeScript + Vite + Tailwind)
- [x] Reusable design system components in `frontend/src/components/ui/`
- [x] Events Homepage (`HomePage.tsx`): hero, search, category & advanced filters, sorting, event cards, pagination
- [x] Registration & Login (`RegisterPage.tsx`, `LoginPage.tsx`) with React Hook Form + Zod + password visibility toggles
- [x] Event Details (`EventDetailsPage.tsx`): full details, ticket selector, booking confirmation modal, disabled states when sold out / started / unauthenticated
- [x] My Bookings (`MyBookingsPage.tsx`): booking cards, `CONFIRMED`/`CANCELLED` badges, cancel confirmation modal, empty state
- [x] Admin Dashboard (`AdminDashboardPage.tsx`): stats cards, search/filter, create/edit/delete modals, add-seats modal, route & API protection

## 6. Testing, Git, AI Transparency & Submission Deliverables
- [x] Red-Green-Refactor TDD workflow demonstrated across commits
- [x] Backend unit, integration & concurrency tests (41/41 passing)
- [x] Frontend RTL tests (13/13 passing)
- [x] Playwright E2E suite (17-step live workflow passing)
- [x] Fresh Git repository with descriptive commits and two-blank-line `Co-authored-by` trailers
- [x] `backend/.env.example`, `docker-compose.yml`, `README.md`, `docs/TEST_REPORT.md`, `screenshots/`, `prompts/`
