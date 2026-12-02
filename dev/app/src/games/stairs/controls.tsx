/*
 * [controls.tsx] 계단 오르기 조작 (휴대폰 버튼 · 웹 키보드)
 *
 *  - StairButtons: 판 아래 큰 버튼 2개 (◀ 왼쪽 계단, ▶ 오른쪽 계단). 누르는 순간 한 칸. 꾹 눌러도 반복하지 않는다
 *  - stairKeys: 웹 키보드 표 (← → 오르기, P 멈춤, M 소리). shared/use_game_keys.ts에 넘긴다
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { COLOR, pxBox } from '../../lib/theme';
import type { StairControls } from './use_stairs';

export function StairButtons({ c }: { c: StairControls }) {
  return (
    <View style={styles.bar}>
      <Pad label="◀" a11y="왼쪽 계단으로" onAct={c.left} />
      <Pad label="▶" a11y="오른쪽 계단으로" onAct={c.right} />
    </View>
  );
}

function Pad({ label, a11y, onAct }: { label: string; a11y: string; onAct: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPressIn={onAct}
      style={({ pressed }) => [pxBox(), styles.pad, pressed && styles.pressed]}
    >
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

export function stairKeys(c: StairControls, onPause: () => void, onSound: () => void): Record<string, () => void> {
  return { ArrowLeft: c.left, ArrowRight: c.right, p: onPause, P: onPause, m: onSound, M: onSound };
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 12, alignSelf: 'stretch', paddingHorizontal: 16 },
  pad: { flex: 1, height: 64, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ translateY: 2 }], opacity: 0.9 },
  text: { fontSize: 26, fontWeight: '700', color: COLOR.ink },
});
