import "dotenv/config";

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`Missing required env: ${name}`);
  return v;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? "development",
  PORT: parseInt(process.env.PORT ?? "3000", 10),
  LOG_LEVEL: process.env.LOG_LEVEL ?? "info",

  DATABASE_URL: required("DATABASE_URL", "postgresql://pawpath:pawpath@localhost:5432/pawpath"),
  REDIS_URL: required("REDIS_URL", "redis://localhost:6379"),

  JWT_ACCESS_SECRET: required("JWT_ACCESS_SECRET", "dev-access-secret"),
  JWT_REFRESH_SECRET: required("JWT_REFRESH_SECRET", "dev-refresh-secret"),
  JWT_ACCESS_TTL: "15m",
  JWT_REFRESH_TTL: "30d",

  CORS_ORIGIN: (process.env.CORS_ORIGIN ?? "http://localhost:8081,http://localhost:19006").split(","),

  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY ?? "sk_test_placeholder",
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET ?? "whsec_placeholder",

  KYC_PROVIDER: (process.env.KYC_PROVIDER ?? "onfido") as "onfido" | "stripe_identity",
  ONFIDO_API_TOKEN: process.env.ONFIDO_API_TOKEN ?? "",

  MAPS_PROVIDER: (process.env.MAPS_PROVIDER ?? "google") as "google" | "mapbox",
  GOOGLE_MAPS_API_KEY: process.env.GOOGLE_MAPS_API_KEY ?? "",

  SMTP_HOST: process.env.SMTP_HOST ?? "localhost",
  SMTP_PORT: parseInt(process.env.SMTP_PORT ?? "1025", 10),
  SMTP_USER: process.env.SMTP_USER ?? "",
  SMTP_PASS: process.env.SMTP_PASS ?? "",
  EMAIL_FROM: process.env.EMAIL_FROM ?? "hello@pawpath.local",
} as const;

export const PLATFORM_FEE_PCT = 0.15; // 15% commission
