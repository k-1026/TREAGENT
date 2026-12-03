/*
 * [room_pad.tsx] 홈 3D 방 방향 패드 — 웹·WebView·GL 세 방식이 함께 쓴다
 *
 * 누르고 있는 동안 그 방향으로 걷는다. 방향은 화면 기준(▲ = 화면 안쪽)이다.
 * 누르는 방향이 바뀔 때마다 onKeys로 지금 누르고 있는 방향 전체를 알린다.
 */
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './app_text';
import type { RoomDir } from '../room3d/protocol';
import { COLOR } from '../lib/theme';

export function RoomPad({ bottom, onKeys }: { bottom: number; onKeys: (keys: RoomDir[]) => void }) {
  const held = useRef(new Set<RoomDir>());
  const set = (d: RoomDir, on: boolean) => {
    if (on) held.current.add(d);
    else held.current.delete(d);
    onKeys([...held.current]);
  };
  const key = (d: RoomDir, label: string, a11y: string) => (
    <Pressable
      onPressIn={() => set(d, true)}
      onPressOut={() => set(d, false)}
      accessibilityLabel={a11y}
      style={({ pressed }) => [styles.key, pressed && styles.keyOn]}
    >
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={[styles.pad, { bottom }]}>
      <View style={styles.cell} />
      {key('up', '▲', '하랑이 안쪽으로 걷기')}
      <View style={styles.cell} />
      {key('left', '◀', '하랑이 왼쪽으로 걷기')}
      <View style={styles.cell} />
      {key('right', '▶', '하랑이 오른쪽으로 걷기')}
      <View style={styles.cell} />
      {key('down', '▼', '하랑이 앞쪽으로 걷기')}
      <View style={styles.cell} />
    </View>
  );
}

const KEY = 40;
const styles = StyleSheet.create({
  pad: { position: 'absolute', right: 12, width: KEY * 3 + 4, flexDirection: 'row', flexWrap: 'wrap', gap: 2, zIndex: 6 },
  cell: { width: KEY, height: KEY },
  key: {
    width: KEY,
    height: KEY,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLOR.paper,
    borderWidth: 2.5,
    borderColor: COLOR.ink,
    borderRadius: 8,
    opacity: 0.92,
  },
  keyOn: { backgroundColor: COLOR.yellow, transform: [{ translateY: 2 }] },
  text: { fontSize: 14, fontWeight: '900', color: COLOR.ink },
});
