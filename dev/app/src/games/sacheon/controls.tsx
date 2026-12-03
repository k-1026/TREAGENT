/*
 * [controls.tsx] 사천성 조작 (휴대폰 버튼 · 웹 키보드)
 *
 *  - SacheonButtons: 판 아래 버튼 3개 (힌트 · 멈춤/계속 · 판 바꾸기). 타일 고르기는 판에서 타일을 누른다 (board.tsx).
 *  - sacheonKeys: 웹 키보드 표 (H 힌트, P 멈춤). shared/use_game_keys.ts에 넘긴다.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { PixelIcon } from '../../components/pixel_icons';
import { COLOR, pxBox } from '../../lib/theme';
import type { SacheonControls } from './use_sacheon';

export function SacheonButtons({ c, paused, disabled }: { c: SacheonControls; paused: boolean; disabled: boolean }) {
  return (
    <View style={styles.bar}>
      <Btn label="힌트" a11y="지울 수 있는 짝 보기" onPress={c.hint} disabled={disabled || paused} primary />
      <Btn icon={paused ? 'play' : 'pause'} a11y={paused ? '계속하기' : '멈추기'} onPress={c.togglePause} disabled={disabled} />
      <Btn label="판 바꾸기" a11y="단계 다시 고르기" onPress={c.chooseAgain} />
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
        <Text style={[styles.text, primary && { color: COLOR.paper }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function sacheonKeys(c: SacheonControls): Record<string, () => void> {
  return { h: c.hint, H: c.hint, p: c.togglePause, P: c.togglePause };
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  btn: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  text: { fontSize: 14, fontWeight: '700', color: COLOR.ink },
});
