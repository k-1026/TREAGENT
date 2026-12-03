/*
 * [win_effect.tsx] 다 모았을 때 나오는 완성 연출 (윈도 솔리테어 엔딩처럼)
 *
 *  - 기초 더미의 카드를 앞면 그대로 튕겨 낸다. 같은 더미의 카드는 한 줄로 이어져 앞 카드를 따라 튕긴다 (렉 걸린 듯한 줄). 카드는 중력을 받고, 바닥과 옆벽에 튕기며 판 전체를 돌아다닌다.
 *  - 궤적은 마운트할 때 JS로 한 번 계산해 키프레임으로 만들고, 재생은 Animated(타이머 없음)로 한다.
 *    매번 같은 궤적이 나오도록 난수 대신 카드 순서로 정한 값(pseudo)을 쓴다.
 *  - 끝나도 마지막 자리에 남는다. 결과창은 이 시간(WIN_EFFECT_MS)이 지난 뒤 화면이 띄운다.
 *  - 손가락은 막지 않는다 (pointerEvents none). 상태가 won일 때만 마운트한다.
 *
 * 쓰는 곳: src/app/games/solitaire.tsx (판 자리 안, 결과창 아래)
 */
import { useEffect, useMemo } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { CardView } from './card';
import { Card } from './engine';

export const WIN_EFFECT_MS = 6000; // 연출 전체 시간. 이 뒤에 결과창을 띄운다
const PILE_STAGGER_MS = 120; // 기초 더미마다 출발을 늦추는 시간
const CARD_STAGGER_MS = 45; // 같은 더미 안에서 카드 한 장마다 출발을 늦추는 시간 (뒤 카드가 앞 카드를 따라가 한 줄이 된다)
const SAMPLE_MS = 40; // 궤적 키프레임 간격
const GRAVITY = 2.4; // 중력 (판 높이 기준, 초당)
const BOUNCE_FLOOR = 0.62; // 바닥에 튕길 때 남는 속도 비율
const BOUNCE_WALL = 0.8; // 벽에 튕길 때 남는 속도 비율

export interface WinCard {
  card: Card;
  pile: number;
  index: number;
  x: number; // 판 자리 좌표: 출발 자리 (기초 더미)
  y: number;
}

const noop = () => {};

// 0~1 사이의 고정된 값 (같은 순서면 늘 같다)
function pseudo(i: number, k: number) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// 카드 한 장의 궤적: 시간 비율(0~1)마다의 x, y (카드 왼쪽 위 기준, 판 좌표)
function trajectory(i: number, x0: number, y0: number, areaW: number, areaH: number, w: number, h: number) {
  const steps = Math.round(WIN_EFFECT_MS / SAMPLE_MS);
  const dt = SAMPLE_MS / 1000;
  const sub = 6; // 한 키프레임 안에서 물리를 나눠 계산 (튕김이 거칠지 않게)
  const floor = Math.max(0, areaH - h);
  const wall = Math.max(0, areaW - w);
  let x = x0;
  let y = y0;
  let vx = (pseudo(i, 1) < 0.5 ? -1 : 1) * areaW * (0.25 + pseudo(i, 2) * 0.45);
  let vy = -areaH * (0.55 + pseudo(i, 3) * 0.35);
  const ts: number[] = [];
  const xs: number[] = [];
  const ys: number[] = [];
  for (let k = 0; k <= steps; k++) {
    ts.push(k / steps);
    xs.push(x);
    ys.push(y);
    for (let s = 0; s < sub; s++) {
      const d = dt / sub;
      vy += GRAVITY * areaH * d;
      x += vx * d;
      y += vy * d;
      if (y > floor) {
        y = floor;
        vy = -Math.abs(vy) * BOUNCE_FLOOR;
        vx *= 0.97; // 바닥에서 조금씩 미끄러져 멈춘다
        if (Math.abs(vy) < areaH * 0.02) vy = 0;
      }
      if (x < 0) {
        x = 0;
        vx = Math.abs(vx) * BOUNCE_WALL;
      } else if (x > wall) {
        x = wall;
        vx = -Math.abs(vx) * BOUNCE_WALL;
      }
    }
  }
  return { ts, xs, ys };
}

export function WinEffect({ cards, w, h, areaW, areaH }: { cards: WinCard[]; w: number; h: number; areaW: number; areaH: number }) {
  const useNativeDriver = Platform.OS !== 'web';

  // 같은 기초 더미의 카드는 같은 궤적을 따라 줄지어 간다 (궤적은 더미 순서로 정한다)
  const paths = useMemo(
    () => {
      const piles = Array.from(new Set(cards.map((c) => c.pile)));
      return cards.map((c) => {
        const rank = piles.indexOf(c.pile);
        const t = trajectory(rank, c.x, c.y, areaW, areaH, w, h);
        return {
          delay: rank * PILE_STAGGER_MS + c.index * CARD_STAGGER_MS,
          ts: t.ts,
          dx: t.xs.map((x) => x - c.x),
          dy: t.ys.map((y) => y - c.y),
        };
      });
    },
    [cards, areaW, areaH, w, h],
  );
  const anims = useMemo(() => cards.map(() => new Animated.Value(0)), [cards]);

  useEffect(() => {
    const runs = anims.map((v, i) =>
      Animated.timing(v, { toValue: 1, duration: WIN_EFFECT_MS, delay: paths[i].delay, easing: Easing.linear, useNativeDriver }),
    );
    const all = Animated.parallel(runs);
    all.start();
    return () => all.stop();
  }, [anims, paths, useNativeDriver]);

  if (!cards.length) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {cards.map((c, i) => {
        const v = anims[i];
        const p = paths[i];
        const translateX = v.interpolate({ inputRange: p.ts, outputRange: p.dx });
        const translateY = v.interpolate({ inputRange: p.ts, outputRange: p.dy });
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
