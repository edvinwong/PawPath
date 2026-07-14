import { View, Text, Pressable, StyleSheet, Alert } from "react-native";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRouter } from "expo-router";

export default function CaretakerProfile() {
  const { user, clear } = useAuth();
  const router = useRouter();
  const [kyc, setKyc] = useState<{ kyc_status: string } | null>(null);

  useEffect(() => { api("/kyc/me").then(setKyc).catch(() => {}); }, []);

  const startKyc = async () => {
    try {
      const { redirect_url } = await api<{ redirect_url: string }>("/kyc/start", { method: "POST" });
      Alert.alert("KYC", `Open this URL in a browser to complete:\n${redirect_url}`);
    } catch (e: any) { Alert.alert("Error", e.message); }
  };

  const onboard = async () => {
    try {
      const { url } = await api<{ url: string }>("/caretakers/me/onboard", { method: "POST" });
      Alert.alert("Stripe", `Open to complete payouts:\n${url}`);
    } catch (e: any) { Alert.alert("Error", e.message); }
  };

  const onLogout = async () => { await clear(); router.replace("/(auth)/login"); };

  return (
    <View style={s.root}>
      <Text style={s.name}>{user?.email}</Text>
      <Text style={s.role}>Caretaker</Text>

      <View style={s.card}>
        <Text style={s.cardTitle}>Identity verification</Text>
        <Text style={s.cardSub}>Status: {kyc?.kyc_status ?? "…"}</Text>
        {kyc?.kyc_status !== "verified" && (
          <Pressable style={s.btn} onPress={startKyc}><Text style={s.btnText}>Start / resume KYC</Text></Pressable>
        )}
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Payouts (Stripe Connect)</Text>
        <Pressable style={s.btn} onPress={onboard}><Text style={s.btnText}>Set up payouts</Text></Pressable>
      </View>

      <Pressable style={[s.btn, s.btnDanger]} onPress={onLogout}>
        <Text style={s.btnText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0a0a", padding: 24 },
  name: { color: "#fff", fontSize: 20, fontWeight: "600" },
  role: { color: "#888", marginBottom: 24, textTransform: "capitalize" },
  card: { backgroundColor: "#1a1a1a", padding: 16, borderRadius: 12, marginBottom: 16 },
  cardTitle: { color: "#fff", fontWeight: "600", marginBottom: 6 },
  cardSub: { color: "#888", marginBottom: 12 },
  btn: { backgroundColor: "#f5b800", padding: 12, borderRadius: 8, alignItems: "center" },
  btnDanger: { backgroundColor: "#3a1a1a", marginTop: 16 },
  btnText: { fontWeight: "600", color: "#0a0a0a" },
});
