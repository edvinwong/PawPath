# Pawpath Backend

Node.js + Fastify + TypeScript + Prisma + BullMQ + Socket.IO.

Mirrors [`../../docs/03-api-contract.md`](../../docs/03-api-contract.md).

## Quick start

```bash
docker compose up -d             # Postgres+PostGIS, Redis, MailHog
cp .env.example .env
pnpm install
pnpm prisma migrate dev
pnpm dev                          # http://localhost:3000
```

## Layout

```
src/
├── server.ts          # Fastify app, error handler, plugin wiring
├── env.ts             # Env validation
├── errors.ts          # AppError + error code enum (mirrors 03-api-contract)
├── db.ts              # Prisma client
├── redis.ts           # Redis client
├── plugins/jwt.ts     # @fastify/jwt + authenticate decorator
├── auth/              # password, require-auth helpers
├── routes/            # All REST endpoints
│   ├── auth.ts        # /v1/auth/*
│   ├── users.ts       # /v1/users/*
│   ├── pets.ts        # /v1/pets/*
│   ├── caretakers.ts  # /v1/caretakers/*, /v1/search/caretakers
│   ├── listings.ts    # /v1/listings/*
│   ├── bookings.ts    # /v1/bookings/*  (state machine + cancel policy)
│   ├── messages.ts    # /v1/bookings/:id/messages/*
│   ├── reviews.ts     # /v1/reviews
│   ├── payments.ts    # /v1/payments/*, /v1/me/payouts
│   ├── kyc.ts         # /v1/kyc/*
│   ├── admin.ts       # /v1/admin/*
│   └── webhooks.ts    # /webhooks/stripe, /webhooks/kyc
├── ws.ts              # Socket.IO at /ws (namespace /ws/bookings)
├── queue/notify.ts    # BullMQ notify + payout queues + workers
└── notify/channels.ts # Email/Push/SMS senders (dev stubs)
prisma/
└── schema.prisma      # Full data model
```

## API routes (all under `/v1`)

See `docs/03-api-contract.md` for the full contract. Quick reference:

| Resource   | Endpoints                                                       |
|------------|-----------------------------------------------------------------|
| Auth       | signup, login, refresh, logout, forgot/reset password, verify email/phone |
| Users      | me (GET/PATCH/DELETE), by id, register device                  |
| Pets       | CRUD                                                           |
| Caretakers | by id, listings, me (PATCH), me/onboard, me/stats, search      |
| Listings   | by id, create, PATCH, delete, photos upload                    |
| Bookings   | create, list, by id, cancel, accept, decline, start, complete, extend |
| Messages   | list, send (idempotent), read                                  |
| Reviews    | create, list for caretaker, caretaker response                 |
| Payments   | intent, confirm, by id, my payouts, internal payout run        |
| KYC        | start, resubmit, me                                            |
| Admin      | users list, suspend, booking override                          |
| Webhooks   | /webhooks/stripe, /webhooks/kyc (no /v1 prefix)                |

## WebSocket

Path: `/ws` (Socket.IO). Namespace `/ws/bookings`. Auth via `?token=<jwt>`.

Events (client → server): `subscribe:booking`, `unsubscribe:booking`, `typing`, `message:send`, `location:share`.
Events (server → client): `booking:state_changed`, `message:new`, `message:read`, `caretaker:location`, `booking:starting_soon`, `booking:counterparty_typing`, `ping/pong` heartbeat.

## Error responses

All errors return `{ code, message, request_id, details? }` with HTTP status matching `docs/03-api-contract.md` §Error Code Enum.

## Notification events

Queued via BullMQ. See `src/queue/notify.ts` and `docs/04-notification-event-matrix.md`. Workers honor user quiet hours (default 22:00–08:00) except for `Critical` events.

## Scripts

- `pnpm dev` — tsx watch
- `pnpm build` — tsc to dist/
- `pnpm start` — node dist/server.js
- `pnpm prisma:migrate` — create + apply dev migration
- `pnpm prisma:studio` — Prisma Studio
- `pnpm typecheck` — tsc --noEmit
