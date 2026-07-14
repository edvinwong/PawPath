import { Tabs } from "expo-router";

export default function CustomerTabs() {
  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: "#0a0a0a" },
      headerTintColor: "#fff",
      tabBarStyle: { backgroundColor: "#0a0a0a", borderTopColor: "#1a1a1a" },
      tabBarActiveTintColor: "#f5b800",
    }}>
      <Tabs.Screen name="index" options={{ title: "Search" }} />
      <Tabs.Screen name="bookings" options={{ title: "Bookings" }} />
      <Tabs.Screen name="pets" options={{ title: "My Pets" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
