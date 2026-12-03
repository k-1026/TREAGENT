/*
 * [room_3d.web.tsx] 홈 3D 방 (웹) — 공통 장면(room3d/scene_core.ts)을 브라우저 안에서 바로 그린다
 *
 * - 떠 있는 섬 방, v3 하랑이, 날씨 연출은 앱(WebView·GL)과 같은 장면 코드다.
 * - 조작: 바닥 누르기(그 자리로 걷기), 끌기(방 돌리기), 휠·두 손가락(확대), 방향키·WASD, 방향 패드
 * - 장부(탁자 위 책)·게임 상자·문·하랑이를 누르면 onEvent로 알린다. 라벨은 홈 화면이 겹쳐 그린다.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import * as THREE from 'three';
import { RoomPad } from './room_pad';
import type { Room3DProps, RoomDir } from '../room3d/protocol';
import { ROOM_ASSETS } from '../room3d/room_assets';
import { createRoomScene, type AssetKey, type RoomScene } from '../room3d/scene_core';

export const ROOM_3D_SUPPORTED = true;

// require()로 받은 파일 번호를 브라우저 주소로 바꾼다 (react-native-web Image와 같은 방법)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getAssetByID } = require('react-native-web/dist/modules/AssetRegistry');
function assetUrl(id: number | string | { uri?: string }): string {
  if (typeof id === 'string') return id;
  if (typeof id === 'object' && id?.uri) return id.uri; // 웹에서 그림 require()는 { uri, width, height } 로 온다
  const a = getAssetByID(id as number);
  return a ? `${a.httpServerLocation}/${a.name}.${a.type}` : '';
}
const URLS = Object.fromEntries(Object.entries(ROOM_ASSETS).map(([k, v]) => [k, assetUrl(v)])) as Record<AssetKey, string>;

const KEYMAP: Record<string, RoomDir> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};

export function Room3D(props: Room3DProps) {
  const hostRef = useRef<ComponentRef<typeof View>>(null);
  const live = useRef(props);
  useLayoutEffect(() => {
    live.current = props;
  });
  const sceneRef = useRef<RoomScene | null>(null);
  const keys = useRef({ board: new Set<RoomDir>(), pad: [] as RoomDir[] });
  const pushKeys = () => sceneRef.current?.setKeys([...keys.current.board, ...keys.current.pad]);

  // 장면 만들기 (한 번)
  useEffect(() => {
    const host = hostRef.current as unknown as HTMLElement | null;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch (e) {
      live.current.onEvent({ type: 'error', message: `WebGL을 쓸 수 없어요: ${String(e)}`, fatal: true });
      return;
    }
    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    host.prepend(canvas);

    const scene = createRoomScene({ renderer, dom: true, urls: URLS, quality: 'high', emit: (e) => live.current.onEvent(e) });
    sceneRef.current = scene;
    scene.resize(live.current.width, live.current.height, Math.min(window.devicePixelRatio || 1, 2));
    scene.setState({ weather: live.current.weather, doorReady: live.current.doorReady, departing: live.current.departing, editing: live.current.editing });
    if (live.current.savedLayout) scene.setLayout(live.current.savedLayout);

    const at = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top] as const;
    };
    const down = (e: PointerEvent) => {
      canvas.setPointerCapture?.(e.pointerId);
      scene.pointerDown(e.pointerId, ...at(e));
    };
    const move = (e: PointerEvent) => scene.pointerMove(e.pointerId, ...at(e));
    const up = (e: PointerEvent) => scene.pointerUp(e.pointerId, ...at(e));
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      scene.zoom(1 + Math.sign(e.deltaY) * 0.08);
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });

    let raf = 0;
    const tick = (now: number) => {
      scene.frame(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('wheel', wheel);
      scene.dispose();
      sceneRef.current = null;
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.resize(props.width, props.height, Math.min(window.devicePixelRatio || 1, 2));
  }, [props.width, props.height]);
  // 꾸미기 막대 버튼 → 장면. 상태 효과보다 먼저 둔다 (되돌리기를 한 뒤에 편집을 끝내야 한다)
  useEffect(() => {
    if (props.editAction) sceneRef.current?.edit(props.editAction.action);
  }, [props.editAction]);
  // 계정에 저장한 배치가 오면 방을 다시 꾸민다 (장면을 만들 때도 한 번 넣는다)
  useEffect(() => {
    if (props.savedLayout) sceneRef.current?.setLayout(props.savedLayout);
  }, [props.savedLayout]);
  useEffect(() => {
    sceneRef.current?.setState({ weather: props.weather, doorReady: props.doorReady, departing: props.departing, editing: props.editing });
  }, [props.weather, props.doorReady, props.departing, props.editing]);

  // 키보드: 홈 화면이 보일 때만 받는다 (다른 화면에서 방향키 스크롤을 막지 않게)
  useFocusEffect(
    useCallback(() => {
      const board = keys.current.board;
      const typing = (e: KeyboardEvent) => {
        const t = e.target as HTMLElement | null;
        return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      };
      const down = (e: KeyboardEvent) => {
        const d = KEYMAP[e.code];
        if (!d || typing(e)) return;
        board.add(d);
        pushKeys();
        e.preventDefault();
      };
      const up = (e: KeyboardEvent) => {
        const d = KEYMAP[e.code];
        if (!d) return;
        board.delete(d);
        pushKeys();
      };
      const clear = () => {
        board.clear();
        pushKeys();
      };
      window.addEventListener('keydown', down);
      window.addEventListener('keyup', up);
      window.addEventListener('blur', clear);
      return () => {
        window.removeEventListener('keydown', down);
        window.removeEventListener('keyup', up);
        window.removeEventListener('blur', clear);
        clear();
      };
    }, []),
  );

  return (
    <View ref={hostRef} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {props.controlsHidden ? null : (
        <RoomPad
          bottom={props.padBottom}
          onKeys={(k) => {
            keys.current.pad = k;
            pushKeys();
          }}
        />
      )}
    </View>
  );
}
