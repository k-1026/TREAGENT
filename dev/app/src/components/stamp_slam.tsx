/*
 * [stamp_slam.tsx] 도장 받기 연출 — 화면 가운데에 도장이 두 번 쾅쾅 찍힌다
 *
 * 쓰는 곳: app/travel.tsx (대화 미션에서 도장을 받았을 때)
 *  - 목업 slam(storyboard/travel_map_mockup_v1.html): 2.6배 → 0.92 → 1.04 → 1
 *  - 찍힐 때마다 화면이 흔들리고 짧게 진동한다 (기기의 "동작 줄이기"가 켜져 있으면 진동은 하지 않는다).
 *  - 끝나면 onDone을 부른다. 화면을 누르는 것은 막지 않는다 (pointerEvents none).
 *  - "쾅!" 글자는 창작 임시 문구 (팀 확인 전).
 */
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, Vibration } from 'react-native';
import { Text } from './app_text';
import { COLOR } from '../lib/theme';

const STAMP = require('../../assets/stamp_nungeum.webp');

export function StampSlam({ onDone }: { onDone: () => void }) {
  const [v] = useState(() => ({
    dim: new Animated.Value(0), // 바탕 어둡게
    scale: new Animated.Value(2.6), // 도장 크기
    show: new Animated.Value(0), // 도장 진하기
    shake: new Animated.Value(0), // 화면 흔들림 (-1 ~ 1)
    kwang: new Animated.Value(0), // "쾅!" 글자
  }));

  useEffect(() => {
    const t = (a: Animated.Value, to: number, ms: number, easing = Easing.out(Easing.quad)) =>
      Animated.timing(a, { toValue: to, duration: ms, easing, useNativeDriver: true });
    // 한 번 찍기: 내리꽂고(쾅) → 눌렸다 → 살짝 튀었다 → 제자리. 그동안 화면이 흔들리고 "쾅!"이 튀어나온다
    const hit = () =>
      Animated.sequence([
        Animated.parallel([t(v.scale, 0.92, 180, Easing.in(Easing.quad)), t(v.show, 1, 120)]),
        Animated.parallel([
          Animated.sequence([t(v.scale, 1.04, 90), t(v.scale, 1, 90)]),
          Animated.sequence([t(v.shake, 1, 40), t(v.shake, -1, 40), t(v.shake, 0.5, 40), t(v.shake, 0, 40)]),
          Animated.sequence([t(v.kwang, 1, 80), Animated.delay(160), t(v.kwang, 0, 160)]),
        ]),
      ]);
    const anim = Animated.sequence([
      t(v.dim, 1, 150),
      hit(),
      t(v.scale, 1.25, 160), // 살짝 들었다가
      hit(), // 한 번 더 쾅
      Animated.delay(600),
      Animated.parallel([t(v.dim, 0, 250), t(v.show, 0, 250)]),
    ]);

    let reduce = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((r) => {
        reduce = r;
      })
      .catch(() => {});
    // 쾅 소리 대신 짧은 진동 두 번 (첫 쾅 약 0.33초, 둘째 쾅 약 0.85초)
    const buzz = [330, 850].map((ms) =>
      setTimeout(() => {
        if (!reduce) Vibration.vibrate(40);
      }, ms),
    );
    anim.start(({ finished }) => {
      if (finished) onDone();
    });
    return () => {
      anim.stop();
      buzz.forEach(clearTimeout);
    };
  }, [v, onDone]);

  const shakeX = v.shake.interpolate({ inputRange: [-1, 1], outputRange: [-8, 8] });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.layer, { opacity: v.dim }]}>
      <Animated.View style={{ transform: [{ translateX: shakeX }] }}>
        <Animated.View style={{ opacity: v.show, transform: [{ scale: v.scale }, { rotate: '-8deg' }] }}>
          <Image source={STAMP} style={styles.stamp} resizeMode="contain" accessibilityLabel="도장" />
        </Animated.View>
        <Animated.View
          style={[styles.kwang, { opacity: v.kwang, transform: [{ scale: v.kwang.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.2] }) }] }]}
        >
          <Text style={styles.kwangText}>쾅!</Text>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { backgroundColor: 'rgba(43, 22, 16, 0.35)', alignItems: 'center', justifyContent: 'center', zIndex: 50 },
  stamp: { width: 200, height: 200 },
  kwang: { position: 'absolute', right: -40, top: -10 },
  kwangText: { fontSize: 34, fontWeight: '900', color: COLOR.red, textShadowColor: '#fff', textShadowRadius: 4 },
});
