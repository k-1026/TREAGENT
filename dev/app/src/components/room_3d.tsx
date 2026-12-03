/*
 * [room_3d.tsx] 홈 3D 방 — 앱(iOS·Android)용. 두 방식 중 하나로 그린다 (웹은 room_3d.web.tsx)
 *
 * - 고르는 방식: lib/room_engine.ts (기본 WebView, 개발 빌드에서는 ★ 메뉴의 [개발] 항목으로 바꿈)
 * - 고른 방식이 fatal 오류를 내면 다른 방식으로 한 번 바꾼다. 둘 다 실패하면 홈 화면에 fatal을 넘겨 2D 방으로 바뀐다.
 * - 두 방식 모두 같은 장면(room3d/scene_core.ts)과 같은 신호(room3d/protocol.ts)를 쓴다.
 */
import { useEffect, useState } from 'react';
import type { Room3DProps, RoomEvent } from '../room3d/protocol';
import { useRoomEngine, type RoomEngine } from '../lib/room_engine';
import { Room3DGL } from './room_3d_gl';
import { Room3DWebView } from './room_3d_webview';

export const ROOM_3D_SUPPORTED = true;

const OTHER: Record<RoomEngine, RoomEngine> = { webview: 'gl', gl: 'webview' };

export function Room3D(props: Room3DProps) {
  const chosen = useRoomEngine();
  const [engine, setEngine] = useState<RoomEngine>(chosen);
  const [failed, setFailed] = useState<RoomEngine[]>([]);
  // 개발 메뉴에서 방식을 바꾸면 처음부터 다시 해 본다
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setEngine(chosen); setFailed([]); }, [chosen]);

  const onEvent = (e: RoomEvent) => {
    if (e.type === 'error' && e.fatal) {
      const next = OTHER[engine];
      if (__DEV__) console.warn(`[홈 3D 방] ${engine} 실패: ${e.message}`);
      if (!failed.includes(next)) {
        setFailed([...failed, engine]);
        setEngine(next);
        return;
      }
    }
    props.onEvent(e);
  };

  return engine === 'gl' ? <Room3DGL key="gl" {...props} onEvent={onEvent} /> : <Room3DWebView key="webview" {...props} onEvent={onEvent} />;
}
