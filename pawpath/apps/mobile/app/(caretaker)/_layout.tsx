import { Tabs } from "expo-router";

export default function CaretakerTabs() {
  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: "#0a0a0a" },
      headerTintColor: "#fff",
      tabBarStyle: { backgroundColor: "#0a0a0a", borderTopColor: "#1a1a1a" },
      tabBarActiveTintColor: "#f5b800",
    }}>
      <Tabs.Screen name="index" options={{ title: "Requests" }} />
      <Tabs.Screen name="listings" options={{ title: "Listings" }} />
      <Tabs.Screen name="earnings" options={{ title: "Earnings" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
