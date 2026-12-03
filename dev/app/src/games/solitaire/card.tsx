/*
 * [card.tsx] 카드 한 장 그리기 (앞면 · 뒷면 · 빈 자리)
 *
 *  - 앞면: 왼쪽 위에 숫자와 무늬. 가운데에는 큰 무늬, J·Q·K는 하랑이 그림.
 *    J·Q·K 그림은 이미 있는 그림만 쓴다 (새 그림 없음, games/CLAUDE.md "하랑이"):
 *    K = 앞모습(harangi_view_front_v1), Q = 부채 든 하랑이(harangi_sticker_02_fan), J = 걷는 하랑이(harangi_walk_side_01).
 *    어떤 그림을 어느 카드에 쓸지는 [결정 필요] (2026-12-02 사용자 요청으로 셋 다 하랑이).
 *  - 뒷면: 빨강 바탕에 하랑이 얼굴(HaraFace 기본 표정).
 *  - 빈 자리: 점선 테두리와 짧은 글자(A, ↻ 등).
 *  - 기존 카드 게임의 왕·여왕 그림과 초록 판은 따라 하지 않는다. 색은 앱 색(COLOR)을 쓴다.
 */
import { memo } from 'react';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { COLOR } from '../../lib/theme';
import { HaraFace } from '../shared/hara_face';
import { Card, cardName, isRed, RANK_LABEL, Suit } from './engine';

const FACE_ART = {
  11: require('../../../assets/harangi_walk_side_01.png'),
  12: require('../../../assets/harangi_team_wave.png'), // 손 흔드는 하랑이 (2026-12-03 사용자 요청)
  13: require('../../../assets/harangi_sticker_02_fan.png'), // 부채 든 하랑이 (예전 Q 그림)
} as const;

const SUIT_BLACK = '#2b1a16';

// 무늬는 글자(♠♥♦♣)가 아니라 그림으로 그린다. 폰에서 글자가 이모지로 바뀌어 커지기 때문 (2026-12-03 사용자 확인)
const SUIT_IMG: Record<Suit, ImageSourcePropType> = {
  S: require('../../../assets/games/solitaire/suit_s_v1.png'),
  H: require('../../../assets/games/solitaire/suit_h_v1.png'),
  D: require('../../../assets/games/solitaire/suit_d_v1.png'),
  C: require('../../../assets/games/solitaire/suit_c_v1.png'),
};

export const CardView = memo(function CardView({
  card,
  slot,
  badge,
  compact,
  w,
  h,
  x,
  y,
  selected,
  hinted,
  lifted,
  pile,
  index,
  onTap,
}: {
  card: Card | null; // null이면 빈 자리
  slot?: string; // 빈 자리 글자
  badge?: string; // 오른쪽 아래 작은 글자 (남은 장수 등)
  compact?: boolean; // 다른 카드에 덮인 카드: 모서리 숫자만 그린다 (틈으로 가운데 그림이 보이지 않게)
  w: number;
  h: number;
  x: number;
  y: number;
  selected: boolean;
  hinted: boolean;
  lifted?: boolean; // 끌고 있는 카드: 다른 카드 위에 올린다 (색은 바꾸지 않는다, 2026-12-03 사용자 요청)
  pile: number;
  index: number;
  onTap: (pile: number, index: number) => void;
}) {
  const corner = Math.max(10, Math.min(18, Math.round(w * 0.36)));
  const label = !card ? `빈 자리 ${slot ?? ''}` : card.up ? cardName(card) : '뒤집힌 카드';
  return (
    // 손가락 처리는 판(board.tsx)이 한꺼번에 한다. 여기서 또 받으면 한 번 누른 것이 두 번 처리된다.
    // 화면 읽기 프로그램으로 누를 때만 onAccessibilityTap으로 받는다
    <View
      onAccessibilityTap={() => onTap(pile, index)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[{ position: 'absolute', left: x, top: y, width: w, height: h }, lifted && styles.lifted]}
    >
      {!card ? (
        <View style={[styles.slot, hinted && styles.hintSlot]}>
          {slot ? <Text maxFontSizeMultiplier={1} selectable={false} style={[styles.slotText, { fontSize: corner + 2 }]}>{slot}</Text> : null}
        </View>
      ) : card.up ? (
        <View style={[styles.face, hinted && styles.hinted, selected && styles.selected]}>
          <View style={styles.cornerRow}>
            <Text maxFontSizeMultiplier={1} selectable={false} style={[styles.corner, { fontSize: corner, lineHeight: corner + 1, color: isRed(card.suit) ? COLOR.red : SUIT_BLACK }]} numberOfLines={1}>
              {RANK_LABEL[card.rank]}
            </Text>
            <Image source={SUIT_IMG[card.suit]} style={{ width: corner * 0.85, height: corner * 0.85 }} resizeMode="contain" accessibilityIgnoresInvertColors />
          </View>
          {!compact && (
            <View style={styles.center} pointerEvents="none">
              {card.rank >= 11 ? (
                // 그림은 모서리 숫자 아래쪽에 크게 둔다
                <Image source={FACE_ART[card.rank as 11 | 12 | 13]} style={{ width: w * 0.96, height: h * 0.64, marginTop: h * 0.3 }} resizeMode="contain" />
              ) : (
                <Image source={SUIT_IMG[card.suit]} style={{ width: w * 0.68, height: w * 0.68, marginTop: h * 0.36 }} resizeMode="contain" accessibilityIgnoresInvertColors />
              )}
            </View>
          )}
        </View>
      ) : (
        <View style={[styles.back, hinted && styles.hintBack, selected && styles.selected]}>
          <View style={styles.backInner}>
            <HaraFace size={Math.max(12, Math.floor(Math.min(w, h) * 0.62))} mood="normal" />
          </View>
        </View>
      )}
      {badge ? (
        <View style={styles.badge} pointerEvents="none">
          <Text maxFontSizeMultiplier={1} selectable={false} style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  face: {
    flex: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: COLOR.ink,
    backgroundColor: COLOR.paper,
    paddingHorizontal: 2,
    paddingTop: 1,
    overflow: 'hidden',
  },
  cornerRow: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  corner: { fontWeight: '800' },
  // zIndex 0: RN 웹 Image는 그림을 zIndex -1로 깔아서, 이 상자가 쌓임 맥락을 만들지 않으면 종이색 바탕 뒤로 가 안 보인다
  center: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 0 },
  back: { flex: 1, borderRadius: 4, borderWidth: 1, borderColor: COLOR.ink, backgroundColor: COLOR.red, padding: 2 },
  backInner: {
    flex: 1,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: COLOR.cream,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  slot: {
    flex: 1,
    borderRadius: 4,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLOR.muted,
    backgroundColor: 'rgba(255, 250, 241, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotText: { fontWeight: '700', color: COLOR.muted },
  selected: { backgroundColor: COLOR.yellow, borderColor: COLOR.red, borderWidth: 2 },
  hinted: { backgroundColor: COLOR.blue },
  hintBack: { borderColor: COLOR.blueInk, borderWidth: 2.5 },
  hintSlot: { borderColor: COLOR.blueInk, backgroundColor: COLOR.blue },
  // 끌고 있는 카드는 맨 위에 그린다 (순서를 바꾸면 웹에서 뒤 카드 그림이 사라져서, 순서는 두고 zIndex로 올린다)
  lifted: { zIndex: 10, elevation: 10 },
  badge: { position: 'absolute', right: -3, bottom: -3, paddingHorizontal: 4, borderRadius: 6, backgroundColor: COLOR.ink },
  badgeText: { fontSize: 10, fontWeight: '700', color: COLOR.paper },
});
