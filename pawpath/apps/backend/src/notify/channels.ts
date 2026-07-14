/**
 * Notification channel senders. Real implementations would integrate:
 * - sendPush: Expo Notifications API
 * - sendEmail: SendGrid
 * - sendSMS: Twilio
 *
 * Dev stubs log to stdout; flip to real impls in production via env-based factory.
 */

export const sendPush = async (token: string, event: string, data?: Record<string, any>) => {
  console.log(`[push] → ${token.slice(0, 12)}… event=${event}`, data ?? {});
};

export const sendEmail = async (to: string, event: string, data?: Record<string, any>) => {
  console.log(`[email] → ${to} event=${event}`, data ?? {});
};

export const sendSMS = async (to: string, event: string, data?: Record<string, any>) => {
  console.log(`[sms] → ${to} event=${event}`, data ?? {});
};
