import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

const ACCESS_KEY = "pawpath.access";
const REFRESH_KEY = "pawpath.refresh";
const USER_KEY = "pawpath.user";

export type AuthUser = {
  id: string;
  email: string;
  role: "customer" | "caretaker" | "admin";
};

type AuthState = {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  hydrated: boolean;
  setSession: (s: { user: AuthUser; access_token: string; refresh_token: string }) => Promise<void>;
  setAccess: (t: string) => Promise<void>;
  clear: () => Promise<void>;
  hydrate: () => Promise<void>;
};

export const useAuth = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  hydrated: false,
  setSession: async ({ user, access_token, refresh_token }) => {
    await SecureStore.setItemAsync(ACCESS_KEY, access_token);
    await SecureStore.setItemAsync(REFRESH_KEY, refresh_token);
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
    set({ user, accessToken: access_token, refreshToken: refresh_token });
  },
  setAccess: async (t) => {
    await SecureStore.setItemAsync(ACCESS_KEY, t);
    set({ accessToken: t });
  },
  clear: async () => {
    await SecureStore.deleteItemAsync(ACCESS_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
    set({ user: null, accessToken: null, refreshToken: null });
  },
  hydrate: async () => {
    const [a, r, u] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_KEY),
      SecureStore.getItemAsync(REFRESH_KEY),
      SecureStore.getItemAsync(USER_KEY),
    ]);
    set({
      accessToken: a,
      refreshToken: r,
      user: u ? (JSON.parse(u) as AuthUser) : null,
      hydrated: true,
    });
  },
}));
