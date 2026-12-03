/*
 * [board.tsx] 카드 뒤집기: 카드 판과 카드 한 장 그리기
 *
 * 뒤집기 연출
 *  - 카드 폭을 1 → 0으로 줄였다가(옆에서 본 모습), 그 순간 보이는 면을 바꾸고, 0 → 1로 다시 편다.
 *  - 3D 회전(rotateY + backfaceVisibility) 대신 이 방식을 쓰는 이유: 웹과 폰에서 똑같이 보인다.
 *  - useNativeDriver: 폰에서는 애니메이션을 기기 쪽에서 돌려 부드럽게 한다. 웹에는 그 기능이 없어 끈다.
 *
 * 카드를 누르는 것이 이 게임의 조작 전부라서 controls.tsx는 따로 두지 않는다.
 */
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Image, ImageSourcePropType, Platform, Pressable, StyleSheet, View } from 'react-native';
import { COLOR, pxBox } from '../../lib/theme';
import { BOARD_SIZES, Game, isFaceUp } from './engine';
import { HaraFace } from '../shared/hara_face';
import { itemById } from './items';

const HALF_FLIP_MS = 60; // 접기·펴기 각각. 한 번 뒤집는 데 0.12초
export const CARD_GAP = 8;
export const CARD_RATIO = 4 / 3; // 카드 세로 / 가로

export function CardBoard({
  game,
  cardW,
  cardH,
  revealAll,
  onFlip,
}: {
  game: Game;
  cardW: number;
  cardH: number;
  revealAll: boolean; // 판 시작 직후 모든 카드를 보여 줄 때
  onFlip: (index: number) => void;
}) {
  const { cols } = BOARD_SIZES[game.size];
  return (
    <View style={[styles.grid, { width: cardW * cols + CARD_GAP * (cols - 1) }]}>
      {game.deck.map((card, i) => {
        const item = itemById(card.itemId);
        if (!item) return null;
        return (
          <FlipCard
            key={card.key}
            index={i}
            width={cardW}
            height={cardH}
            faceUp={revealAll || isFaceUp(game, i)}
            matched={game.matched.includes(card.itemId)}
            image={item.image}
            label={item.name}
            onFlip={onFlip}
          />
        );
      })}
    </View>
  );
}

const FlipCard = memo(function FlipCard({
  index,
  width,
  height,
  faceUp,
  matched,
  image,
  label,
  onFlip,
}: {
  index: number;
  width: number;
  height: number;
  faceUp: boolean; // 그림 면이 보여야 하는지
  matched: boolean; // 이미 짝을 찾은 카드
  image: ImageSourcePropType; // 뒤집으면 보이는 면 (아이템)
  label: string; // 아이템 이름
  onFlip: (index: number) => void;
}) {
  // 지금 화면에 그리는 면. faceUp이 바뀌면 애니메이션 중간에 바꾼다.
  // shownRef: 애니메이션 도중에도 최신 값을 읽으려고 state와 함께 둔다 (state는 다음 그리기 때 바뀐다).
  const [shownUp, setShownUp] = useState(faceUp);
  const shownRef = useRef(faceUp);
  // 애니메이션 값은 처음 한 번만 만든다 (useState의 초기값 함수는 첫 그리기 때만 실행된다)
  const [scaleX] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const useNativeDriver = Platform.OS !== 'web';
    const open = () => Animated.timing(scaleX, { toValue: 1, duration: HALF_FLIP_MS, useNativeDriver }).start();
    // 접히는 도중에 원래대로 돌아온 경우: 면은 그대로 두고 다시 편다
    if (faceUp === shownRef.current) {
      open();
      return;
    }
    const close = Animated.timing(scaleX, { toValue: 0, duration: HALF_FLIP_MS, useNativeDriver });
    close.start(({ finished }) => {
      if (!finished) return;
      shownRef.current = faceUp;
      setShownUp(faceUp);
      open();
    });
    return () => close.stop();
  }, [faceUp, scaleX]);

  return (
    <Pressable
      onPress={() => onFlip(index)}
      disabled={faceUp || matched}
      accessibilityRole="button"
      accessibilityLabel={shownUp ? label : '뒤집힌 카드'}
      accessibilityState={{ disabled: faceUp || matched }}
      style={{ width, height }}
    >
      <Animated.View
        style={[styles.card, shownUp ? pxBox(COLOR.paper) : pxBox(COLOR.red, COLOR.redDark), matched && styles.matched, { transform: [{ scaleX }] }]}
      >
        {shownUp ? (
          <Image source={image} style={styles.image} resizeMode="contain" />
        ) : (
          // 뒷면: 솔리테어 카드처럼 빨강 바탕에 크림색 테두리 안에 하랑이 얼굴
          <View style={styles.backInner}>
            <HaraFace size={Math.max(12, Math.floor(Math.min(width, height) * 0.6))} mood="normal" />
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: CARD_GAP },
  card: { flex: 1, padding: 8, alignItems: 'center', justifyContent: 'center' },
  // 짝을 찾은 카드: 초록 테두리로 표시하고 살짝 흐리게 해서 남은 카드가 눈에 띄게 한다.
  matched: { borderColor: COLOR.sageInk, backgroundColor: COLOR.sage, opacity: 0.75 },
  image: { width: '100%', height: '100%' },
  backInner: { flex: 1, alignSelf: 'stretch', borderRadius: 3, borderWidth: 1, borderColor: COLOR.cream, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
