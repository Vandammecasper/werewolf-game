import { PlayerAvatar } from "@/src/components/PlayerAvatar";
import { colors } from "@/src/theme";
import { Seat } from "@nachtdorp/shared";
import { useEffect, useMemo, useRef } from "react";
import { Animated, Platform, StyleSheet, Text, View } from "react-native";

export type CirclePerspective = "immersive" | "topdown";

type Props = {
  seats: Seat[];
  selfUid?: string;
  /** immersive = 3e persoon vanuit jouw seat; topdown = stemmen */
  perspective?: CirclePerspective;
  glowBearingDeg?: number | null;
  glowSectorDeg?: number | null;
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function CircleSeats({
  seats,
  selfUid,
  perspective = "immersive",
  glowBearingDeg = null,
  glowSectorDeg = null,
}: Props) {
  const isTopDown = perspective === "topdown";
  const tilt = useRef(new Animated.Value(isTopDown ? 0 : 1)).current;

  useEffect(() => {
    Animated.timing(tilt, {
      toValue: isTopDown ? 0 : 1,
      duration: 420,
      // rotateX/perspective are more reliable without native driver (esp. web)
      useNativeDriver: false,
    }).start();
  }, [isTopDown, tilt]);

  const layout = useMemo(() => {
    const width = isTopDown ? 332 : 380;
    const height = isTopDown ? 332 : 420;
    const radius = isTopDown ? 122 : 138;
    const baseAvatar = isTopDown ? 64 : 74;

    const selfIndex = Math.max(
      0,
      seats.findIndex((s) => s.uid === selfUid)
    );
    const n = Math.max(seats.length, 1);
    // Put self at bottom of screen (angle = +π/2 in our mapping).
    const selfBase = (selfIndex / n) * Math.PI * 2 - Math.PI / 2;
    const angleOffset = Math.PI / 2 - selfBase;

    const items = seats.map((seat, index) => {
      const angle = (index / n) * Math.PI * 2 - Math.PI / 2 + angleOffset;
      // Ground-plane coords: +y toward camera (bottom of screen).
      const gx = Math.cos(angle) * radius;
      const gy = Math.sin(angle) * radius;
      // Depth factor: bottom (near) → 1, top (far) → 0
      const depth = clamp((gy + radius) / (2 * radius), 0, 1);
      const scale = isTopDown ? 1 : 0.78 + depth * 0.32;
      const avatar = Math.round(baseAvatar * scale);
      const x = width / 2 + gx - avatar / 2;
      // Mild vertical compress; CSS tilt does most of the perspective work.
      const yCompress = isTopDown ? 1 : 0.9;
      const y = height / 2 + gy * yCompress - avatar / 2 - (isTopDown ? 6 : 4);
      const isSelf = seat.uid === selfUid;
      return {
        seat,
        index,
        x,
        y,
        avatar,
        depth,
        isSelf,
        zIndex: Math.round(10 + depth * 40) + (isSelf ? 5 : 0),
      };
    });

    // Glow sector also rotates with the same offset (degrees).
    const glowOffsetDeg = (angleOffset * 180) / Math.PI;
    const glowBearing =
      glowBearingDeg == null ? null : glowBearingDeg + glowOffsetDeg;

    return { width, height, radius, items, glowBearing, glowOffsetDeg };
  }, [seats, selfUid, isTopDown, glowBearingDeg]);

  const rotateX = tilt.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "38deg"],
  });

  const boardScale = tilt.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.08],
  });

  return (
    <View style={styles.stage}>
      <Text style={styles.modeHint}>
        {isTopDown ? "Bovenaanzicht · stemmen" : "Jouw blik · vanaf je plek"}
      </Text>

      <Animated.View
        style={[
          styles.board,
          {
            width: layout.width,
            height: layout.height,
            transform: [
              ...(Platform.OS === "web" ? ([{ perspective: 900 }] as const) : []),
              { rotateX },
              { scale: boardScale },
            ],
          },
        ]}
      >
        <View style={[styles.atmosphere, !isTopDown && styles.atmosphereImmersive]} />
        <View style={[styles.centerRing, !isTopDown && styles.centerRingImmersive]} />
        <View style={styles.centerDot} />

        {/* Soft ground ellipse suggests table/campfire plane */}
        {!isTopDown ? <View style={styles.groundOval} /> : null}

        {layout.glowBearing != null && glowSectorDeg != null ? (
          <View
            pointerEvents="none"
            style={[
              styles.glow,
              {
                transform: [
                  { rotate: `${layout.glowBearing - glowSectorDeg / 2}deg` },
                ],
              },
            ]}
          />
        ) : null}

        {layout.items.map((item) => (
          <View
            key={item.seat.uid}
            style={[
              styles.seatWrap,
              {
                left: item.x,
                top: item.y,
                width: item.avatar,
                zIndex: item.zIndex,
                opacity: item.seat.alive ? (isTopDown || item.isSelf ? 1 : 0.72 + item.depth * 0.28) : 0.35,
              },
            ]}
          >
            {/* Keep avatars upright against board tilt */}
            <Animated.View
              style={{
                transform: [
                  {
                    rotateX: tilt.interpolate({
                      inputRange: [0, 1],
                      outputRange: ["0deg", "-38deg"],
                    }),
                  },
                ],
              }}
            >
              <PlayerAvatar
                uid={item.seat.uid}
                size={item.avatar}
                isSelf={item.isSelf}
                alive={item.seat.alive}
                ready={item.seat.ready}
              />
              <Text
                style={[
                  styles.name,
                  item.isSelf && styles.nameSelf,
                  !item.seat.alive && styles.nameDead,
                  !isTopDown && { fontSize: 10 + item.depth * 2 },
                ]}
                numberOfLines={1}
              >
                {item.isSelf ? "Jij" : item.seat.nickname}
              </Text>
            </Animated.View>
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: "center",
    gap: 8,
    minHeight: 440,
    justifyContent: "center",
    overflow: "visible",
  },
  modeHint: {
    color: colors.muted,
    fontSize: 11,
    letterSpacing: 0.3,
  },
  board: {
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
  },
  atmosphere: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "rgba(196, 165, 116, 0.05)",
  },
  atmosphereImmersive: {
    width: 260,
    height: 200,
    borderRadius: 130,
    backgroundColor: "rgba(196, 165, 116, 0.07)",
  },
  groundOval: {
    position: "absolute",
    width: 280,
    height: 160,
    borderRadius: 140,
    borderWidth: 1,
    borderColor: "rgba(242, 239, 232, 0.06)",
    backgroundColor: "rgba(255,255,255,0.015)",
  },
  centerRing: {
    position: "absolute",
    width: 168,
    height: 168,
    borderRadius: 84,
    borderWidth: 1,
    borderColor: "rgba(242, 239, 232, 0.08)",
  },
  centerRingImmersive: {
    width: 190,
    height: 120,
    borderRadius: 95,
  },
  centerDot: {
    position: "absolute",
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(196, 165, 116, 0.35)",
  },
  glow: {
    position: "absolute",
    width: 150,
    height: 150,
    borderTopWidth: 75,
    borderRightWidth: 75,
    borderTopColor: "rgba(196, 165, 116, 0.28)",
    borderRightColor: "transparent",
    borderRadius: 75,
  },
  seatWrap: {
    position: "absolute",
    alignItems: "center",
  },
  name: {
    marginTop: 4,
    color: colors.muted,
    fontSize: 11,
    fontWeight: "500",
    textAlign: "center",
    maxWidth: 78,
  },
  nameSelf: {
    color: colors.accent,
    fontWeight: "700",
  },
  nameDead: {
    textDecorationLine: "line-through",
    color: colors.danger,
  },
});
