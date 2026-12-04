/*
 * [title.tsx] 타이틀 화면 (주소: /title) — 로그인하지 않은 사용자가 처음 보는 화면
 *
 * 역할
 *  - 목업(storyboard/app_login_region_mockup_v1.html)의 ① 타이틀을 옮긴다.
 *  - 두 버튼으로 로그인(/login)과 가입(/signup)으로 간다.
 *
 * 배치 (위에서 아래로)
 *  - 장면: 가운데 장부. 능금은 장부 오른쪽 바닥 옆으로 굴러와 멈춘다.
 *  - 제목: 로고 그림(assets/title_logo.webp, 대프리카 히든 퀘스트)
 *  - 버튼: 아래쪽에 두 개 (바람 장부 열기 / 처음이에요)
 *
 * 연출 (한 번만 재생하고 멈춘다)
 *  - 바람선 세 줄이 지나가며 사라진다.
 *  - 능금이 오른쪽에서 몸을 돌리며 굴러오고, 도착하면 한 번 통통 튄다.
 *
 * 그림
 *  - 장부: 닫힌 바람 장부 그림(assets/ledger_closed_sprite_v1.png). 능금: assets/apple_pixel.png
 *  - 꼬리는 없앴다 (사용자 요청).
 *
 * 버튼 문구
 *  - 목업 후보 A를 기본으로 쓴다: [바람 장부 열기] 로그인 / [처음이에요] 가입.
 *  - 후보 B([로그인]/[시작하기])는 아직 고르지 않았다 (결정 필요).
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TOP_EDGE } from '../components/phone_column';
import { Text } from '../components/app_text';
import { BTN_RED, COLOR, pxBox } from '../lib/theme';

// 장부 그림: brand/images/items/ledger_closed_sprite_v1.png (원본 516x529)를 높이 210(목업 .book 높이)에 맞춰 보인다.
// 2026-11-25 팀원 요청으로 임시 도형(PixelBook) 대신 이 그림을 쓴다.
const BOOK_H = 210;
const BOOK_W = Math.round((BOOK_H * 516) / 529);
// 능금 그림(assets/apple_pixel.png)은 원본 그대로 쓴다. 화면에서의 크기만 여기서 정한다.
const APPLE_SIZE = 162; // 300% 키움 (기존 54)
// 장부·능금·로고 묶음의 원래 크기. 화면이 이보다 작으면 묶음 전체를 같은 비율로 줄인다 (폰마다 겹치지 않게).
// 세로 439 = 위 여백 20 + 장부 210 + 능금이 튀어나온 45 + 간격 10 + 로고 154
const STAGE_W = 360;
const STAGE_H = 20 + BOOK_H + 45 + 10 + 154;
const MIN_SCALE = 0.55; // 이보다 작게는 줄이지 않는다 (글자가 너무 작아짐)

// 애니메이션 값은 화면이 처음 그려질 때 한 번만 만든다 (렌더 중 ref 접근을 피한다).
function createMotion() {
  const winds = [new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)];
  const apple = new Animated.Value(0); // 0 = 굴러오는 중 (오른쪽), 1 = 제자리
  const bounce = new Animated.Value(0); // 도착 후 통통 (0 → 1 → 0)
  return {
    winds,
    apple,
    bounce,
    // 바람선: 왼쪽 밖(-200)에서 오른쪽 밖(420)으로. 끝에서 사라진다.
    windX: winds.map((v) => v.interpolate({ inputRange: [0, 1], outputRange: [-200, 420] })),
    windOpacity: winds.map((v) => v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [0.9, 0.9, 0] })),
    // 능금: 화면 오른쪽 끝에서 제자리로 굴러온다.
    // 반지름 약 81px(300% 키운 능금) → 둘레 약 509px. 두 바퀴(약 1017px)를 가면 도착할 때 똑바로 선다.
    appleX: apple.interpolate({ inputRange: [0, 1], outputRange: [1017, 0] }),
    appleRot: apple.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-720deg'] }),
    appleY: bounce.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -10, 0] }),
  };
}

export default function TitleScreen() {
  const [motion] = useState(createMotion);
  const [scale, setScale] = useState(1);

  // 묶음 자리(stage)의 실제 크기를 재서, 원래 크기가 들어가도록 배율을 정한다.
  // 폰을 돌리거나 브라우저 주소창이 접혀 크기가 바뀌면 다시 계산된다.
  const onStageLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setScale(Math.max(MIN_SCALE, Math.min(1, height / STAGE_H, width / STAGE_W)));
  };

  useEffect(() => {
    // 바람선: 한 번 지나감. 줄마다 0.2초씩 늦게 시작한다.
    const winds = motion.winds.map((v, i) =>
      Animated.timing(v, {
        toValue: 1,
        duration: 1600,
        delay: i * 200,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    );

    // 능금: 0.5초 뒤 오른쪽 끝에서 굴러오기 시작해 2.2초 동안 굴러 들어온다. 도착하면 한 번 통통 튄다.
    // 이동과 회전이 같은 값(apple)을 쓰므로, 굴러가는 거리와 도는 각도가 항상 맞는다.
    const roll = Animated.timing(motion.apple, {
      toValue: 1,
      duration: 2200,
      delay: 500,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    const landing = Animated.sequence([
      Animated.timing(motion.bounce, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(motion.bounce, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);

    const anim = Animated.parallel([...winds, Animated.sequence([roll, landing])]);
    anim.start();
    return () => anim.stop();
  }, [motion]);

  return (
    <SafeAreaView style={styles.safe} edges={TOP_EDGE}>
      {/* 바람선 층: 화면 전체를 덮고, 밖으로 나간 부분은 잘린다 */}
      <View style={styles.windLayer} pointerEvents="none">
        {motion.windX.map((x, i) => (
          <Animated.View
            key={i}
            style={[
              styles.wind,
              { top: 90 + i * 90, width: i === 2 ? 190 : i === 1 ? 110 : 160, opacity: motion.windOpacity[i] },
              { transform: [{ translateX: x }] },
            ]}
          />
        ))}
      </View>

      {/* 장부·능금·로고 묶음: 원래 크기로 그린 뒤 화면에 맞춰 통째로 줄인다 */}
      <View style={styles.stage} onLayout={onStageLayout}>
        {/* 줄인 만큼 위아래 여백을 음수로 빼서, 화면에서 차지하는 높이가 줄어든 크기와 같게 한다 (버튼과 겹치지 않음) */}
        <View
          style={[
            styles.stageInner,
            { transform: [{ scale }], marginTop: -(STAGE_H * (1 - scale)) / 2, marginBottom: -(STAGE_H * (1 - scale)) / 2 },
          ]}
        >
          <View style={styles.scene}>
            <View style={styles.bookWrap}>
              <Image
                source={require('../../assets/ledger_closed_sprite_v1.png')}
                style={{ width: BOOK_W, height: BOOK_H }}
                resizeMode="contain"
                accessibilityLabel="바람 장부"
              />
              <Animated.View
                style={[
                  styles.applePos,
                  {
                    transform: [{ translateX: motion.appleX }, { rotate: motion.appleRot }, { translateY: motion.appleY }],
                  },
                ]}
              >
                <Image source={require('../../assets/apple_pixel.png')} style={{ width: APPLE_SIZE, height: APPLE_SIZE }} resizeMode="contain" />
              </Animated.View>
            </View>
          </View>

          <Image source={require('../../assets/title_logo.webp')} style={styles.logo} resizeMode="contain" accessibilityLabel="대프리카 히든 퀘스트" />
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push('/login')}
          style={({ pressed }) => [styles.button, pxBox(BTN_RED, COLOR.redDark), pressed && styles.pressed]}
        >
          <Text style={styles.buttonMain}>바람 장부 열기</Text>
          <Text style={styles.buttonSmall}>로그인</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/signup')}
          style={({ pressed }) => [styles.button, pxBox(COLOR.paper, COLOR.shade), pressed && styles.pressed]}
        >
          <Text style={[styles.buttonMain, { color: COLOR.ink }]}>처음이에요</Text>
          <Text style={[styles.buttonSmall, { color: COLOR.ink }]}>가입</Text>
        </Pressable>
      </View>
      {/* 아래 여백: 화면이 낮으면 함께 줄어든다 */}
      <View style={styles.bottomSpace} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },

  windLayer: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  // 바람선: 목업 .wind (흰색 3px 줄)
  wind: { position: 'absolute', left: 0, height: 3, backgroundColor: '#fff' },

  // 묶음 자리: 버튼과 아래 여백을 뺀 나머지 세로 공간 전부
  stage: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'flex-end' },
  // 묶음 본체: 늘 원래 크기로 그리고, transform scale로 가운데를 기준으로 줄인다
  stageInner: { width: STAGE_W, height: STAGE_H, alignItems: 'center' },
  // 장면: 위 여백 20 + 장부 210 + 능금이 장부 아래로 튀어나온 45
  scene: { paddingTop: 20, height: 20 + BOOK_H + 45, alignItems: 'center' },
  bookWrap: { width: BOOK_W, height: BOOK_H },
  // 능금: 장부 오른쪽 바닥 모서리에 살짝 걸쳐 멈춘다. 굴러올 때는 오른쪽에서 들어온다.
  applePos: { position: 'absolute', left: Math.round(BOOK_W * 0.5) - 15, bottom: -45 }, // 책갈피 오른쪽, 장부 아래쪽 (장부 가로의 50% 지점)

  // 로고 그림(assets/title_logo.webp, 원본 1807x870): 가로 320에 맞춘다
  // marginLeft 14: 로고 그림의 보이는 중심을 책+능금 묶음의 보이는 중심(약 x=487)에 맞춘다 (약 7px 오른쪽)
  logo: { width: 320, height: 154, marginTop: -30, marginBottom: -30, marginLeft: 14 }, // marginTop -30: 장면 아래 여백을 줄임 (로고 그림 위쪽 빈 부분이 겹쳐 붙는다)

  // 버튼 (아래쪽 고정)
  actions: { paddingHorizontal: 24, paddingTop: 0, paddingBottom: 24, gap: 14 },
  // 아래 여백: 남는 공간의 1/6만 갖고 최대 126. 나머지는 묶음 자리가 가져간다
  bottomSpace: { flexGrow: 0.2, flexBasis: 0, maxHeight: 126 },
  button: { paddingVertical: 13, paddingHorizontal: 14, alignItems: 'center' },
  pressed: { opacity: 0.85 },
  buttonMain: { color: '#fff', fontSize: 19, fontWeight: '800' }, // 120% (기존 16)
  buttonSmall: { color: '#fff', fontSize: 13, marginTop: 2 }, // 120% (기존 11)
});
