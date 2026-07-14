import { View, Text, Pressable, StyleSheet, Alert } from "react-native";
import { useAuth } from "@/lib/auth";
import { useRouter } from "expo-router";

export default function Profile() {
  const { user, clear } = useAuth();
  const router = useRouter();

  const onLogout = async () => {
    await clear();
    router.replace("/(auth)/login");
  };

  return (
    <View style={s.root}>
      <Text style={s.name}>{user?.email}</Text>
      <Text style={s.role}>{user?.role}</Text>
      <Pressable style={s.btn} onPress={onLogout}>
        <Text style={s.btnText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0a0a", padding: 24 },
  name: { color: "#fff", fontSize: 20, fontWeight: "600" },
  role: { color: "#888", marginBottom: 32, textTransform: "capitalize" },
  btn: { backgroundColor: "#1a1a1a", padding: 14, borderRadius: 10, alignItems: "center" },
  btnText: { color: "#fff", fontWeight: "600" },
});
