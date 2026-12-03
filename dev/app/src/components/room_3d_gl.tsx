/*
 * [room_3d_gl.tsx] 홈 3D 방 — 앱 ② GL 방식 (expo-gl로 앱 화면 안에서 바로 그림)
 *
 * - 공통 장면(room3d/scene_core.ts)을 dom = false, 품질 low로 만든다.
 *   브라우저가 없어서 캔버스 그림(그림 벽, 무늬, 하늘 띠)과 그림 파일을 쓰지 못한다.
 *   그래서 벽은 단색 + 입체 문·창·선반, 하늘은 단색이다. 하랑이 얼굴·몸 무늬는 gl_textures.ts(미리 푼 값)로 입힌다.
 * - 하랑이 모형(glb)은 expo-asset으로 받아 내용을 읽은 뒤 GLTFLoader.parse로 푼다.
 * - 손가락 입력: 화면을 누르고·끌고·두 손가락으로 벌리는 것을 장면의 pointer 함수로 넘긴다.
 * 만들다 실패하면 fatal 오류를 알린다 (room_3d.tsx가 다른 방식으로 바꾼다).
 * [확인 필요] 실제 기기(Android·iOS)에서 그리기·터치·모형 읽기 — 아직 기기에서 확인하지 않았다.
 */
import { Asset } from 'expo-asset';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import * as THREE from 'three';
import { RoomPad } from './room_pad';
import { GL_TEXTURES } from '../room3d/gl_textures';
import type { Room3DProps } from '../room3d/protocol';
import { ROOM_ASSETS } from '../room3d/room_assets';
import { createRoomScene, type RoomScene } from '../room3d/scene_core';

// GLTFLoader가 glb 머리말을 읽을 때 TextDecoder를 쓴다. 없는 환경을 위해 UTF-8만 푸는 작은 대체품을 둔다.
if (typeof globalThis.TextDecoder === 'undefined') {
  class Utf8Decoder {
    decode(input?: ArrayBufferView | ArrayBuffer) {
      if (!input) return '';
      const b = input instanceof ArrayBuffer ? new Uint8Array(input) : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
      let s = '';
      for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
      try {
        return decodeURIComponent(escape(s));
      } catch {
        return s;
      }
    }
  }
  (globalThis as unknown as { TextDecoder: unknown }).TextDecoder = Utf8Decoder;
}

// base64 → 바이트 (atob가 없는 환경도 있어서 직접 푼다)
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function fromBase64(s: string): Uint8Array {
  const clean = s.replace(/=+$/, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let acc = 0;
  let o = 0;
  for (let i = 0; i < clean.length; i++) {
    acc = (acc << 6) | B64.indexOf(clean[i]);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (acc >> bits) & 255;
    }
  }
  return out;
}
function dataTexture(t: { w: number; h: number; b64: string }) {
  const tex = new THREE.DataTexture(fromBase64(t.b64), t.w, t.h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// 파일 내용 읽기: fetch로 먼저, 안 되면 XMLHttpRequest로 [확인 필요: 기기별 file:// 읽기]
async function readBytes(uri: string): Promise<ArrayBuffer> {
  try {
    const r = await fetch(uri);
    return await r.arrayBuffer();
  } catch {
    return await new Promise<ArrayBuffer>((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('GET', uri);
      x.responseType = 'arraybuffer';
      x.onload = () => resolve(x.response as ArrayBuffer);
      x.onerror = () => reject(new Error('모형 파일을 읽지 못했어요'));
      x.send();
    });
  }
}
// three.js 렌더러 만들기
// three r163부터는 WebGL2만 받고, 넘겨받은 gl이 `instanceof WebGLRenderingContext`이면 WebGL1로 보고 멈춘다.
// expo-gl 네이티브 56.0.5~58.0.3은 WebGL2 컨텍스트도 이 검사에 참이 된다 (expo-gl CHANGELOG 58.0.4에서 고침).
// Expo Go는 앱 안에 든 네이티브를 쓰므로 옛 버전일 수 있다 → 진짜 WebGL2일 때만, 만드는 동안 그 이름을 잠깐 가린다.
function makeRenderer(gl: ExpoWebGLRenderingContext, canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const webgl2 = (gl as { supportsWebGL2?: boolean }).supportsWebGL2 ?? typeof (gl as { createVertexArray?: unknown }).createVertexArray === 'function';
  if (!webgl2) throw new Error('이 기기의 GL은 WebGL2(OpenGL ES 3.0)를 지원하지 않아요');
  const g = globalThis as { WebGLRenderingContext?: unknown };
  const saved = g.WebGLRenderingContext;
  const hide = typeof saved === 'function' && gl instanceof (saved as new () => object);
  if (hide) g.WebGLRenderingContext = undefined;
  try {
    return new THREE.WebGLRenderer({ canvas, context: gl as unknown as WebGL2RenderingContext, antialias: false });
  } finally {
    if (hide) g.WebGLRenderingContext = saved;
  }
}

async function loadModel(): Promise<ArrayBuffer | null> {
  const asset = Asset.fromModule(ROOM_ASSETS.model);
  await asset.downloadAsync();
  return readBytes(asset.localUri ?? asset.uri);
}

export function Room3DGL(props: Room3DProps) {
  const live = useRef(props);
  useLayoutEffect(() => {
    live.current = props;
  });
  const sceneRef = useRef<RoomScene | null>(null);
  const size = useRef({ w: props.width, h: props.height, pr: 1 });
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const onContextCreate = (gl: ExpoWebGLRenderingContext) => {
    let renderer: THREE.WebGLRenderer;
    let scene: RoomScene;
    try {
      // three.js는 캔버스를 바라므로, 크기만 알려 주는 가짜 캔버스를 넘긴다
      const canvas = {
        width: gl.drawingBufferWidth,
        height: gl.drawingBufferHeight,
        style: {},
        addEventListener: () => {},
        removeEventListener: () => {},
        getContext: () => gl,
      };
      if (__DEV__) console.log(`[홈 3D 방] gl ${String(gl.getParameter(gl.VERSION))}, WebGL2 ${String((gl as { supportsWebGL2?: boolean }).supportsWebGL2)}`);
      renderer = makeRenderer(gl, canvas as unknown as HTMLCanvasElement);
      const modelTextures = { head: dataTexture(GL_TEXTURES.head), body: dataTexture(GL_TEXTURES.body) };
      scene = createRoomScene({ renderer, dom: false, loadModel, modelTextures, quality: 'low', emit: (e) => live.current.onEvent(e) });
    } catch (e) {
      live.current.onEvent({ type: 'error', message: `GL 장면을 만들지 못했어요: ${String(e)}`, fatal: true });
      return;
    }
    sceneRef.current = scene;
    size.current.pr = gl.drawingBufferWidth / Math.max(1, live.current.width);
    scene.resize(live.current.width, live.current.height, size.current.pr);
    scene.setState({ weather: live.current.weather, doorReady: live.current.doorReady, departing: live.current.departing, editing: live.current.editing });
    if (live.current.savedLayout) scene.setLayout(live.current.savedLayout);

    let raf = 0;
    let alive = true;
    const tick = (now: number) => {
      if (!alive) return;
      try {
        scene.frame(now);
        gl.endFrameEXP();
      } catch (e) {
        alive = false;
        live.current.onEvent({ type: 'error', message: `GL 그리기 오류: ${String(e)}`, fatal: true });
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    stop.current = () => {
      alive = false;
      cancelAnimationFrame(raf);
      scene.dispose();
      renderer.dispose();
      sceneRef.current = null;
    };
  };

  useEffect(() => {
    sceneRef.current?.resize(props.width, props.height, size.current.pr);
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

  // 손가락: 바뀐 손가락(changedTouches)마다 누름·움직임·뗌을 장면에 넘긴다
  const touches = (e: GestureResponderEvent, kind: 'down' | 'move' | 'up') => {
    const sc = sceneRef.current;
    if (!sc) return;
    for (const t of e.nativeEvent.changedTouches) {
      const id = Number(t.identifier);
      if (kind === 'down') sc.pointerDown(id, t.locationX, t.locationY);
      else if (kind === 'move') sc.pointerMove(id, t.locationX, t.locationY);
      else sc.pointerUp(id, t.locationX, t.locationY);
    }
  };

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <View
        style={StyleSheet.absoluteFill}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onTouchStart={(e) => touches(e, 'down')}
        onTouchMove={(e) => touches(e, 'move')}
        onTouchEnd={(e) => touches(e, 'up')}
        onTouchCancel={(e) => touches(e, 'up')}
      >
        <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} pointerEvents="none" />
      </View>
      {props.controlsHidden ? null : <RoomPad bottom={props.padBottom} onKeys={(k) => sceneRef.current?.setKeys(k)} />}
    </View>
  );
}
