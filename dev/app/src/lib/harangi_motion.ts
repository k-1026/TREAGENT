/*
 * [harangi_motion.ts] 홈 3D 방에서 하랑이가 걷는 규칙 (그리기와 떼어 둔 순수 계산)
 *
 * 좌표 (three.js 장면 단위)
 *  - x: 왼쪽 -3 ~ 오른쪽 +3 (뒤 벽 폭 6 = 방 그림 가로 1536px)
 *  - z: 뒤 벽 0 → 화면 앞쪽으로 커진다 (바닥 깊이 FLOOR_D)
 *  - 바닥 위 위치만 다루므로 {x, z} 두 값만 쓴다.
 *
 * 방 그림(home_room_*.webp 1536 x 1024)의 물체 위치를 장면 좌표로 옮긴 값이다.
 * 그림이 바뀌면 BLOCKS, DOOR, BOOK을 함께 고친다.
 */
import type { ImageSourcePropType } from 'react-native';

export const ROOM_W = 6; // 뒤 벽 폭
export const SPLIT = 0.705; // 그림 위에서 70.5% 지점이 벽과 바닥이 만나는 선
export const WALL_H = ROOM_W * (1024 / 1536) * SPLIT; // 약 2.82
export const FLOOR_D = 3.2; // 바닥 깊이 (앞뒤로 걸을 수 있는 거리)
export const SPEED = 1.6; // 초당 걷는 거리

export type FloorPos = { x: number; z: number };
export type Facing = 'front' | 'back' | 'left' | 'right';

export const START: FloorPos = { x: -1.2, z: 2.1 }; // 기존 2D 하랑이 자리와 비슷한 곳 (말풍선 아래)
export const DOOR: FloorPos & { r: number } = { x: -2.35, z: 0.35, r: 0.5 }; // 현관문 앞
export const BOOK = { x0: 0.55, x1: 1.75, y0: 0.25, y1: 0.9, labelY: 1.05 }; // 탁자 위 책 (벽 그림 속 높이)

// 바닥에서 걸을 수 있는 범위와 막힌 곳 (탁자, 방석)
const LIM = { x0: -ROOM_W / 2 + 0.3, x1: ROOM_W / 2 - 0.3, z0: 0.2, z1: FLOOR_D - 0.25 };
const BLOCKS = [
  { x0: 0.25, x1: 2.4, z0: 0, z1: 0.45 }, // 탁자
  { x0: 2.1, x1: 3.0, z0: 0, z1: 0.55 }, // 방석
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const isBlocked = (x: number, z: number) => BLOCKS.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
export const clampToFloor = (p: FloorPos): FloorPos => ({ x: clamp(p.x, LIM.x0, LIM.x1), z: clamp(p.z, LIM.z0, LIM.z1) });
export const distance = (a: FloorPos, b: FloorPos) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * 한 프레임 걷기.
 *  - dir: 누르고 있는 방향 (x: 오른쪽 +1, z: 앞쪽 +1). 0이면 target 쪽으로 걷는다.
 *  - 막힌 곳은 x, z를 따로 막아서 벽을 따라 미끄러지듯 걷는다.
 *  - 목표가 막힌 곳 너머라 더 못 가면 목표를 지운다 (target: null).
 */
export function step(
  pos: FloorPos,
  dir: FloorPos,
  target: FloorPos | null,
  dt: number,
): { pos: FloorPos; target: FloorPos | null; facing: Facing | null } {
  let vx = dir.x;
  let vz = dir.z;
  let nextTarget = target;
  if (vx === 0 && vz === 0 && target) {
    vx = target.x - pos.x;
    vz = target.z - pos.z;
    if (Math.hypot(vx, vz) < 0.05) return { pos, target: null, facing: null };
  }
  const len = Math.hypot(vx, vz);
  if (len === 0) return { pos, target: nextTarget, facing: null };

  const move = Math.min(SPEED * dt, nextTarget && dir.x === 0 && dir.z === 0 ? len : Infinity);
  const nx = clamp(pos.x + (vx / len) * move, LIM.x0, LIM.x1);
  const nz = clamp(pos.z + (vz / len) * move, LIM.z0, LIM.z1);
  const x = isBlocked(nx, pos.z) ? pos.x : nx;
  const z = isBlocked(x, nz) ? pos.z : nz;
  if (nextTarget && x === pos.x && z === pos.z) nextTarget = null; // 더 못 감

  const facing: Facing = Math.abs(vx) >= Math.abs(vz) ? (vx > 0 ? 'right' : 'left') : vz > 0 ? 'front' : 'back';
  return { pos: { x, z }, target: nextTarget, facing };
}

// Room3D 화면 부품의 입력값 (웹 room_3d.web.tsx와 앱 room_3d.tsx가 함께 쓴다)
export type Room3DProps = {
  width: number;
  height: number;
  room: ImageSourcePropType; // 방 그림 (날씨 상태마다 다름)
  doorReady: boolean; // 출발 준비: 문 앞 화살표가 보이고, 문까지 걸어가면 출발한다
  departing: boolean; // 출발 중: 하랑이가 스스로 문까지 걸어가 사라진다 (false가 되면 처음 자리로)
  controlsHidden: boolean; // 방향 패드 숨김 (출발 준비·출발 중에는 오른쪽 아래 버튼과 겹치므로)
  padBottom: number; // 방향 패드 아래 여백 (알림 띠가 있으면 그 위로)
  onDoor: () => void; // 문에 닿거나 문·화살표를 눌렀을 때
  onDeparted: () => void; // 문으로 나가는 연출이 끝났을 때
  onOpenBook: () => void; // 책이나 '오늘 페이지' 라벨을 눌렀을 때
  onHead?: (x: number, y: number) => void; // 하랑이 머리 위치를 장면 안 화면 좌표(px, 위·왼쪽 기준)로 알린다 (말풍선이 머리 위를 따라가게)
};
