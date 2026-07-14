import { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Alert, ActivityIndicator } from "react-native";
import { api } from "@/lib/api";
import { getSocket, subscribeBooking, unsubscribeBooking } from "@/lib/ws";
import { router } from "expo-router";

type Booking = {
  id: string;
  state: "pending" | "confirmed" | "in_progress" | "completed" | "cancelled" | "expired";
  start_at: string;
  end_at: string;
  subtotal_cents: number;
  fee_cents: number;
  total_cents: number;
  currency: string;
  address: string | null;
  notes: string | null;
  cancel_reason: string | null;
};

const CANCEL_REASNS = [
  "customer_changed_mind", "customer_schedule_conflict", "caretaker_emergency",
  "pet_illness", "weather", "force_majeure", "other",
] as const;

type Props = { bookingId: string; role: "customer" | "caretaker" };

export default function BookingDetailScreen({ bookingId, role }: Props) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api<Booking>(`/bookings/${bookingId}`).then(setBooking).finally(() => setLoading(false));
  };
  useEffect(load, [bookingId]);

  // Real-time: subscribe + listen for state changes
  useEffect(() => {
    subscribeBooking(bookingId);
    const socket = getSocket();
    const onChange = (e: any) => {
      if (e.booking_id === bookingId) load();
    };
    socket?.on("booking:state_changed", onChange);
    return () => {
      unsubscribeBooking(bookingId);
      socket?.off("booking:state_changed", onChange);
    };
  }, [bookingId]);

  const cancel = async () => {
    const reason = CANCEL_REASNS[0]; // MVP: simplified; production: picker
    try {
      await api(`/bookings/${bookingId}/cancel`, { method: "PATCH", body: { reason } });
      load();
    } catch (e: any) { Alert.alert("Cancel failed", e.message); }
  };

  if (loading || !booking) return <View style={s.center}><ActivityIndicator color="#f5b800" /></View>;

  const canCancel = ["pending", "confirmed"].includes(booking.state) && booking.cancel_reason === null;

  return (
    <ScrollView style={s.root}>
      <Text style={s.title}>Booking</Text>
      <Text style={s.state}>{booking.state.toUpperCase()}</Text>

      <View style={s.card}>
        <Text style={s.label}>Service</Text>
        <Text style={s.value}>{new Date(booking.start_at).toLocaleString()} → {new Date(booking.end_at).toLocaleString()}</Text>
      </View>
      <View style={s.card}>
        <Text style={s.label}>Price breakdown</Text>
        <View style={s.row}><Text style={s.sub}>Subtotal</Text><Text style={s.sub}>€{(booking.subtotal_cents / 100).toFixed(2)}</Text></View>
        <View style={s.row}><Text style={s.sub}>Platform fee (15%)</Text><Text style={s.sub}>€{(booking.fee_cents / 100).toFixed(2)}</Text></View>
        <View style={[s.row, { borderTopWidth: 1, borderTopColor: "#333", paddingTop: 8, marginTop: 8 }]}>
          <Text style={s.total}>Total</Text><Text style={s.total}>€{(booking.total_cents / 100).toFixed(2)}</Text>
        </View>
      </View>
      {booking.address && <View style={s.card}><Text style={s.label}>Address</Text><Text style={s.value}>{booking.address}</Text></View>}
      {booking.notes && <View style={s.card}><Text style={s.label}>Notes</Text><Text style={s.value}>{booking.notes}</Text></View>}

      <Pressable style={s.chatBtn} onPress={() => router.push(`/(customer)/chat/${booking.id}`)}>
        <Text style={s.chatBtnText}>Open chat</Text>
      </Pressable>

      {canCancel && (
        <Pressable style={s.cancelBtn} onPress={cancel}>
          <Text style={s.cancelBtnText}>Cancel booking</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0a0a", padding: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a" },
  title: { color: "#fff", fontSize: 24, fontWeight: "700" },
  state: { color: "#f5b800", fontSize: 12, fontWeight: "700", letterSpacing: 1, marginBottom: 16 },
  card: { backgroundColor: "#1a1a1a", padding: 16, borderRadius: 12, marginBottom: 12 },
  label: { color: "#888", fontSize: 12, textTransform: "uppercase", marginBottom: 4 },
  value: { color: "#fff", fontSize: 15 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  sub: { color: "#ccc", fontSize: 14 },
  total: { color: "#f5b800", fontSize: 16, fontWeight: "700" },
  chatBtn: { backgroundColor: "#1a1a1a", padding: 14, borderRadius: 10, alignItems: "center", marginTop: 8 },
  chatBtnText: { color: "#fff", fontWeight: "600" },
  cancelBtn: { backgroundColor: "#3a1a1a", padding: 14, borderRadius: 10, alignItems: "center", marginTop: 8 },
  cancelBtnText: { color: "#f87171", fontWeight: "600" },
});
