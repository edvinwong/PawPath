import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { env } from "./env.js";
import { prisma } from "./db.js";
import { sendPush, sendEmail, sendSMS } from "./notify/channels.js";

const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });

export type NotifyJob = {
  event: string;
  recipientId: string;
  bookingId?: string;
  data?: Record<string, any>;
};

export const notifyQueue = new Queue<NotifyJob>("notify", { connection });

export const payoutQueue = new Queue<{ payoutId: string }>("payout", { connection });

export const enqueueNotification = async (job: NotifyJob) => {
  await notifyQueue.add(job.event, job, { removeOnComplete: 1000, removeOnFail: 5000 });
};

export const enqueuePayout = async (payoutId: string) => {
  await payoutQueue.add("process", { payoutId }, { removeOnComplete: 1000, removeOnFail: 5000 });
};

/** Worker — runs in same process for dev; split to separate process in prod. */
export const startWorkers = () => {
  new Worker<NotifyJob>("notify", async (job) => {
    const { event, recipientId, bookingId, data } = job.data;
    const user = await prisma.user.findUnique({ where: { id: recipientId }, include: { notificationPrefs: true, devices: true } });
    if (!user) return;
    const prefs = user.notificationPrefs;
    const quietHours = prefs?.quietHoursStart != null && prefs?.quietHoursEnd != null
      && isInQuietHours(prefs.quietHoursStart, prefs.quietHoursEnd);
    const isCritical = ["emergency_vet_dispatched", "account_suspended", "payment_failed", "payout_failed"].includes(event);
    if (quietHours && !isCritical) return; // suppress non-critical

    // Channel routing per docs/04-notification-event-matrix.md
    if (prefs?.emailEnabled) await sendEmail(user.email, event, data);
    if (prefs?.pushEnabled && user.devices.length) {
      for (const d of user.devices) await sendPush(d.pushToken, event, data);
    }
    if (prefs?.smsEnabled && user.phone && isCritical) await sendSMS(user.phone, event, data);
  }, { connection });

  new Worker<{ payoutId: string }>("payout", async (job) => {
    const p = await prisma.payout.findUnique({ where: { id: job.data.payoutId }, include: { booking: { include: { caretaker: true } } } });
    if (!p || p.status !== "pending") return;
    // Real impl: stripe.transfers.create({ amount: p.amountCents, currency: p.currency.toLowerCase(), destination: p.booking.caretaker.stripeAccountId, transfer_group: p.booking.transferGroup })
    // Simulated for dev:
    await prisma.payout.update({
      where: { id: p.id },
      data: { stripeTransferId: `tr_dev_${p.id.slice(0, 8)}`, status: "paid" },
    });
  }, { connection });
};

const isInQuietHours = (start: number, end: number) => {
  const h = new Date().getHours();
  if (start <= end) return h >= start && h < end;
  return h >= start || h < end;
};
