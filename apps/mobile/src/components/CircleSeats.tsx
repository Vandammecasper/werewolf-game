import { PlayerAvatar } from "@/src/components/PlayerAvatar";
import { colors } from "@/src/theme";
import { Seat } from "@nachtdorp/shared";
import { StyleSheet, Text, View } from "react-native";

type Props = {
  seats: Seat[];
  selfUid?: string;
  /** Optional sector glow highlight (degrees). */
  glowBearingDeg?: number | null;
  glowSectorDeg?: number | null;
};

export function CircleSeats({
  seats,
  selfUid,
  glowBearingDeg = null,
  glowSectorDeg = null,
}: Props) {
  const size = 332;
  const radius = 122;
  const avatar = 64;
  const labelH = 18;

  return (
    <View style={[styles.board, { width: size, height: size }]}>
      <View style={styles.atmosphere} />
      <View style={styles.centerRing} />
      <View style={styles.centerDot} />

      {glowBearingDeg != null && glowSectorDeg != null ? (
        <View
          pointerEvents="none"
          style={[
            styles.glow,
            {
              transform: [{ rotate: `${glowBearingDeg - glowSectorDeg / 2}deg` }],
            },
          ]}
        />
      ) : null}

      {seats.map((seat, index) => {
        const angle = (index / Math.max(seats.length, 1)) * Math.PI * 2 - Math.PI / 2;
        const x = size / 2 + Math.cos(angle) * radius - avatar / 2;
        const y = size / 2 + Math.sin(angle) * radius - avatar / 2 - 6;
        const isSelf = seat.uid === selfUid;

        return (
          <View
            key={seat.uid}
            style={[
              styles.seatWrap,
              {
                left: x,
                top: y,
                width: avatar,
              },
            ]}
          >
            <PlayerAvatar
              uid={seat.uid}
              size={avatar}
              isSelf={isSelf}
              alive={seat.alive}
              ready={seat.ready}
            />
            <Text
              style={[
                styles.name,
                isSelf && styles.nameSelf,
                !seat.alive && styles.nameDead,
              ]}
              numberOfLines={1}
            >
              {isSelf ? "Jij" : seat.nickname}
            </Text>
            {/* reserve space so names don't collide layout */}
            <View style={{ height: labelH - 14 }} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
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
  centerRing: {
    position: "absolute",
    width: 168,
    height: 168,
    borderRadius: 84,
    borderWidth: 1,
    borderColor: "rgba(242, 239, 232, 0.08)",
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
    gap: 4,
  },
  name: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "500",
    textAlign: "center",
    maxWidth: 72,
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
