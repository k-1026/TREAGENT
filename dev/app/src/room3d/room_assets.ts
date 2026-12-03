/*
 * [room_assets.ts] 홈 3D 방이 쓰는 그림·모형 파일 (앱 번들 assets/ 안)
 *
 * - 하랑이 그림(앞·옆·뒤): assets/harangi_room_*_v1.webp (2026-12-03, WebView 방식에서 모형 대신 세워서 쓴다. GL 방식은 그림을 못 불러 v3 모형을 그대로 쓴다)
 * - 하랑이 메시 모형: assets/models/harangi_mesh_v1.glb (2026-12-03, 팀이 받은 사과_다람쥐_마스코트_mesh.glb를 scripts/shrink_glb.mjs로 면 수를 줄인 것.
 *   WebView·웹에서 그림 하랑이 대신 쓴다. 못 불러오면 그림 → v3 모형 순서로 넘어간다)
 * - 하랑이 점 모형: assets/models/harangi_splat_v2.ply (2026-12-03, 팀이 받은 사과 다람쥐 마스코트.ply(= harangi_splat_v1.ply)에
 *   scripts/tint_splat.mjs로 조끼·배 색과 조끼 그림자를 입힌 것. 3D 가우시안 스플랫.
 *   WebView·웹에서 맨 먼저 쓴다. 못 불러오면 메시 → 그림 → v3 모형 순서로 넘어간다)
 * - 하랑이 v3 모형: assets/models/harangi_model_v3.glb (원본 brand/character/model/harangi_model_v3.glb를 앱에 넣으려고 복사)
 * - 벽 그림·소품 그림은 홈에서 이미 쓰는 그림을 그대로 쓴다.
 * WebView 방식은 이 파일들을 HTML 안에 넣어 묶는다 (scripts/build_room_scene.mjs가 같은 목록을 쓴다).
 */
import type { AssetKey } from './scene_core';

/* eslint-disable @typescript-eslint/no-require-imports -- Metro는 require()로 파일을 앱에 넣는다 */
export const ROOM_ASSETS: Record<AssetKey, number> = {
  model: require('../../assets/models/harangi_model_v3.glb'),
  mesh: require('../../assets/models/harangi_mesh_v1.glb'),
  splat: require('../../assets/models/harangi_splat_v2.ply'),
  hr_front: require('../../assets/harangi_room_front_v1.webp'),
  hr_side: require('../../assets/harangi_room_side_v1.webp'),
  hr_back: require('../../assets/harangi_room_back_v1.webp'),
  fan: require('../../assets/fan_sprite_v1.png'),
  key: require('../../assets/key_sprite_v1.png'),
  alley: require('../../assets/tutorial/alley_bg_v1.webp'),
  room_day: require('../../assets/home_room_day_v1.webp'),
  room_sunny: require('../../assets/home_room_day_v2.webp'),
  room_heat: require('../../assets/home_room_heat_v1.webp'),
  room_rain: require('../../assets/home_room_storm_v1.webp'),
};
