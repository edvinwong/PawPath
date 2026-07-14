import { useEffect } from "react";
import { useRouter, Slot } from "expo-router";
import { useAuth } from "@/lib/auth";
import { connectWS } from "@/lib/ws";

export default function RootLayout() {
  const { user, accessToken, hydrate, hydrated } = useAuth();
  const router = useRouter();

  useEffect(() => { hydrate(); }, [hydrate]);

  useEffect(() => {
    if (!hydrated) return;
    if (!user) router.replace("/(auth)/login");
  }, [hydrated, user, router]);

  useEffect(() => {
    if (accessToken) connectWS(accessToken);
  }, [accessToken]);

  return <Slot />;
}
