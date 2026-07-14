import { useEffect, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet, RefreshControl, Alert } from "react-native";
import { useRouter } from "expo-router";
import { api } from "@/lib/api";

type Pet = {
  id: string;
  name: string;
  type: "dog" | "cat" | "bird" | "reptile" | "other";
  breed: string | null;
  age_years: number | null;
};

export default function Pets() {
  const [pets, setPets] = useState<Pet[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const load = () => {
    setRefreshing(true);
    api<Pet[]>("/pets").then(setPets).finally(() => setRefreshing(false));
  };
  useEffect(load, []);

  const addPet = async () => {
    try {
      const p = await api<Pet>("/pets", {
        method: "POST",
        body: { name: "New pet", type: "dog" },
        idempotencyKey: `pet-${Date.now()}`,
      });
      setPets([p, ...pets]);
      router.push(`/(customer)/pet/${p.id}`);
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  return (
    <View style={s.root}>
      <Pressable style={s.addBtn} onPress={addPet}>
        <Text style={s.addBtnText}>+ Add pet</Text>
      </Pressable>
      <FlatList
        data={pets}
        keyExtractor={(p) => p.id}
        refreshControl={<RefreshControl tintColor="#f5b800" refreshing={refreshing} onRefresh={load} />}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyTitle}>No pets yet</Text>
            <Text style={s.emptySub}>Add a pet profile to start booking.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable style={s.card} onPress={() => router.push(`/(customer)/pet/${item.id}`)}>
            <Text style={s.title}>{item.name}</Text>
            <Text style={s.sub}>{item.breed ?? "—"} · {item.age_years ?? "?"}y</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0a0a", padding: 16 },
  addBtn: { backgroundColor: "#f5b800", padding: 14, borderRadius: 10, alignItems: "center", marginBottom: 16 },
  addBtnText: { fontWeight: "700" },
  empty: { alignItems: "center", padding: 64 },
  emptyTitle: { color: "#fff", fontSize: 18, fontWeight: "600", marginBottom: 8 },
  emptySub: { color: "#888", textAlign: "center" },
  card: { backgroundColor: "#1a1a1a", padding: 16, borderRadius: 12, marginBottom: 12 },
  title: { color: "#fff", fontSize: 16, fontWeight: "600" },
  sub: { color: "#888", fontSize: 13, marginTop: 4 },
});
