/*
 * [controls.tsx] 테트리스 조작 (휴대폰 버튼 · 판 위 손가락 · 웹 키보드)
 *
 * 역할
 *  - TetrisButtons: 판 아래 버튼 5개 (← ↻ → ↓ ⤓). ←, →, ↓는 꾹 누르면 계속 움직인다 (shared/hold_button.tsx).
 *  - SwipeArea: 판 위에서 손가락으로 조작
 *      좌우로 밀기 = 민 만큼 칸 이동, 톡 누르기 = 회전, 아래로 빠르게 밀기 = 바로 떨어뜨리기
 *  - tetrisKeys: 웹 키보드 표 (← → 이동, ↑ 회전, ↓ 내리기, Space 떨어뜨리기, P 멈춤). shared/use_game_keys.ts에 넘긴다.
 *
 * 손가락 처리는 View의 터치 응답 속성(onStartShouldSetResponder, onResponderGrant, onResponderMove,
 * onResponderRelease)을 쓴다. 새 라이브러리가 필요 없고 웹에서도 된다.
 * 속성 이름은 설치된 react-native 0.88.1의 types_generated/.../ViewPropTypes.d.ts에서 확인했다.
 */
import { ReactNode, useRef } from 'react';
import { GestureResponderEvent, StyleSheet, View } from 'react-native';
import { HoldButton } from '../shared/hold_button';
import type { TetrisControls } from './use_tetris';

export function TetrisButtons({ c }: { c: TetrisControls }) {
  return (
    <View style={styles.bar}>
      <HoldButton label="←" a11y="왼쪽으로" onAct={c.left} repeat />
      <HoldButton label="↻" a11y="돌리기" onAct={c.rotate} />
      <HoldButton label="→" a11y="오른쪽으로" onAct={c.right} repeat />
      <HoldButton label="↓" a11y="한 칸 내리기" onAct={c.soft} repeat />
      <HoldButton label="⤓" a11y="바로 떨어뜨리기" onAct={c.hard} primary />
    </View>
  );
}

// 판 위 손가락 조작. cellSize만큼 밀 때마다 한 칸 움직인다
export function SwipeArea({ c, cellSize, enabled, children }: { c: TetrisControls; cellSize: number; enabled: boolean; children: ReactNode }) {
  // 손가락을 댄 위치·시각과, 이번 밀기에서 이미 움직인 칸 수
  const touch = useRef({ x: 0, y: 0, t: 0, moved: 0 });

  const offset = (e: GestureResponderEvent) => ({
    dx: e.nativeEvent.pageX - touch.current.x,
    dy: e.nativeEvent.pageY - touch.current.y,
  });

  return (
    <View
      onStartShouldSetResponder={() => enabled}
      onMoveShouldSetResponder={() => enabled}
      onResponderGrant={(e) => {
        touch.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, t: Date.now(), moved: 0 };
      }}
      onResponderMove={(e) => {
        const { dx, dy } = offset(e);
        if (Math.abs(dy) > Math.abs(dx)) return; // 세로로 미는 중이면 좌우 이동 안 함
        const want = Math.trunc(dx / cellSize);
        while (touch.current.moved < want) {
          c.right();
          touch.current.moved++;
        }
        while (touch.current.moved > want) {
          c.left();
          touch.current.moved--;
        }
      }}
      onResponderRelease={(e) => {
        const { dx, dy } = offset(e);
        const ms = Math.max(1, Date.now() - touch.current.t);
        const tap = Math.abs(dx) < 8 && Math.abs(dy) < 8;
        const flickDown = dy > 50 && dy / ms > 0.6 && Math.abs(dy) > Math.abs(dx); // 0.6px/ms 보다 빠르게 아래로
        if (tap) c.rotate();
        else if (flickDown) c.hard();
      }}
    >
      {children}
    </View>
  );
}

// 웹 키보드 표 (KeyboardEvent.key → 할 일)
export function tetrisKeys(c: TetrisControls, onPause: () => void): Record<string, () => void> {
  return { ArrowLeft: c.left, ArrowRight: c.right, ArrowUp: c.rotate, ArrowDown: c.soft, ' ': c.hard, p: onPause, P: onPause };
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
});
