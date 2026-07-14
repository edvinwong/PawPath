# Pawpath — Cancellation & Refund Policy

Split: **Caretakers 85% / Pawpath 15%** commission. Four sections below.

1. **Cancellation Matrix** — the core policy grid.
2. **Special Cases** — edge scenarios.
3. **Strike System** — enforcement tracks.
4. **Policy Display** — how it surfaces in the app.

---

## 1. Cancellation Matrix

The core policy grid. **18 scenarios** across three actors (Caretaker, Customer, Either) and six time windows (relative to `start_at`).

**Time windows** (T = scheduled start):

| Window       | Definition                                       |
|--------------|--------------------------------------------------|
| `>7d`        | More than 7 days before start                    |
| `7d–24h`     | 7 days down to 24 hours before start             |
| `24h–12h`    | 24 hours down to 12 hours before start           |
| `12h–2h`     | 12 hours down to 2 hours before start            |
| `2h–start`   | 2 hours before start, up to start                |
| `in_flight`  | After start, service already started             |

### Full matrix (refund % to customer, payout % to caretaker, of `subtotal`)

| Cancelled by | Window      | Customer refund | Caretaker payout | Pawpath fee | Notes                                                                |
|--------------|-------------|----------------:|-----------------:|------------:|----------------------------------------------------------------------|
| Customer     | `>7d`       | 100%            | 0%               | 0%          | Full refund, no payout                                               |
| Customer     | `7d–24h`    | 100%            | 0%               | 0%          | Full refund, no payout                                               |
| Customer     | `24h–12h`   | 50%             | 0%               | 0%          | Half refund, no payout                                               |
| Customer     | `12h–2h`    | 25%             | 0%               | 0%          | Quarter refund, no payout                                            |
| Customer     | `2h–start`  | 0%              | 0%               | 0%          | No refund, no payout                                                 |
| Customer     | `in_flight` | 0%              | 0%               | 0%          | No refund, no payout — too late                                      |
| Caretaker    | `>7d`       | 100%            | 0%               | 0%          | Full refund                                                          |
| Caretaker    | `7d–24h`    | 100%            | 50%              | 0%          | Customer refunded 100%; caretaker gets 50% goodwill, no platform fee  |
| Caretaker    | `24h–12h`   | 100%            | 25%              | 0%          | Customer refunded; caretaker gets 25%                                |
| Caretaker    | `12h–2h`    | 100%            | 10%              | 0%          | Customer refunded; caretaker gets 10%                                |
| Caretaker    | `2h–start`  | 100%            | 0%               | 0%          | Customer refunded; caretaker gets nothing                            |
| Caretaker    | `in_flight` | 100%            | 0%               | 0%          | Caretaker abandons — full refund, no payout                          |
| Either       | `>7d`       | 100%            | 0%               | 0%          | Mutual / weather / no-fault — see Special Cases                      |
| Either       | `7d–24h`    | 100%            | 0%               | 0%          | Mutual / weather / no-fault                                          |
| Either       | `24h–12h`   | 100%            | 0%               | 0%          | Weather / no-fault — see Special Cases for force majeure             |
| Either       | `12h–2h`    | 100%            | 0%               | 0%          | Weather / no-fault — see Special Cases for force majeure             |
| Either       | `2h–start`  | 100%            | 0%               | 0%          | Weather / no-fault — see Special Cases                               |
| Either       | `in_flight` | 100%            | 0%               | 0%          | **Force majeure only** — see Special Cases for specifics             |

> Implementation note: payout % to caretaker applies **only when the caretaker is the cancelling party and within the goodwill window**. For "Either" rows the values shift per Special Cases. Always cross-reference §2 before computing.

---

## 2. Special Cases

Edge scenarios the matrix doesn't cleanly cover: no-shows, mid-booking interruptions, disputes, and force majeure.

| Case                            | What happens                                                                                                                                          |
|---------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Caretaker no-show**           | Doesn't arrive within 30 min of `start_at`, OR never marks service in progress. Customer 100% refund + **10% credit** on next booking.                 |
| **Customer no-show**            | Customer never delivers pet / never makes home accessible. Customer 50% refund / 50% to caretaker. Cancellation reason auto-set: `customer_no_show`. |
| **Caretaker interrupts early**  | 25% refund to customer; caretaker refunded 0% of original booking. Cancellation reason `early_termination`.                                          |
| **Service interrupted mid-booking** | Pet illness, family emergency, safety concern. Manual refund % set by admin (1%–100%).  50% refund default. Cancellation reason `interrupted`.    |
| **Dispute filed / 72h post-completion** | Customer escalates on quality, safety, or misrepresentation. Outcomes determined by admin review, leading to compensation finding.                 |
| **Force majeure**               | Severe weather, civil unrest, public health emergency. Customer 100% refund, caretaker 100% payout, **no Pawpath fee**.                                  |

> **Note:** Force majeure also covers evacuations, mandatory curfews, and similar systemic events. Same policy applies regardless of who raises it.

---

## 3. Strike System

Two parallel enforcement tracks. **Caretaker strikes count 2×** (because they hold the trust contract). Consequences escalate from warning → permanent ban.

### Customer strikes (weight 1×)

| # | Strike event            | Consequence                                            |
|---|-------------------------|--------------------------------------------------------|
| 1 | First late cancel       | Warning email + policy reminder                        |
| 2 | 2 cancels in 30 days    | 24h booking cooldown + policy reminder                 |
| 3 | 3 cancels in 90 days    | 7-day booking freeze + escalation review               |
| 4 | 4 cancels in 180 days   | Account warning — manual review                        |

### Caretaker strikes (weight 2×)

| # | Strike event              | Consequence                                          |
|---|---------------------------|------------------------------------------------------|
| 1 | First no-show / late start | Warning + forced 1-week pause from new bookings      |
| 2 | 2 strikes                 | 30-day pause from new bookings + payout review       |
| 3 | 3 strikes                 | 90-day pause + Pro badge removal                     |
| 4 | 4 strikes                 | Permanent ban — payout withheld, account suspended   |

**Indexing:** Customer strikes expire after 30 days. Caretaker strikes expire after 90 days.

---

## 4. Policy Display (in-app)

### Where it's shown
- Booking confirm screen (after payment).
- Booking detail screen, expandable.
- Cancellation flow (before confirmation).
- Caretaker profile (one-line tooltip: "Free cancellation up to 7 days before").

### Plain-language copy

> **Cancellation policy**
> Cancel up to **7 days before** the start date for a **full refund**.
> Within 7 days, the refund drops:
> - **24h+** before: 100%
> - **12–24h** before: 50%
> - **2–12h** before: 25%
> - **Less than 2h** before or after start: 0%
>
> If your **caretaker cancels**, you get a **full refund** no matter when. If they cancel close to the start, they'll lose part of their payout.

### Cancel reasons (enum, sent to backend on `POST /bookings/:id/cancel`)

```ts
type CancelReason =
  | "customer_changed_mind"
  | "customer_schedule_conflict"
  | "customer_no_show"
  | "caretaker_no_show"
  | "caretaker_emergency"
  | "pet_illness"
  | "weather"
  | "force_majeure"
  | "duplicate_booking"
  | "other";
```

### Notifications fired
See [`04-notification-event-matrix.md` §11 — Either party cancels](./04-notification-event-matrix.md) for the exact channel/priority split.
