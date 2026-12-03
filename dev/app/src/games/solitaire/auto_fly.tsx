/*
 * [auto_fly.tsx] 자동 채우기 연출: 카드가 제자리에서 위쪽 기초 더미로 샤샤샥 날아가 한곳에 모인다
 *
 *  - 판의 실제 상태는 자동 채우기가 끝난 뒤에 한 번에 바꾼다 (서버 기록과 맞추려고 한 번의 'auto' 동작으로 남긴다).
 *    그 전에 이 층이 날아갈 카드 복사본을 그려 보여 준다. 원래 자리의 카드는 board.tsx의 hidden으로 숨긴다.
 *  - 한 장마다 STEP_MS씩 늦게 출발하고, FLY_MS 동안 기초 더미까지 날아간다. 가운데는 살짝 위로 솟는다.
 *  - 전부 끝나면 onDone을 한 번 부른다 (화면이 판 상태를 실제로 바꾼다).
 *  - 조작은 막는다: 연출 중에는 판이 손가락을 받지 않는다 (화면이 auto 상태를 보고 막는다).
 *
 * 쓰는 곳: src/games/solitaire/board.tsx의 overlay → src/app/games/solitaire.tsx
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { CardView } from './card';
import { Card } from './engine';

const STEP_MS = 70; // 카드 한 장이 출발하는 간격
const FLY_MS = 260; // 한 장이 날아가는 시간
const ARC = 36; // 가운데에서 위로 솟는 높이 (px)

export interface Flight {
  card: Card;
  pile: number; // 원래 더미
  index: number; // 원래 번호 (숨길 카드 식별용)
  from: { x: number; y: number }; // 판 좌표: 원래 자리
  to: { x: number; y: number }; // 판 좌표: 기초 더미 자리
}

const noop = () => {};

// 연출 한 번에 값 묶음 하나 (화면이 연출을 새로 시작할 때마다 이 컴포넌트를 새로 마운트한다)
export function AutoFly({ flights, w, h, onDone }: { flights: Flight[]; w: number; h: number; onDone: () => void }) {
  const useNativeDriver = Platform.OS !== 'web';
  const [anims] = useState(() => flights.map(() => new Animated.Value(0)));
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const runs = anims.map((v, i) =>
      Animated.timing(v, { toValue: 1, duration: FLY_MS, delay: i * STEP_MS, easing: Easing.in(Easing.cubic), useNativeDriver }),
    );
    const all = Animated.parallel(runs);
    all.start();
    // 전부 날아간 뒤에 한 번만 알린다 (마지막 카드 출발 + 날아가는 시간 + 여유)
    const t = setTimeout(() => doneRef.current(), (flights.length - 1) * STEP_MS + FLY_MS + 60);
    return () => {
      all.stop();
      clearTimeout(t);
    };
  }, [anims, flights, useNativeDriver]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {flights.map((f, i) => {
        const v = anims[i];
        const dx = f.to.x - f.from.x;
        const dy = f.to.y - f.from.y;
        const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [0, dx] });
        // 가운데(0.5)에서 ARC만큼 더 위로 솟았다가 기초 더미로 들어간다
        const translateY = v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, dy / 2 - ARC, dy] });
        return (
          <Animated.View
            key={`${f.pile}:${f.index}:${f.card.id}`}
            style={[styles.piece, { left: f.from.x, top: f.from.y, width: w, height: h, transform: [{ translateX }, { translateY }] }]}
          >
            <CardView card={f.card} w={w} h={h} x={0} y={0} selected={false} hinted={false} pile={f.pile} index={f.index} onTap={noop} />
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute' },
});
