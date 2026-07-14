# Pawpath Mobile

React Native + Expo + TypeScript. iOS + Android from one codebase.

Mirrors [`../../docs/03-api-contract.md`](../../docs/03-api-contract.md) and [`../../docs/04-notification-event-matrix.md`](../../docs/04-notification-event-matrix.md).

## Quick start

```bash
cp .env.example .env
pnpm install
pnpm start                 # Expo dev server
# Press i for iOS, a for Android, w for web
```

## Layout

```
app/                          # Expo Router
├── _layout.tsx              # Root: hydrate auth, redirect by role
├── index.tsx                # Boot screen — dispatch by auth/role
├── (auth)/
│   ├── _layout.tsx
│   ├── login.tsx
│   └── signup.tsx
├── (customer)/
│   ├── _layout.tsx          # Tabs
│   ├── index.tsx            # Search (geo)
│   ├── bookings.tsx         # My bookings
│   ├── pets.tsx
│   ├── profile.tsx
│   ├── booking/[id].tsx
│   └── chat/[id].tsx
└── (caretaker)/
    ├── _layout.tsx
    ├── index.tsx            # Incoming requests + state actions
    ├── listings.tsx
    ├── earnings.tsx
    ├── profile.tsx          # KYC + Stripe onboarding
    └── booking/[id].tsx
src/
├── components/
│   ├── BookingDetailScreen.tsx
│   └── ChatScreen.tsx
└── lib/
    ├── api.ts               # fetch wrapper w/ token refresh + idempotency
    ├── auth.ts              # Zustand store + SecureStore persistence
    ├── ws.ts                # Socket.IO client
    ├── config.ts            # API/WS URL from env
    └── errors.ts            # ErrorCode enum + ApiError
```

## API client

`src/lib/api.ts` provides `api<T>(path, opts)` with:

- Auto-attaches `Authorization: Bearer <access>`
- Refreshes access token on 401 (single-flight), retries once
- Sets `Idempotency-Key` header when provided
- Throws `ApiError` with `code` (from spec enum) and `status`

## WebSocket

`src/lib/ws.ts` connects to `/ws` with `?token=<jwt>`. Auto-connect on login via `_layout.tsx`. Events:

- `subscribe:booking(booking_id)` — join a room
- `booking:state_changed`, `message:new`, `booking:counterparty_typing` — server push

## Auth

`src/lib/auth.ts` stores `{ user, accessToken, refreshToken }` in `expo-secure-store`. Hydrated on app start. Logout clears.

## Out of MVP scope (per `05-non-functional-and-scope.md` §5)

- Voice/video calls
- In-app tipping
- Real-time GPS tracking
- Multi-language
- A/B framework

## Scripts

- `pnpm start` — Expo dev server
- `pnpm ios` / `pnpm android`
- `pnpm typecheck`
