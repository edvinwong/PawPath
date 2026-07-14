import { z } from "zod";

export const ErrorCode = z.enum([
  "AUTH_INVALID_CREDENTIALS", "AUTH_TOKEN_EXPIRED", "AUTH_TOKEN_INVALID", "AUTH_REFRESH_INVALID",
  "AUTH_REQUIRED", "FORBIDDEN_ROLE", "FORBIDDEN_RESOURCE_OWNER", "USER_SUSPENDED", "USER_NOT_FOUND",
  "VALIDATION_FAILED", "RATE_LIMIT_EXCEEDED",
  "BOOKING_INVALID_STATE_TRANSITION", "BOOKING_ALREADY_ACCEPTED", "BOOKING_CARETAKER_UNAVAILABLE",
  "BOOKING_PET_PROFILE_INCOMPLETE", "BOOKING_CARETAKER_KYC_INCOMPLETE", "BOOKING_CANCEL_WINDOW_EXPIRED",
  "KYC_NOT_APPROVED", "KYC_RESUBMIT_REQUIRED", "KYC_PROVIDER_ERROR",
  "PAYMENT_INTENT_FAILED", "PAYMENT_ALREADY_CAPTURED", "PAYMENT_PROVIDER_ERROR", "REFUND_FAILED", "PAYOUT_FAILED",
  "RESOURCE_CONFLICT", "RESOURCE_GONE", "UPLOAD_INVALID", "INTERNAL_ERROR", "DEPENDENCY_TIMEOUT", "SERVICE_UNAVAILABLE",
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

const ErrorResponse = z.object({
  code: ErrorCode,
  message: z.string(),
  request_id: z.string(),
  details: z.unknown().optional(),
});

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly requestId: string;
  readonly details?: unknown;
  constructor(code: ErrorCode, status: number, message: string, requestId: string, details?: unknown) {
    super(message);
    this.code = code; this.status = status; this.requestId = requestId; this.details = details;
  }
}
