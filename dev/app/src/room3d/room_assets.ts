/*
 * [room_assets.ts] 홈 3D 방이 쓰는 그림·모형 파일 (앱 번들 assets/ 안)
 *
 * - 하랑이 v3 모형: assets/models/harangi_model_v3.glb (원본 brand/character/model/harangi_model_v3.glb를 앱에 넣으려고 복사)
 * - 벽 그림·소품 그림은 홈에서 이미 쓰는 그림을 그대로 쓴다.
 * WebView 방식은 이 파일들을 HTML 안에 넣어 묶는다 (scripts/build_room_scene.mjs가 같은 목록을 쓴다).
 */
import type { AssetKey } from './scene_core';

/* eslint-disable @typescript-eslint/no-require-imports -- Metro는 require()로 파일을 앱에 넣는다 */
export const ROOM_ASSETS: Record<AssetKey, number> = {
  model: require('../../assets/models/harangi_model_v3.glb'),
  fan: require('../../assets/fan_sprite_v1.png'),
  key: require('../../assets/key_sprite_v1.png'),
  alley: require('../../assets/tutorial/alley_bg_v1.webp'),
  room_day: require('../../assets/home_room_day_v1.webp'),
  room_sunny: require('../../assets/home_room_day_v2.webp'),
  room_heat: require('../../assets/home_room_heat_v1.webp'),
  room_rain: require('../../assets/home_room_storm_v1.webp'),
};
