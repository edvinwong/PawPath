import { useState } from "react";
import { View, Text, TextInput, Pressable, Alert, StyleSheet } from "react-native";
import { Link, useRouter } from "expo-router";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function Signup() {
  const [role, setRole] = useState<"customer" | "caretaker">("customer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { setSession } = useAuth();
  const router = useRouter();

  const onSubmit = async () => {
    setLoading(true);
    try {
      const res = await api<{ user: any; access_token: string; refresh_token: string }>("/auth/signup", {
        method: "POST", body: { role, name, email, phone, password }, auth: false,
      });
      await setSession(res);
      router.replace(role === "caretaker" ? "/(caretaker)" : "/(customer)");
    } catch (e: any) {
      Alert.alert("Signup failed", e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.root}>
      <Text style={s.title}>Create account</Text>
      <View style={s.roleRow}>
        {(["customer", "caretaker"] as const).map((r) => (
          <Pressable key={r} onPress={() => setRole(r)} style={[s.role, role === r && s.roleActive]}>
            <Text style={[s.roleText, role === r && s.roleTextActive]}>
              {r === "customer" ? "Pet Owner" : "Caretaker"}
            </Text>
          </Pressable>
        ))}
      </View>
      <TextInput placeholder="Name" value={name} onChangeText={setName} style={s.input} />
      <TextInput placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} style={s.input} />
      <TextInput placeholder="Phone (optional)" keyboardType="phone-pad" value={phone} onChangeText={setPhone} style={s.input} />
      <TextInput placeholder="Password (min 8)" secureTextEntry value={password} onChangeText={setPassword} style={s.input} />
      <Pressable style={s.btn} onPress={onSubmit} disabled={loading}>
        <Text style={s.btnText}>{loading ? "…" : "Create account"}</Text>
      </Pressable>
      <Link href="/(auth)/login" style={s.link}>Have an account? Sign in</Link>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, padding: 24, justifyContent: "center", backgroundColor: "#0a0a0a" },
  title: { color: "#fff", fontSize: 32, fontWeight: "700", marginBottom: 24 },
  roleRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  role: { flex: 1, padding: 14, borderRadius: 10, backgroundColor: "#1a1a1a", alignItems: "center" },
  roleActive: { backgroundColor: "#f5b800" },
  roleText: { color: "#888", fontWeight: "600" },
  roleTextActive: { color: "#0a0a0a" },
  input: { backgroundColor: "#1a1a1a", color: "#fff", padding: 14, borderRadius: 10, marginBottom: 12 },
  btn: { backgroundColor: "#f5b800", padding: 14, borderRadius: 10, alignItems: "center", marginTop: 8 },
  btnText: { fontWeight: "600" },
  link: { color: "#f5b800", textAlign: "center", marginTop: 16 },
});
