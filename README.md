# Ticket Booking System

A seat booking application where users browse shows, pick seats, hold them for a limited time, and pay. The main engineering goal is correctness under concurrency: two users can never book the same seat, even when their requests arrive at the same moment.

Built with Spring Boot, MySQL and React.

## Highlights

- **No double booking.** Seats are locked with pessimistic database locks (`SELECT ... FOR UPDATE`) in a fixed order, so concurrent requests are serialized and deadlocks are avoided.
- **Time-limited seat holds.** Selected seats are held for 5 minutes (configurable). A scheduled job releases expired holds every minute.
- **Server-side payment verification.** The server creates the order and decides the amount. A payment is accepted only after the signature, payment id, amount, currency and booking state are all verified.
- **JWT authentication** with `USER` and `ADMIN` roles.
- **Verified by a test.** A 50-thread test shows exactly 1 successful hold and 49 rejections for the same seat.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Java 17, Spring Boot 3.3, Spring Security, Spring Data JPA (Hibernate) |
| Database | MySQL |
| Auth | JWT (jjwt), BCrypt password hashing |
| Frontend | React (Vite), React Router, Axios, Tailwind CSS |
| Testing | JUnit 5, Spring Boot Test |

## Features

**Users**
- Sign up and log in
- Browse upcoming shows and view a live seat map (available, held, booked)
- Select multiple seats and hold them all-or-nothing
- Pay through a checkout popup
- View booking history and cancel bookings

**Admins**
- Create shows with a seat grid (rows, seats per row, price)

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
| 5 | `POST /api/mock-gateway/charge` | Gateway captures payment and returns a signed receipt |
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

A second test sends overlapping seats in opposite order and also passes with no deadlocks.

```bash
cd backend
mvn test -Dtest=ConcurrentBookingTest
```

## Payment Verification

The payment gateway is a **mock** modelled on the order and signature flow used by gateways such as Razorpay. It is not connected to a real payment provider.

Before confirming a booking, `PaymentService.verify()` checks:

1. The order belongs to the logged-in user and is still `CREATED` (blocks replay).
2. The HMAC-SHA256 signature of `orderId|paymentId` is valid (constant-time comparison).
3. The payment exists at the gateway, belongs to this order, and its id was never used before.
4. The payment status is `CAPTURED` and the currency matches.
5. The paid amount equals the order amount and the booking total, which always comes from the database, never from the client.
6. The booking is still `PENDING`, the hold has not expired, and every seat is still `HELD` with prices that add up to the total.

If money was captured but a check fails, the payment is saved as `REFUND_PENDING` instead of confirming the booking.

## API Overview

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/signup` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/shows` | Public |
| GET | `/api/shows/{id}/seats` | Public |
| POST | `/api/admin/shows` | Admin |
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

**Prerequisites:** Java 17, Maven, Node.js 18+, MySQL

**1. Backend**

```bash
cd backend
cp secrets.properties.example secrets.properties
```

Edit `secrets.properties` and set your MySQL password, a JWT secret (at least 32 characters), an admin password, and a payment gateway secret. This file is git-ignored.

```bash
mvn spring-boot:run
```

The backend runs on `http://localhost:8080`. On first start it creates the database, the tables, and an admin user (`admin@seat.com`) with the password from `secrets.properties`.

**2. Frontend**

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

**3. Try it**

1. Log in as admin and create a show at `/admin` (use a future date).
2. Sign up as a normal user, open the show, select seats, and click **Hold Seats**.
3. Click **Pay Now**. Use `4111 1111 1111 1111` to succeed or `4000 0000 0000 0002` to simulate a declined card.

## Project Structure

```
.
├── backend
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
│       └── test              Concurrency test
└── frontend
    └── src
        ├── api               Axios client with token interceptor
        ├── components        Navbar, ProtectedRoute, MockCheckout
        ├── context           AuthContext
        └── pages             Login, Signup, Shows, SeatMap, MyBookings, AdminCreateShow
```

## Known Limitations

- The mock gateway keeps its orders in memory, so a backend restart clears them. A real gateway is a separate service.
- Payments marked `REFUND_PENDING` are not refunded automatically, and cancelling a confirmed booking does not yet trigger a refund.
- Seat labels are not shown for cancelled or expired bookings, because the seat is unlinked from the booking when released.
- Times are stored as `LocalDateTime` in the server time zone (`Asia/Kolkata`).

## Future Improvements

- Integrate a real payment provider with webhooks
- Add a `booking_seats` table to keep seat history
- Refund flow for cancelled bookings
- Admin dashboard with bookings and revenue
- Pagination and search for shows
- Docker setup and CI
