import { useEffect, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet, RefreshControl } from "react-native";
import { useRouter } from "expo-router";
import { api } from "@/lib/api";

type Booking = {
  id: string;
  state: "pending" | "confirmed" | "in_progress" | "completed" | "cancelled" | "expired";
  start_at: string;
  end_at: string;
  total_cents: number;
  currency: string;
};

const stateColor: Record<Booking["state"], string> = {
  pending: "#f5b800",
  confirmed: "#4ade80",
  in_progress: "#60a5fa",
  completed: "#888",
  cancelled: "#f87171",
  expired: "#888",
};

export default function Bookings() {
  const [items, setItems] = useState<Booking[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const load = () => {
    setRefreshing(true);
    api<Booking[]>("/bookings").then(setItems).finally(() => setRefreshing(false));
  };
  useEffect(load, []);

  return (
    <View style={s.root}>
      <FlatList
        data={items}
        keyExtractor={(b) => b.id}
        refreshControl={<RefreshControl tintColor="#f5b800" refreshing={refreshing} onRefresh={load} />}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyTitle}>No bookings yet</Text>
            <Text style={s.emptySub}>Find a caretaker and book your first stay.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable style={s.card} onPress={() => router.push(`/(customer)/booking/${item.id}`)}>
            <View style={s.row}>
              <Text style={s.title}>{new Date(item.start_at).toLocaleDateString()}</Text>
              <Text style={[s.state, { color: stateColor[item.state] }]}>{item.state}</Text>
            </View>
            <Text style={s.sub}>{new Date(item.start_at).toLocaleString()} → {new Date(item.end_at).toLocaleString()}</Text>
            <Text style={s.price}>€{(item.total_cents / 100).toFixed(2)} {item.currency}</Text>
          </Pressable>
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
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  title: { color: "#fff", fontSize: 16, fontWeight: "600" },
  state: { fontSize: 12, fontWeight: "700", textTransform: "uppercase" },
  sub: { color: "#888", fontSize: 13, marginBottom: 6 },
  price: { color: "#f5b800", fontSize: 15, fontWeight: "700" },
});
