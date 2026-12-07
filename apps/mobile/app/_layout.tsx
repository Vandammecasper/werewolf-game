import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colors } from "@/src/theme";

export {
  ErrorBoundary,
} from "expo-router";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.bg },
          headerTitleStyle: { fontWeight: "600" },
        }}
      >
        <Stack.Screen name="index" options={{ title: "Nachtdorp" }} />
        <Stack.Screen name="lobby/[code]" options={{ title: "Lobby" }} />
        <Stack.Screen name="game/[code]" options={{ title: "Spel", headerBackVisible: false }} />
      </Stack>
    </>
  );
}
