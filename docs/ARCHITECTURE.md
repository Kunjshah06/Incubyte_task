# System Architecture & Database Design

## 1. Layered Backend Architecture

The backend follows a strict layered separation of concerns in `backend/src/`:

```
HTTP Request
   │
   ▼
Routes (src/routes/)             ── Endpoint definitions, middleware wiring
   │
   ▼
Middleware (src/middleware/)     ── Auth (JWT), RBAC, Zod validation, Rate limiting, Error handler
   │
   ▼
Controllers (src/controllers/)   ── Parse validated inputs, invoke services, format standard API responses
   │
   ▼
Services (src/services/)         ── Domain rules, transaction orchestration, concurrency control
   │
   ▼
Repositories (src/repositories/) ── Prisma & PostgreSQL row-locking data access
   │
   ▼
PostgreSQL Database (Prisma ORM)
```

Supporting modules:
- `src/config/`: Environment configuration parsing/validation (`env.ts`) and Prisma singleton (`prisma.ts`).
- `src/validators/`: Zod schemas for auth, event CRUD/search, seat additions, booking, and route params.
- `src/types/`: Shared TypeScript interfaces, DTOs, Express `Request` augmentation (`req.user`).
- `src/utils/`: Typed `AppError` hierarchy, standardized `sendSuccess`/`sendError` helpers, password/JWT helpers.

---

## 2. Database Schema & Invariants

### Entities

1. **`users`**
   - `id` (`UUID`, PK)
   - `name` (`TEXT`, NOT NULL)
   - `email` (`TEXT`, UNIQUE, NOT NULL — normalized lowercase)
   - `password_hash` (`TEXT`, NOT NULL)
   - `role` (`Role` enum: `USER` | `ADMIN`, DEFAULT `USER`)
   - `created_at`, `updated_at` (`TIMESTAMPTZ`)

2. **`events`**
   - `id` (`UUID`, PK)
   - `event_code` (`TEXT`, UNIQUE, NOT NULL)
   - `name` (`TEXT`, NOT NULL)
   - `description` (`TEXT`, NOT NULL, DEFAULT `''`)
   - `venue` (`TEXT`, NOT NULL)
   - `category` (`TEXT`, NOT NULL)
   - `date_time` (`TIMESTAMPTZ`, NOT NULL)
   - `ticket_price` (`DECIMAL(10, 2)`, NOT NULL)
   - `total_seats` (`INTEGER`, NOT NULL)
   - `available_seats` (`INTEGER`, NOT NULL)
   - `created_at`, `updated_at` (`TIMESTAMPTZ`)

   Database-level `CHECK` constraints:
   - `chk_events_total_seats_positive`: `total_seats > 0`
   - `chk_events_available_seats_range`: `available_seats >= 0 AND available_seats <= total_seats`
   - `chk_events_ticket_price_non_negative`: `ticket_price >= 0`

3. **`bookings`**
   - `id` (`UUID`, PK)
   - `user_id` (`UUID`, FK -> `users.id`, `ON DELETE RESTRICT`)
   - `event_id` (`UUID`, FK -> `events.id`, `ON DELETE RESTRICT`)
   - `tickets` (`INTEGER`, NOT NULL)
   - `total_price` (`DECIMAL(10, 2)`, NOT NULL — snapshot of `ticket_price * tickets` at booking time)
   - `status` (`BookingStatus` enum: `CONFIRMED` | `CANCELLED`, DEFAULT `CONFIRMED`)
   - `booked_at` (`TIMESTAMPTZ`, NOT NULL, DEFAULT `NOW()`)
   - `cancelled_at` (`TIMESTAMPTZ`, NULL)
   - `created_at`, `updated_at` (`TIMESTAMPTZ`)

   Database-level `CHECK` constraints:
   - `chk_bookings_tickets_positive`: `tickets >= 1`
   - `chk_bookings_total_price_non_negative`: `total_price >= 0`
   - `chk_bookings_cancellation_consistency`: `(status = 'CONFIRMED' AND cancelled_at IS NULL) OR (status = 'CANCELLED' AND cancelled_at IS NOT NULL)`

---

## 3. Concurrency & Transaction Control Strategy

### Problem
Under concurrent load (e.g., 5 seats remaining, User A requests 4 and User B requests 3 simultaneously, or duplicate cancellation clicks), a naive read-then-write pattern (`findUnique` followed by `update`) causes a classic Lost Update / Time-Of-Check-to-Time-Of-Use (TOCTOU) race condition that can overbook seats or restore seats twice.

### Solution: Pessimistic Row-Level Locking (`SELECT ... FOR UPDATE`) + Atomic SQL Constraints

1. **Ticket Booking (`POST /api/events/:id/book`)**:
   - Opens a PostgreSQL transaction via `prisma.$transaction`.
   - Executes `SELECT id, date_time, ticket_price, total_seats, available_seats FROM events WHERE id = $1::uuid FOR UPDATE`.
   - PostgreSQL acquires an exclusive row-level lock (`FOR UPDATE`) on that specific event row. Concurrent bookings for the *same* event wait in line while bookings for *other* events remain completely unblocked.
   - Once acquired, the transaction validates:
     1. Event exists (`404` otherwise).
     2. Event is in the future (`date_time > NOW()`, `409 PAST_EVENT` otherwise).
     3. `available_seats >= tickets` (`409 INSUFFICIENT_SEATS` otherwise).
   - Atomically decrements `available_seats` (`UPDATE events SET available_seats = available_seats - $1, updated_at = NOW() WHERE id = $2::uuid AND available_seats >= $1`) and inserts the `Booking` record with `total_price = ticket_price * tickets`.
   - Any error or failed assertion rolls back the entire transaction cleanly.

2. **Booking Cancellation (`POST /api/bookings/:id/cancel`)**:
   - Opens a PostgreSQL transaction via `prisma.$transaction`.
   - Acquires row lock on `bookings` first (`SELECT ... FROM bookings WHERE id = $1::uuid FOR UPDATE`), preventing two simultaneous cancellation requests for the same booking from reading `status = 'CONFIRMED'` concurrently.
   - Validates booking exists (`404`), ownership (`user_id === currentUserId`, `403`), and status (`status === 'CONFIRMED'`, `409 ALREADY_CANCELLED`).
   - Acquires row lock on the parent `events` row (`SELECT ... FROM events WHERE id = $1::uuid FOR UPDATE`) and verifies `event.date_time > NOW()` (`409 EVENT_ALREADY_STARTED`).
   - Updates `bookings.status = 'CANCELLED'`, sets `cancelled_at = NOW()`, and restores `events.available_seats = available_seats + booking.tickets`.
   - Consistent lock ordering (`bookings -> events` in cancel; `events`-only in book/edit/add-seats) prevents lock-order deadlocks.

3. **Event Capacity Updates & Seat Additions**:
   - Both `PUT /api/events/:id` and `POST /api/events/:id/add-seats` lock the `events` row `FOR UPDATE` inside a transaction and inspect committed confirmed seats (`SUM(tickets)` of `CONFIRMED` bookings) so capacity reductions below already-sold seats are rejected (`409`) and `available_seats` never exceeds `total_seats`.

---

## 4. Standardized API Contract

- **Success**:
  ```json
  {
    "success": true,
    "message": "Human-readable message",
    "data": { ... }
  }
  ```
- **Error**:
  ```json
  {
    "success": false,
    "message": "Human-readable error",
    "error": {
      "code": "MACHINE_READABLE_CODE",
      "details": []
    }
  }
  ```

---

## 5. Event Deletion Policy

To preserve immutable booking history and database referential integrity (`ON DELETE RESTRICT` on `bookings.event_id`), `DELETE /api/events/:id` deletes an event **only when it has zero associated booking records**. If an event has any existing bookings (confirmed or cancelled), deletion is rejected with `409 Conflict` (`EVENT_HAS_BOOKINGS`).

---

## 6. Frontend Architecture

`frontend/src/`:
- `api/`: Typed Axios client with JWT bearer interceptor and 401 unauthorized handling; endpoint modules (`authApi`, `eventsApi`, `bookingsApi`).
- `contexts/`: `AuthContext` managing persisted token + hydrated `/api/auth/me` session and role state.
- `components/`: Reusable design system (`Button`, `Input`, `Select`, `Badge`, `Card`, `ConfirmDialog`, `Modal`, `Pagination`, `EmptyState`, `Alert`) and domain components (`EventCard`, `Navbar`, `BookingConfirmModal`, `AdminEventModal`, `AddSeatsModal`).
- `layouts/`: `MainLayout` with sticky navigation and footer.
- `pages/`: `HomePage`, `EventDetailsPage`, `LoginPage`, `RegisterPage`, `MyBookingsPage`, `AdminDashboardPage`, `NotFoundPage`.
- `routes/`: `ProtectedRoute` and `AdminRoute` guards.
- `types/` & `utils/`: Shared TypeScript API types, currency/date formatters, error extractors.
