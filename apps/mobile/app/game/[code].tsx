import { CircleSeats } from "@/src/components/CircleSeats";
import { subscribePrivate, subscribePublic } from "@/src/lib/session";
import { colors } from "@/src/theme";
import { PrivatePlayerState, PublicRoomState } from "@nachtdorp/shared";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";

function roleLabel(role: PrivatePlayerState["role"] | undefined) {
  if (role === "werewolf") return "Weerwolf";
  if (role === "villager") return "Dorpeling";
  return "…";
}

function phaseLabel(phase: PublicRoomState["phase"]) {
  switch (phase) {
    case "role_reveal":
      return "Rol reveal";
    case "day":
      return "Dag";
    case "day_vote":
      return "Dagstemming";
    case "night":
      return "Nacht";
    case "night_resolve":
      return "Ochtend";
    case "ended":
      return "Einde";
    default:
      return phase;
  }
}

export default function GameScreen() {
  const params = useLocalSearchParams<{ code: string; uid: string; nickname: string }>();
  const code = String(params.code ?? "").toUpperCase();
  const uid = String(params.uid ?? "");
  const [publicState, setPublicState] = useState<PublicRoomState | null>(null);
  const [priv, setPriv] = useState<PrivatePlayerState | null>(null);

  useEffect(() => {
    const offPublic = subscribePublic(code, (value) => {
      if (value) setPublicState(value as PublicRoomState);
    });
    const offPrivate = subscribePrivate(code, uid, (value) => {
      setPriv((value as PrivatePlayerState) ?? null);
    });
    return () => {
      offPublic();
      offPrivate();
    };
  }, [code, uid]);

  const endsIn = useMemo(() => {
    if (!publicState?.endsAt) return null;
    const ms = publicState.endsAt - Date.now();
    return Math.max(0, Math.ceil(ms / 1000));
  }, [publicState?.endsAt, publicState?.phase]);

  const [previewVoteView, setPreviewVoteView] = useState(false);

  const circlePerspective = useMemo(() => {
    if (!publicState) return "immersive" as const;
    if (publicState.phase === "day_vote" || previewVoteView) return "topdown" as const;
    return "immersive" as const;
  }, [publicState, previewVoteView]);

  if (!publicState) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} style={styles.scroll}>
      <View style={styles.header}>
        <Text style={styles.phase}>{phaseLabel(publicState.phase)}</Text>
        {endsIn != null ? <Text style={styles.timer}>{endsIn}s</Text> : null}
      </View>

      <View style={styles.roleCard}>
        <Text style={styles.roleEyebrow}>Jouw rol</Text>
        <Text style={styles.role}>{roleLabel(priv?.role)}</Text>
      </View>

      <CircleSeats
        seats={publicState.seats}
        selfUid={uid}
        perspective={circlePerspective}
        glowBearingDeg={priv?.lastCue?.bearingDeg}
        glowSectorDeg={priv?.lastCue?.sectorDeg}
      />

      {/* Temporary control until real day_vote UI exists */}
      {publicState.phase !== "day_vote" && publicState.phase !== "ended" ? (
        <Text
          onPress={() => setPreviewVoteView((v) => !v)}
          style={styles.viewToggle}
        >
          {previewVoteView
            ? "Terug naar jouw blik"
            : "Preview stem-bovenaanzicht"}
        </Text>
      ) : null}

      <View style={styles.log}>
        <Text style={styles.logTitle}>Log</Text>
        {publicState.log.slice(-5).map((line, i) => (
          <Text key={`${line}-${i}`} style={styles.logLine}>
            {line}
          </Text>
        ))}
      </View>

      {publicState.phase === "ended" ? (
        <Text style={styles.winner}>
          {publicState.winner === "villagers"
            ? "Dorpelingen winnen"
            : publicState.winner === "werewolves"
              ? "Weerwolven winnen"
              : "Einde"}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  container: {
    padding: 20,
    gap: 12,
    paddingBottom: 40,
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  phase: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "700",
  },
  timer: {
    color: colors.accent,
    fontSize: 18,
    fontWeight: "600",
  },
  roleCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  roleEyebrow: {
    color: colors.muted,
    fontSize: 12,
  },
  role: {
    color: colors.accent,
    fontSize: 24,
    fontWeight: "700",
  },
  hint: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 4,
  },
  log: {
    gap: 4,
  },
  logTitle: {
    color: colors.muted,
    fontSize: 12,
  },
  logLine: {
    color: colors.text,
  },
  winner: {
    color: colors.success,
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 8,
  },
  viewToggle: {
    color: colors.accent,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "600",
    paddingVertical: 6,
  },
});
