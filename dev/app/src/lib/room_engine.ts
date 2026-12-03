/*
 * [room_engine.ts] 앱(iOS·Android)에서 홈 3D 방을 어떤 방식으로 그릴지
 *
 * - 'webview': 장면을 묶은 HTML을 WebView 안에서 그림 (기본, 웹과 같은 그림)
 * - 'gl': expo-gl로 앱 화면 안에서 바로 그림 (그림 벽·무늬 대신 단색과 입체 소품)
 * 고른 방식이 실패하면 다른 방식으로, 그것도 실패하면 2D 방으로 넘어간다 (components/room_3d.tsx).
 * 개발 빌드에서는 ★ 메뉴의 [개발] 항목으로 바꿔 볼 수 있다. 앱을 다시 켜면 기본값으로 돌아간다.
 * [결정 필요] 배포 앱의 기본 방식 (두 방식을 기기에서 확인한 뒤 팀이 정한다)
 */
import { useSyncExternalStore } from 'react';

export type RoomEngine = 'webview' | 'gl';
export const ROOM_ENGINE_DEFAULT: RoomEngine = 'webview';
export const ROOM_ENGINE_LABEL: Record<RoomEngine, string> = { webview: 'WebView', gl: 'GL (expo-gl)' };

let current: RoomEngine = ROOM_ENGINE_DEFAULT;
const listeners = new Set<() => void>();

export function setRoomEngine(e: RoomEngine) {
  if (e === current) return;
  current = e;
  listeners.forEach((l) => l());
}

export function useRoomEngine(): RoomEngine {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current,
  );
}
