import { useLocalSearchParams } from "expo-router";
import BookingDetailScreen from "@/components/BookingDetailScreen";

export default function CustomerBookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BookingDetailScreen bookingId={id!} role="customer" />;
}
