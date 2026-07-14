# Pawpath — API Contract

REST endpoints, error code enum, WebSocket events, connection rules. The wire between mobile clients and the Node/TS backend.

All REST endpoints are JSON over HTTPS, prefixed `/v1`. Auth via `Authorization: Bearer <jwt>` unless noted. All write endpoints require an idempotency key for state-mutating requests.

---

## REST Endpoints

### Auth (`/v1/auth`)

| Method | Path                        | Purpose                                  | Auth         |
|--------|-----------------------------|------------------------------------------|--------------|
| POST   | `/auth/signup`              | Create account (customer or caretaker)   | none         |
| POST   | `/auth/login`               | Email/password → access + refresh tokens | none         |
| POST   | `/auth/refresh`             | Rotate access token from refresh         | refresh JWT  |
| POST   | `/auth/logout`              | Invalidate refresh token                 | access JWT   |
| POST   | `/auth/forgot-password`     | Send password-reset email                | none         |
| POST   | `/auth/reset-password`      | Apply new password with reset token      | reset token  |
| POST   | `/auth/verify-email`        | Confirm email via token                  | email token  |
| POST   | `/auth/verify-phone`        | Confirm phone via OTP                    | none         |

### Users (`/v1/users`)

| Method | Path                | Purpose                          |
|--------|---------------------|----------------------------------|
| GET    | `/users/me`         | Current user profile             |
| PATCH  | `/users/me`         | Update name, phone, photo        |
| DELETE | `/users/me`         | Soft-delete account (90d grace)  |
| GET    | `/users/:id`        | Public profile (limited fields)  |
| POST   | `/users/me/devices` | Register push device token       |

### Pets (`/v1/pets`)

| Method | Path                | Purpose                       |
|--------|---------------------|-------------------------------|
| GET    | `/pets`             | List current owner's pets     |
| POST   | `/pets`             | Create pet profile            |
| GET    | `/pets/:id`         | Get one pet                   |
| PATCH  | `/pets/:id`         | Update pet profile            |
| DELETE | `/pets/:id`         | Archive pet                   |

### Caretakers (`/v1/caretakers`)

| Method | Path                       | Purpose                                              |
|--------|----------------------------|------------------------------------------------------|
| GET    | `/caretakers/:id`          | Public caretaker profile                             |
| GET    | `/caretakers/:id/listings` | Public listings for a caretaker                      |
| PATCH  | `/caretakers/me`           | Update bio, rate, radius, address                    |
| POST   | `/caretakers/me/onboard`   | Start Stripe Connect Express onboarding (returns URL)|
| GET    | `/caretakers/me/stats`     | Earnings, rating, completion rate                   |

### Listings (`/v1/listings`)

| Method | Path               | Purpose                                       |
|--------|--------------------|-----------------------------------------------|
| GET    | `/listings/:id`    | Get one listing (public, if visible)          |
| POST   | `/listings`        | Create listing (caretaker only)               |
| PATCH  | `/listings/:id`    | Update own listing                            |
| DELETE | `/listings/:id`    | Soft-delete listing                           |
| POST   | `/listings/:id/photos` | Upload photos (presigned PUT → S3)        |
| GET    | `/search/caretakers` | Geo search: lat, lng, radius_km, pet_type    |

### Bookings (`/v1/bookings`)

| Method | Path                          | Purpose / state transition                                  |
|--------|-------------------------------|-------------------------------------------------------------|
| POST   | `/bookings`                   | Create new booking (state: `pending`)                       |
| GET    | `/bookings`                   | List my bookings (as customer or caretaker)                 |
| GET    | `/bookings/:id`               | Get booking detail                                          |
| PATCH  | `/bookings/:id/cancel`        | **Either party** cancels → see `02-cancellation-refund-policy.md` |
| PATCH  | `/bookings/:id/accept`        | Caretaker accepts pending → `confirmed`                     |
| PATCH  | `/bookings/:id/decline`       | Caretaker declines pending → `cancelled`                    |
| PATCH  | `/bookings/:id/start`         | Caretaker marks service started → `in_progress`             |
| PATCH  | `/bookings/:id/complete`      | Caretaker marks done → `completed` (or customer confirms)   |
| PATCH  | `/bookings/:id/extend`        | Request/accept/decline extension                            |

### Messages (`/v1/bookings/:id/messages`)

| Method | Path                                  | Purpose                  |
|--------|---------------------------------------|--------------------------|
| GET    | `/bookings/:id/messages`              | List thread              |
| POST   | `/bookings/:id/messages`              | Send message (text only) |
| POST   | `/bookings/:id/messages/:mid/read`    | Mark as read             |

### Reviews (`/v1/reviews`)

| Method | Path                  | Purpose                              |
|--------|-----------------------|--------------------------------------|
| POST   | `/reviews`            | Leave review post-completion (customer only) |
| GET    | `/caretakers/:id/reviews` | List reviews for caretaker        |

### Payments (`/v1/payments`)

| Method | Path                          | Purpose                                              |
|--------|-------------------------------|------------------------------------------------------|
| POST   | `/payments/intent`            | Create Stripe PaymentIntent for a booking            |
| POST   | `/payments/confirm`           | Confirm intent succeeded (client → server after SDK)  |
| GET    | `/payments/:id`               | Payment status                                       |
| GET    | `/me/payouts`                 | Caretaker payout history                             |

### KYC (`/v1/kyc`)

| Method | Path                  | Purpose                                              |
|--------|-----------------------|------------------------------------------------------|
| POST   | `/kyc/start`          | Create KYC session (caretaker only)                  |
| POST   | `/kyc/resubmit`       | Resubmit after `needs_more`                          |
| GET    | `/kyc/me`             | Current KYC status                                   |

### Admin (`/v1/admin`) — admin role only

| Method | Path                              | Purpose                            |
|--------|-----------------------------------|------------------------------------|
| GET    | `/admin/users`                    | List/search users                  |
| PATCH  | `/admin/users/:id/status`         | Suspend / reinstate                |
| PATCH  | `/admin/bookings/:id/override`    | Force state transition             |
| POST   | `/admin/disputes/:id/resolve`     | Resolve dispute with refund/find   |

### Webhooks (no auth — signature-verified)

| Method | Path                  | Source         | Signature header       |
|--------|-----------------------|----------------|------------------------|
| POST   | `/webhooks/stripe`    | Stripe         | `Stripe-Signature`     |
| POST   | `/webhooks/kyc`       | Onfido / Stripe Identity | provider-specific |

---

## Error Code Enum

All errors return JSON:

```json
{ "code": "BOOKING_INVALID_STATE_TRANSITION", "message": "...", "request_id": "..." }
```

### Auth & Access (401 / 403 / 404 / 400 / 429)

| Code                              | HTTP | When                                              |
|-----------------------------------|------|---------------------------------------------------|
| `AUTH_INVALID_CREDENTIALS`        | 401  | Bad email or password                             |
| `AUTH_TOKEN_EXPIRED`              | 401  | Access JWT past expiry                            |
| `AUTH_TOKEN_INVALID`              | 401  | Bad signature, malformed                          |
| `AUTH_REFRESH_INVALID`             | 401  | Refresh token not in Redis / expired / revoked    |
| `AUTH_REQUIRED`                   | 401  | Endpoint requires auth, none provided             |
| `FORBIDDEN_ROLE`                  | 403  | Wrong role (e.g. customer hitting admin endpoint) |
| `FORBIDDEN_RESOURCE_OWNER`        | 403  | Acting on resource you don't own                  |
| `USER_SUSPENDED`                  | 403  | Account suspended                                 |
| `USER_NOT_FOUND`                  | 404  |                                                  |
| `VALIDATION_FAILED`               | 400  | Zod / TypeBox body validation                     |
| `RATE_LIMIT_EXCEEDED`             | 429  | See `05-non-functional-and-scope.md` §4           |

### Bookings (409 / 400)

| Code                                  | HTTP | When                                          |
|---------------------------------------|------|-----------------------------------------------|
| `BOOKING_INVALID_STATE_TRANSITION`    | 409  | e.g. trying to cancel a `completed` booking  |
| `BOOKING_ALREADY_ACCEPTED`            | 409  | Race: two caretakers can't accept same listing|
| `BOOKING_CARETAKER_UNAVAILABLE`       | 409  | Availability conflict at requested window     |
| `BOOKING_PET_PROFILE_INCOMPLETE`      | 400  | Customer missing required pet fields          |
| `BOOKING_CARETAKER_KYC_INCOMPLETE`    | 400  | Caretaker not yet verified                    |
| `BOOKING_CANCEL_WINDOW_EXPIRED`       | 400  | Trying to cancel after `0%` refund window     |

### KYC (403 / 409)

| Code                       | HTTP | When                              |
|----------------------------|------|-----------------------------------|
| `KYC_NOT_APPROVED`         | 403  | Feature gated on KYC verification |
| `KYC_RESUBMIT_REQUIRED`    | 409  | Provider returned `needs_more`    |
| `KYC_PROVIDER_ERROR`       | 502  | Upstream failure                  |

### Payments (402 / 500)

| Code                        | HTTP | When                                            |
|-----------------------------|------|-------------------------------------------------|
| `PAYMENT_INTENT_FAILED`     | 402  | Card declined, 3DS failed, etc.                 |
| `PAYMENT_ALREADY_CAPTURED`  | 409  | Idempotency replay / double charge              |
| `PAYMENT_PROVIDER_ERROR`    | 502  | Stripe upstream failure                         |
| `REFUND_FAILED`             | 500  | Refund attempt failed (manual intervention)     |
| `PAYOUT_FAILED`             | 500  | Caretaker transfer failed                       |

### Data & Infra (400 / 500 / 409 / 503)

| Code                       | HTTP | When                                              |
|----------------------------|------|---------------------------------------------------|
| `RESOURCE_CONFLICT`        | 409  | Optimistic-lock `version` mismatch on update      |
| `RESOURCE_GONE`            | 410  | Soft-deleted resource accessed                    |
| `UPLOAD_INVALID`           | 400  | Bad MIME, size over limit, missing presign        |
| `INTERNAL_ERROR`           | 500  | Catch-all, logged with `request_id`               |
| `DEPENDENCY_TIMEOUT`       | 504  | Maps / Stripe / KYC upstream slow                |
| `SERVICE_UNAVAILABLE`      | 503  | Maintenance window, degraded mode                |

---

## WebSocket Events

Real-time booking + chat updates. **Namespace:** `/ws/bookings`.

### Client → Server

| Event                 | Payload                                              | Purpose                                  |
|-----------------------|------------------------------------------------------|------------------------------------------|
| `subscribe:booking`   | `{ booking_id }`                                     | Join a booking's room                    |
| `unsubscribe:booking` | `{ booking_id }`                                     | Leave a booking's room                   |
| `typing`              | `{ booking_id, typing: bool }`                        | Typing indicator                         |
| `message:send`        | `{ booking_id, client_msg_id, body }`                | Send chat message                        |
| `location:share`      | `{ booking_id, lat, lng, accuracy_m }`               | Share live location (during service)     |

### Server → Client

| Event                          | Payload                                                              | When fired                                       |
|--------------------------------|----------------------------------------------------------------------|--------------------------------------------------|
| `booking:state_changed`        | `{ booking_id, from_state, to_state, at, actor }`                    | Any state transition (see `01-spec-and-tech-stack.md` §3) |
| `message:new`                  | `{ booking_id, message: { id, from, body, sent_at } }`               | New chat message arrived                         |
| `message:read`                 | `{ booking_id, message_id, read_by, read_at }`                       | Counterparty read receipt                        |
| `caretaker:location`           | `{ booking_id, lat, lng, accuracy_m, at }`                           | Caretaker shared location update                 |
| `booking:starting_soon`        | `{ booking_id, minutes_until_start }`                                | 2h, 1h, 15min before `start_at`                  |
| `booking:counterparty_typing`  | `{ booking_id, from_user_id, typing: bool }`                         | Mirror of client `typing`                        |

### Connection Rules

- **Auth:** JWT passed as `?token=<jwt>` query param on initial handshake. No token → disconnect with code `4401`.
- **Heartbeat:** Server sends `ping` every 30s. Client must respond with `pong` within 10s. Missed 3 pongs → disconnect.
- **Reconnect:** Exponential backoff `1s, 2s, 4s, 8s, 16s, 30s` (cap). After reconnect, client must re-issue `subscribe:booking` for any active rooms.
- **Room model:** Each booking has a room keyed by `booking:{id}`. Only `customer_id` and `caretaker_id` are allowed in. Admin can be added with elevated role.
- **Backpressure:** If client lag exceeds 50 messages, server drops and sends `{ type: "resync_required", last_acked_id }` — client must re-fetch via REST.
- **TLS:** WSS only. No plaintext.
