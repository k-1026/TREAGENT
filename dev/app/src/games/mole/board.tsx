/*
 * [board.tsx] 하랑이 두더지잡기 판 그리기: 빨강 판 + 흙더미 구멍 3×3
 *
 *  - 판 좌표(engine.ts BOARD 800×760)에 배율 k = 판 폭 / 800 을 곱해 화면 px로 바꾼다.
 *  - 구멍 하나는 뒤 → 앞 순서로 그린다: 그림자, 흙더미, 어두운 구멍, 올라오는 하랑이(아래 잘림), 앞쪽 흙 테두리.
 *    앞 테두리가 하랑이 아랫부분을 덮어서 구멍 안에서 나오는 것처럼 보인다. 타원은 원을 세로로 눌러(scaleY) 만든다.
 *  - 하랑이는 표정 시트에서 상반신을 잘라 쓴다 (shared/hara_face.tsx HaraBust). 새 그림을 만들지 않는다.
 *    기본 = normal, 보너스 = surprise, 눌리면 = laugh
 *  - 누르기는 View responder(onResponderGrant)로 받는다. 손이 닿는 순간 바로 받는다.
 *    (Pressable은 웹에서 50ms 뒤에 눌림을 받아, 빨리 탭하면 놓쳤다. 2026-12-02 웹 시험)
 *  - 구멍(Hole)은 memo로 묶어, 상태가 바뀐 구멍만 다시 그린다.
 *  - 장르(두더지잡기)와 배치만 참고했다. 기존 게임의 캐릭터·그림은 쓰지 않는다.
 *  - 색은 하랑이 몸통 빨강 계열을 쓴다 (games/CLAUDE.md "하랑이"). 앱 색표 lib/theme.ts의 COLOR 값만 쓴다.
 */
import { memo, useEffect, useState } from 'react';
import { Animated, Platform, View, type ViewStyle } from 'react-native';
import { COLOR } from '../../lib/theme';
import { BUST_RATIO, HaraBust } from '../shared/hara_face';
import { BOARD, SPOTS, type Hole as HoleState } from './engine';

const NATIVE = Platform.OS !== 'web'; // 웹은 네이티브 드라이버가 없다
const FLAT = 0.34; // 비스듬히 내려다본 납작함 (세로 ÷ 가로)
const FIELD = COLOR.redDark; // 판 바탕: 진한 빨강 #9c2420
const FIELD_STRIPE = COLOR.red; // 줄무늬: 몸통 빨강 #d03a2f (아래에서 반투명으로 깐다)
const DIRT = COLOR.beam; // 구멍 둘레: 갈색 #a85a24
const DIRT_EDGE = COLOR.ink; // 구멍 테두리 선: #5b2a22
const PIT = '#2b120e'; // 구멍 안: 테트리스 판 바탕과 같은 어두운 밤색

// 지름 size인 원을 세로로 FLAT만큼 눌러 타원으로 만든다. (cx, cy)가 가운데
function Oval({ cx, cy, size, style }: { cx: number; cy: number; size: number; style: ViewStyle }) {
  return (
    <View
      style={[
        {
          position: 'absolute',
          left: cx - size / 2,
          top: cy - size / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          transform: [{ scaleY: FLAT }],
          pointerEvents: 'none',
        },
        style,
      ]}
    />
  );
}

type HoleProps = HoleState & { index: number; cx: number; cy: number; w: number; onWhack: (i: number) => void };

const Hole = memo(function Hole({ index, kind, up, hit, pop, cx, cy, w, onWhack }: HoleProps) {
  const figW = Math.round(w * 0.72);
  const figH = Math.round(figW * BUST_RATIO);
  const inner = w * 0.82; // 어두운 구멍 지름
  const innerRy = (inner * FLAT) / 2;
  const outerRy = (w * FLAT) / 2;
  const clipH = figH + 12; // 그림이 보이는 상자 높이
  const clipBottom = cy + innerRy; // 이 선 아래는 잘린다 (앞 테두리가 덮는 자리)
  const sink = innerRy * 0.5; // 다 올라와도 아랫부분이 조금 구멍 안에 남게

  const [y] = useState(() => new Animated.Value(1)); // 1 = 숨음, 0 = 나옴
  const [shake] = useState(() => new Animated.Value(0));
  const [rise] = useState(() => new Animated.Value(1));
  const popSeq = pop?.seq;

  useEffect(() => {
    Animated.timing(y, { toValue: up ? 0 : 1, duration: 140, useNativeDriver: NATIVE }).start();
  }, [up, y]);
  useEffect(() => {
    if (!hit) return;
    Animated.sequence([-3, 3, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 50, useNativeDriver: NATIVE }))).start();
  }, [hit, shake]);
  useEffect(() => {
    if (popSeq === undefined) return;
    rise.setValue(0);
    Animated.timing(rise, { toValue: 1, duration: 700, useNativeDriver: NATIVE }).start();
  }, [popSeq, rise]);

  const translateY = y.interpolate({ inputRange: [0, 1], outputRange: [0, figH + sink + 8] });
  const mood = hit ? 'laugh' : kind === 'bonus' ? 'surprise' : 'normal';

  return (
    <>
      {/* 뒤: 그림자, 흙더미, 어두운 구멍 */}
      <Oval cx={cx} cy={cy + 4} size={w * 1.18} style={{ backgroundColor: 'rgba(0,0,0,0.25)' }} />
      <Oval cx={cx} cy={cy} size={w + 4} style={{ backgroundColor: DIRT_EDGE }} />
      <Oval cx={cx} cy={cy} size={w} style={{ backgroundColor: DIRT }} />
      <Oval cx={cx} cy={cy} size={inner} style={{ backgroundColor: PIT }} />

      {/* 올라오는 하랑이. 상자 밖(구멍 앞쪽 선 아래)은 잘린다 */}
      <View
        style={{
          position: 'absolute',
          left: cx - figW / 2 - 8,
          top: clipBottom - clipH,
          width: figW + 16,
          height: clipH,
          overflow: 'hidden',
          pointerEvents: 'box-none',
        }}
      >
        {kind && (
          <Animated.View
            style={{ position: 'absolute', left: 8, bottom: -sink, width: figW, height: figH, transform: [{ translateY }, { translateX: shake }] }}
          >
            <View
              onStartShouldSetResponder={() => true}
              onResponderGrant={() => onWhack(index)}
              accessible
              accessibilityRole="button"
              accessibilityLabel={kind === 'bonus' ? '놀란 하랑이' : '하랑이'}
            >
              <HaraBust width={figW} mood={mood} />
            </View>
          </Animated.View>
        )}
      </View>

      {/* 앞: 흙 테두리 아래쪽 반 (가운데는 비어 있는 고리) */}
      <View
        style={{ position: 'absolute', left: cx - w / 2 - 2, top: cy, width: w + 4, height: outerRy + 3, overflow: 'hidden', pointerEvents: 'none' }}
      >
        <Oval cx={w / 2 + 2} cy={0} size={w + 4} style={{ borderWidth: (w + 4 - inner) / 2, borderColor: DIRT_EDGE }} />
        <Oval cx={w / 2 + 2} cy={0} size={w} style={{ borderWidth: (w - inner) / 2, borderColor: DIRT }} />
      </View>

      {/* 얻은 점수 */}
      {pop && (
        <Animated.Text
          style={{
            position: 'absolute',
            left: cx - 50,
            width: 100,
            top: clipBottom - clipH - 6,
            textAlign: 'center',
            fontSize: pop.bonus ? 26 : 20,
            fontWeight: '900',
            color: COLOR.yellow,
            textShadowColor: COLOR.ink,
            textShadowOffset: { width: 2, height: 2 },
            textShadowRadius: 0,
            pointerEvents: 'none',
            opacity: rise.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, -figH * 0.4] }) }],
          }}
        >
          {pop.text}
        </Animated.Text>
      )}
    </>
  );
});

// width: 화면 px 판 폭. 높이는 BOARD 비율로 정해진다
export function MoleBoard({ holes, width, onWhack }: { holes: HoleState[]; width: number; onWhack: (i: number) => void }) {
  const k = width / BOARD.w;
  return (
    <View
      style={{ width, height: BOARD.h * k, backgroundColor: FIELD, borderRadius: 8, borderWidth: 1.5, borderColor: COLOR.ink, overflow: 'hidden' }}
    >
      {/* 줄무늬 (구멍 줄마다 조금 밝게) */}
      {[0, 1, 2].map((r) => (
        <View
          key={r}
          style={{ position: 'absolute', left: 0, right: 0, top: (80 + r * 240) * k, height: 120 * k, backgroundColor: FIELD_STRIPE, opacity: 0.35, pointerEvents: 'none' }}
        />
      ))}
      {SPOTS.map((p, i) => (
        <Hole key={i} index={i} {...holes[i]} cx={p.x * k} cy={p.y * k} w={p.w * k} onWhack={onWhack} />
      ))}
    </View>
  );
}
