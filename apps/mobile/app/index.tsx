import { isFirebaseConfigured } from "@/src/lib/firebase";
import { createRoom, ensureSession, joinRoom } from "@/src/lib/session";
import { colors } from "@/src/theme";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export default function HomeScreen() {
  const [nickname, setNickname] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const modeLabel = useMemo(
    () => (isFirebaseConfigured() ? "Firebase RTDB" : "Local mock (geen .env)"),
    []
  );

  async function onCreate() {
    setBusy(true);
    setError(null);
    try {
      const session = await ensureSession(nickname);
      const roomCode = await createRoom(session);
      router.push({
        pathname: "/lobby/[code]",
        params: { code: roomCode, uid: session.uid, nickname: session.nickname },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kon kamer niet maken");
    } finally {
      setBusy(false);
    }
  }

  async function onJoin() {
    setBusy(true);
    setError(null);
    try {
      const session = await ensureSession(nickname);
      await joinRoom(code, session);
      router.push({
        pathname: "/lobby/[code]",
        params: {
          code: code.trim().toUpperCase(),
          uid: session.uid,
          nickname: session.nickname,
        },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kon niet joinen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.brand}>Nachtdorp</Text>
      <Text style={styles.sub}>
        Weerwolf in een cirkel — dagstemmen, nachtjacht, visueel luisterdevice.
      </Text>
      <Text style={styles.mode}>{modeLabel}</Text>

      <Text style={styles.label}>Nickname</Text>
      <TextInput
        value={nickname}
        onChangeText={setNickname}
        placeholder="Jouw naam"
        placeholderTextColor={colors.muted}
        style={styles.input}
        autoCapitalize="words"
        maxLength={16}
      />

      <Pressable
        style={[styles.btn, styles.primary]}
        onPress={onCreate}
        disabled={busy}
      >
        {busy ? <ActivityIndicator color={colors.bg} /> : <Text style={styles.btnTextDark}>Kamer maken</Text>}
      </Pressable>

      <View style={styles.dividerRow}>
        <View style={styles.line} />
        <Text style={styles.or}>of join</Text>
        <View style={styles.line} />
      </View>

      <Text style={styles.label}>Roomcode</Text>
      <TextInput
        value={code}
        onChangeText={setCode}
        placeholder="ABCDE"
        placeholderTextColor={colors.muted}
        style={styles.input}
        autoCapitalize="characters"
        maxLength={6}
      />
      <Pressable style={[styles.btn, styles.secondary]} onPress={onJoin} disabled={busy}>
        <Text style={styles.btnText}>Joinen</Text>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    gap: 10,
    backgroundColor: colors.bg,
  },
  brand: {
    fontSize: 36,
    fontWeight: "700",
    color: colors.accent,
    marginTop: 12,
  },
  sub: {
    color: colors.muted,
    marginBottom: 8,
    lineHeight: 20,
  },
  mode: {
    color: colors.success,
    fontSize: 12,
    marginBottom: 12,
  },
  label: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  btn: {
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 6,
  },
  primary: {
    backgroundColor: colors.accent,
  },
  secondary: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  btnText: {
    color: colors.text,
    fontWeight: "600",
  },
  btnTextDark: {
    color: "#1a140c",
    fontWeight: "700",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 10,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  or: {
    color: colors.muted,
    fontSize: 12,
  },
  error: {
    color: colors.danger,
    marginTop: 8,
  },
});
