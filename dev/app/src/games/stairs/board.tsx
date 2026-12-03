/*
 * [board.tsx] 계단 오르기 그리기 (배경 · 계단 · 하랑이 · 색종이 · 응원 말풍선)
 *
 * engine.ts의 논리 좌표(가로 480)를 실제 판 크기에 맞춰 늘려 그린다. 그림 라이브러리 없이 View·Image만 쓴다.
 * 판 크기는 화면(src/app/games/stairs.tsx)이 재서 넘긴다.
 */
import type { ReactElement } from 'react';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { COLOR } from '../../lib/theme';
import { HaraFace } from '../shared/hara_face';
import { CHEER_SEC, CHEER_TEXT, Game, stairX, stairY, W } from './engine';

// 나무 판자 크기 (2026-12-03 사용자 요청으로 74×18에서 살짝 키움). 계단 간격(engine.ts STEP_DX·STEP_DY)과 판정은 그대로
const STAIR_W = 84;
const STAIR_H = 20;
const HERO_H = 120; // 하랑이 키 (2026-12-02 사용자 요청으로 78에서 키움. 그림 크기만 바뀌고 판정은 engine.ts 좌표로 해서 그대로)
const HERO_RATIO = 640 / 660; // 걷기 그림 원본 가로/세로
const BG_RATIO = 291 / 419; // 장소 사진 가로/세로 (전 기본 배경 기준, 장소 사진에 그대로 쓴다)

const WALK = [
  require('../../../assets/harangi_walk_side_01.png'),
  require('../../../assets/harangi_walk_side_02.png'),
  require('../../../assets/harangi_walk_side_03.png'),
  require('../../../assets/harangi_walk_side_04.png'),
];

// 장소 사진이 없을 때 쓰는 계단 게임 기본 배경: 나무 그늘 아래 길게 올라가는 돌계단 길 (픽셀 그림)
// 2026-12-02 사용자가 준 시안 그림에서 판 부분만 잘라 쓰고, 가운데 하랑이는 옆 계단 무늬로 덮어 지웠다 (assets/games/stairs_bg_steps_v2.webp).
// 원 출처·사용 허가 [확인 필요] (사용자 제공 시안). 처음에는 계단 아래쪽, 오를수록 위쪽 나뭇잎으로 올라간다.
// 주의: 태극기와 안내 깃발(3·1운동길 관련으로 보임)이 들어 있다. 사용자가 시안 그대로 쓰기로 함, 팀 확인 전 [확인 필요].
// 계단은 나무 판자 (사용자 시안). 다른 후보: assets/tutorial/shade_bg_v1.webp(튜토리얼 골목 그림, 비율 916/1717)
// 전 배경(game_bg_cheongna_hill_v1.png)은 원 출처·사용 허가 [확인 필요], 1919·3·1 글자가 있는 식민지 시기 관련 소재(주의)였다.
// v2: 2026-12-02 사용자가 준 두 번째 시안 (안내 깃발 모양·오른쪽 단풍 나무가 다름). v1(첫 시안)은 쓰지 않는다
export const STAIRS_BG: ImageSourcePropType = require('../../../assets/games/stairs_bg_steps_v2.webp');
export const STAIRS_BG_RATIO = 747 / 1232; // 기본 배경 그림 가로/세로
// 기본 배경을 살짝 흐리게(반투명) 해서 계단 판자와 하랑이가 더 잘 보이게 한다 (2026-12-02 사용자 요청)
const BG_OPACITY = 0.6;

// dim: 배경 위에 어두운 막을 깐다. 밤 장소 사진에서 계단이 잘 보이게 하는 것이라, 밝은 하늘 기본 배경에서는 끈다
export function StairsBoard({
  game: g,
  width,
  height,
  bg,
  dim = true,
  bgRatio = BG_RATIO,
}: {
  game: Game;
  width: number;
  height: number;
  bg: ImageSourcePropType;
  dim?: boolean;
  bgRatio?: number; // 배경 그림 가로/세로 (그림마다 달라서 받는다)
}) {
  const s = width / W; // 논리 → 화면 비율
  const H = height / s; // 논리 높이
  const sx = (x: number) => (x - g.cam.x + W / 2) * s;
  const sy = (y: number) => (y - g.cam.y + H * 0.68) * s;

  // 배경: 판을 덮고, 오를수록 사진이 내려가 언덕 위로 가는 느낌
  const bh = Math.max(height, width / bgRatio) * 1.25;
  const bw = bh * bgRatio;
  const travel = bh - height;
  const prog = Math.min(1, g.idx / 400);
  const shift = Math.max(-30, Math.min(30, g.cam.x * 0.03)) * s;

  const stairs: ReactElement[] = [];
  for (let i = Math.max(0, g.idx - 12); i <= g.idx + 20; i++) {
    const x = sx(stairX(g, i)) - (STAIR_W / 2) * s;
    const y = sy(stairY(i));
    if (y < -40 * s || y > height + 40 * s) continue;
    // 나무 판자 계단: 둥근 판자 + 가운데 타원 나이테 (2026-12-02 사용자 시안 그림대로. 새싹 잎은 어색해서 사용자 요청으로 뺐다)
    stairs.push(
      <View key={i} style={{ position: 'absolute', left: x, top: y, width: STAIR_W * s, height: STAIR_H * s }}>
        {/* 판자 (사용자 시안 그림의 색을 그대로 씀): 아래 그림자 → 꿀색 몸 → 밝은 윗면 · 어두운 아랫면 → 가운데 긴 타원 나이테 두 겹 */}
        <View style={[styles.stairShadow, { top: 2 * s, width: STAIR_W * s, height: STAIR_H * s, borderRadius: 8 * s }]} />
        <View style={[styles.stair, { width: STAIR_W * s, height: STAIR_H * s, borderRadius: 8 * s, alignItems: 'center', justifyContent: 'center' }]}>
          <View style={[styles.stairTop, { position: 'absolute', left: 0, right: 0, top: 0, height: 4 * s }]} />
          <View style={[styles.stairBottom, { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 * s }]} />
          <View style={[styles.ring, { width: 40 * s, height: 8 * s, borderRadius: 4 * s }]}>
            <View style={[styles.ring, { width: 20 * s, height: 4 * s, borderRadius: 2 * s }]} />
          </View>
        </View>
      </View>,
    );
  }

  // 하랑이 (떨어지는 중이면 빙글 돌며 떨어진다)
  const pos = g.fall ?? g.hero;
  const hh = HERO_H * s;
  const hw = hh * HERO_RATIO;
  const rot = g.fall ? Math.min(g.fall.t * 6, Math.PI * 0.9) * g.dir : 0;

  return (
    <View style={[styles.root, !dim && styles.rootSky, { width, height }]}>
      <Image
        source={bg}
        resizeMode="cover"
        style={{
          position: 'absolute',
          width: bw,
          height: bh,
          left: (width - bw) / 2 - shift,
          top: -travel + travel * prog,
          opacity: dim ? 1 : BG_OPACITY,
        }}
      />
      {dim && <View style={styles.dim} pointerEvents="none" />}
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
        <Text maxFontSizeMultiplier={1} style={[styles.bannerText, { fontSize: 22 * scale }]}>{CHEER_TEXT}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden', backgroundColor: '#2a2440', borderRadius: 6, borderWidth: 1.5, borderColor: COLOR.ink },
  rootSky: { backgroundColor: COLOR.cream }, // 기본 배경 뒤 바탕: 배경을 반투명하게 해서 앱 크림색이 비친다
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(16,12,30,0.38)' },
  // 나무 판자: 꿀색 몸 + 밝은 윗면 + 나뭇결 두 줄, 밤색 테두리 (앱 COLOR.ink)
  // 색은 2026-12-02 사용자 시안 판자 그림에서 뽑았다
  stair: { backgroundColor: '#e8b453', borderWidth: 2, borderColor: '#6e5629', overflow: 'hidden' },
  stairShadow: { position: 'absolute', left: 0, backgroundColor: 'rgba(120, 78, 36, 0.55)' },
  stairTop: { backgroundColor: '#f6dd8d' },
  stairBottom: { backgroundColor: '#c58b3e' },
  ring: { borderWidth: 1.5, borderColor: '#c98a3a', alignItems: 'center', justifyContent: 'center' }, // 나이테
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
