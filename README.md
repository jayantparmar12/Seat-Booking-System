# Ticket Booking System

A full-stack seat booking application. Users browse shows, pick seats, hold them for a limited time, and pay. The main engineering goal is **correctness under concurrency**: two users can never book the same seat, even when their requests arrive at the same moment.

**Live demo:** https://YOUR-VERCEL-ADDRESS.vercel.app
**Backend API:** https://YOUR-RENDER-SERVICE.onrender.com/api/shows

> The backend runs on a free hosting plan and sleeps when idle, so the first request after a quiet period can take up to a minute.

## Highlights

- **No double booking.** Seats are locked with pessimistic database locks (`SELECT ... FOR UPDATE`) in a fixed order, so concurrent requests are serialized and deadlocks are avoided.
- **Verified by a test.** A 50-thread test sends every request at the same seat: exactly 1 succeeds and 49 are rejected, with no errors.
- **Time-limited seat holds.** Selected seats are held for 5 minutes (configurable). A scheduled job releases expired holds every minute.
- **Server-side payment verification.** The server creates the order and decides the amount. A payment is accepted only after the signature, payment id, amount, currency and booking state are all verified.
- **JWT authentication** with `USER` and `ADMIN` roles. The role is always decided by the server, never by the signup request.
- **Deployed** with separate local and production configuration, and no secrets in the repository.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Java 21, Spring Boot, Spring Security, Spring Data JPA (Hibernate) |
| Database | MySQL (AWS RDS in production) |
| Auth | JWT (jjwt), BCrypt password hashing |
| Frontend | React (Vite), React Router, Axios, Tailwind CSS |
| Testing | JUnit 5, Spring Boot Test |
| Deployment | Vercel (frontend), Render with Docker (backend), AWS RDS (database) |

## Features

**Users**
- Sign up and log in
- Browse upcoming shows and view a live seat map (available, held, booked)
- Select multiple seats and hold them all-or-nothing, with a live countdown
- Pay through a checkout popup
- View booking history and cancel bookings

**Admins**
- Create shows with a seat grid (rows, seats per row, price)
- Delete shows. A show with confirmed bookings or pending refunds cannot be deleted, so paid bookings are never erased
- Create additional admin accounts

## How a Booking Works

```
Login -> View seat map -> Hold seats -> Create order -> Pay at gateway -> Verify -> Confirmed
```

| Step | Request | What happens on the server |
|---|---|---|
| 1 | `POST /api/auth/login` | Password checked, JWT issued |
| 2 | `GET /api/shows/{id}/seats` | Seat statuses returned |
| 3 | `POST /api/bookings/hold` | Seats locked, `PENDING` booking created, seats become `HELD` |
| 4 | `POST /api/payments/orders` | Order created, amount taken from the database |
| 5 | `POST /api/mock-gateway/charge` | Gateway captures the payment and returns a signed receipt |
| 6 | `POST /api/payments/verify` | Server verifies everything, seats become `BOOKED`, booking `CONFIRMED` |

Status changes:

```
Seat:     AVAILABLE -> HELD -> BOOKED
Booking:  PENDING -> CONFIRMED  (or CANCELLED / EXPIRED)
Payment:  CREATED -> PAID       (or FAILED / REFUND_PENDING)
```

## Concurrency Design

When a user holds seats, `BookingService.hold()` runs in a single transaction:

1. Load the requested seats with `@Lock(LockModeType.PESSIMISTIC_WRITE)`. Other requests for the same seats wait until this transaction finishes.
2. Seats are always queried `ORDER BY id`, so every transaction locks them in the same order. This prevents deadlocks when requests overlap in opposite order (for example A1, A2 versus A2, A1).
3. Check that every seat is free. If any seat is not, the whole request fails and nothing changes.
4. Create the booking, mark the seats `HELD`, and set the hold expiry.

A `@Version` column on `Seat` adds optimistic locking as a second safety net for the background expiry job.

### Test result

`ConcurrentBookingTest` starts 50 threads together with a `CountDownLatch` and sends all of them at the same seat:

```
RESULT: success=1, rejected=49, errors=0
```

A second test requests overlapping seats in opposite order and also passes, with no deadlocks.

```bash
cd backend
mvn test -Dtest=ConcurrentBookingTest
```

## Payment Verification

The payment gateway is a **mock** modelled on the order and signature flow used by gateways such as Razorpay. It is not connected to a real payment provider.

Before confirming a booking, `PaymentService.verify()` checks:

1. The order belongs to the logged-in user and is still `CREATED` (blocks replay).
2. The HMAC-SHA256 signature of `orderId|paymentId` is valid, compared in constant time.
3. The payment exists at the gateway, belongs to this order, and its id was never used before.
4. The payment status is `CAPTURED` and the currency matches.
5. The paid amount equals the order amount and the booking total, which always comes from the database, never from the client.
6. The booking is still `PENDING`, the hold has not expired, and every seat is still `HELD` with prices that add up to the total.

If money was captured but a check fails, the payment is saved as `REFUND_PENDING` instead of confirming the booking. The failure status is kept even though an error is returned to the client.

## API Overview

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/signup` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/shows` | Public |
| GET | `/api/shows/{id}/seats` | Public |
| GET | `/api/health` | Public |
| POST | `/api/admin/shows` | Admin |
| DELETE | `/api/admin/shows/{id}` | Admin |
| POST | `/api/admin/admins` | Admin |
| POST | `/api/bookings/hold` | User |
| GET | `/api/bookings/my` | User |
| POST | `/api/bookings/{id}/cancel` | User |
| POST | `/api/payments/orders` | User |
| POST | `/api/payments/verify` | User |
| POST | `/api/mock-gateway/charge` | User (mock gateway) |

## Database

Tables: `users`, `shows`, `seats`, `bookings`, `payments`.

- `seats` has a unique constraint on `(show_id, label)`.
- `seats.booking_id` links a held or booked seat to its booking.
- `payments.gateway_order_id` and `payments.gateway_payment_id` are unique.

## Running Locally

**Prerequisites:** Java 21, Maven, Node.js 18+, MySQL

**1. Backend**

```bash
cd backend
cp secrets.properties.example secrets.properties
```

Edit `secrets.properties` and set your MySQL password, a JWT secret (at least 32 characters), an admin password, and a payment gateway secret. This file is git-ignored.

```bash
mvn spring-boot:run
```

The backend runs on `http://localhost:8080`. On first start it creates the database, the tables and an admin user (`admin@seat.com`) with the password from `secrets.properties`.

**2. Frontend**

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

**3. Try it**

1. Log in as the admin and create a show at `/admin` (use a future date).
2. Sign up as a normal user, open the show, select seats, and click **Hold Seats**.
3. Click **Pay Now**. Use `4111 1111 1111 1111` to succeed or `4000 0000 0000 0002` to simulate a declined card.

## Deployment

| Part | Platform |
|---|---|
| Frontend | Vercel (root directory `frontend`) |
| Backend | Render, as a Docker web service (root directory `backend`) |
| Database | AWS RDS for MySQL |

The app uses Spring profiles. With no setting it runs in **local** mode against a local MySQL. The Docker image activates the `prod` profile, which reads everything from environment variables.

**Backend environment variables (Render):**

```
DB_URL, DB_USERNAME, DB_PASSWORD,
JWT_SECRET, ADMIN_PASSWORD, PAYMENT_GATEWAY_SECRET,
CORS_ORIGINS, TZ
```

**Frontend environment variable (Vercel):**

```
VITE_API_URL=https://<backend-address>/api
```

`CORS_ORIGINS` must list the exact frontend address. An external uptime check calls `/api/health` every few minutes to keep the free backend from sleeping.

## Project Structure

```
.
├── backend
│   ├── Dockerfile
│   └── src
│       ├── main/java/com/jayant/backend
│       │   ├── config        Security config, admin seeding
│       │   ├── controller    REST endpoints
│       │   ├── dto           Request and response records
│       │   ├── entity        JPA entities and enums
│       │   ├── exception     ApiException, global handler
│       │   ├── repository    Spring Data repositories (locking queries)
│       │   ├── security      JWT utility and filter
│       │   └── service       Booking, payment, show, auth logic
│       └── test              Concurrency tests
└── frontend
    └── src
        ├── api               Axios client with token interceptor
        ├── components        Navbar, ProtectedRoute, MockCheckout, Spinner
        ├── context           AuthContext
        ├── hooks             useSlowHint
        └── pages             Login, Signup, Shows, SeatMap, MyBookings, Admin pages
```

## Known Limitations

- The mock gateway keeps its orders in memory, so a backend restart clears them. A real gateway is a separate service with its own storage.
- Payments marked `REFUND_PENDING` are not refunded automatically, and cancelling a confirmed booking does not yet trigger a refund.
- Seat labels are not shown for cancelled or expired bookings, because the seat is unlinked from the booking when released.
- Times are stored as `LocalDateTime` and the server runs in the `Asia/Kolkata` time zone, so the countdown is correct for users in India.
- The schema is managed by Hibernate (`ddl-auto`), not by versioned migrations.
- Free hosting means cold starts and occasional restarts.

## Future Improvements

- Integrate a real payment provider with webhooks
- A `booking_seats` table to keep seat history, plus a refund flow for cancelled bookings
- Versioned database migrations (Flyway) and CI that runs the tests on every push
- Pagination and search for shows, and rate limiting on login
- Admin dashboard with bookings and revenue
