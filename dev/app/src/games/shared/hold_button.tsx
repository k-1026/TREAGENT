/*
 * [hold_button.tsx] 게임 공통: 누르면 한 번, repeat이면 꾹 누르는 동안 계속 반복하는 버튼
 *
 * 꾹 누를 때: 처음 0.17초 기다린 뒤 0.05초마다 반복 (웹 시험판과 같은 느낌).
 * 손을 떼거나 화면을 떠나면 반복을 멈춘다.
 */
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../../components/app_text';
import { COLOR, pxBox } from '../../lib/theme';

const HOLD_DELAY = 170;
const HOLD_EVERY = 50;

export function HoldButton({
  label,
  a11y,
  onAct,
  repeat,
  primary,
}: {
  label: string;
  a11y: string;
  onAct: () => void;
  repeat?: boolean;
  primary?: boolean; // 빨간 버튼 (가장 중요한 동작)
}) {
  const timers = useRef<{ wait?: ReturnType<typeof setTimeout>; loop?: ReturnType<typeof setInterval> }>({});
  const stop = () => {
    clearTimeout(timers.current.wait);
    clearInterval(timers.current.loop);
    timers.current = {};
  };
  useEffect(() => stop, []);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPressIn={() => {
        onAct();
        if (!repeat) return;
        stop();
        timers.current.wait = setTimeout(() => {
          timers.current.loop = setInterval(onAct, HOLD_EVERY);
        }, HOLD_DELAY);
      }}
      onPressOut={stop}
      style={({ pressed }) => [primary ? pxBox(COLOR.red, COLOR.redDark) : pxBox(), styles.btn, primary && styles.primary, pressed && styles.pressed]}
    >
      <Text style={[styles.text, primary && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { width: 54, height: 52, alignItems: 'center', justifyContent: 'center' },
  primary: { width: 72 },
  pressed: { transform: [{ translateY: 2 }], opacity: 0.9 },
  text: { fontSize: 22, fontWeight: '700', color: COLOR.ink },
});
