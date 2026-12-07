import { colors } from "@/src/theme";
import { StyleSheet, View } from "react-native";

/** Soft night-palette blobs — vague silhouettes, not photo avatars. */
const PALETTES = [
  ["#3d4a5c", "#1e2630", "#6b7c8f"],
  ["#4a3d52", "#241c2a", "#8a6f8f"],
  ["#3d5248", "#1c2621", "#6f8f7e"],
  ["#52463d", "#2a221c", "#8f7a6f"],
  ["#3d4552", "#1c2028", "#6f7a8f"],
  ["#523d42", "#2a1c20", "#8f6f76"],
] as const;

function hashUid(uid: string): number {
  let h = 0;
  for (let i = 0; i < uid.length; i += 1) {
    h = (h * 31 + uid.charCodeAt(i)) >>> 0;
  }
  return h;
}

type Props = {
  uid: string;
  size?: number;
  isSelf?: boolean;
  alive?: boolean;
  ready?: boolean;
};

/**
 * Vague player presence: soft head/shoulder silhouette derived from uid.
 * Others stay foggy; self is a bit clearer with accent ring.
 */
export function PlayerAvatar({
  uid,
  size = 56,
  isSelf = false,
  alive = true,
  ready = false,
}: Props) {
  const h = hashUid(uid);
  const palette = PALETTES[h % PALETTES.length];
  const headBias = ((h >> 3) % 7) - 3;
  const shoulderWidth = 0.72 + ((h >> 6) % 5) * 0.04;
  const fog = isSelf ? 0.95 : 0.72;

  const ring =
    !alive
      ? colors.danger
      : isSelf
        ? colors.accent
        : ready
          ? colors.success
          : "rgba(255,255,255,0.12)";

  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: ring,
          opacity: alive ? 1 : 0.4,
        },
      ]}
    >
      {/* soft ambient wash */}
      <View
        style={[
          styles.fill,
          {
            backgroundColor: palette[1],
            opacity: fog,
          },
        ]}
      />
      <View
        style={[
          styles.mist,
          {
            backgroundColor: palette[0],
            opacity: isSelf ? 0.4 : 0.55,
            transform: [{ translateY: size * 0.08 }],
          },
        ]}
      />

      {/* shoulder mass */}
      <View
        style={[
          styles.shoulders,
          {
            width: size * shoulderWidth,
            height: size * 0.38,
            borderRadius: size * 0.2,
            backgroundColor: palette[0],
            opacity: isSelf ? 0.9 : 0.62,
            bottom: size * 0.06,
          },
        ]}
      />

      {/* head */}
      <View
        style={[
          styles.head,
          {
            width: size * 0.42,
            height: size * 0.42,
            borderRadius: size * 0.21,
            backgroundColor: palette[2],
            opacity: isSelf ? 0.95 : 0.58,
            top: size * 0.16,
            transform: [{ translateX: headBias }],
          },
        ]}
      />

      {/* extra fog veil for others */}
      {!isSelf ? <View style={styles.veil} /> : null}

      {!alive ? <View style={styles.deadSlash} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderWidth: 2,
    overflow: "hidden",
    backgroundColor: "#121212",
    alignItems: "center",
    justifyContent: "center",
  },
  fill: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  mist: {
    position: "absolute",
    width: "120%",
    height: "70%",
    borderRadius: 999,
  },
  shoulders: {
    position: "absolute",
  },
  head: {
    position: "absolute",
  },
  veil: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(15,15,15,0.22)",
  },
  deadSlash: {
    position: "absolute",
    width: "120%",
    height: 2,
    backgroundColor: colors.danger,
    transform: [{ rotate: "-28deg" }],
    opacity: 0.85,
  },
});
