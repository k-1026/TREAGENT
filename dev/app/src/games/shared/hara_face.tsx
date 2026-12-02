/*
 * [hara_face.tsx] 게임 공통: 하랑이 얼굴 (기본 / 활짝 웃음)
 *
 * 표정 시트(assets/harangi_expressions.webp)에서 얼굴 부분만 잘라 보여 준다.
 * 시트 전체를 크게 그리고, 바깥 상자(overflow: hidden)로 얼굴만 보이게 하는 방식이다
 * (오늘의 길 화면 app/today/route/[n].tsx와 같은 방법). 그래서 새 그림 파일이 필요 없다.
 *
 * 쓰는 곳: games/tetris/board.tsx (다른 게임도 같은 얼굴을 쓸 수 있다)
 */
import { memo } from 'react';
import { Image, View } from 'react-native';

const SHEET = require('../../../assets/harangi_expressions.webp');

// 시트 가로·세로 대비 비율 (웹 시험판 dev/game/harangi_tetris_v1.html과 같은 값). 왼쪽 = 활짝 웃음, 가운데 = 기본
const CROP = { laugh: { x: 0.064, y: 0.045 }, normal: { x: 0.378, y: 0.045 } };
const CROP_W = 0.24;
const CROP_H = 0.7;

export type HaraMood = keyof typeof CROP;

export const HaraFace = memo(function HaraFace({ size, mood }: { size: number; mood: HaraMood }) {
  const c = CROP[mood];
  const w = size / CROP_W; // 시트 전체를 이 크기로 그리면 얼굴 부분이 size x size가 된다
  const h = size / CROP_H;
  return (
    <View style={{ width: size, height: size, overflow: 'hidden' }} pointerEvents="none">
      <Image source={SHEET} resizeMode="stretch" style={{ position: 'absolute', width: w, height: h, left: -c.x * w, top: -c.y * h }} />
    </View>
  );
});
