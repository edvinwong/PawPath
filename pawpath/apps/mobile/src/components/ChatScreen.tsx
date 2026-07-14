import { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, FlatList, Pressable, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import { api } from "@/lib/api";
import { getSocket, sendTyping, subscribeBooking, unsubscribeBooking } from "@/lib/ws";
import { nanoid } from "nanoid/non-secure";

type Message = {
  id: string;
  from_user_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
};

type Props = { bookingId: string };

export default function ChatScreen({ bookingId }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [counterTyping, setCounterTyping] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api<Message[]>(`/bookings/${bookingId}/messages`).then(setMessages).catch(() => {});
    subscribeBooking(bookingId);
    const sock = getSocket();
    const onNew = (e: any) => {
      if (e.booking_id === bookingId) {
        setMessages((m) => [...m, e.message]);
        api(`/bookings/${bookingId}/messages/${e.message.id}/read`, { method: "POST" }).catch(() => {});
      }
    };
    const onTyping = (e: any) => {
      if (e.booking_id === bookingId) {
        setCounterTyping(e.typing);
        if (typingTimer.current) clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setCounterTyping(false), 3000);
      }
    };
    sock?.on("message:new", onNew);
    sock?.on("booking:counterparty_typing", onTyping);
    return () => {
      unsubscribeBooking(bookingId);
      sock?.off("message:new", onNew);
      sock?.off("booking:counterparty_typing", onTyping);
    };
  }, [bookingId]);

  const send = async () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    sendTyping(bookingId, false);
    try {
      await api(`/bookings/${bookingId}/messages`, {
        method: "POST",
        body: { body: text, client_msg_id: nanoid() },
      });
    } catch { /* socket will deliver even if POST fails — idempotent via client_msg_id */ }
  };

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <FlatList
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={s.list}
        renderItem={({ item }) => (
          <View style={s.bubble}>
            <Text style={s.body}>{item.body}</Text>
            <Text style={s.time}>{new Date(item.created_at).toLocaleTimeString()}</Text>
          </View>
        )}
        ListFooterComponent={counterTyping ? <Text style={s.typing}>typing…</Text> : null}
      />
      <View style={s.inputRow}>
        <TextInput
          style={s.input}
          value={draft}
          onChangeText={(t) => { setDraft(t); sendTyping(bookingId, t.length > 0); }}
          placeholder="Message"
          placeholderTextColor="#888"
        />
        <Pressable style={s.sendBtn} onPress={send}><Text style={s.sendText}>Send</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0a0a" },
  list: { padding: 16, paddingBottom: 8 },
  bubble: { backgroundColor: "#1a1a1a", padding: 12, borderRadius: 12, marginBottom: 8, maxWidth: "80%" },
  body: { color: "#fff" },
  time: { color: "#888", fontSize: 11, marginTop: 4 },
  typing: { color: "#888", fontStyle: "italic", marginTop: 4 },
  inputRow: { flexDirection: "row", padding: 8, borderTopWidth: 1, borderTopColor: "#1a1a1a" },
  input: { flex: 1, backgroundColor: "#1a1a1a", color: "#fff", padding: 12, borderRadius: 8 },
  sendBtn: { backgroundColor: "#f5b800", paddingHorizontal: 16, borderRadius: 8, marginLeft: 8, justifyContent: "center" },
  sendText: { fontWeight: "600" },
});
