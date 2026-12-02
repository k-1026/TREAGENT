/*
 * [win_effect.tsx] 다 모았을 때 나오는 완성 이벤트 (솔리테어 특유의 카드 쏟아짐)
 *
 *  - 무늬 기호(♠ ♥ ♦ ♣)와 색 조각이 위에서 떨어지며 튀어 오른다. 판 위에 얹되 손가락은 막지 않는다 (pointerEvents none).
 *  - 조각 위치·색·속도는 마운트할 때 한 번 정하고 Animated로만 움직인다 (JS 타이머 없음).
 *  - 상태가 won일 때만 마운트한다. 되돌리기·다시 하기로 사라지면 조각도 같이 사라진다.
 *
 * 쓰는 곳: src/app/games/solitaire.tsx
 */
import { useEffect, useMemo } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../../components/app_text';
import { COLOR } from '../../lib/theme';
import { SUIT_MARK, Suit, SUITS } from './engine';

const COUNT = 36;
const COLORS = [COLOR.red, COLOR.yellow, COLOR.blue, COLOR.ink, COLOR.redDark];

interface Piece {
  x: number;
  delay: number;
  duration: number;
  drift: number;
  spin: number;
  size: number;
  color: string;
  suit: Suit | null; // null이면 색 조각
}

function makePieces(width: number): Piece[] {
  return Array.from({ length: COUNT }, (_, i) => ({
    x: Math.random() * width,
    delay: Math.random() * 900,
    duration: 1800 + Math.random() * 1400,
    drift: (Math.random() - 0.5) * width * 0.5,
    spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 720),
    size: 14 + Math.round(Math.random() * 10),
    color: COLORS[i % COLORS.length],
    suit: i % 3 === 0 ? null : SUITS[i % SUITS.length],
  }));
}

export function WinEffect() {
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(() => makePieces(width), [width]);
  const anims = useMemo(() => pieces.map(() => new Animated.Value(0)), [pieces]);

  useEffect(() => {
    const runs = anims.map((v, i) =>
      Animated.sequence([
        Animated.delay(pieces[i].delay),
        Animated.timing(v, { toValue: 1, duration: pieces[i].duration, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]),
    );
    const loop = Animated.parallel(runs);
    loop.start();
    return () => loop.stop();
  }, [anims, pieces]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {pieces.map((p, i) => {
        const t = anims[i];
        const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [-40, height * 0.8] });
        const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] });
        const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] });
        const opacity = t.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] });
        return (
          <Animated.View key={i} style={[styles.piece, { left: p.x, transform: [{ translateY }, { translateX }, { rotate }] , opacity }]}>
            {p.suit ? (
              <Text maxFontSizeMultiplier={1} style={{ fontSize: p.size, color: p.color, lineHeight: p.size + 4 }}>{SUIT_MARK[p.suit]}</Text>
            ) : (
              <View style={{ width: p.size * 0.6, height: p.size * 0.9, borderRadius: 2, backgroundColor: p.color, borderWidth: 1, borderColor: COLOR.ink }} />
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0 },
});
