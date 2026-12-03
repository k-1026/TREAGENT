/*
 * [webview_entry.ts] WebView 안에서 도는 시작 코드 (앱 ① WebView 방식)
 *
 * scripts/build_room_scene.mjs가 이 파일과 공통 장면(scene_core.ts), three.js를 한 파일로 묶어
 * assets/room/room_scene.html을 만든다. 그림·모형은 HTML 안에 data 주소로 들어 있다 (window.__ROOM_ASSETS).
 * 그래서 WebView는 인터넷 없이도 장면을 그린다.
 *
 * 주고받기
 *  - 앱 → 장면: window.__roomCmd(명령)  (room_3d_webview.tsx가 injectJavaScript로 부른다)
 *  - 장면 → 앱: window.ReactNativeWebView.postMessage(JSON 문자열)
 * 이 파일은 앱 번들(Metro)에는 들어가지 않는다. 고치면 `npm run build:room`으로 HTML을 다시 만든다.
 */
import * as THREE from 'three';
import type { RoomCommand, RoomEvent } from './protocol';
import { createRoomScene, type AssetKey } from './scene_core';

declare global {
  interface Window {
    __ROOM_ASSETS?: Partial<Record<AssetKey, string>>;
    __roomCmd?: (cmd: RoomCommand) => void;
    ReactNativeWebView?: { postMessage: (s: string) => void };
  }
}

const send = (e: RoomEvent) => window.ReactNativeWebView?.postMessage(JSON.stringify(e));

function start() {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch (e) {
    send({ type: 'error', message: `WebView에서 WebGL을 쓸 수 없어요: ${String(e)}`, fatal: true });
    return;
  }
  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none';
  document.body.append(canvas);

  const scene = createRoomScene({ renderer, dom: true, urls: window.__ROOM_ASSETS ?? {}, quality: 'high', emit: send });
  const fit = () => scene.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2));
  fit();
  addEventListener('resize', fit);

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture?.(e.pointerId);
    scene.pointerDown(e.pointerId, e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => scene.pointerMove(e.pointerId, e.clientX, e.clientY));
  canvas.addEventListener('pointerup', (e) => scene.pointerUp(e.pointerId, e.clientX, e.clientY));
  canvas.addEventListener('pointercancel', (e) => scene.pointerUp(e.pointerId, e.clientX, e.clientY));

  window.__roomCmd = (cmd) => {
    if (cmd.type === 'state') scene.setState(cmd.state);
    else if (cmd.type === 'keys') scene.setKeys(cmd.keys);
    else if (cmd.type === 'edit') scene.edit(cmd.action);
    else if (cmd.type === 'layout') scene.setLayout(cmd.items);
  };

  const tick = (now: number) => {
    scene.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

addEventListener('error', (e) => send({ type: 'error', message: String(e.message), fatal: true }));
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start);
else start();
