# Requirements-to-Implementation Checklist

Derived from the **Incubyte TDD Kata: Event Ticket Booking System Assessment PDF** (primary source of truth) and project engineering specifications.

## 1. Database & Persistence (PostgreSQL + Prisma ORM)
- [ ] Persistent PostgreSQL database (no in-memory database)
- [ ] Prisma schema with `User`, `Event`, and `Booking` models + `Role` (`USER`, `ADMIN`) and `BookingStatus` (`CONFIRMED`, `CANCELLED`) enums
- [ ] Unique constraints on `User.email` and `Event.eventCode`
- [ ] Foreign key relationships (`Booking.userId -> User.id`, `Booking.eventId -> Event.id`) with `ON DELETE RESTRICT` to protect historical booking records
- [ ] Exact `DECIMAL(10, 2)` precision for `Event.ticketPrice` and `Booking.totalPrice`
- [ ] PostgreSQL `CHECK` constraints:
  - `events.total_seats > 0`
  - `events.available_seats >= 0`
  - `events.available_seats <= events.total_seats`
  - `events.ticket_price >= 0`
  - `bookings.tickets >= 1`
  - `bookings.total_price >= 0`
- [ ] Performance indexes on `email`, `event_code`, `date_time`, `category`, `venue`, `ticket_price`, `user_id`, `event_id`, `status`
- [ ] Prisma migrations (`prisma migrate`) checked into repository
- [ ] Historical booking total (`totalPrice`) remains immutable even if `Event.ticketPrice` changes later

## 2. Authentication & Authorization
- [ ] `POST /api/auth/register`:
  - Validates `name`, `email`, `password`
  - Normalizes email (`trim().toLowerCase()`)
  - Rejects duplicate emails (`409 Conflict`)
  - Hashes password with `bcrypt` (never returns `passwordHash`)
  - Assigns `USER` role by default; rejects/disallows public `ADMIN` creation
- [ ] `POST /api/auth/login`:
  - Validates email & password
  - Verifies password with `bcrypt.compare`
  - Generates signed JWT with expiration
  - Returns safe user profile + token
  - Safely handles invalid credentials (`401 Unauthorized`)
- [ ] `GET /api/auth/me`: Returns authenticated user profile
- [ ] Security middleware:
  - JWT verification middleware (`authenticate`)
  - Role-based authorization middleware (`authorize('ADMIN')`)
  - Helmet headers, configured CORS, auth rate limiting, centralized error handler
  - No secrets, password hashes, DB credentials, or production stack traces exposed
- [ ] Secure admin initialization via seeded script using environment variables (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`)

## 3. Event Management APIs
- [ ] `POST /api/events` (Admin only): Create event with unique `eventCode`, `name`, `description`, `venue`, `category`, `dateTime`, `ticketPrice`, `totalSeats` (`availableSeats` initialized to `totalSeats`), reject duplicate `eventCode` (`409`)
- [ ] `GET /api/events`: Return upcoming events by default (`dateTime > now`), with pagination, sorting, search, and filtering (`includePast=true` honored only for authenticated admins)
- [ ] `GET /api/events/search`: Search and filter by `name`, `venue`, `category`, `q`, `startDate`, `endDate`, `minPrice`, `maxPrice`, pagination, sorting; validate all query params (`400`)
- [ ] `GET /api/events/:id`: Retrieve single event details
- [ ] `GET /api/events/stats` (Admin only): Aggregate dashboard stats (total events, upcoming events, total confirmed bookings, total/available seats)
- [ ] `PUT /api/events/:id` (Admin only): Update event details; reject duplicate `eventCode` (`409`); reject `totalSeats` below confirmed booked seats (`409`); keep existing booking `totalPrice` unchanged on price updates
- [ ] `DELETE /api/events/:id` (Admin only): Delete eligible event (`200`); safely reject deletion with `409 Conflict` if event has existing bookings (preserving booking history and FK integrity)
- [ ] `POST /api/events/:id/add-seats` (Admin only): Atomically add positive integer `seats` to both `totalSeats` and `availableSeats`, enforcing `availableSeats <= totalSeats`

## 4. Booking & Cancellation APIs + Concurrency
- [ ] `POST /api/events/:id/book` (Authenticated):
  - `tickets` must be positive integer (`>= 1`), rejected if `0`, negative, decimal, or exceeding `availableSeats`
  - Reject past events (`dateTime <= now`)
  - Transactional PostgreSQL row lock (`SELECT ... FOR UPDATE` on `events`) + atomic seat decrement
  - Compute `totalPrice = ticketPrice * tickets` and persist `CONFIRMED` booking with `bookedAt`
  - Concurrent bookings cannot overbook; failed requests roll back cleanly
- [ ] `GET /api/bookings/me` (Authenticated):
  - Returns only authenticated user's bookings (ordered newest first)
  - Includes booking ID, event summary, `tickets`, `totalPrice`, `bookedAt`, `status`, `cancelledAt`
- [ ] `POST /api/bookings/:id/cancel` (Authenticated):
  - Only booking owner can cancel (`403` for other users)
  - Only before event start (`dateTime > now`)
  - Double cancellation rejected (`409`)
  - Transactional row lock (`SELECT ... FOR UPDATE` on `bookings` then `events`), mark `CANCELLED`, set `cancelledAt`, atomically restore seats (`availableSeats <= totalSeats`)
  - Simultaneous cancellation attempts cannot restore seats twice

## 5. Frontend SPA (React + TypeScript + Vite + Tailwind)
- [ ] Reusable design system components (Button, Input, Card, Badge, Modal/ConfirmDialog, EmptyState, LoadingState)
- [ ] Events Homepage: navigation bar, branding, hero, search, category & price/date filters, upcoming events grid, pagination, booking CTAs
- [ ] Authentication Pages: Registration (name, email, password, confirm password) and Login (email, password) with Zod + React Hook Form validation, password visibility toggle, loading/error states
- [ ] Event Details Page: full metadata, ticket quantity selector, booking confirmation dialog, disabled booking when sold out / started / unauthenticated
- [ ] My Bookings Page: list of user's bookings clearly distinguishing `CONFIRMED` vs `CANCELLED`, cancellation confirmation dialog when eligible, empty state
- [ ] Admin Dashboard (Admin-only protected route): overview stats, search/filter events, create/edit/delete events with confirmation dialogs, add seats dialog

## 6. Testing, Git, AI Transparency & Submission Deliverables
- [ ] Strict Red-Green-Refactor TDD workflow reflected in commits
- [ ] Backend unit, integration, and real PostgreSQL concurrency tests (Vitest + Supertest)
- [ ] Frontend component and workflow tests (Vitest + React Testing Library)
- [ ] End-to-end tests covering all 17 critical user/admin/concurrency scenarios (Playwright)
- [ ] Fresh Git repository with descriptive commits and mandatory `Co-authored-by` trailer (two empty lines separator)
- [ ] `backend/.env.example`, `docker-compose.yml`, `README.md` (with `My AI Usage`, screenshots, real test report)
- [ ] Raw AI conversation history preserved in `prompts/`
- [ ] Verified Git bundle or repository ready for submission
