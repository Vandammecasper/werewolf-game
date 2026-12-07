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
 * Vague player presence: soft layered silhouette derived from uid.
 * Others stay foggy; self is a bit clearer with accent ring.
 */
export function PlayerAvatar({
  uid,
  size = 64,
  isSelf = false,
  alive = true,
  ready = false,
}: Props) {
  const h = hashUid(uid);
  const palette = PALETTES[h % PALETTES.length];
  const headBias = ((h >> 3) % 9) - 4;
  const headScale = 0.34 + ((h >> 5) % 6) * 0.02;
  const shoulderWidth = 0.62 + ((h >> 6) % 8) * 0.035;
  const shoulderHeight = 0.3 + ((h >> 9) % 5) * 0.025;
  const mistY = 0.04 + ((h >> 11) % 5) * 0.02;
  const tilt = ((h >> 13) % 7) - 3;

  const ring =
    !alive
      ? colors.danger
      : isSelf
        ? colors.accent
        : ready
          ? colors.success
          : "rgba(255,255,255,0.14)";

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
      <View style={[styles.fill, { backgroundColor: palette[1] }]} />

      {/* outer fog bloom */}
      <View
        style={[
          styles.bloom,
          {
            width: size * 0.95,
            height: size * 0.75,
            borderRadius: size * 0.5,
            backgroundColor: palette[0],
            opacity: isSelf ? 0.28 : 0.42,
            transform: [{ translateY: size * mistY }, { rotate: `${tilt}deg` }],
          },
        ]}
      />

      {/* soft secondary bloom for variety */}
      <View
        style={[
          styles.bloom,
          {
            width: size * 0.7,
            height: size * 0.55,
            borderRadius: size * 0.4,
            backgroundColor: palette[2],
            opacity: isSelf ? 0.18 : 0.28,
            transform: [
              { translateX: -headBias * 1.5 },
              { translateY: size * (mistY + 0.12) },
            ],
          },
        ]}
      />

      {/* shoulder mass — soft ellipse */}
      <View
        style={[
          styles.shoulders,
          {
            width: size * shoulderWidth,
            height: size * shoulderHeight,
            borderRadius: size * 0.22,
            backgroundColor: palette[0],
            opacity: isSelf ? 0.78 : 0.48,
            bottom: size * 0.05,
          },
        ]}
      />
      <View
        style={[
          styles.shoulders,
          {
            width: size * (shoulderWidth + 0.12),
            height: size * (shoulderHeight * 0.7),
            borderRadius: size * 0.24,
            backgroundColor: palette[1],
            opacity: isSelf ? 0.35 : 0.3,
            bottom: size * 0.02,
          },
        ]}
      />

      {/* head — slightly offset / scaled per uid */}
      <View
        style={[
          styles.head,
          {
            width: size * headScale,
            height: size * (headScale + 0.02),
            borderRadius: size * headScale * 0.55,
            backgroundColor: palette[2],
            opacity: isSelf ? 0.88 : 0.5,
            top: size * (0.14 + ((h >> 15) % 4) * 0.01),
            transform: [{ translateX: headBias }],
          },
        ]}
      />
      {/* soft head halo */}
      <View
        style={[
          styles.head,
          {
            width: size * (headScale + 0.12),
            height: size * (headScale + 0.12),
            borderRadius: size,
            backgroundColor: palette[2],
            opacity: isSelf ? 0.16 : 0.22,
            top: size * 0.1,
            transform: [{ translateX: headBias * 0.6 }],
          },
        ]}
      />

      {!isSelf ? <View style={styles.veil} /> : null}
      {!isSelf ? <View style={styles.veilSoft} /> : null}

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
  bloom: {
    position: "absolute",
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
    backgroundColor: "rgba(15,15,15,0.2)",
  },
  veilSoft: {
    position: "absolute",
    top: "35%",
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(15,15,15,0.18)",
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
