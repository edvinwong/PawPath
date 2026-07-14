import { useLocalSearchParams } from "expo-router";
import BookingDetailScreen from "@/components/BookingDetailScreen";

export default function CaretakerBookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BookingDetailScreen bookingId={id!} role="caretaker" />;
}
