# Pawpath — Spec & Tech Stack

The original technical specification. Data models, booking state machine, payment/commission logic, third-party integrations, tech stack choices, and the full phased roadmap with key dependencies.

---

## 1. API Contracts & Data Models

### Entities (PostgreSQL + PostGIS)

| Entity       | Fields                                                                                                                                                                                                                                              |
|--------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `users`      | `id` (uuid, pk), `role` (enum: customer, caretaker, admin), `email` (unique), `phone`, `name`, `password_hash`, `status` (enum: active, suspended), `created_at`, `updated_at`                                                                       |
| `caretakers` | `id` (uuid, pk, fk users.id), `bio`, `rating_avg` (numeric(3,2)), `rating_count` (int), `kyc_status` (enum: unverified, pending, verified, rejected), `location` (geography(Point, 4326)), `address`, `service_radius_km` (int), `hourly_rate_cents` (int), `is_active` (bool) |
| `pets`       | `id` (uuid, pk), `owner_id` (fk users.id), `name`, `type` (enum: dog, cat, bird, reptile, other), `breed`, `age_years` (int), `notes`                                                                                                                  |
| `listings`   | `id` (uuid, pk), `caretaker_id` (fk), `title`, `description`, `price_cents` (int), `currency` (char(3)), `services` (jsonb), `photos` (jsonb), `is_visible` (bool)                                                                                    |
| `availability` | `id` (uuid, pk), `caretaker_id` (fk), `start_at` (timestamptz), `end_at` (timestamptz), `is_blocked` (bool), `rule` (text nullable)                                                                                                                  |
| `bookings`   | `id` (uuid, pk), `listing_id` (fk), `customer_id` (fk users.id), `caretaker_id` (fk), `pet_id` (fk pets.id), `state` (enum: pending, confirmed, in_progress, completed, cancelled, expired), `start_at`, `end_at`, `subtotal_cents` (int), `fee_cents` (int), `total_cents` (int), `currency`, `location` (geography(Point, 4326)), `address`, `notes`, `payment_intent_id`, `transfer_group`, `cancel_reason`, `version` (int) |
| `payouts`    | `id` (uuid, pk), `caretaker_id` (fk), `amount_cents` (int), `currency`, `stripe_transfer_id`, `status` (enum: pending, paid, failed), `failure_code`, `scheduled_for` (timestamptz)                                                                    |
| `kyc_records` | `id` (uuid, pk), `caretaker_id` (fk), `provider` (enum: onfido, stripe_identity), `status` (enum: pending, needs_more, approved, rejected, expired), `data` (jsonb), `submitted_at`, `reviewed_at`                                                  |

### Indexes / constraints

- **GiST index** on `caretakers.location` and `bookings.location` (geo-radius queries)
- **Unique** `users.email`
- **Check:** `availability.start_at < end_at`; `bookings.start_at < end_at`
- **Partial index** `availability(caretaker_id, start_at) WHERE is_blocked = false`

### Sample enum

```ts
booking_state = [
  "pending",     // created, awaiting caretaker accept
  "confirmed",   // accepted, payment held
  "in_progress", // service started (auto at start_at or manual)
  "completed",   // done, payout released
  "cancelled",   // terminal
  "expired",     // terminal — pending >24h with no accept
]
```

---

## 2. Third-Party Integration Setup

### Stripe Connect
- **Mode:** Standard or Express. **Use Express** (recommended — handles onboarding UI).
- **API keys per env** (test/live); webhook endpoint `/webhooks/stripe`.
- **Subscribed events:** `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.refunded`, `charge.dispute.*`, `account.updated`, `transfer.*`.
- **Onboarding:** Create AccountLink; store `account_id`. Require `tos_acceptance` and `payouts_enabled` before any payout.

### Maps & Geo
- **Google Maps Platform or Mapbox** (pick one per env; restrict keys by domain/package).
- **Geocoding + Distance Matrix** for travel time / price calculations.
- **Default search radius:** 15 km. **Max:** 100 km.

### Expo / Push
- Project with EAS; FCM server key, APNs key; device-token registration.
- **Topics** per `booking:{id}` for fan-out.
- **Event types:** booking confirmations, accept/decline, reminders, chat messages.
- **Data messages** for silent updates + badge counts.

### KYC
- **Onfido or Stripe Identity** (both supported). Sandbox + production projects.
- **Webhooks** at `/webhooks/kyc`. Store report IDs. Require **doc + selfie**.

---

## 3. Booking State Machine

```
pending ──> confirmed ──> in_progress ──> completed
   │            │              │
   │            │              └──> (rare) auto-cancel
   └────────────┴──> cancelled (any state, per policy)
   │
   └──> expired (timeout 24h)
```

### Transitions

| From → To           | Trigger                                                                 |
|---------------------|-------------------------------------------------------------------------|
| `pending → confirmed` | Caretaker accepts; **payment held** in escrow                           |
| `pending → expired`   | 24h timeout with no accept                                              |
| `confirmed → in_progress` | Auto at `start_at`, **or** caretaker marks start (±15 min grace)    |
| `in_progress → completed` | Caretaker marks done; customer can confirm within 24h else auto-complete |
| `any → cancelled`     | Per cancellation policy (see `02-cancellation-refund-policy.md`)       |

### Permissions

- **Customer:** create booking; cancel before start per policy.
- **Caretaker:** accept/reject pending; start/complete their own bookings.
- **Admin:** override any transition.

### Payment linkage
- **Hold** at `confirmed`; **release** (subtotal − 15% fee) at `completed`.
- **Refunds** on cancel per `02-cancellation-refund-policy.md`.

---

## 4. Payment & Commission Logic

- **Commission:** 15% of `subtotal_cents`. `caretaker_receives = subtotal - fee`.
- **Hold at confirmed**, release at completed.
- **Refunds** per cancellation policy matrix.

Detailed flow in `02-cancellation-refund-policy.md` and `04-notification-event-matrix.md` §17 (Stripe events).

---

## Tech Stack

### Mobile (iOS + Android) — React Native + Expo
- Single codebase for both platforms.
- Maps: `react-native-maps` with Google/Mapbox tiles.
- Payments: Stripe React Native SDK (PaymentSheet, Apple Pay, Google Pay).
- KYC: in-app document capture and handoff to Stripe Identity / Onfido.
- Notifications: Expo Notifications bridging to FCM/APNs.
- Deep linking for booking and verification flows.
- OTA updates via Expo EAS.

### Backend — Node.js (Fastify or Express) + TypeScript
- REST APIs documented via OpenAPI; input validation with Zod / TypeBox.
- Real-time booking updates via WebSockets (Socket.IO) — see `03-api-contract.md`.
- Auth: JWT access tokens + refresh tokens (refresh in Redis).
- Webhooks: Stripe (payments, payouts), KYC providers — idempotent handlers.
- Background jobs with BullMQ (Redis) for email, retries, async tasks.

### Database — PostgreSQL + PostGIS, Redis
- Postgres entities: `users`, `caretakers`, `pets`, `listings`, `availability`, `bookings`, `messages`, `payouts`, `kyc_records`.
- PostGIS for geo-indexed caretaker locations and radius/nearest-neighbour queries.
- Redis for session tokens, rate limiting, caching search results and distance matrices.
- ORM: **Prisma or Knex** + migrations. Strict row-level permissions in app layer.

### File Storage — AWS S3 or Cloudflare R2
- Presigned uploads from the app for KYC docs, pet photos, home images.
- CDN: CloudFront (S3) or Cloudflare CDN (R2).
- Encrypt at rest, lifecycle policies for retention and cost control.

### Payments — Stripe Connect
- Split payments, holds/escrow, instant/standard payouts to caretakers.
- Payment intent flow with 3DS; Apple/Google Pay enabled.
- Webhook processing with idempotency keys and payout reconciliation.

### KYC / Identity Verification — Stripe Identity or Onfido
- Government ID + liveness; optional proof of address and custom checks.
- Capture via provider SDK/web flow; store only verification results and references.
- Webhooks gate feature access until verified.

### Maps & Geo — Google Maps Platform or Mapbox
- Geocoding and Distance Matrix for travel time / price calculations.
- In-app map UI; PostGIS does heavy geo filtering; Maps API renders and assists UX.

### Hosting & Infrastructure
- **MVP:** Railway or Render. **Scale:** AWS ECS/Fargate.
- Dockerized services; managed Postgres + managed Redis.
- CI/CD with GitHub Actions; Infrastructure as Code (Terraform).
- Secrets via AWS Secrets Manager; Sentry + Datadog for monitoring; structured logging.

### Push Notifications — FCM + APNs via Expo
- Event types: booking confirmations, accept/decline, reminders, chat messages.
- Data messages for silent updates and badge counts.

### Why this stack
- **Geo-native:** PostGIS + Maps API = fast, accurate location search.
- **Payment-ready:** Stripe Connect fits commission + payout flows out of the box.
- **KYC-integrated:** Stripe Identity / Onfido streamline compliance.
- **One codebase:** React Native ships iOS + Android quickly.
- **Proven at scale:** Common marketplace pattern used by leading booking apps.

---

## Key Dependencies (what must exist before what)

1. **Trust foundation** — ID + proof of residence + house inspection must ship before any booking goes live.
2. **Basic pet profile** — Owner cannot book without one. Caretaker cannot accept without seeing it.
3. **Payment + commission** — Payout infrastructure blocks every service. Ship with day-care, extend for all later services.
4. **Equipment checklist** — Required before overnight-at-caretaker stays. Blocks Phase 2 launch.
5. **Multi-day pricing logic** — Prerequisite for overnight and boarding. Depends on core pricing engine from MVP.
6. **Emergency vet integration** — Depends on geo-lookup service + vet directory. Ship before exotic care launches.
7. **Exotic certification** — Premium tier is the last domino; needs badges, insurance, vet lookup all live.

**Critical path reminder:** Trust and payments are the two pillars. Everything else stacks on top. If verification is weak or payouts are unreliable, no amount of feature depth saves the platform.
