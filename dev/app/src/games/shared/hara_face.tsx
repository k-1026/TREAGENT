/*
 * [hara_face.tsx] 게임 공통: 하랑이 얼굴 (기본 / 활짝 웃음 / 놀람)과 상반신
 *
 * 표정 시트(assets/harangi_expressions.webp)에서 얼굴 부분만 잘라 보여 준다.
 * 시트 전체를 크게 그리고, 바깥 상자(overflow: hidden)로 얼굴만 보이게 하는 방식이다
 * (오늘의 길 화면 app/today/route/[n].tsx와 같은 방법). 그래서 새 그림 파일이 필요 없다.
 *
 * 쓰는 곳: games/tetris/board.tsx, games/mole/board.tsx(상반신 HaraBust), 게임 화면 점수 줄
 */
import { memo } from 'react';
import { Image, View } from 'react-native';

const SHEET = require('../../../assets/harangi_expressions.webp');

// 시트 가로·세로 대비 비율 (웹 시험판 dev/game/harangi_tetris_v1.html과 같은 값). 왼쪽 = 활짝 웃음, 가운데 = 기본, 오른쪽 = 놀람
// surprise의 x는 시트를 보고 정한 값이다 (2026-12-02 웹에서 확인)
const CROP = { laugh: { x: 0.064, y: 0.045 }, normal: { x: 0.378, y: 0.045 }, surprise: { x: 0.692, y: 0.045 } };
const CROP_W = 0.24;
const CROP_H = 0.7;
const BUST_H = 0.905; // 상반신(어깨까지) 높이 비율
const SHEET_RATIO = CROP_H / CROP_W; // 시트 가로 ÷ 세로 (얼굴 칸이 정사각형이 되는 값)

export type HaraMood = keyof typeof CROP;

// 기본 얼굴만 목 아래가 잘린 단독 그림을 쓴다 (2026-12-02 사용자 결정, 팀 확인 전). 웃음·놀람·상반신은 시트 그대로.
// 같은 파일이 brand/images/characters/ui/harangi_face.webp 이다 (dev/app/assets에는 harangi_face_v2.webp 이름으로 있다).
const NORMAL_FACE = require('../../../assets/harangi_face_v2.webp');
// 웃는 얼굴도 단독 그림을 쓴다 (2026-12-03 사용자 결정, 팀 확인 전). 원본은 dev/app/assets/harangi_face_laugh_v1.webp.
const LAUGH_FACE = require('../../../assets/harangi_face_laugh_v1.webp');

export const HaraFace = memo(function HaraFace({ size, mood }: { size: number; mood: HaraMood }) {
  if (mood === 'normal' || mood === 'laugh') {
    const source = mood === 'laugh' ? LAUGH_FACE : NORMAL_FACE;
    return (
      <View style={{ width: size, height: size, overflow: 'hidden', zIndex: 0 }} pointerEvents="none">
        <Image source={source} resizeMode="contain" style={{ width: size, height: size }} />
      </View>
    );
  }
  const c = CROP[mood];
  const w = size / CROP_W; // 시트 전체를 이 크기로 그리면 얼굴 부분이 size x size가 된다
  const h = size / CROP_H;
  return (
    <View style={{ width: size, height: size, overflow: 'hidden', zIndex: 0 }} pointerEvents="none">
      <Image source={SHEET} resizeMode="stretch" style={{ position: 'absolute', width: w, height: h, left: -c.x * w, top: -c.y * h }} />
    </View>
  );
});

// 상반신: 얼굴 아래 어깨까지. 두더지잡기처럼 구멍에서 올라오는 그림에 쓴다
export const BUST_RATIO = BUST_H / CROP_W / SHEET_RATIO; // 상반신 세로 ÷ 가로

export const HaraBust = memo(function HaraBust({ width, mood }: { width: number; mood: HaraMood }) {
  const c = CROP[mood];
  const w = width / CROP_W;
  const h = w / SHEET_RATIO;
  return (
    <View style={{ width, height: width * BUST_RATIO, overflow: 'hidden', zIndex: 0 }} pointerEvents="none">
      <Image source={SHEET} resizeMode="stretch" style={{ position: 'absolute', width: w, height: h, left: -c.x * w, top: -c.y * h }} />
    </View>
  );
});
