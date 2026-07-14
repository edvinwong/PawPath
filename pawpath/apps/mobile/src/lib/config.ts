import Constants from "expo-constants";

const apiUrl = (Constants.expoConfig?.extra as any)?.apiUrl
  ?? process.env.EXPO_PUBLIC_API_URL
  ?? "http://localhost:3000";

const wsUrl = (Constants.expoConfig?.extra as any)?.wsUrl
  ?? process.env.EXPO_PUBLIC_WS_URL
  ?? "http://localhost:3000";

export const config = {
  apiUrl,
  wsUrl,
  stripePk: process.env.EXPO_PUBLIC_STRIPE_PK ?? "pk_test_placeholder",
} as const;
