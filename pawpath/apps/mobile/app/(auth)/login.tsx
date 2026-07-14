import { useState } from "react";
import { View, Text, TextInput, Pressable, Alert, StyleSheet } from "react-native";
import { Link, useRouter } from "expo-router";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { setSession } = useAuth();
  const router = useRouter();

  const onSubmit = async () => {
    setLoading(true);
    try {
      const res = await api<{ user: any; access_token: string; refresh_token: string }>("/auth/login", {
        method: "POST", body: { email, password }, auth: false,
      });
      await setSession(res);
      router.replace(res.user.role === "caretaker" ? "/(caretaker)" : "/(customer)");
    } catch (e: any) {
      Alert.alert("Login failed", e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.root}>
      <Text style={s.title}>Welcome back</Text>
      <Text style={s.subtitle}>Sign in to Pawpath</Text>
      <TextInput placeholder="Email" autoCapitalize="none" keyboardType="email-address"
        value={email} onChangeText={setEmail} style={s.input} />
      <TextInput placeholder="Password" secureTextEntry
        value={password} onChangeText={setPassword} style={s.input} />
      <Pressable style={s.btn} onPress={onSubmit} disabled={loading}>
        <Text style={s.btnText}>{loading ? "…" : "Sign in"}</Text>
      </Pressable>
      <Link href="/(auth)/signup" style={s.link}>No account? Create one</Link>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, padding: 24, justifyContent: "center", backgroundColor: "#0a0a0a" },
  title: { color: "#fff", fontSize: 32, fontWeight: "700", marginBottom: 4 },
  subtitle: { color: "#888", fontSize: 16, marginBottom: 32 },
  input: { backgroundColor: "#1a1a1a", color: "#fff", padding: 14, borderRadius: 10, marginBottom: 12 },
  btn: { backgroundColor: "#f5b800", padding: 14, borderRadius: 10, alignItems: "center", marginTop: 8 },
  btnText: { fontWeight: "600" },
  link: { color: "#f5b800", textAlign: "center", marginTop: 16 },
});
