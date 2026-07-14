import { useEffect, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { api } from "@/lib/api";

type Payout = {
  id: string;
  amount_cents: number;
  currency: string;
  status: "pending" | "paid" | "failed";
  scheduled_for: string;
};

export default function Earnings() {
  const [items, setItems] = useState<Payout[]>([]);
  useEffect(() => { api<Payout[]>("/me/payouts").then(setItems).catch(() => {}); }, []);

  const total = items.reduce((acc, p) => acc + (p.status === "paid" ? p.amount_cents : 0), 0);
  const pending = items.reduce((acc, p) => acc + (p.status === "pending" ? p.amount_cents : 0), 0);

  return (
    <View style={s.root}>
      <View style={s.summary}>
        <View style={s.col}>
          <Text style={s.colLabel}>Paid</Text>
          <Text style={s.colValue}>€{(total / 100).toFixed(2)}</Text>
        </View>
        <View style={s.col}>
          <Text style={s.colLabel}>Pending</Text>
          <Text style={s.colValue}>€{(pending / 100).toFixed(2)}</Text>
        </View>
      </View>
      <Text style={s.heading}>Payouts</Text>
      {items.length === 0 ? (
        <Text style={s.empty}>No payouts yet. They'll appear here 48h after each completed booking.</Text>
      ) : (
        items.map((p) => (
          <View key={p.id} style={s.row}>
            <Text style={s.title}>€{(p.amount_cents / 100).toFixed(2)} {p.currency}</Text>
            <Text style={[s.status, { color: p.status === "paid" ? "#4ade80" : p.status === "pending" ? "#f5b800" : "#f87171" }]}>
              {p.status} · {new Date(p.scheduled_for).toLocaleDateString()}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0a0a", padding: 16 },
  summary: { flexDirection: "row", gap: 12, marginBottom: 24 },
  col: { flex: 1, backgroundColor: "#1a1a1a", padding: 16, borderRadius: 12 },
  colLabel: { color: "#888", fontSize: 12, textTransform: "uppercase" },
  colValue: { color: "#f5b800", fontSize: 24, fontWeight: "700", marginTop: 4 },
  heading: { color: "#fff", fontSize: 18, fontWeight: "600", marginBottom: 12 },
  empty: { color: "#888", textAlign: "center", marginTop: 32 },
  row: { backgroundColor: "#1a1a1a", padding: 12, borderRadius: 8, marginBottom: 8 },
  title: { color: "#fff", fontWeight: "600" },
  status: { fontSize: 12, marginTop: 4, textTransform: "uppercase" },
});
