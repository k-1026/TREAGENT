/*
 * [controls.tsx] 카드 쌓기 조작 (휴대폰 버튼 · 웹 키보드)
 *
 *  - SolitaireButtons: 판 아래 버튼 4개 (되돌리기 · 힌트 · 멈춤/계속 · 판 바꾸기). 카드 옮기기는 판에서 카드를 누른다 (board.tsx).
 *  - solitaireKeys: 웹 키보드 표 (Z 되돌리기, H 힌트, P 멈춤). shared/use_game_keys.ts에 넘긴다.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { PixelIcon } from '../../components/pixel_icons';
import { COLOR, pxBox } from '../../lib/theme';
import type { SolitaireControls } from './use_solitaire';

export function SolitaireButtons({
  c,
  paused,
  canUndo,
  over,
}: {
  c: SolitaireControls;
  paused: boolean;
  canUndo: boolean;
  over: boolean; // 다 모았거나 막힘
}) {
  // 자동 채우기 버튼은 위쪽 하랑이 옆으로 옮겼다 (아랫줄 4개 자리가 고정되도록, 2026-12-03 사용자 요청)
  return (
    <View style={styles.bar}>
      <Btn label="되돌리기" a11y="한 수 되돌리기" onPress={c.undo} disabled={!canUndo || paused} />
      <Btn label="힌트" a11y="옮길 수 있는 카드 보기" onPress={c.hint} disabled={over || paused} primary />
      <Btn icon={paused ? 'play' : 'pause'} a11y={paused ? '계속하기' : '멈추기'} onPress={c.togglePause} disabled={over} />
      <Btn label="판 바꾸기" a11y="모드 다시 고르기" onPress={c.chooseAgain} />
    </View>
  );
}

// label 글자 대신 icon(||·▶ 픽셀 그림)을 보일 수 있다 (정지 버튼)
function Btn({ label, icon, a11y, onPress, disabled, primary }: { label?: string; icon?: 'pause' | 'play'; a11y: string; onPress: () => void; disabled?: boolean; primary?: boolean }) {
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
      {icon ? (
        <PixelIcon name={icon} color={COLOR.ink} cell={2} />
      ) : (
        <Text style={[styles.text, primary && { color: COLOR.paper }]} numberOfLines={1}>
          {label}
        </Text>
      )}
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
