/*
 * [win_effect.tsx] 다 모았을 때 나오는 완성 연출: 기초 더미의 카드가 튀어나와 바닥까지 통통 튀며 흩어진다
 *
 *  - 윈도 솔리테어의 엔딩처럼 카드 뒷면 대신 앞면을 그대로 쓴다. 기초 더미 자리에서 하나씩 시간차를 두고 출발한다.
 *  - x는 옆으로 밀려 나가고, y는 위로 튀었다가 Easing.bounce로 바닥에 닿으며 여러 번 튄다. 끝나도 그 자리에 남는다.
 *  - 조각 위치·방향은 마운트할 때 한 번 정하고 Animated로만 움직인다 (JS 타이머 없음).
 *  - 판 좌표(board.tsx의 overlay)에 그린다. 손가락은 막지 않는다 (pointerEvents none).
 *  - 상태가 won일 때만 마운트한다. 되돌리기·다시 하기로 사라지면 카드도 같이 사라진다.
 *
 * 쓰는 곳: src/games/solitaire/board.tsx의 overlay → src/app/games/solitaire.tsx
 */
import { useEffect, useMemo } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { CardView } from './card';
import { Card } from './engine';

const STAGGER_MS = 40; // 카드 한 장마다 출발을 늦추는 시간
const FALL_MS = 2400; // 한 장이 튀어 다니는 전체 시간

export interface WinCard {
  card: Card;
  pile: number;
  index: number;
  x: number; // 판 좌표: 출발 자리 (기초 더미)
  y: number;
}

const noop = () => {};

// 0~1 사이의 고정된 값 (같은 순서면 늘 같다)
function pseudo(i: number, k: number) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function WinEffect({ cards, w, h, areaH }: { cards: WinCard[]; w: number; h: number; areaH: number }) {
  const { width } = useWindowDimensions();
  const useNativeDriver = Platform.OS !== 'web';

  // 방향과 세기는 카드 순서로 정한다 (렌더 중에 난수를 쓰면 다시 그릴 때마다 달라진다)
  const plan = useMemo(
    () =>
      cards.map((c, i) => ({
        delay: i * STAGGER_MS,
        dx: (pseudo(i, 1) < 0.5 ? -1 : 1) * (width * 0.2 + pseudo(i, 2) * width * 0.45),
        jump: h * (1.2 + pseudo(i, 3) * 1.2),
        // 바닥: 판 아래 끝 (카드 좌표 기준으로 바꿔서 쓴다)
        floor: Math.max(0, areaH - c.y - h),
      })),
    [cards, width, h, areaH],
  );
  const anims = useMemo(() => cards.map(() => ({ x: new Animated.Value(0), y: new Animated.Value(0) })), [cards]);

  useEffect(() => {
    const runs = anims.map((a, i) =>
      Animated.sequence([
        Animated.delay(plan[i].delay),
        Animated.parallel([
          Animated.timing(a.x, { toValue: 1, duration: FALL_MS, easing: Easing.out(Easing.quad), useNativeDriver }),
          Animated.timing(a.y, { toValue: 1, duration: FALL_MS, easing: Easing.bounce, useNativeDriver }),
        ]),
      ]),
    );
    const all = Animated.parallel(runs);
    all.start();
    return () => all.stop();
  }, [anims, plan, useNativeDriver]);

  if (!cards.length) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {cards.map((c, i) => {
        const a = anims[i];
        const p = plan[i];
        const translateX = a.x.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] });
        // 처음엔 위로 튀어 오르고(-jump), 바닥(floor)에서 bounce로 여러 번 튄다
        const translateY = a.y.interpolate({ inputRange: [0, 1], outputRange: [-p.jump, p.floor] });
        return (
          <Animated.View
            key={`${c.pile}:${c.index}:${c.card.id}`}
            style={[styles.piece, { left: c.x, top: c.y, width: w, height: h, transform: [{ translateX }, { translateY }] }]}
          >
            <CardView card={c.card} w={w} h={h} x={0} y={0} selected={false} hinted={false} pile={c.pile} index={c.index} onTap={noop} />
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute' },
});
