/*
 * [board.tsx] 계단 오르기 그리기 (배경 · 계단 · 하랑이 · 색종이 · 응원 말풍선)
 *
 * engine.ts의 논리 좌표(가로 480)를 실제 판 크기에 맞춰 늘려 그린다. 그림 라이브러리 없이 View·Image만 쓴다.
 * 판 크기는 화면(src/app/games/stairs.tsx)이 재서 넘긴다.
 */
import type { ReactElement } from 'react';
import { Image, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { COLOR } from '../../lib/theme';
import { HaraFace } from '../shared/hara_face';
import { CHEER_SEC, CHEER_TEXT, Game, stairX, stairY, W } from './engine';

const STAIR_W = 74;
const STAIR_H = 18;
const HERO_H = 78; // 하랑이 키
const HERO_RATIO = 640 / 660; // 걷기 그림 원본 가로/세로
const BG_RATIO = 291 / 419; // 배경 사진 가로/세로 (기본 배경 기준)

const WALK = [
  require('../../../assets/harangi_walk_side_01.png'),
  require('../../../assets/harangi_walk_side_02.png'),
  require('../../../assets/harangi_walk_side_03.png'),
  require('../../../assets/harangi_walk_side_04.png'),
];

// 장소 사진이 없을 때 쓰는 계단 게임 기본 배경 (청라언덕 밤 계단)
// [확인 필요] 원 출처·사용 허가. 주의: 1919·3·1 글자가 있는 식민지 시기 관련 소재 (archive/metadata.csv)
export const STAIRS_BG: ImageSourcePropType = require('../../../assets/game_bg_cheongna_hill_v1.png');

export function StairsBoard({ game: g, width, height, bg }: { game: Game; width: number; height: number; bg: ImageSourcePropType }) {
  const s = width / W; // 논리 → 화면 비율
  const H = height / s; // 논리 높이
  const sx = (x: number) => (x - g.cam.x + W / 2) * s;
  const sy = (y: number) => (y - g.cam.y + H * 0.68) * s;

  // 배경: 판을 덮고, 오를수록 사진이 내려가 언덕 위로 가는 느낌
  const bh = Math.max(height, width / BG_RATIO) * 1.25;
  const bw = bh * BG_RATIO;
  const travel = bh - height;
  const prog = Math.min(1, g.idx / 400);
  const shift = Math.max(-30, Math.min(30, g.cam.x * 0.03)) * s;

  const stairs: ReactElement[] = [];
  for (let i = Math.max(0, g.idx - 12); i <= g.idx + 20; i++) {
    const x = sx(stairX(g, i)) - (STAIR_W / 2) * s;
    const y = sy(stairY(i));
    if (y < -40 * s || y > height + 40 * s) continue;
    stairs.push(
      <View key={i} style={[styles.stair, { left: x, top: y, width: STAIR_W * s, height: STAIR_H * s }]}>
        <View style={[styles.stairTop, { height: 6 * s }]} />
        <View style={[styles.stairGlow, { height: 2 * s, bottom: 3 * s, left: 6 * s, right: 6 * s }]} />
      </View>,
    );
  }

  // 하랑이 (떨어지는 중이면 빙글 돌며 떨어진다)
  const pos = g.fall ?? g.hero;
  const hh = HERO_H * s;
  const hw = hh * HERO_RATIO;
  const rot = g.fall ? Math.min(g.fall.t * 6, Math.PI * 0.9) * g.dir : 0;

  return (
    <View style={[styles.root, { width, height }]}>
      <Image
        source={bg}
        resizeMode="cover"
        style={{ position: 'absolute', width: bw, height: bh, left: (width - bw) / 2 - shift, top: -travel + travel * prog }}
      />
      <View style={styles.dim} pointerEvents="none" />
      {stairs}
      <Image
        source={WALK[g.hero.frame]}
        style={{
          position: 'absolute',
          width: hw,
          height: hh,
          left: sx(pos.x) - hw / 2,
          top: sy(pos.y) - hh + 2 * s,
          transform: [{ translateY: hh / 2 }, { rotate: `${rot}rad` }, { translateY: -hh / 2 }, { scaleX: g.dir }],
        }}
      />
      {g.particles.map((p, i) => (
        <View
          key={i}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: p.x * s,
            top: p.y * s,
            width: p.r * s,
            height: p.r * s,
            backgroundColor: p.c,
            opacity: Math.max(0, Math.min(1, p.life)),
          }}
        />
      ))}
      {g.cheer && <CheerBanner t={g.cheer.t} scale={Math.max(s, 0.7)} />}
    </View>
  );
}

// 응원 말풍선: 웃는 하랑이 + 응원 문구. 톡 튀어나왔다가 서서히 사라진다
function CheerBanner({ t, scale }: { t: number; scale: number }) {
  const pop = Math.min(1, t / 0.15);
  const fade = Math.min(1, (CHEER_SEC - t) / 0.3);
  return (
    <View pointerEvents="none" style={[styles.bannerWrap, { opacity: fade, transform: [{ scale: pop }] }]}>
      <View style={styles.banner}>
        <HaraFace size={Math.round(40 * scale)} mood="laugh" />
        <Text style={[styles.bannerText, { fontSize: 22 * scale }]}>{CHEER_TEXT}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden', backgroundColor: '#2a2440', borderRadius: 6, borderWidth: 1.5, borderColor: COLOR.ink },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(16,12,30,0.38)' },
  stair: { position: 'absolute', backgroundColor: '#9a8c7a', borderWidth: 2, borderColor: '#3a2e27', overflow: 'hidden' },
  stairTop: { backgroundColor: '#d8cfc0' },
  stairGlow: { position: 'absolute', backgroundColor: 'rgba(255,196,110,0.6)' },
  bannerWrap: { position: 'absolute', top: 24, left: 0, right: 0, alignItems: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLOR.paper,
    borderColor: COLOR.ink,
    borderWidth: 2,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  bannerText: { color: COLOR.red, fontWeight: '800' },
});
