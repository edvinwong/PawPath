import { useEffect, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet, Alert } from "react-native";
import { api } from "@/lib/api";

type Listing = {
  id: string;
  title: string;
  price_cents: number;
  currency: string;
  is_visible: boolean;
  services: any[];
};

export default function Listings() {
  const [items, setItems] = useState<Listing[]>([]);

  const load = () => api<Listing[]>(`/caretakers/${(await api("/users/me") as any).caretaker.id}/listings`).then(setItems).catch(() => {});
  useEffect(() => { (async () => load())(); }, []);

  const createListing = async () => {
    try {
      await api("/listings", {
        method: "POST",
        body: {
          title: "Day-care",
          price_cents: 2500,
          currency: "EUR",
          services: [{ type: "day_care", pet_type: "dog" }],
          photos: [],
        },
        idempotencyKey: `listing-${Date.now()}`,
      });
      load();
    } catch (e: any) { Alert.alert("Error", e.message); }
  };

  return (
    <View style={s.root}>
      <Pressable style={s.addBtn} onPress={createListing}>
        <Text style={s.addBtnText}>+ New listing</Text>
      </Pressable>
      <FlatList
        data={items}
        keyExtractor={(l) => l.id}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyTitle}>No listings</Text>
            <Text style={s.emptySub}>Create your first listing to start receiving bookings.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={s.card}>
            <Text style={s.title}>{item.title}</Text>
            <Text style={s.sub}>€{(item.price_cents / 100).toFixed(2)} {item.currency} · {item.is_visible ? "visible" : "hidden"}</Text>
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
  addBtn: { backgroundColor: "#f5b800", padding: 14, borderRadius: 10, alignItems: "center", marginBottom: 16 },
  addBtnText: { fontWeight: "700" },
  card: { backgroundColor: "#1a1a1a", padding: 16, borderRadius: 12, marginBottom: 12 },
  title: { color: "#fff", fontSize: 16, fontWeight: "600" },
  sub: { color: "#888", fontSize: 13, marginTop: 4 },
});
