import { useEffect, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { api } from "@/lib/api";

type CaretakerResult = {
  id: string;
  bio: string | null;
  rating_avg: string | null;
  rating_count: number;
  hourly_rate_cents: number | null;
  distance_m: number;
};

export default function Search() {
  const [results, setResults] = useState<CaretakerResult[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Default to city center for MVP — replace with location picker post-MVP
    const berlin = { lat: 52.52, lng: 13.405 };
    api<CaretakerResult[]>("/search/caretakers", { query: { ...berlin, radius_km: 15, pet_type: "dog" }, auth: false })
      .then(setResults)
      .finally(() => setLoading(false));
  }, []);

  return (
    <View style={s.root}>
      <Text style={s.heading}>Caretakers near you</Text>
      {loading ? (
        <ActivityIndicator color="#f5b800" />
      ) : results.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyTitle}>No caretakers yet</Text>
          <Text style={s.emptySub}>We're onboarding in your area. Check back soon.</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(it) => it.id}
          renderItem={({ item }) => (
            <Pressable style={s.card} onPress={() => router.push(`/(customer)/caretaker/${item.id}`)}>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{item.bio?.split("\n")[0] || "Caretaker"}</Text>
                <Text style={s.cardSub}>{item.rating_avg ? `${item.rating_avg}★ (${item.rating_count})` : "New"} · {(item.distance_m / 1000).toFixed(1)} km</Text>
              </View>
              {item.hourly_rate_cents && (
                <Text style={s.price}>€{(item.hourly_rate_cents / 100).toFixed(0)}/h</Text>
              )}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0a0a", padding: 16 },
  heading: { color: "#fff", fontSize: 24, fontWeight: "700", marginBottom: 16 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  emptyTitle: { color: "#fff", fontSize: 18, fontWeight: "600", marginBottom: 8 },
  emptySub: { color: "#888", textAlign: "center" },
  card: { flexDirection: "row", backgroundColor: "#1a1a1a", padding: 16, borderRadius: 12, marginBottom: 12, alignItems: "center" },
  cardTitle: { color: "#fff", fontSize: 16, fontWeight: "600", marginBottom: 4 },
  cardSub: { color: "#888", fontSize: 13 },
  price: { color: "#f5b800", fontSize: 16, fontWeight: "700" },
});
