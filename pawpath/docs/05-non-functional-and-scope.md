# Pawpath — Non-Functional Requirements & Scope Boundaries

**Stack line:** Single-city pilot · Node.js + Postgres/PostGIS + Redis on Railway → AWS · RN + Expo · Stripe Connect Express · Onfido / Stripe Identity.

**Legend:**
- **Dark** = must-have targets (blocks launch)
- **Warm yellow** = explicit out-of-scope (needs PO sign-off to change)
- **Grey** = Phase 2+ deferred (recorded so not lost, not planned)

> **Sign-off required before sprint planning.** Read the red note carefully: Section 5 items are non-goals, not backlog. Any change there is a scope negotiation with the PO, not a default inclusion by the team.

---

## 1. Performance Targets — Must-Have
*Critical path latency and responsiveness.*

| Target              | Budget                                                                  |
|---------------------|-------------------------------------------------------------------------|
| **API p95 latency** | 300ms reads · 500ms writes (booking create, payment)                    |
| **Map search p95**  | 1.5s (PostGIS + caching)                                                |
| **Cold start TTI**  | <2.5s on mid-range Android                                              |
| **Search results render** | <1s after data received                                          |
| **WebSocket delivery** | <500ms server emit → client receive                                  |
| **Push notification** | <10s event → device (APNs/FCM SLA)                                   |
| **Image upload**    | <3s for 5 MB on 4G (presigned PUT)                                      |

> Latency budgets are measured at p95 unless stated. Anything above these thresholds during load testing **blocks the release candidate**. Instrument with server-side traces and RUM on mobile from day one.

---

## 2. Scale Targets — Must-Have
*Capacity for pilot city through Phase 2.*

| Target                       | Value                                              |
|------------------------------|----------------------------------------------------|
| **100 concurrent bookings**  | in flight (MVP pilot city)                         |
| **1k caretakers · 5k customers** | active at pilot end                             |
| **10k bookings / month**     | by end of Phase 2                                  |
| **50k WebSocket conns**      | concurrent (single city)                           |
| **Database size**            | <50 GB at end of Phase 2 — informs backup, restore, and vertical vs horizontal scaling decisions |

---

## 3. Reliability — Must-Have
*Uptime, recovery, idempotency.*

| Target                  | Value                                                              |
|-------------------------|--------------------------------------------------------------------|
| **Uptime target**       | 99.5% MVP · 99.9% Scale                                            |
| **RPO**                 | 1 hour (DB backups hourly)                                         |
| **RTO**                 | 4 hours MVP · 1 hour Scale                                         |
| **Webhook idempotency** | 24h dedupe via Stripe event id                                     |
| **Payment idempotency** | Client-supplied idempotency key on every booking/payment mutation · 24h dedupe window |

---

## 4. Security & Compliance — Must-Have
*PCI, GDPR, data retention, rate limits.*

| Target             | Value                                                                |
|--------------------|----------------------------------------------------------------------|
| **PCI scope**      | SAQ-A — no card data touches our servers, all via Stripe              |
| **GDPR**           | Right to erasure · data export · consent flow at signup              |
| **KYC data**       | Encrypted at rest · deleted 90 days after account closure           |
| **Chat retention** | 12h active · archived read-only 1yr · then deleted                   |
| **Transport security** | TLS 1.3 everywhere · HSTS · cert pinning on mobile              |
| **Secrets**        | AWS Secrets Manager (post-MVP) · env vars (MVP)                      |
| **Rate limits**    | 100 req/min per user · 1,000 req/min per IP · 10 booking creates/hour per user |

---

## 5. Explicit Out-of-Scope — Requires PO Sign-Off to Change
*These are non-goals, not deferred features. Pushing back = scope change.*

| Item                          | Note                                                                 |
|-------------------------------|----------------------------------------------------------------------|
| **Admin web dashboard**       | Use Stripe Dashboard + DB read-only scripts                          |
| **In-app payouts UI**         | Link to Stripe Express Dashboard                                     |
| **Multi-currency / FX**       | EUR only at MVP                                                      |
| **Marketing website / SEO**   | No landing pages at MVP                                              |
| **Push to web**               | Mobile only at MVP                                                   |
| **A/B testing framework**     | Not at MVP                                                           |
| **Analytics product**         | PostHog/Amplitude in Phase 2                                         |
| **Native iOS/Android**        | Expo managed workflow only                                           |
| **Real-time GPS tracking**    | During service — not at MVP                                          |
| **In-app tipping**            | Not at MVP                                                           |
| **Subscription / membership** | No recurring plans at MVP                                            |
| **Multi-language / i18n**     | English only · structure code to allow later                         |
| **RTL languages**             | Not at MVP                                                           |
| **Voice / video calls**       | In-app chat is text only                                             |
| **Loyalty / referral programme** | Not at MVP — revisit after pilot validation of retention baseline |

> **Working area:** capture PO discussion, exceptions, and sign-off notes below. Section 5 items are non-goals, not backlog. Any change there is a scope negotiation with the PO, not a default inclusion by the team.

---

## 6. Phase 2+ Deferred — Nice-to-Have
*Valuable but not critical for MVP success.*

| Item                                          | Note                                  |
|-----------------------------------------------|---------------------------------------|
| Emergency vet auto-dispatch                   |                                       |
| Insurance claim filing                        |                                       |
| Dynamic pricing                              |                                       |
| Tiered commission                             |                                       |
| Recurring bookings                            |                                       |
| Caretaker teams                               |                                       |
| Calendar auto-sync (Google / Apple)           |                                       |
| Voice messaging in chat                       |                                       |
| Photo annotation                              |                                       |
| Background check annual re-verification automation |                                |
| GDPR data residency (US vs EU)                |                                       |

> These items are recorded so they are not lost, but they will not be planned into MVP sprints. Roadmap sequencing depends on pilot validation and Phase 2 goals.

---

## Summary Boards

### Must-Have (Sections 1–4)
*These targets define MVP success. Missing any blocks launch.*

### Explicit Non-Goals (Section 5)
*15 items explicitly excluded. Adding any requires scope negotiation.*

### Phase 2+ (Section 6)
*11 items deferred. Roadmap after pilot validation.*
