# Pawpath — Notification Event Matrix

19 event sections. Each row: **Event · Trigger · Recipient · Channels · Template · Quiet Hours · Priority**.

**Channels:** `Email`, `Push` (FCM/Android, APNs/iOS via Expo), `In-app` (WebSocket + bell), `SMS` (critical only).
**Priority:** `Critical` (always sent, bypasses quiet hours), `High` (sent unless quiet hours), `Low` (deferred to digest).
**Quiet Hours:** Caretaker-set per device; default 22:00–08:00 local. Critical events ignore quiet hours. In-app + digest always shown.

## Delivery Infrastructure

- **BullMQ job types:** `immediate` (push / in-app), `scheduled` (T-2h reminders, review reminders), `digest` (weekly + new matches).
- **Email provider:** SendGrid for all email templates and digests.
- **Push:** Expo Notifications — FCM on Android, APNs on iOS.
- **In-app:** Real-time via Socket.IO. Falls back to bell on reconnect.

---

## 1. Signup — MVP
*Account creation and identity verification handshakes.*

| Event              | Trigger                              | Recipient    | Channels        | Template                              | Quiet Hours | Priority |
|--------------------|--------------------------------------|--------------|-----------------|---------------------------------------|-------------|----------|
| `welcome_email`    | User completes signup                | Customer or Caretaker | Email         | "Welcome to Pawpath 🐾"                | Yes         | Low      |
| `verify_email`     | Signup complete; email not verified  | Customer or Caretaker | Email         | "Verify your email"                   | No          | High     |
| `verify_phone_sms` | Phone verification initiated         | Customer or Caretaker | SMS           | "Your Pawpath code: ######"           | No          | High     |

---

## 2. Auth — MVP
*Recovery and security alerts.*

| Event                 | Trigger                  | Recipient               | Channels        | Template                          | Quiet Hours | Priority |
|-----------------------|--------------------------|-------------------------|-----------------|-----------------------------------|-------------|----------|
| `password_reset_email`| User requests password reset | Customer or Caretaker | Email           | "Reset your password"             | No          | High     |
| `login_new_device_alert` | Login from new device/IP | Customer or Caretaker | Email + Push    | "New login detected"              | No          | High     |

---

## 3. KYC — Caretaker Only — MVP
*Identity verification lifecycle for caretakers.*

| Event                | Trigger                              | Recipient | Channels        | Template                          | Quiet Hours | Priority |
|----------------------|--------------------------------------|-----------|-----------------|-----------------------------------|-------------|----------|
| `kyc_submitted`      | Caretaker submits KYC session        | Caretaker | Email + Push + In-app | "Verification submitted"   | No          | Med      |
| `kyc_approved`       | KYC provider approves                | Caretaker | Email + Push + In-app | "You're verified 🎉"        | No          | High     |
| `kyc_rejected`       | KYC provider rejects                 | Caretaker | Email + Push + In-app | "More info needed"          | No          | High     |
| `kyc_needs_more_info`| KYC provider requests more           | Caretaker | Email + Push + In-app | "Action required"           | No          | High     |
| `kyc_expiring_soon`  | KYC valid until within 30 days       | Caretaker | Email + Push    | "Verification expiring soon"      | Yes         | Med      |

---

## 4. Listing — Caretaker Only — MVP
*Visibility and enforcement of caretaker listings.*

| Event                 | Trigger                              | Recipient | Channels     | Template                        | Quiet Hours | Priority |
|-----------------------|--------------------------------------|-----------|--------------|---------------------------------|-------------|----------|
| `listing_published`   | Caretaker publishes listing          | Caretaker | Email + In-app | "Listing is live"              | Yes         | Low      |
| `listing_paused`      | Caretaker manually pauses            | Caretaker | In-app       | "Listing paused"                | Yes         | Low      |
| `listing_paused_by_system` | Rating drops below 3.5 or 3+ late starts | Caretaker | Email + Push + In-app | "Listing paused by Body" | No   | High     |

---

## 5. Search / Discovery — post-MVP

| Event                  | Trigger                              | Recipient | Channels | Template                          | Quiet Hours | Priority |
|------------------------|--------------------------------------|-----------|----------|-----------------------------------|-------------|----------|
| `new_match_in_area`    | New caretaker within 15 km           | Caretaker | Email    | "New caretakers near you"         | Yes         | Low      |

---

## 6. Booking Request Initiated — MVP

| Event                | Trigger                              | Recipient | Channels        | Template                          | Quiet Hours | Priority |
|----------------------|--------------------------------------|-----------|-----------------|-----------------------------------|-------------|----------|
| `booking_request_sent` | Customer creates booking           | Customer  | Email + In-app  | "Request sent to {caretaker}"     | Yes         | Med      |
| `booking_new_request` | Booking created; caretaker m on    | Caretaker | Push (online) + Email (offline) + SMS (critical) | "New booking request" | No | High |

---

## 7. Caretaker Confirms — MVP

| Event                  | Trigger                              | Recipient | Channels        | Template                          | Quiet Hours | Priority |
|------------------------|--------------------------------------|-----------|-----------------|-----------------------------------|-------------|----------|
| `booking_accepted`     | Caretaker accepts booking            | Customer  | Push + Email + In-app | "{caretaker} confirmed"     | No          | High     |
| `booking_accepted_log` | Caretaker accepts booking            | Caretaker | In-app          | "You accepted {pet_name}"         | Yes         | Low      |

---

## 8. Caretaker Declines — MVP

| Event                   | Trigger                              | Recipient | Channels        | Template                          | Quiet Hours | Priority |
|-------------------------|--------------------------------------|-----------|-----------------|-----------------------------------|-------------|----------|
| `booking_declined`      | Caretaker declines booking           | Customer  | Push + Email + In-app | "{caretaker} declined"     | No          | High     |
| `booking_declined_log`  | Caretaker declines booking           | Caretaker | In-app          | "You declined {pet_name}"         | Yes         | Low      |

---

## 9. Countdown and Kickoff — MVP

| Event                  | Trigger                              | Recipient               | Channels | Template                          | Quiet Hours | Priority |
|------------------------|--------------------------------------|-------------------------|----------|-----------------------------------|-------------|----------|
| `booking_starting_soon_2h` | T-2h before `start_at`         | Customer + Caretaker    | Push     | "Service starts in 2 hours"       | No          | High     |
| `booking_starting_now` | At `start_at`                        | Customer + Caretaker    | Push + In-app | "Service starting now"        | No          | High     |

---

## 10. Service Underway — MVP

| Event                  | Trigger                              | Recipient | Channels        | Template                          | Quiet Hours | Priority |
|------------------------|--------------------------------------|-----------|-----------------|-----------------------------------|-------------|----------|
| `booking_start_prompt` | `start_at` reached; not yet started | Caretaker | Push + In-app   | "Tap to start service"            | No          | High     |
| `booking_in_care`      | Caretaker taps Start Service         | Customer  | Push + In-app   | "{pet_name} is in care"           | No          | Med      |

---

## 11. Wrap-up — MVP

| Event                | Trigger                              | Recipient | Channels        | Template                          | Quiet Hours | Priority |
|----------------------|--------------------------------------|-----------|-----------------|-----------------------------------|-------------|----------|
| `booking_complete`   | Caretaker marks complete              | Customer + Caretaker | Push + Email + In-app | "Service complete 🎉"    | No          | Med      |

---

## 12. Either Party Cancels — MVP

| Event                | Trigger                              | Recipient               | Channels        | Template                          | Quiet Hours | Priority |
|----------------------|--------------------------------------|-------------------------|-----------------|-----------------------------------|-------------|----------|
| `booking_cancelled`  | Either party cancels                 | Customer + Caretaker    | Push + Email + In-app | "Booking cancelled"        | No          | High     |

> Refund / payout calculation per [`02-cancellation-refund-policy.md`](./02-cancellation-refund-policy.md).

---

## 13. Extending Service In Flight — MVP

| Event                          | Trigger                              | Recipient | Channels        | Template                          | Quiet Hours | Priority |
|--------------------------------|--------------------------------------|-----------|-----------------|-----------------------------------|-------------|----------|
| `booking_extension_request`    | Caretaker requests extension         | Customer  | Push + In-app   | "Extension request"               | No          | High     |
| `booking_extension_accepted`   | Customer accepts extension           | Customer  | Push + In-app   | "Extension approved"              | No          | Med      |
| `booking_extension_declined`   | Customer declines extension          | Caretaker | In-app          | "{customer_name} declined"        | Yes         | Low      |

---

## 14. In-Thread Messaging — MVP
*Suppress new-message push if user is already in the same chat view.*

| Event              | Trigger                              | Recipient | Channels        | Template                          | Quiet Hours | Priority |
|--------------------|--------------------------------------|-----------|-----------------|-----------------------------------|-------------|----------|
| `new_message`      | Message sent in booking; user NOT in chat view | Counterparty | Push (background) + In-app | "New message from {user_name}" | No | Med |
| `typing_indicator` | Counterparty typing                  | Other user | In-app (WebSocket only) | "{user_name} is typing"   | n/a         | Low      |

---

## 15. Photos — post-MVP
*Post-service sharing.*

| Event                | Trigger                              | Recipient | Channels | Template                          | Quiet Hours | Priority |
|----------------------|--------------------------------------|-----------|----------|-----------------------------------|-------------|----------|
| `post_service_photos_shared` | Caretaker uploads photos after service | Customer | Push + In-app | "New photos of {pet_name}" | Yes | Low      |

---

## 16. Reviews — post-MVP
*Rating flow and reminders.*

| Event                  | Trigger                              | Recipient | Channels        | Template                          | Quiet Hours | Priority |
|------------------------|--------------------------------------|-----------|-----------------|-----------------------------------|-------------|----------|
| `review_request`       | Customer submits review              | Caretaker | Push + Email + In-app | "New review"               | No          | Med      |
| `review_reminder_24h`  | 24h after booking complete; no review | Customer  | Push           | "How was it?"                     | Yes         | Low      |
| `review_reminder_48h`  | 48h after booking complete; no review | Customer  | Email          | "Don't forget to review"          | Yes         | Low      |
| `review_reminder_7d`   | 7d after booking complete; no review | Customer  | Email          | "Last chance to review"           | Yes         | Low      |
| `review_response`      | Caretaker responds to review         | Customer  | Push + In-app  | "{caretaker_name} replied"        | Yes         | Low      |

---

## 17. Stripe — MVP
*Charges, refunds, payouts, disputes.*

| Event                | Trigger                              | Recipient               | Channels        | Template                          | Quiet Hours | Priority |
|----------------------|--------------------------------------|-------------------------|-----------------|-----------------------------------|-------------|----------|
| `payment_succeeded`  | Stripe charge succeeds               | Customer                | Email + In-app  | "Payment confirmed"               | Yes         | Med      |
| `payment_failed`     | Stripe charge fails                  | Customer                | Push + Email + In-app | "Payment failed"             | No          | High     |
| `refund_issued`      | Refund processed                     | Customer                | Email + In-app  | "Refund issued"                   | No          | Med      |
| `payout_scheduled`   | Booking complete + 48h hold          | Caretaker               | Email + In-app  | "Payout scheduled"                | Yes         | Low      |
| `payout_paid`        | Stripe transfer succeeds             | Caretaker               | Email + Push + In-app | "You've been paid"           | No          | High     |
| `payout_failed`      | Stripe transfer fails                | Caretaker               | Push + Email + In-app | "Payout failed"             | No          | High     |
| `dispute_opened`     | Customer files dispute within window | Caretaker               | Email + Push + In-app | "Dispute opened"             | No          | High     |
| `dispute_resolved`   | Admin resolves dispute               | Customer + Caretaker    | Email + Push + In-app | "Dispute resolved"           | No          | High     |

---

## 18. Trust & Safety — post-MVP (Phase 3)
*Emergencies, strikes, suspension.*

| Event                  | Trigger                              | Recipient               | Channels        | Template                          | Quiet Hours | Priority |
|------------------------|--------------------------------------|-------------------------|-----------------|-----------------------------------|-------------|----------|
| `emergency_vet_dispatched` | Caretaker triggers emergency  | Customer                | Push + SMS + Email | "EMERGENCY: vet..."            | No          | Critical |
| `strike_issued`        | Strike added per cancellation policy | Customer or Caretaker   | Email + Push + In-app | "Policy violation"         | No          | High     |
| `strike_threshold_reached` | Strike threshold hit (3 or 4) | Customer or Caretaker   | Email + Push + In-app | "Account warning"           | No          | High     |
| `account_suspended`    | Strike threshold exceeded            | Customer or Caretaker   | Email + Push    | "Account suspended"               | No          | Critical |

---

## 19. Marketing — Off by Default — post-MVP
*Opt-in only.*

| Event                | Trigger                              | Recipient               | Channels | Template                          | Quiet Hours | Priority |
|----------------------|--------------------------------------|-------------------------|----------|-----------------------------------|-------------|----------|
| `weekly_digest`      | Every Monday 09:00 local; opt-in     | Customer or Caretaker   | Email    | "Your Pawpath week"               | Yes         | Low      |
| `feature_announcement`| Manual send by marketing           | Customer or Caretaker   | Push + Email + In-app | "New: {feature_name}"     | Yes         | Low      |
| `re_engagement_inactive_30d` | 30d since last login; opt-in | Customer or Caretaker   | Email    | "We miss you"                     | Yes         | Low      |

---

## Channel Selection Rules

- **Push** preferred for time-sensitive events (booking state changes, new requests, messages).
- **Email** for receipts, statements, anything with a body > 1 line.
- **In-app** always fired alongside Push/Email for bell + history.
- **SMS** reserved for `Critical` priority only (EMERGENCY events, security alerts).
- **Quiet Hours** respected unless priority is `Critical` or event is `In-app` only.

## Implementation

- **Worker:** BullMQ in Node/TS. `immediate` jobs fire in <5s, `scheduled` jobs in Bull delayed jobs.
- **Templates:** Stored in `notification_templates` table, locale-aware (`en` only at MVP per scope).
- **Throttling:** If user has >5 pushes in 10 min for the same event type, demote to digest.
- **Opt-out:** Each event has a user-settable `muted` flag in `user_notification_prefs`.
