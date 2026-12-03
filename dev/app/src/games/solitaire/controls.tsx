/*
 * [controls.tsx] 카드 쌓기 조작 (휴대폰 버튼 · 웹 키보드)
 *
 *  - SolitaireButtons: 판 아래 버튼 4개 (되돌리기 · 힌트 · 멈춤/계속 · 판 바꾸기). 카드 옮기기는 판에서 카드를 누른다 (board.tsx).
 *  - solitaireKeys: 웹 키보드 표 (Z 되돌리기, H 힌트, P 멈춤). shared/use_game_keys.ts에 넘긴다.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { COLOR, pxBox } from '../../lib/theme';
import type { SolitaireControls } from './use_solitaire';

export function SolitaireButtons({
  c,
  paused,
  canUndo,
  canAuto,
  over,
}: {
  c: SolitaireControls;
  paused: boolean;
  canUndo: boolean;
  canAuto: boolean; // 남은 카드를 자동으로 기초 더미에 올릴 수 있을 때만 버튼을 보인다
  over: boolean; // 다 모았거나 막힘
}) {
  return (
    <View style={styles.bar}>
      <Btn label="되돌리기" a11y="한 수 되돌리기" onPress={c.undo} disabled={!canUndo || paused} />
      <Btn label="힌트" a11y="옮길 수 있는 카드 보기" onPress={c.hint} disabled={over || paused} primary />
      {canAuto && <Btn label="자동 채우기" a11y="남은 카드를 자동으로 모으기" onPress={c.autoFinish} disabled={paused} />}
      <Btn label={paused ? '계속' : '멈춤'} a11y={paused ? '계속하기' : '멈추기'} onPress={c.togglePause} disabled={over} />
      <Btn label="판 바꾸기" a11y="모드 다시 고르기" onPress={c.chooseAgain} />
    </View>
  );
}

function Btn({ label, a11y, onPress, disabled, primary }: { label: string; a11y: string; onPress: () => void; disabled?: boolean; primary?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        primary ? pxBox(COLOR.red, COLOR.redDark) : pxBox(),
        styles.btn,
        disabled && { opacity: 0.5 },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Text style={[styles.text, primary && { color: COLOR.paper }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function solitaireKeys(c: SolitaireControls): Record<string, () => void> {
  return { z: c.undo, Z: c.undo, h: c.hint, H: c.hint, p: c.togglePause, P: c.togglePause };
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 6, alignSelf: 'stretch' },
  btn: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  text: { fontSize: 13, fontWeight: '700', color: COLOR.ink },
});
