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
import { Animated, Image, Platform, View, type ViewStyle } from 'react-native';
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

// bare: 구멍이 배경 그림에 이미 그려져 있을 때(MoleScene). 흙더미·테두리를 그리지 않고 하랑이만 구멍 앞쪽 선에서 잘라 그린다
type HoleProps = HoleState & { index: number; cx: number; cy: number; w: number; bare?: boolean; onWhack: (i: number) => void };

const Hole = memo(function Hole({ index, kind, up, hit, pop, cx, cy, w, bare, onWhack }: HoleProps) {
  // bare(그림 속 구멍)일 때는 시안처럼 하랑이를 구멍 폭만큼 키운다 (2026-12-02 사용자: 하랑이와 배경이 자연스럽게)
  const figW = Math.round(w * (bare ? 0.8 : 0.72));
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
      {!bare && (
        <>
          <Oval cx={cx} cy={cy + 4} size={w * 1.18} style={{ backgroundColor: 'rgba(0,0,0,0.25)' }} />
          <Oval cx={cx} cy={cy} size={w + 4} style={{ backgroundColor: DIRT_EDGE }} />
          <Oval cx={cx} cy={cy} size={w} style={{ backgroundColor: DIRT }} />
          <Oval cx={cx} cy={cy} size={inner} style={{ backgroundColor: PIT }} />
        </>
      )}

      {/* 올라오는 하랑이. 상자 밖(구멍 앞쪽 선 아래)은 잘린다.
          bare(그림 속 구멍)는 두 조각으로 자른다: 구멍 가운데 줄 위는 네모로, 아래는 구멍 타원 모양으로.
          그래서 하랑이 몸 양옆이 앞쪽 흙 테두리 위로 튀어나오지 않고 구멍 안에서 나오는 것처럼 보인다 (2026-12-02 사용자 요청) */}
      <View
        style={{
          position: 'absolute',
          left: cx - figW / 2 - 8,
          top: clipBottom - clipH,
          width: figW + 16,
          height: bare ? clipH - innerRy : clipH,
          overflow: 'hidden',
          pointerEvents: 'box-none',
        }}
      >
        {kind && (
          <Animated.View
            style={{
              position: 'absolute',
              left: 8,
              bottom: bare ? -sink - innerRy : -sink,
              width: figW,
              height: figH,
              transform: [{ translateY }, { translateX: shake }],
            }}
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
      {bare && kind && (
        // 구멍 가운데 줄 아래: 구멍 안쪽 타원 아래 반만 보이게 자른다.
        // 원(지름 inner)을 세로로 FLAT만큼 눌러 타원 틀을 만들고(overflow: hidden), 안쪽은 1/FLAT로 되돌려 하랑이가 찌그러지지 않게 한다
        <View style={{ position: 'absolute', left: cx - inner / 2, top: cy, width: inner, height: innerRy + 1, overflow: 'hidden', pointerEvents: 'none' }}>
          <View
            style={{
              position: 'absolute',
              left: 0,
              top: -inner / 2,
              width: inner,
              height: inner,
              borderRadius: inner / 2,
              overflow: 'hidden',
              transform: [{ scaleY: FLAT }],
            }}
          >
            <View style={{ position: 'absolute', left: 0, top: 0, width: inner, height: inner, transform: [{ scaleY: 1 / FLAT }] }}>
              <Animated.View
                style={{
                  position: 'absolute',
                  left: inner / 2 - figW / 2,
                  top: clipBottom + sink - figH - cy + inner / 2,
                  width: figW,
                  height: figH,
                  transform: [{ translateY }, { translateX: shake }],
                }}
              >
                <HaraBust width={figW} mood={mood} />
              </Animated.View>
            </View>
          </View>
        </View>
      )}

      {/* 앞: 흙 테두리 아래쪽 반 (가운데는 비어 있는 고리). bare면 배경 그림의 앞 테두리가 그대로 보인다 */}
      {!bare && (
        <View
          style={{ position: 'absolute', left: cx - w / 2 - 2, top: cy, width: w + 4, height: outerRy + 3, overflow: 'hidden', pointerEvents: 'none' }}
        >
          <Oval cx={w / 2 + 2} cy={0} size={w + 4} style={{ borderWidth: (w + 4 - inner) / 2, borderColor: DIRT_EDGE }} />
          <Oval cx={w / 2 + 2} cy={0} size={w} style={{ borderWidth: (w - inner) / 2, borderColor: DIRT }} />
        </View>
      )}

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

/*
 * MoleScene: 장소 사진이 없을 때 쓰는 기본 화면. 하늘·울타리·풀밭 언덕과 흙 구멍 9개가 그려진 그림 한 장을
 * 화면에 꽉 차게(cover) 깔고, 그림 속 구멍 자리마다 하랑이를 올린다.
 *  - 그림: assets/games/mole_bg_meadow_v1.webp (870×1611). 2026-12-02 사용자가 준 시안에서 머리글 아래만 잘라,
 *    시안에 그려진 하랑이와 점수 줄은 지웠고, 오른쪽 아래 당근은 풀밭으로 덮은 뒤 그림체에 맞춘 능금(사과)을 새로 그려 넣었다.
 *    원 출처·사용 허가 [확인 필요], 팀 확인 전.
 *  - SCENE_HOLES: 그림 속 구멍 안(어두운 부분)의 가운데 x, y와 폭 (그림 px, 픽셀을 재서 정함). 줄 순서는 SPOTS와 같다.
 *  - 점수 줄 자리(SCENE_STATS)는 화면(mole.tsx)이 쓴다. 시안에서 점수 줄이 있던 하늘 부분이다.
 */
export const SCENE = { w: 870, h: 1611 };
// 그림을 살짝 반투명하게 해서 뒤의 앱 크림색이 비치게 한다. 하랑이가 더 또렷해 보인다 (2026-12-02 사용자 요청)
const SCENE_OPACITY = 0.9; // 0.75는 너무 흐려서 올렸다 (2026-12-02 사용자 요청)
export const SCENE_BG = require('../../../assets/games/mole_bg_meadow_v1.webp');
const SCENE_HOLES = [670, 892, 1143].flatMap((y, r) => [173, 433, 693].map((x) => ({ x, y, w: r === 2 ? 170 : 169 })));
// 시안의 점수 줄 자리(255~371)보다 위 하늘로 올렸다 (2026-12-02 사용자 요청)
export const SCENE_STATS = { top: 120, bottom: 236 };

// 그림을 area 안에 cover로 놓을 때의 배율과 왼쪽 위 위치
export function sceneLayout(areaW: number, areaH: number) {
  const k = Math.max(areaW / SCENE.w, areaH / SCENE.h);
  return { k, ox: (areaW - SCENE.w * k) / 2, oy: (areaH - SCENE.h * k) / 2 };
}

export function MoleScene({ holes, width, height, onWhack }: { holes: HoleState[]; width: number; height: number; onWhack: (i: number) => void }) {
  const { k, ox, oy } = sceneLayout(width, height);
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }}>
      <Image source={SCENE_BG} style={{ position: 'absolute', left: ox, top: oy, width: SCENE.w * k, height: SCENE.h * k, opacity: SCENE_OPACITY }} />
      {SCENE_HOLES.map((p, i) => (
        // Hole은 폭 w의 82%를 어두운 구멍으로 본다 → 그림 속 구멍 폭 / 0.82
        <Hole key={i} index={i} {...holes[i]} cx={ox + p.x * k} cy={oy + p.y * k} w={(p.w * k) / 0.82} bare onWhack={onWhack} />
      ))}
    </View>
  );
}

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
