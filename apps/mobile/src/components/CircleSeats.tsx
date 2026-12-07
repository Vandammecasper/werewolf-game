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
  const size = 280;
  const radius = 108;

  return (
    <View style={[styles.board, { width: size, height: size }]}>
      <View style={styles.centerRing} />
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
        const x = size / 2 + Math.cos(angle) * radius - 28;
        const y = size / 2 + Math.sin(angle) * radius - 28;
        const isSelf = seat.uid === selfUid;
        return (
          <View
            key={seat.uid}
            style={[
              styles.seat,
              {
                left: x,
                top: y,
                opacity: seat.alive ? 1 : 0.35,
                borderColor: isSelf ? "#c4a574" : seat.ready ? "#6f8f71" : "#3a3a3a",
              },
            ]}
          >
            <Text style={styles.seatText} numberOfLines={1}>
              {seat.nickname}
            </Text>
            {!seat.alive ? <Text style={styles.dead}>†</Text> : null}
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
  centerRing: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 1,
    borderColor: "#2c2c2c",
  },
  glow: {
    position: "absolute",
    width: 140,
    height: 140,
    borderTopWidth: 70,
    borderRightWidth: 70,
    borderTopColor: "rgba(196, 165, 116, 0.35)",
    borderRightColor: "transparent",
    borderRadius: 70,
  },
  seat: {
    position: "absolute",
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    backgroundColor: "#161616",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  seatText: {
    color: "#f2efe8",
    fontSize: 10,
    fontWeight: "600",
    textAlign: "center",
  },
  dead: {
    position: "absolute",
    bottom: 2,
    color: "#a66",
    fontSize: 10,
  },
});
