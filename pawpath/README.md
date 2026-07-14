# Pawpath

Two-sided mobile marketplace connecting Pet Owners with verified Caretakers. Mobile-only MVP, single codebase (iOS + Android) via React Native + Expo.

**Spec lives in versioned .md files** — see [Read order](./README.md#read-order).

---

## Repo layout

```
pawpath/
├── docs/                          # Spec (extracted from Pawpath.pdf)
│   ├── 01-spec-and-tech-stack.md
│   ├── 02-cancellation-refund-policy.md
│   ├── 03-api-contract.md
│   ├── 04-notification-event-matrix.md
│   └── 05-non-functional-and-scope.md
├── apps/
│   ├── backend/                   # Node + Fastify + Prisma + BullMQ + Socket.IO
│   └── mobile/                    # React Native + Expo + TypeScript
├── docker-compose.yml             # Local Postgres+PostGIS, Redis, MailHog
├── .gitignore
├── .env.example                   # copy to .env at repo root and to each app
└── Pawpath.pdf                    # Source of truth (canonical if .md and PDF diverge)
```

---

## Read order

1. [`docs/01-spec-and-tech-stack.md`](./docs/01-spec-and-tech-stack.md) — Product spec, data models, state machine, tech stack, roadmap, key dependencies. **Start here.**
2. [`docs/02-cancellation-refund-policy.md`](./docs/02-cancellation-refund-policy.md) — Who pays what when a booking dies. 18-cell matrix + special cases + strike system + UX display rules.
3. [`docs/03-api-contract.md`](./docs/03-api-contract.md) — REST endpoints, error code enum, WebSocket events, connection rules. The wire.
4. [`docs/04-notification-event-matrix.md`](./docs/04-notification-event-matrix.md) — 19 event sections, what fires, to whom, on which channel, at what priority, and when quiet hours apply.
5. [`docs/05-non-functional-and-scope.md`](./docs/05-non-functional-and-scope.md) — Performance budgets, scale targets, reliability SLOs, security/compliance, explicit non-goals, Phase 2+ deferrals.

---

## Local dev setup

### Prereqs
- Node 20+
- pnpm or npm
- Docker (for Postgres/PostGIS + Redis)
- iOS Simulator (Mac) or Android Studio

### 1. Start infra

```bash
docker compose up -d
# Postgres on :5432, Redis on :6379, MailHog UI on :8025
```

### 2. Backend

```bash
cd apps/backend
cp .env.example .env
pnpm install
pnpm prisma migrate dev
pnpm dev   # tsx watch on :3000
```

### 3. Mobile

```bash
cd apps/mobile
cp .env.example .env
pnpm install
pnpm start  # Expo dev server
# Press i for iOS, a for Android
```

---

## Critical path

```
Trust foundation ──┐
                   ├──> Any booking can go live
Payment + commission ┘
```

Get business sign-off on payment + booking logic before MVP sprint 1 starts. See [`docs/01-spec-and-tech-stack.md` §Key Dependencies](./docs/01-spec-and-tech-stack.md#key-dependencies-what-must-exist-before-what).

---

## Source of truth

[`Pawpath.pdf`](./Pawpath.pdf) (81 pages) is the original Miro-export source. If the .md files and the PDF disagree, **the .md files are canonical** unless marked `(provisional)`. Update both when changing the spec.

---

## Critical Path Alert

> This codebase blocks payment + booking logic. Get business sign-off before MVP dev starts.
