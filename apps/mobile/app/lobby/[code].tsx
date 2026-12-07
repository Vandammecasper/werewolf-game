import { CircleSeats } from "@/src/components/CircleSeats";
import { addLocalBots, hostStartGame } from "@/src/lib/hostEngine";
import { isFirebaseConfigured } from "@/src/lib/firebase";
import { startHostReadyMirror } from "@/src/lib/hostLobbyMirror";
import { setReady, subscribePublic } from "@/src/lib/session";
import { colors } from "@/src/theme";
import { PublicRoomState } from "@nachtdorp/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

export default function LobbyScreen() {
  const params = useLocalSearchParams<{ code: string; uid: string; nickname: string }>();
  const code = String(params.code ?? "").toUpperCase();
  const uid = String(params.uid ?? "");
  const [publicState, setPublicState] = useState<PublicRoomState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return subscribePublic(code, (value) => {
      if (!value) return;
      const state = value as PublicRoomState;
      setPublicState(state);
      if (state.phase !== "lobby") {
        router.replace({
          pathname: "/game/[code]",
          params: { code, uid, nickname: params.nickname },
        });
      }
    });
  }, [code, uid, params.nickname]);

  const isHost = publicState?.hostUid === uid;

  useEffect(() => {
    if (!isHost) return;
    return startHostReadyMirror(code);
  }, [isHost, code]);
  const selfReady = useMemo(
    () => publicState?.seats.find((s) => s.uid === uid)?.ready ?? false,
    [publicState, uid]
  );
  const allReady =
    (publicState?.seats.length ?? 0) >= 4 &&
    (publicState?.seats.every((s) => s.ready) ?? false);

  async function toggleReady() {
    setBusy(true);
    setError(null);
    try {
      await setReady(code, uid, !selfReady, isHost);
      // Non-host in local mock: host mirrors via setReady only when isHost.
      // For local mock non-host ready, localRoomStore.setReady already updates seats.
      if (!isHost && !isFirebaseConfigured()) {
        // already handled
      } else if (!isHost && isFirebaseConfigured()) {
        // Host engine should eventually mirror intents; for scaffold, clients patch via intent only.
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ready mislukt");
    } finally {
      setBusy(false);
    }
  }

  async function onAddBots() {
    try {
      addLocalBots(code, 3);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bots mislukt");
    }
  }

  async function onStart() {
    if (!publicState || !isHost) return;
    setBusy(true);
    setError(null);
    try {
      await hostStartGame(code, publicState);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Start mislukt");
    } finally {
      setBusy(false);
    }
  }

  if (!publicState) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
        <Text style={styles.muted}>Lobby laden…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.code}>Code {code}</Text>
      <Text style={styles.meta}>
        {publicState.seats.length} spelers · {isHost ? "jij bent host" : "wacht op host"}
      </Text>

      <CircleSeats seats={publicState.seats} selfUid={uid} perspective="immersive" />

      <Pressable style={[styles.btn, styles.secondary]} onPress={toggleReady} disabled={busy}>
        <Text style={styles.btnText}>{selfReady ? "Niet ready" : "Ready"}</Text>
      </Pressable>

      {!isFirebaseConfigured() && isHost ? (
        <Pressable style={[styles.btn, styles.ghost]} onPress={onAddBots}>
          <Text style={styles.btnText}>+ 3 bots (local demo)</Text>
        </Pressable>
      ) : null}

      {isHost ? (
        <Pressable
          style={[styles.btn, styles.primary, !allReady && styles.disabled]}
          onPress={onStart}
          disabled={busy || !allReady}
        >
          {busy ? (
            <ActivityIndicator color="#1a140c" />
          ) : (
            <Text style={styles.btnTextDark}>
              {allReady ? "Start spel" : "Wacht tot iedereen ready (min. 4)"}
            </Text>
          )}
        </Pressable>
      ) : (
        <Text style={styles.muted}>Host start wanneer iedereen ready is.</Text>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    gap: 12,
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.bg,
  },
  code: {
    color: colors.accent,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: 2,
  },
  meta: {
    color: colors.muted,
  },
  btn: {
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  primary: {
    backgroundColor: colors.accent,
  },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ghost: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  disabled: {
    opacity: 0.5,
  },
  btnText: {
    color: colors.text,
    fontWeight: "600",
  },
  btnTextDark: {
    color: "#1a140c",
    fontWeight: "700",
    textAlign: "center",
    paddingHorizontal: 8,
  },
  muted: {
    color: colors.muted,
    textAlign: "center",
  },
  error: {
    color: colors.danger,
  },
});
