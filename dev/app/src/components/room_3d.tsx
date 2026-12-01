/*
 * [room_3d.tsx] 홈 3D 방 — 앱(iOS·Android)용 자리
 *
 * 3D 방은 지금 웹에서만 그린다 (room_3d.web.tsx, three.js + 브라우저 WebGL).
 * 앱에서 그리려면 expo-gl이 필요하고 기기에서 확인해야 해서 아직 넣지 않았다 [확인 필요: expo-gl, SDK 58].
 * 그래서 앱에서는 ROOM_3D_SUPPORTED가 false이고, 홈 화면은 기존 2D 방 그림과 하랑이를 그대로 쓴다.
 */
import type { Room3DProps } from '../lib/harangi_motion';

export const ROOM_3D_SUPPORTED = false;

export function Room3D(_props: Room3DProps) {
  return null;
}
