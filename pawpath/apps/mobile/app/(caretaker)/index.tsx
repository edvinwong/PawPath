import { useEffect, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet, Alert, RefreshControl } from "react-native";
import { useRouter } from "expo-router";
import { api } from "@/lib/api";

type Booking = {
  id: string;
  state: "pending" | "confirmed" | "in_progress" | "completed" | "cancelled" | "expired";
  start_at: string;
  end_at: string;
  total_cents: number;
};

export default function CaretakerIndex() {
  const [items, setItems] = useState<Booking[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const load = () => {
    setRefreshing(true);
    api<Booking[]>("/bookings").then(setItems).finally(() => setRefreshing(false));
  };
  useEffect(load, []);

  const accept = async (id: string) => {
    try {
      await api(`/bookings/${id}/accept`, { method: "PATCH" });
      load();
    } catch (e: any) { Alert.alert("Error", e.message); }
  };
  const decline = async (id: string) => {
    try {
      await api(`/bookings/${id}/decline`, { method: "PATCH" });
      load();
    } catch (e: any) { Alert.alert("Error", e.message); }
  };
  const start = async (id: string) => {
    try {
      await api(`/bookings/${id}/start`, { method: "PATCH" });
      load();
    } catch (e: any) { Alert.alert("Error", e.message); }
  };
  const complete = async (id: string) => {
    try {
      await api(`/bookings/${id}/complete`, { method: "PATCH" });
      load();
    } catch (e: any) { Alert.alert("Error", e.message); }
  };

  return (
    <View style={s.root}>
      <FlatList
        data={items}
        keyExtractor={(b) => b.id}
        refreshControl={<RefreshControl tintColor="#f5b800" refreshing={refreshing} onRefresh={load} />}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyTitle}>No requests yet</Text>
            <Text style={s.emptySub}>New bookings will appear here.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={s.card}>
            <Pressable onPress={() => router.push(`/(caretaker)/booking/${item.id}`)}>
              <Text style={s.title}>{new Date(item.start_at).toLocaleString()}</Text>
              <Text style={s.sub}>€{(item.total_cents / 100).toFixed(2)} · {item.state}</Text>
            </Pressable>
            {item.state === "pending" && (
              <View style={s.actions}>
                <Pressable style={[s.btn, s.btnAccept]} onPress={() => accept(item.id)}>
                  <Text style={s.btnText}>Accept</Text>
                </Pressable>
                <Pressable style={[s.btn, s.btnDecline]} onPress={() => decline(item.id)}>
                  <Text style={s.btnText}>Decline</Text>
                </Pressable>
              </View>
            )}
            {item.state === "confirmed" && (
              <View style={s.actions}>
                <Pressable style={[s.btn, s.btnAccept]} onPress={() => start(item.id)}>
                  <Text style={s.btnText}>Start service</Text>
                </Pressable>
              </View>
            )}
            {item.state === "in_progress" && (
              <View style={s.actions}>
                <Pressable style={[s.btn, s.btnAccept]} onPress={() => complete(item.id)}>
                  <Text style={s.btnText}>Mark complete</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0a0a", padding: 16 },
  empty: { alignItems: "center", padding: 64 },
  emptyTitle: { color: "#fff", fontSize: 18, fontWeight: "600", marginBottom: 8 },
  emptySub: { color: "#888", textAlign: "center" },
  card: { backgroundColor: "#1a1a1a", padding: 16, borderRadius: 12, marginBottom: 12 },
  title: { color: "#fff", fontSize: 16, fontWeight: "600" },
  sub: { color: "#888", fontSize: 13, marginTop: 4 },
  actions: { flexDirection: "row", gap: 8, marginTop: 12 },
  btn: { flex: 1, padding: 10, borderRadius: 8, alignItems: "center" },
  btnAccept: { backgroundColor: "#f5b800" },
  btnDecline: { backgroundColor: "#3a1a1a" },
  btnText: { fontWeight: "600", color: "#0a0a0a" },
});
