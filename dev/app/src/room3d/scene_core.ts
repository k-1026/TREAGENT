/*
 * [scene_core.ts] 홈 3D 방 — 잔디밭 위 집 장면 (웹·WebView·GL 세 방식이 함께 쓰는 한 벌)
 *
 * 원본: dev/room_demo/room_iso_demo_v1.html (2026-12-02 데모). 장면 만들기·하랑이 움직임·날씨를 옮겨 왔다.
 * 데모에서 뺀 것: 날씨 시험 버튼, 벽지·바닥 바꾸기, 픽셀 그림 하랑이 판, 꾸미기 저장.
 *  - 꾸미기(가구 옮기기·돌리기)는 state.editing일 때 쓴다. 저장은 아직 없다 (계정 저장은 다음 단계).
 * 데모에서 바꾼 것
 *  - 카메라 돌리기: OrbitControls(브라우저 전용) 대신 직접 계산한다 → 앱(GL)의 손가락 입력에도 그대로 쓴다.
 *  - 누르기: 장부(탁자 위 책)·게임 상자·문·하랑이·바닥을 구분해 신호(RoomEvent)로 알린다.
 *  - 글자 라벨('장부 ▾' 등)은 장면에 그리지 않고, 자리(anchors)만 알려서 화면이 겹쳐 그린다.
 *
 * 그리는 곳(host)에 따라 달라지는 것
 *  - dom = true (웹, WebView): 캔버스 그림(벽지 그림, 무늬, 하늘 띠)과 그림 파일을 쓴다.
 *  - dom = false (앱 GL): 캔버스와 그림 파일이 없어서 같은 자리를 단색과 입체 소품(문·창·선반)으로 채운다.
 *    하랑이 모형의 얼굴·몸 무늬만 미리 풀어 둔 색 배열(gl_textures.ts)로 입힌다.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ROOM_ADDABLE, ROOM_LOCKED, ROOM_MAX_ITEMS } from './protocol';
import type { RoomAnchors, RoomDir, RoomEditAction, RoomEvent, RoomItem, RoomItemKind, RoomPoint, RoomQuality, RoomState, RoomWeather } from './protocol';

// 그림·모형 파일 이름표 (웹은 주소, WebView는 HTML 안에 넣은 data 주소)
export type AssetKey = 'model' | 'mesh' | 'splat' | 'hr_front' | 'hr_side' | 'hr_back' | 'fan' | 'key' | 'alley' | 'room_day' | 'room_sunny' | 'room_heat' | 'room_rain';

export type SceneHost = {
  renderer: THREE.WebGLRenderer;
  dom: boolean;
  urls?: Partial<Record<AssetKey, string>>; // dom일 때
  loadModel?: () => Promise<ArrayBuffer | null>; // dom이 아닐 때 하랑이 모형(glb) 내용
  modelTextures?: { head?: THREE.Texture; body?: THREE.Texture }; // dom이 아닐 때 모형 무늬
  quality: RoomQuality;
  emit: (e: RoomEvent) => void;
};

export type RoomScene = {
  resize: (w: number, h: number, pixelRatio: number) => void;
  setState: (s: RoomState) => void;
  setKeys: (keys: Iterable<RoomDir>) => void;
  pointerDown: (id: number, x: number, y: number) => void;
  pointerMove: (id: number, x: number, y: number) => void;
  pointerUp: (id: number, x: number, y: number) => void;
  zoom: (factor: number) => void; // 1보다 크면 멀어진다 (휠)
  edit: (a: RoomEditAction) => void; // 꾸미기 막대: 돌리기·되돌리기·다 했어요
  setLayout: (items: RoomItem[]) => void; // 저장한 배치로 방을 다시 꾸민다 (꾸미기 중에는 무시)
  frame: (now: number) => void; // 한 장 그리기
  dispose: () => void;
};

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
type Footprint = { x0: number; x1: number; z0: number; z1: number };
type Item = RoomItem;
type Kind = RoomItemKind;

const HALF = 3; // 방 안쪽: x, z 모두 -3 ~ 3
const WALL_H = 3.1;
const T = 0.25;
const C = {
  wood: '#c9773a', woodD: '#a85c28', beam: '#b8642c', cream: '#f7ead7', red: '#d8463a', redD: '#b8322a',
  creamR: '#f6e3c6', gold: '#f0b43c', leaf: '#5aa83c', ink: '#4a2414', glass: '#8fd0f0', wall: '#ffebd6',
};
const DOOR = { x: -HALF, z: 1.0 };
const DOOR_FRONT = { x: -2.5, z: DOOR.z }; // 하랑이가 서는 문 앞
const START = { x: -0.4, z: 1.6 };
const SPEED = 1.8;

const WEATHER: Record<RoomWeather, {
  sky: [string, string]; hemi: [string, string, number]; sun: [string, number]; indoor: number; lamp: number;
  rain?: number; clouds?: string; stars?: boolean; snow?: boolean;
}> = {
  day: { sky: ['#7cc8f0', '#d8f0ff'], hemi: ['#ffffff', '#9a7a5a', 1.1], sun: ['#fff1d6', 1.9], indoor: 0, lamp: 0 },
  heat: { sky: ['#ff9a52', '#ffe2a0'], hemi: ['#fff0d8', '#b0703a', 1.2], sun: ['#ffcf8a', 2.5], indoor: 0, lamp: 0 },
  storm: { sky: ['#2b364f', '#5a6782'], hemi: ['#a4b4d4', '#3a3a48', 0.75], sun: ['#c8d4ff', 0.35], indoor: 10, lamp: 8, rain: 13, clouds: '#7f8aa0' },
  night: { sky: ['#121a3e', '#34397a'], hemi: ['#7a86d8', '#2a2440', 0.5], sun: ['#a8b8ff', 0.4], indoor: 16, lamp: 10, stars: true },
  rain: { sky: ['#6f86a3', '#b3c3d4'], hemi: ['#e4ecf6', '#6a6060', 0.95], sun: ['#e6eeff', 0.6], indoor: 5, lamp: 6, rain: 8, clouds: '#c9d1dc' },
  cloudy: { sky: ['#9fb0c0', '#e1e7ec'], hemi: ['#f0f3f6', '#857060', 1.05], sun: ['#f4f6fa', 0.8], indoor: 0, lamp: 3, clouds: '#f4f6f8' },
  snow: { sky: ['#a9c0dc', '#eef4fb'], hemi: ['#f4f8ff', '#8a8aa0', 1.05], sun: ['#eef4ff', 1.0], indoor: 4, lamp: 5, snow: true, clouds: '#ffffff' },
};

// 방 기본 배치: 창 아래 탁자(장부), 그 오른쪽 방석, 앞쪽 깔개, 왼쪽 안 구석 청사초롱, 오른쪽 앞 게임 상자
const ITEMS: Item[] = [
  { id: 'table', kind: 'table', x: 0.25, z: -2.5, rot: 0 },
  { id: 'cushion', kind: 'cushion', x: 2.25, z: -2.25, rot: 0 },
  { id: 'rug', kind: 'rug', x: -1.0, z: -0.75, rot: 0 },
  { id: 'lamp', kind: 'lamp', x: -2.45, z: -2.45, rot: 0 },
  { id: 'toybox', kind: 'toybox', x: 2.2, z: 1.4, rot: 0 },
];
// wall = 벽에 거는 물건 (바닥 물건·하랑이와 부딪히지 않는다)
const SIZE: Record<Kind, { w: number; d: number; flat?: boolean; wall?: boolean }> = {
  table: { w: 2.4, d: 1.0 }, cushion: { w: 1.0, d: 1.0 }, rug: { w: 1.6, d: 1.6, flat: true }, lamp: { w: 0.6, d: 0.6 }, toybox: { w: 1.0, d: 0.7 },
  plant: { w: 0.6, d: 0.6 }, screen: { w: 1.5, d: 0.4 }, shelf: { w: 0.9, d: 0.4 }, jar: { w: 0.6, d: 0.6 },
  starcushion: { w: 0.8, d: 0.8 }, wallkite: { w: 0.7, d: 0.1, wall: true }, minilamp: { w: 0.4, d: 0.4 },
};
// 벽 물건을 걸 수 있는 뒤쪽 벽 구간 (창문 왼쪽) [확인 필요: 벽 그림의 창문 위치와 맞는지]
const WALL_X0 = -2.75, WALL_X1 = -0.75, WALL_Z = -HALF + 0.06;
const fp = (it: Item): Footprint => {
  const s = SIZE[it.kind];
  const [w, d] = it.rot % 2 ? [s.d, s.w] : [s.w, s.d]; // 90°·270°면 가로세로가 바뀐다
  return { x0: it.x - w / 2, x1: it.x + w / 2, z0: it.z - d / 2, z1: it.z + d / 2 };
};

export function createRoomScene(host: SceneHost): RoomScene {
  const { renderer, dom, quality } = host;
  const low = quality === 'low';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);

  // 만화 느낌 명암 (4단계)
  const grad = new THREE.DataTexture(new Uint8Array([125, 185, 232, 255]), 4, 1, THREE.RedFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter;
  grad.needsUpdate = true;
  const mats = new Map<string, THREE.MeshToonMaterial>();
  const M = (color: string) => {
    if (!mats.has(color)) mats.set(color, new THREE.MeshToonMaterial({ color, gradientMap: grad }));
    return mats.get(color)!;
  };
  const toon = (o: THREE.MeshToonMaterialParameters) => new THREE.MeshToonMaterial({ gradientMap: grad, ...o });
  function mesh(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, parent?: THREE.Object3D) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  const RB = (w: number, h: number, d: number, r = 0.06) =>
    new RoundedBoxGeometry(w, h, d, low ? 2 : 3, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002));

  // 캔버스 그림 (dom일 때만). 없으면 null → 부르는 쪽이 단색을 쓴다
  function paint(w: number, h: number, draw: Draw, rep?: [number, number], pixel = false): THREE.CanvasTexture | null {
    if (!dom) return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (pixel) {
      t.magFilter = t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
    } else t.anisotropy = 4;
    if (rep) t.repeat.set(rep[0], rep[1]);
    return t;
  }
  const texLoader = new THREE.TextureLoader();
  function spriteTex(key: AssetKey): THREE.Texture | null {
    const url = dom ? host.urls?.[key] : undefined;
    if (!url) return null;
    const t = texLoader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    return t;
  }
  function image(key: AssetKey, onload: () => void): HTMLImageElement | null {
    const url = dom ? host.urls?.[key] : undefined;
    if (!url) return null;
    const i = new Image();
    i.onload = onload;
    i.src = url;
    return i;
  }
  const TEX = { fan: spriteTex('fan'), key: spriteTex('key') };
  const spriteMat = (map: THREE.Texture) => toon({ map, alphaTest: 0.5, side: THREE.DoubleSide });
  function rod(a: [number, number, number], b: [number, number, number], r: number, mat: THREE.Material, parent: THREE.Object3D) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const m = mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), mat, 0, 0, 0, parent);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return m;
  }

  // ───────── 방 ─────────
  const room = new THREE.Group();
  scene.add(room);
  const wallMat = toon({ color: C.wall });
  const wallMatL = toon({ color: C.wall });
  const floorMap = paint(64, 64, (g, w, h) => {
    const rows = 4, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      g.fillStyle = r % 2 ? '#e28645' : '#dc8448'; g.fillRect(0, r * rh, w, rh);
      g.fillStyle = '#ea9658'; g.fillRect(0, r * rh + 2, w, 1);
      g.fillStyle = '#a8562a'; g.fillRect(0, r * rh, w, 2);
      const off = (r * 23) % w; g.fillRect(off, r * rh, 2, rh); g.fillRect((off + 37) % w, r * rh, 2, rh);
    }
  }, [4, 6], true);
  const floorMat = toon(floorMap ? { map: floorMap } : { color: '#dc8448' });
  const back = mesh(new THREE.BoxGeometry(6 + T, WALL_H, T), [M(C.beam), M(C.beam), M(C.beam), M(C.beam), wallMat, M(C.beam)], -T / 2, WALL_H / 2, -HALF - T / 2, room);
  const left = mesh(new THREE.BoxGeometry(T, WALL_H, 6), [wallMatL, M(C.beam), M(C.beam), M(C.beam), M(C.beam), M(C.beam)], -HALF - T / 2, WALL_H / 2, 0, room);
  back.castShadow = left.castShadow = false;
  const floor = mesh(new THREE.BoxGeometry(6.3, 0.3, 6.3), [M(C.woodD), M(C.woodD), floorMat, M(C.woodD), M(C.woodD), M(C.woodD)], -0.15, -0.15, -0.15, room);
  floor.castShadow = false;
  // 걸레받이, 위쪽 들보, 모서리 기둥, 바닥 테두리
  mesh(RB(6, 0.2, 0.08, 0.03), M(C.beam), 0, 0.1, -HALF + 0.04, room);
  mesh(RB(0.08, 0.2, 6, 0.03), M(C.beam), -HALF + 0.04, 0.1, 0, room);
  mesh(RB(6.6, 0.24, 0.42, 0.06), M(C.beam), -0.15, WALL_H + 0.06, -HALF - 0.1, room);
  mesh(RB(0.42, 0.24, 6.6, 0.06), M(C.beam), -HALF - 0.1, WALL_H + 0.06, -0.15, room);
  mesh(RB(0.42, WALL_H + 0.2, 0.42, 0.06), M(C.woodD), -HALF - 0.12, WALL_H / 2, -HALF - 0.12, room);
  mesh(RB(0.36, WALL_H + 0.1, 0.36, 0.06), M(C.woodD), 3.05, WALL_H / 2, -HALF - 0.12, room);
  mesh(RB(0.36, WALL_H + 0.1, 0.36, 0.06), M(C.woodD), -HALF - 0.12, WALL_H / 2, 3.05, room);
  mesh(RB(6.5, 0.34, 0.14, 0.05), M(C.beam), -0.15, -0.15, 3.07, room);
  mesh(RB(0.14, 0.34, 6.5, 0.05), M(C.beam), 3.07, -0.15, -0.15, room);

  // 앞마당 (풀밭). 바깥 들판은 아래 "들판" 부분에서 깐다
  const bushMat = toon({ color: '#5fae52' });
  for (const [x, z, r] of [[3.9, 3.6, 0.45], [3.4, 4.1, 0.32], [-3.9, 3.9, 0.4], [4.1, -3.6, 0.42], [4.3, 0.8, 0.3]]) {
    mesh(new THREE.SphereGeometry(r, 14, 10), bushMat, x, -0.3 + r * 0.6, z, room);
  }
  for (const [x, z] of [[3.7, 2.2], [2.1, 3.8], [-1.4, 3.9], [3.9, -1.9]]) {
    for (let k = 0; k < 3; k++) mesh(new THREE.SphereGeometry(0.06, 8, 6), M(['#f6c34a', '#ffffff', '#f2a99a'][k]), x + k * 0.14, -0.27, z + (k % 2) * 0.12, room);
  }

  // 창문 (뒤 벽). 바깥 풍경은 dom일 때 골목 그림에 날씨 색을 얹고, 아니면 하늘색 판
  const viewCanvas = dom ? document.createElement('canvas') : null;
  if (viewCanvas) viewCanvas.width = viewCanvas.height = 512;
  const viewTex = viewCanvas ? new THREE.CanvasTexture(viewCanvas) : null;
  if (viewTex) {
    viewTex.colorSpace = THREE.SRGBColorSpace;
    viewTex.magFilter = THREE.NearestFilter;
  }
  const viewMat = new THREE.MeshBasicMaterial(viewTex ? { map: viewTex } : { color: '#bfe3f2' });
  const alleyImg = image('alley', () => drawView());
  const win = new THREE.Group();
  win.position.set(0.8, 1.9, -HALF);
  room.add(win);
  mesh(new THREE.PlaneGeometry(1.15, 1.15), viewMat, 0, 0, 0.01, win).castShadow = false;
  const lattice = paint(64, 128, (g, w, h) => {
    g.fillStyle = '#f6efe0'; g.fillRect(0, 0, w, h); g.fillStyle = C.beam;
    g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5); g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h);
    for (let y = 0; y < h; y += 26) g.fillRect(0, y, w, 4);
    g.fillRect(w / 2 - 2, 0, 4, h);
  });
  for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(0.5, 1.15), toon(lattice ? { map: lattice } : { color: '#f6efe0' }), s * 0.84, 0, 0.03, win);
  mesh(RB(2.4, 0.14, 0.18, 0.04), M(C.beam), 0, 0.64, 0.07, win);
  mesh(RB(2.4, 0.14, 0.18, 0.04), M(C.beam), 0, -0.64, 0.07, win);
  for (const x of [-1.14, 1.14]) mesh(RB(0.12, 1.3, 0.16, 0.04), M(C.beam), x, 0, 0.07, win);
  for (const x of [-0.58, 0.58]) mesh(RB(0.1, 1.2, 0.12, 0.03), M(C.beam), x, 0, 0.05, win);
  mesh(RB(2.6, 0.1, 0.32, 0.04), M(C.wood), 0, -0.74, 0.14, win);

  // 부채 선반 (뒤 벽 오른쪽)
  const fan = new THREE.Group();
  fan.position.set(2.45, 1.55, -HALF);
  room.add(fan);
  mesh(RB(0.8, 0.08, 0.26, 0.03), M(C.wood), 0, 0, 0.13, fan);
  for (const s of [-1, 1]) mesh(RB(0.06, 0.16, 0.18, 0.02), M(C.woodD), s * 0.28, -0.1, 0.1, fan);
  if (TEX.fan) mesh(new THREE.PlaneGeometry(0.78, 0.6), spriteMat(TEX.fan), 0, 0.33, 0.16, fan).castShadow = false;

  // 현관문 (왼쪽 벽, 안쪽을 본다)
  const door = new THREE.Group();
  door.position.set(DOOR.x, 0, DOOR.z);
  door.rotation.y = Math.PI / 2;
  room.add(door);
  mesh(RB(1.05, 1.7, 0.1, 0.03), M(C.wood), 0, 0.85, 0.05, door);
  mesh(new THREE.CylinderGeometry(0.525, 0.525, 0.1, 24, 1, false, -Math.PI / 2, Math.PI), M(C.wood), 0, 1.7, 0.05, door).rotation.x = Math.PI / 2;
  for (const x of [-0.26, 0, 0.26]) mesh(new THREE.BoxGeometry(0.025, 1.9, 0.02), M(C.woodD), x, 1.0, 0.105, door).castShadow = false;
  mesh(new THREE.TorusGeometry(0.6, 0.07, 8, 24, Math.PI), M(C.woodD), 0, 1.7, 0.07, door).castShadow = false;
  for (const s of [-1, 1]) mesh(RB(0.14, 1.72, 0.14, 0.04), M(C.woodD), s * 0.6, 0.85, 0.07, door);
  mesh(new THREE.TorusGeometry(0.19, 0.045, 8, 20), M(C.woodD), 0, 1.5, 0.12, door);
  mesh(new THREE.CircleGeometry(0.17, 20), new THREE.MeshBasicMaterial({ color: C.glass }), 0, 1.5, 0.115, door).castShadow = false;
  mesh(new THREE.SphereGeometry(0.07, 12, 8), M(C.gold), 0.34, 0.95, 0.15, door);
  const hookBall = mesh(new THREE.SphereGeometry(0.07, 10, 8), M(C.gold), -HALF + 0.06, 1.75, -0.2, room);
  const hook = mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12, Math.PI), M(C.gold), -HALF + 0.08, 1.6, -0.2, room);
  hook.rotation.set(0, Math.PI / 2, Math.PI);
  const painted: THREE.Object3D[] = [win, fan, door, hook, hookBall]; // 그림 벽일 때는 그림에 이미 있어서 감춘다
  if (TEX.key) {
    const wallKey = mesh(new THREE.PlaneGeometry(0.22, 0.37), spriteMat(TEX.key), -HALF + 0.1, 1.38, -0.2, room);
    wallKey.rotation.y = Math.PI / 2;
    wallKey.castShadow = false;
    painted.push(wallKey);
  }
  // 문 누르는 자리 (보이지 않는 판, 그림 벽일 때도 눌린다)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const doorHit = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), hitMat);
  doorHit.position.set(-HALF + 0.05, 1.2, DOOR.z);
  doorHit.rotation.y = Math.PI / 2;
  doorHit.userData.tap = 'door';
  room.add(doorHit);

  // ───────── 그림 벽: 픽셀 방 그림(1536×1024)을 벽에 입힌다 (dom일 때만) ─────────
  const PIC_FILE: Record<'day' | 'sunny' | 'heat' | 'rain', AssetKey> = { day: 'room_day', sunny: 'room_sunny', heat: 'room_heat', rain: 'room_rain' };
  const PIC = {} as Record<keyof typeof PIC_FILE, HTMLImageElement | null>;
  for (const k of Object.keys(PIC_FILE) as (keyof typeof PIC_FILE)[]) PIC[k] = image(PIC_FILE[k], () => applyWall());
  const PIC_SRC: Partial<Record<RoomWeather, keyof typeof PIC_FILE>> = { day: 'sunny', heat: 'heat', rain: 'rain', storm: 'rain' };
  const WALL_TOP = 66, FLOOR_Y = 718; // 그림에서 벽 위끝, 바닥 시작 (걸레받이는 그 사이 그림에 들어 있다)
  const PW = 1216, PH = FLOOR_Y - WALL_TOP;
  const picCanvas = () => {
    if (!dom) return null;
    const c = document.createElement('canvas');
    c.width = PW;
    c.height = PH;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    return { c, t };
  };
  const backPic = picCanvas();
  const leftPic = picCanvas();
  const VIEW_TINT: Partial<Record<RoomWeather, string>> = { cloudy: '#a9b0c2', snow: '#dfe6f2', night: '#2a3263', storm: '#7d86a8' };
  function drawWallPics(id: RoomWeather): boolean {
    const img = PIC[PIC_SRC[id] ?? 'day'];
    if (!backPic || !leftPic || !img || !img.naturalWidth) return false;
    // 그림의 빈 벽 세로 띠(x 420~460: 고리와 창 사이, 걸레받이까지)를 이어 붙여 벽 바탕을 만든다.
    // 날씨 그림마다 벽색이 달라도 문 조각과 이음새가 안 보인다.
    const plainWall = (g: CanvasRenderingContext2D, x0: number, x1: number, y0 = 0) => {
      for (let x = x0; x < x1; x += 40) {
        const w = Math.min(40, x1 - x);
        g.drawImage(img, 420, WALL_TOP + y0, w, PH - y0, x, y0, w, PH - y0);
      }
    };
    const tintRect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) => {
      g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(x, y, w, h); g.restore();
    };
    // 뒤 벽: 그림 x 320~1536. 그림 속 탁자 자리는 벽색과 걸레받이로 메운다 (탁자는 입체로 놓는다)
    const b = backPic.c.getContext('2d')!;
    b.imageSmoothingEnabled = false;
    b.drawImage(img, 320, WALL_TOP, PW, PH, 0, 0, PW, PH);
    plainWall(b, 840 - 320, 1395 - 320, 500 - WALL_TOP); // 그림 속 탁자 자리를 빈 벽으로 덮는다 (탁자는 입체로 놓는다)
    const VX = 896 - 320, VY = 161 - WALL_TOP;
    const tint = VIEW_TINT[id];
    if (tint) tintRect(b, VX, VY, 286, 286, tint);
    if (id === 'night') {
      b.fillStyle = '#fff6c8';
      for (let k = 0; k < 12; k++) b.fillRect(VX + 8 + ((k * 53) % 140), VY + 6 + ((k * 29) % 70), 4, 4);
      const L = PIC.rain;
      if (L?.naturalWidth) b.drawImage(L, 1356, 56, 104, 190, 1356 - 320, 56 - WALL_TOP, 104, 190);
    }
    if (id === 'snow') {
      b.fillStyle = '#ffffff';
      for (let k = 0; k < 40; k++) b.fillRect(VX + ((k * 71) % 280), VY + ((k * 113) % 280), 6, 6);
      b.fillRect(VX, VY + 277, 286, 9);
    }
    backPic.t.needsUpdate = true;
    // 왼쪽 벽: 벽색 + 걸레받이, 그림의 문과 고리(x 20~390)를 문 자리에 붙인다
    const l = leftPic.c.getContext('2d')!;
    l.imageSmoothingEnabled = false;
    plainWall(l, 0, PW);
    const dx = Math.round(((HALF - DOOR.z) / 6) * PW) - (168 - 20);
    l.drawImage(img, 20, WALL_TOP, 370, PH, dx, 0, 370, PH);
    if (tint) { l.save(); l.beginPath(); l.arc(dx + 148, 398 - WALL_TOP, 40, 0, 7); l.clip(); tintRect(l, dx + 100, 398 - WALL_TOP - 50, 100, 100, tint); l.restore(); }
    leftPic.t.needsUpdate = true;
    return true;
  }

  // 기와 지붕 끝 (벽 위)
  const tileMat = M('#5b616b');
  mesh(RB(6.9, 0.14, 0.8, 0.05), tileMat, -0.15, WALL_H + 0.26, -HALF - 0.08, room);
  mesh(RB(0.8, 0.14, 6.9, 0.05), tileMat, -HALF - 0.08, WALL_H + 0.26, -0.15, room);
  const tileGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.12, 10);
  for (let x = -3.3; x <= 3.25; x += 0.32) mesh(tileGeo, M('#4b5058'), x, WALL_H + 0.24, -HALF + 0.33, room).rotation.x = Math.PI / 2;
  for (let z = -3.3; z <= 3.25; z += 0.32) mesh(tileGeo, M('#4b5058'), -HALF + 0.33, WALL_H + 0.24, z, room).rotation.z = Math.PI / 2;
  // 섬 위: 돌담과 사과나무
  for (let k = 0; k < 9; k++) {
    const s = mesh(new THREE.SphereGeometry(0.22 + (k % 3) * 0.04, 10, 8), toon({ color: ['#a9a196', '#bdb5a8', '#958d83'][k % 3] }), -3.2 + k * 0.38, -0.18 + (k % 2) * 0.06, 3.95, room);
    s.scale.y = 0.7;
  }
  const islandTree = new THREE.Group();
  islandTree.position.set(3.95, -0.3, -1.2);
  room.add(islandTree);
  mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.1, 8), M('#7a4a2a'), 0, 0.55, 0, islandTree);
  for (const [x, y, z, r] of [[0, 1.35, 0, 0.55], [0.3, 1.15, 0.2, 0.38], [-0.3, 1.2, -0.1, 0.4]]) mesh(new THREE.SphereGeometry(r, 14, 10), bushMat, x, y, z, islandTree);
  for (const [x, y, z] of [[0.25, 1.1, 0.5], [-0.35, 1.3, 0.3], [0.45, 1.45, 0.05], [0.05, 1.0, 0.45]]) mesh(new THREE.SphereGeometry(0.08, 10, 8), M('#e0392c'), x, y, z, islandTree);

  // ───────── 빛 ─────────
  const hemi = new THREE.HemisphereLight('#ffffff', '#9a7a5a', 1.1);
  let hemiBase = 1.1;
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d6', 1.9);
  sun.position.set(6, 11, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const indoor = new THREE.PointLight('#ffc77a', 0, 12, 1.2);
  indoor.position.set(0, 2.7, 0);
  scene.add(indoor);

  // ───────── 가구·소품 ─────────
  const pageTex = paint(64, 80, (g, w, h) => {
    g.fillStyle = '#fbf0dc'; g.fillRect(0, 0, w, h); g.fillStyle = '#e0b98a';
    for (let y = 14; y < h - 8; y += 12) g.fillRect(8, y, w - 16, 3);
  });
  function apple(x: number, y: number, z: number, r: number, parent: THREE.Object3D) {
    mesh(new THREE.SphereGeometry(r, 14, 10), M('#e0392c'), x, y, z, parent);
    mesh(new THREE.SphereGeometry(r * 0.28, 8, 6), M('#fbe0c8'), x - r * 0.45, y + r * 0.35, z + r * 0.6, parent);
    mesh(new THREE.SphereGeometry(r * 0.35, 8, 6), M(C.leaf), x + r * 0.35, y + r * 1.0, z, parent).scale.set(1.6, 0.5, 0.8);
  }
  function buildTable(g: THREE.Group) {
    mesh(RB(2.4, 0.14, 1.0, 0.05), M(C.wood), 0, 0.62, 0, g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(RB(0.16, 0.56, 0.16, 0.04), M(C.woodD), sx * 1.04, 0.28, sz * 0.36, g);
    for (const sz of [-1, 1]) mesh(RB(1.95, 0.07, 0.07, 0.02), M(C.woodD), 0, 0.2, sz * 0.36, g);
    // 펼친 바람 장부: 빨간 표지, 금색 모서리, 줄 그은 속지, 책갈피 (누르면 장부가 열린다)
    const book = new THREE.Group();
    book.userData.tap = 'book';
    g.add(book);
    mesh(RB(1.1, 0.05, 0.76, 0.02), M('#c8322a'), -0.35, 0.715, 0, book);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(RB(0.1, 0.06, 0.1, 0.02), M(C.gold), -0.35 + sx * 0.5, 0.72, sz * 0.33, book);
    for (const s of [-1, 1]) {
      const p = mesh(RB(0.5, 0.05, 0.66, 0.02), toon(pageTex ? { map: pageTex } : { color: '#fbf0dc' }), -0.35 + s * 0.255, 0.755, 0, book);
      p.rotation.z = -s * 0.08;
    }
    mesh(new THREE.BoxGeometry(0.08, 0.16, 0.012), M('#e8452f'), -0.33, 0.67, 0.39, book);
    // 책 둘레를 넉넉하게 눌러도 되게 보이지 않는 상자를 둔다
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.0), hitMat);
    hit.position.set(-0.35, 0.85, 0);
    book.add(hit);
    // 사과 그릇
    const bowl = mesh(new THREE.SphereGeometry(0.25, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M('#f2dcc0'), 0.85, 0.86, -0.2, g);
    bowl.scale.y = 0.7;
    for (const [x, z] of [[0.77, -0.25], [0.93, -0.22], [0.85, -0.08]]) apple(x, 0.9, z, 0.1, g);
    // 납작만두 접시
    mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.04, 20), M('#fbf3e2'), 0.62, 0.71, 0.27, g);
    for (const [x, z, r] of [[0.56, 0.24, 0.3], [0.69, 0.31, -0.4]]) {
      const d = mesh(new THREE.SphereGeometry(0.13, 16, 10), M('#f2c27e'), x, 0.75, z, g);
      d.scale.set(1.25, 0.3, 0.75);
      d.rotation.y = r;
      mesh(new THREE.SphereGeometry(0.04, 8, 6), M('#d98a3a'), x + 0.03, 0.787, z, g).scale.set(1.4, 0.3, 1);
    }
  }
  function buildCushion(g: THREE.Group) {
    mesh(RB(0.96, 0.1, 0.96, 0.05), M(C.creamR), 0, 0.05, 0, g);
    mesh(RB(0.92, 0.18, 0.92, 0.09), M(C.red), 0, 0.17, 0, g);
    for (const r of [0, Math.PI / 2]) mesh(new THREE.BoxGeometry(0.7, 0.02, 0.03), M(C.redD), 0, 0.262, 0, g).rotation.y = r;
    mesh(new THREE.SphereGeometry(0.05, 10, 8), M(C.redD), 0, 0.265, 0, g);
    const hk = new THREE.Group();
    hk.position.set(0.18, 0.27, 0.18);
    hk.rotation.y = 0.3;
    g.add(hk);
    mesh(RB(0.36, 0.05, 0.24, 0.015), M('#f8e3c8'), 0, 0.025, 0, hk);
    for (let k = 0; k < 4; k++) mesh(new THREE.BoxGeometry(0.012, 0.012, 0.035), M('#d8322a'), 0.14, 0.052, -0.09 + k * 0.06, hk);
  }
  const rugTex = paint(64, 64, (g, w) => {
    for (const [c, r] of [['#d8392e', 32], ['#f7e6cc', 26], ['#efb48a', 21], ['#f7e6cc', 19]] as [string, number][]) {
      g.fillStyle = c; g.beginPath(); g.arc(w / 2, w / 2, r, 0, 7); g.fill();
    }
  }, undefined, true);
  function buildRug(g: THREE.Group) {
    const a = mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.03, 40), M('#d8463a'), 0, 0.015, 0, g);
    const top = mesh(new THREE.CircleGeometry(0.79, 48), toon(rugTex ? { map: rugTex } : { color: '#f7e6cc' }), 0, 0.032, 0, g);
    top.rotation.x = -Math.PI / 2;
    a.castShadow = top.castShadow = false;
  }
  // 밤에 밝아지는 등. 실제 불빛(PointLight)은 첫 초롱만 낸다 (불빛이 늘면 폰에서 느려진다)
  const lampLights: { light: THREE.PointLight | null; mats: THREE.MeshToonMaterial[]; g: THREE.Group }[] = [];
  function buildLantern(g: THREE.Group) {
    // 청사초롱: 위는 파랑, 아래는 빨강, 금색 테
    mesh(RB(0.42, 0.06, 0.42, 0.02), M(C.woodD), 0, 0.03, 0, g);
    mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8), M(C.woodD), -0.12, 0.78, 0, g);
    mesh(RB(0.36, 0.04, 0.05, 0.015), M(C.woodD), 0.04, 1.5, 0, g);
    rod([0.17, 1.48, 0], [0.17, 1.38, 0], 0.008, M(C.ink), g);
    const glowBlue = new THREE.MeshToonMaterial({ color: '#3f5fae', gradientMap: grad, emissive: '#5d7fd0', emissiveIntensity: 0 });
    const glowRed = new THREE.MeshToonMaterial({ color: '#d8463a', gradientMap: grad, emissive: '#ffb070', emissiveIntensity: 0 });
    mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 16), glowBlue, 0.17, 1.27, 0, g);
    mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.2, 16), glowRed, 0.17, 1.1, 0, g);
    for (const y of [1.35, 0.99]) mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.025, 16), M(C.gold), 0.17, y, 0, g);
    mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.14, 8), M('#e8452f'), 0.17, 0.9, 0, g).castShadow = false;
    let light: THREE.PointLight | null = null;
    if (!lampLights.some((l) => l.light)) {
      light = new THREE.PointLight('#ffc77a', 0, 5, 1.4);
      light.position.set(0.17, 1.1, 0.1);
      g.add(light);
    }
    lampLights.push({ light, mats: [glowBlue, glowRed], g });
  }
  // 게임 상자: 나무 궤짝, 열린 뚜껑, 빨간 띠, 카드 몇 장과 공 (누르면 게임 모음이 열린다)
  function buildToybox(g: THREE.Group) {
    g.userData.tap = 'game';
    mesh(RB(0.9, 0.46, 0.6, 0.05), M(C.wood), 0, 0.23, 0, g);
    mesh(RB(0.92, 0.08, 0.62, 0.03), M(C.redD), 0, 0.3, 0, g);
    for (const sx of [-1, 1]) mesh(RB(0.08, 0.48, 0.62, 0.03), M(C.woodD), sx * 0.42, 0.24, 0, g);
    const lid = mesh(RB(0.92, 0.06, 0.62, 0.03), M(C.woodD), 0, 0.5, -0.32, g);
    lid.rotation.x = -1.15;
    lid.position.set(0, 0.68, -0.38);
    mesh(new THREE.SphereGeometry(0.06, 12, 8), M(C.gold), 0, 0.36, 0.31, g);
    for (const [x, r, col] of [[-0.18, 0.25, '#fbf5ea'], [0, -0.15, '#f6c34a'], [0.17, 0.4, '#fbf5ea']] as [number, number, string][]) {
      const card = mesh(RB(0.2, 0.28, 0.02, 0.01), M(col), x, 0.55, -0.02, g);
      card.rotation.set(-0.25, 0, r);
      mesh(new THREE.SphereGeometry(0.035, 8, 6), M(C.red), x, 0.55, 0.0, g).scale.set(1, 1, 0.3);
    }
    mesh(new THREE.SphereGeometry(0.12, 16, 12), M('#6f9bd6'), 0.28, 0.52, 0.12, g);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.8), hitMat);
    hit.position.set(0, 0.5, 0);
    g.add(hit);
  }
  // ───── 꾸미기로 넣는 물건 [창작: 이름·모양은 팀 확인 필요] ─────
  // 화분: 흙빛 화분 + 둥근 잎 세 덩이
  function buildPlant(g: THREE.Group) {
    mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.34, 16), M('#c0643a'), 0, 0.17, 0, g);
    mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.06, 16), M('#a8522e'), 0, 0.34, 0, g);
    for (const [x, y, z, r] of [[0, 0.62, 0, 0.24], [-0.13, 0.5, 0.06, 0.17], [0.13, 0.52, -0.05, 0.18]]) {
      mesh(new THREE.SphereGeometry(r, 14, 10), M('#5fae52'), x, y, z, g);
    }
  }
  // 병풍: 네 폭이 모서리끼리 붙어 지그재그로 선다 (앞 = +z). 나무 테 + 한지 + 위 파랑·아래 빨강 띠 + 납작한 산 무늬
  function buildScreen(g: THREE.Group) {
    const W = 0.4, H = 1.05, A = 0.45; // 폭 너비, 높이, 꺾인 각도
    const mountain = new THREE.Shape();
    mountain.moveTo(-0.15, 0);
    mountain.lineTo(-0.04, 0.2);
    mountain.lineTo(0.03, 0.1);
    mountain.lineTo(0.09, 0.16);
    mountain.lineTo(0.15, 0);
    const mountainGeo = new THREE.ShapeGeometry(mountain);
    let x = -Math.cos(A) * W * 2;
    let z = 0; // 왼쪽 끝에서 시작해 오른쪽으로 이어 붙인다
    for (let i = 0; i < 4; i++) {
      const ang = i % 2 ? -A : A;
      const dx = Math.cos(ang) * W;
      const dz = -Math.sin(ang) * W;
      const p = new THREE.Group();
      p.position.set(x + dx / 2, 0, z + dz / 2 + 0.09);
      p.rotation.y = ang;
      g.add(p);
      x += dx;
      z += dz;
      mesh(RB(W, H, 0.04, 0.015), M(C.woodD), 0, H / 2 + 0.05, 0, p); // 나무 테
      mesh(new THREE.BoxGeometry(W - 0.06, H - 0.12, 0.045), M('#fbf3e4'), 0, H / 2 + 0.05, 0, p); // 한지
      mesh(new THREE.BoxGeometry(W - 0.06, 0.07, 0.05), M('#3a78c8'), 0, H - 0.06, 0, p); // 위 띠
      mesh(new THREE.BoxGeometry(W - 0.06, 0.07, 0.05), M(C.red), 0, 0.16, 0, p); // 아래 띠
      const hill = new THREE.Mesh(mountainGeo, M(i % 2 ? '#7ba7c9' : '#8fbf88')); // 산 무늬 (한지 위에 납작하게)
      hill.position.set(0, 0.42, 0.026);
      p.add(hill);
    }
  }
  // 작은 책장: 앞(+z)이 열린 나무 칸 두 단 + 색색 책
  function buildShelf(g: THREE.Group) {
    const W = 0.9, H = 1.1, D = 0.36, T = 0.05;
    mesh(RB(W, H, 0.04, 0.015), M(C.woodD), 0, H / 2, -D / 2 + 0.02, g); // 뒤판
    for (const sx of [-1, 1]) mesh(RB(T, H, D, 0.015), M(C.wood), sx * (W / 2 - T / 2), H / 2, 0, g); // 옆판
    for (const y of [T / 2, 0.56, H - T / 2]) mesh(RB(W, T, D, 0.015), M(C.wood), 0, y, 0, g); // 바닥·가운데·위판
    const BOOK = ['#d8463a', '#3a78c8', '#f6c34a', '#5aa83c', '#fbf3e4', '#e8722e'];
    for (const [floorY, n] of [[T, 5], [0.56 + T / 2, 4]] as const) {
      for (let k = 0; k < n; k++) {
        const h = 0.36 - (k % 3) * 0.05;
        const b = mesh(RB(0.1, h, 0.24, 0.01), M(BOOK[(k + n) % BOOK.length]), -0.3 + k * 0.12, floorY + h / 2, -0.02, g);
        if (k === n - 1) b.rotation.z = -0.25; // 마지막 책은 비스듬히 기댄다
      }
    }
  }
  // 항아리: 배가 부른 옹기
  function buildJar(g: THREE.Group) {
    const pts = [[0.001, 0], [0.16, 0.01], [0.26, 0.2], [0.27, 0.36], [0.18, 0.56], [0.15, 0.6], [0.17, 0.64]].map(([x, y]) => new THREE.Vector2(x, y));
    mesh(new THREE.LatheGeometry(pts, 20), M('#7a4a2a'), 0, 0, 0, g);
    mesh(new THREE.TorusGeometry(0.27, 0.012, 6, 24), M('#5e3a20'), 0, 0.3, 0, g).rotation.x = Math.PI / 2;
  }
  // 별 쿠션: 노란 별 모양 쿠션
  function buildStarCushion(g: THREE.Group) {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.17 : 0.38;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 });
    const m = mesh(geo, M('#f6c34a'), 0, 0.06, 0, g);
    m.rotation.x = -Math.PI / 2;
  }
  // 연 장식(벽): 작은 방패연을 벽에 건다
  function buildWallKite(g: THREE.Group) {
    const k = new THREE.Group();
    k.position.set(0, 1.75, 0);
    g.add(k);
    mesh(new THREE.BoxGeometry(0.5, 0.64, 0.02), M('#fbf3e4'), 0, 0, 0, k);
    mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 16), M('#c9773a'), 0, 0, 0.002, k).rotation.x = Math.PI / 2; // 방구멍 자리
    mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 16), M('#e0392c'), 0, 0.2, 0.004, k).rotation.x = Math.PI / 2; // 꼭지
    mesh(new THREE.BoxGeometry(0.5, 0.09, 0.025), M('#3a78c8'), 0, -0.28, 0.004, k); // 아래 띠
  }
  // 작은 등불: 바닥에 두는 한지 등 (불빛 없이 밤에 색만 밝게)
  function buildMiniLamp(g: THREE.Group) {
    mesh(RB(0.32, 0.05, 0.32, 0.015), M(C.woodD), 0, 0.025, 0, g);
    const paper = new THREE.MeshToonMaterial({ color: '#fbe7b8', gradientMap: grad, emissive: '#ffcf7a', emissiveIntensity: 0 });
    mesh(RB(0.26, 0.36, 0.26, 0.03), paper, 0, 0.23, 0, g);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(new THREE.BoxGeometry(0.025, 0.4, 0.025), M(C.woodD), x * 0.13, 0.23, z * 0.13, g);
    lampLights.push({ light: null, mats: [paper], g });
  }
  const BUILD: Record<Kind, (g: THREE.Group) => void> = {
    table: buildTable, cushion: buildCushion, rug: buildRug, lamp: buildLantern, toybox: buildToybox,
    plant: buildPlant, screen: buildScreen, shelf: buildShelf, jar: buildJar, starcushion: buildStarCushion, wallkite: buildWallKite, minilamp: buildMiniLamp,
  };

  // 모든 물건에 검정 테두리 (뒤집은 껍데기를 조금 키워서 뒤에 깐다)
  const inkMat = new THREE.MeshBasicMaterial({ color: '#140b06', side: THREE.BackSide });
  function addInk(g: THREE.Object3D, th = 0.05) {
    const list: THREE.Mesh[] = [];
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.ink || m.userData.noInk || m.material === hitMat) return;
      if (/Plane|Circle/.test(m.geometry.type) || (m.material as THREE.Material).transparent) return;
      list.push(m);
    });
    for (const o of list) {
      o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox!;
      const s = bb.getSize(new THREE.Vector3());
      const c = bb.getCenter(new THREE.Vector3());
      const hull = new THREE.Mesh(o.geometry, inkMat);
      hull.scale.set(1 + th / Math.max(s.x, th), 1 + th / Math.max(s.y, th), 1 + th / Math.max(s.z, th));
      hull.position.set(c.x * (1 - hull.scale.x), c.y * (1 - hull.scale.y), c.z * (1 - hull.scale.z));
      hull.userData.ink = true;
      hull.raycast = () => {};
      o.add(hull);
    }
  }
  const itemsGroup = new THREE.Group();
  scene.add(itemsGroup);
  const nodes = new Map<string, THREE.Group>();
  const layout: Item[] = ITEMS.map((it) => ({ ...it })); // 지금 배치 (꾸미기로 바뀐다)
  // 자리만 옮긴다 (벽 물건은 벽에 붙인다)
  function place0(it: Item) {
    const g = nodes.get(it.id)!;
    g.position.set(it.x, 0, SIZE[it.kind].wall ? WALL_Z : it.z);
    g.rotation.y = (-it.rot * Math.PI) / 2;
  }
  // 물건 하나 만들기·치우기 (꾸미기에서 넣고 뺄 때도 쓴다)
  function makeNode(it: Item) {
    const g = new THREE.Group();
    BUILD[it.kind](g);
    addInk(g);
    g.userData.item = it.id;
    itemsGroup.add(g);
    nodes.set(it.id, g);
    place0(it);
  }
  function dropNode(id: string) {
    const g = nodes.get(id);
    if (!g) return;
    itemsGroup.remove(g);
    nodes.delete(id);
    for (let i = lampLights.length - 1; i >= 0; i--) if (lampLights[i].g === g) lampLights.splice(i, 1);
    g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  }
  for (const it of layout) makeNode(it);
  let serial = 0; // 새 물건 번호 (kind_1, kind_2 …)

  // ───────── 하랑이 ─────────
  // 처음에는 손으로 만든 임시 모형을 두고, v3 모형(glb)을 불러오면 바꾼다. 못 불러오면 임시 모형을 그대로 쓴다.
  const HR = {
    red: M('#e83a2e'), deep: M('#c92a22'), cream: M('#fbe3cc'), ink: M('#2a120a'), blue: M('#2f63c4'), white: M('#ffffff'),
    strap: M('#b52e26'), nose: M('#5a2416'), leaf: M('#5fae3e'), stem: M('#7a3a1a'), vest: M('#fbe8d4'),
  };
  const noInk = (m: THREE.Mesh) => { m.userData.noInk = true; return m; };
  const headTex = paint(512, 256, (g, w, h) => {
    const cx = w * 0.25;
    g.fillStyle = '#e83a2e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d4302a'; g.beginPath(); g.moveTo(cx - 46, 0); g.lineTo(cx + 46, 0); g.lineTo(cx, h * 0.34); g.fill();
    g.fillStyle = '#fbe3cc';
    g.beginPath(); g.ellipse(cx, h * 0.69, 92, h * 0.24, 0, 0, 7); g.fill();
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 66, h * 0.6, 44, h * 0.17, 0, 0, 7); g.fill(); }
    g.beginPath(); g.ellipse(cx, h * 0.5, 22, h * 0.11, 0, 0, 7); g.fill();
  });
  const bodyTex = paint(256, 128, (g, w, h) => {
    g.fillStyle = '#e83a2e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fbe3cc'; g.beginPath(); g.ellipse(w * 0.25, h * 0.6, w * 0.12, h * 0.32, 0, 0, 7); g.fill();
  });
  const harangi = new THREE.Group();
  harangi.userData.tap = 'harangi';
  let upper: THREE.Object3D = new THREE.Group();
  harangi.add(upper);
  const legs: THREE.Object3D[] = [];
  const arms: THREE.Object3D[] = [];
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(s * 0.13, 0.2, 0);
    harangi.add(p);
    mesh(new THREE.CapsuleGeometry(0.09, 0.07, 4, 12), HR.red, 0, -0.07, 0, p);
    mesh(new THREE.SphereGeometry(0.1, 16, 10), HR.red, 0, -0.15, 0.04, p).scale.set(1, 0.6, 1.3);
    legs.push(p);
  }
  mesh(new THREE.SphereGeometry(0.3, 28, 18), toon(bodyTex ? { map: bodyTex } : { color: '#e83a2e' }), 0, 0.42, 0, upper).scale.set(1, 1.02, 0.9);
  const vest = mesh(new THREE.CylinderGeometry(0.29, 0.33, 0.3, 32, 1, true, 0.8, Math.PI * 2 - 1.6), toon({ color: '#fbe8d4', side: THREE.DoubleSide }), 0, 0.5, 0, upper);
  vest.scale.z = 0.93;
  mesh(new THREE.TorusGeometry(0.22, 0.065, 10, 28), HR.vest, 0, 0.66, -0.01, upper).rotation.x = Math.PI / 2;
  mesh(new THREE.SphereGeometry(0.2, 18, 12), HR.vest, 0, 0.7, -0.24, upper).scale.set(1.2, 0.75, 0.6);
  rod([-0.2, 0.68, 0.17], [0.2, 0.3, 0.27], 0.024, HR.strap, upper);
  const pouch = new THREE.Group();
  pouch.position.set(0.22, 0.27, 0.26);
  upper.add(pouch);
  mesh(new THREE.SphereGeometry(0.12, 20, 12), HR.vest, 0, 0, 0, pouch).scale.set(1.1, 0.85, 0.42);
  for (const s of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(s * 0.27, 0.56, 0.04);
    upper.add(p);
    mesh(new THREE.CapsuleGeometry(0.068, 0.12, 4, 12), HR.red, 0, -0.1, 0, p);
    mesh(new THREE.SphereGeometry(0.072, 14, 10), HR.cream, 0, -0.21, 0.01, p);
    p.rotation.z = s * 0.35;
    arms.push(p);
  }
  const handFan = TEX.fan ? mesh(new THREE.PlaneGeometry(0.42, 0.33).translate(0, 0.14, 0), spriteMat(TEX.fan), -0.2, 0.62, 0.34, upper) : null;
  handFan?.rotation.set(-0.15, 0, 0.35);
  let head: THREE.Object3D = new THREE.Group();
  head.position.set(0, 0.97, 0);
  head.rotation.x = -0.12;
  upper.add(head);
  mesh(new THREE.SphereGeometry(0.44, 40, 24), toon(headTex ? { map: headTex } : { color: '#e83a2e' }), 0, 0, 0, head).scale.set(1.12, 0.94, 1.0);
  mesh(new THREE.ConeGeometry(0.13, 0.2, 16), HR.deep, 0, 0.44, 0.02, head).scale.set(1, 1, 0.8);
  mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.09, 8), HR.stem, 0.01, 0.56, 0.02, head).rotation.z = 0.2;
  const leaf = mesh(new THREE.SphereGeometry(0.1, 14, 10), HR.leaf, 0.11, 0.56, 0.05, head);
  leaf.scale.set(1.4, 0.32, 0.8);
  leaf.rotation.set(0.2, 0.3, -0.45);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.15, 18, 12), HR.red, s * 0.35, 0.29, -0.05, head);
    ear.scale.set(1, 1.05, 0.55);
    ear.rotation.z = -s * 0.25;
    noInk(mesh(new THREE.SphereGeometry(0.095, 14, 10), HR.cream, s * 0.355, 0.28, 0.0, head)).scale.set(1, 1.05, 0.35);
  }
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * 0.175, -0.02, 0.4);
    e.rotation.y = s * 0.36;
    head.add(e);
    noInk(mesh(new THREE.SphereGeometry(0.12, 20, 14), HR.ink, 0, 0, 0, e)).scale.set(0.82, 1, 0.32);
    noInk(mesh(new THREE.SphereGeometry(0.095, 18, 12), HR.blue, 0, -0.014, 0.012, e)).scale.set(0.8, 0.86, 0.32);
    noInk(mesh(new THREE.SphereGeometry(0.034, 10, 8), HR.white, 0.025, 0.04, 0.03, e)).scale.set(1, 1, 0.5);
    eyes.push(e);
  }
  noInk(mesh(new THREE.SphereGeometry(0.034, 10, 8), HR.nose, 0, -0.11, 0.425, head)).scale.set(1.25, 0.85, 0.8);
  let tail: THREE.Object3D = new THREE.Group();
  tail.position.set(0, 0.26, -0.24);
  upper.add(tail);
  for (const [x, y, z, r] of [[0, 0.04, -0.08, 0.2], [0, 0.22, -0.3, 0.29], [0, 0.52, -0.38, 0.31], [0, 0.8, -0.26, 0.24]]) mesh(new THREE.SphereGeometry(r, 22, 14), HR.red, x, y, z, tail);
  mesh(new THREE.SphereGeometry(0.17, 18, 12), HR.cream, 0, 0.92, -0.12, tail);
  let baseScale = 0.76; // 임시 모형 크기 (v3 모형은 모형 안에서 크기를 맞춰서 1)
  harangi.scale.setScalar(baseScale);
  scene.add(harangi);
  let headTop = 1.55; // 하랑이 머리 꼭대기 높이 (모형을 불러오면 다시 잰다)

  // ───────── 그림 하랑이 (2026-12-03: 팀이 만든 3D 그림 앞·옆·뒤 3장을 세워서 쓴다) ─────────
  // WebView 방식(dom)에서만 쓴다. 그림 3장이 모두 불러와지면 임시 모형·v3 모형 대신 그림을 보여 준다.
  // 오른쪽을 볼 때는 옆모습(왼쪽을 보는 그림)을 뒤집어 쓴다. 그림은 항상 카메라 쪽을 본다 (판자 세우기).
  const SPR_H = 1.62; // 그림 하랑이 키
  const SPR_ASPECT = 562 / 640; // 그림 3장의 가로/세로 (같은 칸으로 잘라 맞춤)
  const sprTex: THREE.Texture[] = [];
  const sprMat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  // 입체감 (2026-12-03 사용자 요청: 그림은 그대로 두고 입체감만): 그림 윤곽에서 만든 굴곡(sprNrm)으로
  // 방 빛을 받는 쪽만 살짝 밝게 한다. 어둡게 하는 곳은 없다 (그림 원래 색보다 어두워지지 않음).
  const sprNrm: (THREE.Texture | null)[] = [];
  const sprU = { nMap: { value: null as THREE.Texture | null }, uL: { value: new THREE.Vector3(0, 0, 1) }, uStr: { value: 0 }, uSpec: { value: 0 } };
  sprMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, sprU);
    sh.fragmentShader = 'uniform sampler2D nMap;\nuniform vec3 uL;\nuniform float uStr;\nuniform float uSpec;\n' + sh.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      vec3 hn = normalize(texture2D(nMap, vMapUv).xyz * 2.0 - 1.0);
      float hl = dot(hn, uL) - uL.z;
      // 어둡게 하는 쪽(빛 반대쪽·가장자리)은 쓰지 않는다: 몸에 그림자가 진 것처럼 보였다 (2026-12-03 사용자 요청).
      // 빛 받는 쪽만 살짝 밝아지고, 나머지는 그림 원래 색 그대로다
      diffuseColor.rgb *= 1.0 + uStr * max(hl, 0.0) * 0.9;
      // 빛 받는 둥근 곳에 아주 약한 반짝임 (인형 겉면 느낌)
      float hs = pow(max(dot(hn, normalize(uL + vec3(0.0, 0.0, 1.0))), 0.0), 18.0) * (1.0 - hn.z) * 4.0;
      diffuseColor.rgb += uSpec * min(hs, 1.0);`,
    );
  };
  // 그림의 불투명한 부분을 부드럽게 번지게 해서 높이로 쓰고(가장자리는 둥글게, 몸통은 볼록하게), 기울기를 굴곡으로 바꾼다
  // 그림을 줄여 캔버스에 그리고 불투명도(0~1)를 꺼낸다. 캔버스가 없는 곳(GL 방식)에서는 null
  function alphaOf(img: CanvasImageSource & { width: number; height: number }, div: number) {
    if (typeof document === 'undefined') return null;
    const W = Math.round(img.width / div);
    const H = Math.round(img.height / div);
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, W, H);
    const px = ctx.getImageData(0, 0, W, H);
    const m = new Float32Array(W * H);
    for (let i = 0; i < m.length; i++) m[i] = px.data[i * 4 + 3] / 255;
    return { W, H, cv, ctx, px, m };
  }
  // 상자 흐림 3번 (가우스 흐림과 비슷)
  function boxBlur(src: Float32Array, W: number, H: number, r: number) {
    let a = Float32Array.from(src);
    const b = new Float32Array(a.length);
    for (let pass = 0; pass < 3; pass++) {
      for (const [n, len, step, lineStep] of [[H, W, 1, W], [W, H, W, 1]] as const) {
        for (let l = 0; l < n; l++) {
          const o = l * lineStep;
          let s = 0;
          for (let k = -r; k <= r; k++) s += a[o + THREE.MathUtils.clamp(k, 0, len - 1) * step];
          for (let k = 0; k < len; k++) {
            b[o + k * step] = s / (2 * r + 1);
            s += a[o + Math.min(len - 1, k + r + 1) * step] - a[o + Math.max(0, k - r) * step];
          }
        }
        a = Float32Array.from(b);
      }
    }
    return a;
  }
  function makeNormalTex(img: CanvasImageSource & { width: number; height: number }): THREE.Texture | null {
    const A = alphaOf(img, 2);
    if (!A) return null;
    const { W, H, cv, ctx, px, m } = A;
    const edge = boxBlur(m, W, H, 4);
    const dome = boxBlur(m, W, H, 30);
    const h = new Float32Array(m.length);
    for (let i = 0; i < h.length; i++) h[i] = edge[i] * 0.5 + dome[i] * 0.5;
    const K = 14;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const dx = h[y * W + Math.min(W - 1, x + 1)] - h[y * W + Math.max(0, x - 1)];
        const dy = h[Math.max(0, y - 1) * W + x] - h[Math.min(H - 1, y + 1) * W + x]; // 그림은 아래로 갈수록 y가 커서 뒤집는다
        const nx = -dx * K;
        const ny = -dy * K;
        const len = Math.hypot(nx, ny, 1);
        px.data[i * 4] = (nx / len) * 127.5 + 127.5;
        px.data[i * 4 + 1] = (ny / len) * 127.5 + 127.5;
        px.data[i * 4 + 2] = (1 / len) * 127.5 + 127.5;
        px.data[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(px, 0, 0);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.NoColorSpace;
    return t;
  }
  const sprLight = new THREE.Vector3();
  const sprQ = new THREE.Quaternion();
  const spr = new THREE.Group();
  // 판을 잘게 나눠 두고, 걸을 때 다리·꼬리 부분의 점을 옮겨서 걷는 모습을 만든다 (그림 한 장으로 다리를 움직임)
  const sprGeo = new THREE.PlaneGeometry(1, 1, 20, 32).translate(0, 0.5, 0);
  const sprBase = Float32Array.from(sprGeo.attributes.position.array as Float32Array);
  const SPR_BULGE = 0.11; // 판을 휘는 정도 (판 높이 1 기준. 2026-12-03 사용자 요청 "전체적으로 3D 느낌"으로 0.07에서 키움)
  const sprMesh = new THREE.Mesh(sprGeo, sprMat);
  sprMesh.userData.tap = 'harangi';
  spr.add(sprMesh);
  spr.visible = false;
  harangi.add(spr);
  // 그림자는 쓰지 않는다 (2026-12-03 사용자 요청: 해 그림자·모양 그림자·발밑 그림자 모두 뺌)
  let spriteMode = false;
  let sprView = -1;
  let sprAmp = 0; // 걷기 움직임 세기 (멈추면 0으로 부드럽게 줄어든다)
  let sprPhase = 0; // 걸음 위상
  // 그림에서 잰 다리·꼬리 자리 (u: 왼→오 0~1, v: 아래→위 0~1). 앞·옆·뒤 순서
  // arms: [u0, u1, v0, v1, 어깨 u, 어깨 v, 흔드는 각 세기, 어느 다리와 반대로 (0·1)]
  const SPR_PARTS = [
    { legs: [[0.3, 0.49], [0.49, 0.69]], legTop: 0.17, tail: [0.68, 1, 0.1, 0.6], arms: [[0.13, 0.31, 0.19, 0.41, 0.29, 0.39, 0.22, 1], [0.65, 0.81, 0.2, 0.4, 0.67, 0.39, 0.22, 0]] },
    { legs: [[0.26, 0.51]], legTop: 0.2, tail: [0.5, 1, 0.08, 0.75], arms: [[0.36, 0.52, 0.19, 0.42, 0.44, 0.4, 0.45, 0]] },
    { legs: [[0.31, 0.495], [0.495, 0.68]], legTop: 0.17, tail: [0, 0.3, 0.1, 0.6], arms: [[0.65, 0.84, 0.22, 0.41, 0.67, 0.39, 0.22, 0]] },
  ] as const;
  let sprTurn = 1; // 방향을 바꿀 때 몸을 돌리는 느낌 (0 → 1)
  const band = (x: number, a: number, b: number, soft = 0.025) =>
    THREE.MathUtils.clamp((x - a) / soft + 0.5, 0, 1) * THREE.MathUtils.clamp((b - x) / soft + 0.5, 0, 1);
  function walkSprite(view: number, now: number) {
    const P = SPR_PARTS[view];
    const pa = sprGeo.attributes.position;
    const arr = pa.array as Float32Array;
    const s1 = Math.sin(sprPhase);
    const c1 = Math.cos(sprPhase);
    const tailSw = Math.sin(now / 260) * (0.006 + 0.01 * sprAmp);
    for (let i = 0; i < arr.length; i += 3) {
      const x0 = sprBase[i];
      const y0 = sprBase[i + 1];
      const u = x0 + 0.5;
      const v = y0;
      let dx = 0;
      let dy = 0;
      const wl = THREE.MathUtils.clamp((P.legTop - v) / P.legTop, 0, 1); // 발끝일수록 많이 움직인다
      if (wl > 0 && sprAmp > 0) {
        if (P.legs.length === 2) {
          // 앞·뒤: 두 다리를 번갈아 들어 올린다
          dy += 0.055 * sprAmp * wl * (band(u, P.legs[0][0], P.legs[0][1]) * Math.max(0, s1) + band(u, P.legs[1][0], P.legs[1][1]) * Math.max(0, -s1));
        } else {
          // 옆: 다리를 앞뒤로 흔들고, 앞으로 나갈 때 발을 살짝 든다 (그림이 왼쪽을 보므로 앞 = -x)
          const wb = band(u, P.legs[0][0], P.legs[0][1]);
          dx += -0.07 * sprAmp * wl * wb * s1;
          dy += 0.035 * sprAmp * wl * wb * Math.max(0, c1);
        }
      }
      // 팔: 어깨를 축으로 다리와 반대로 흔든다 (손끝일수록 많이)
      for (const A of P.arms) {
        const wa = band(u, A[0], A[1], 0.03) * band(v, A[2], A[3], 0.03);
        if (wa <= 0 || sprAmp <= 0) continue;
        const ang = A[6] * sprAmp * (A[7] === 0 ? -s1 : s1) * wa * (view === 1 ? 1 : (A[4] < 0.5 ? 1 : -1));
        const px = (A[4] - 0.5) * SPR_ASPECT;
        const py = A[5];
        const rx = (x0 + dx) * SPR_ASPECT - px;
        const ry = y0 + dy - py;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        dx = (px + rx * ca - ry * sa) / SPR_ASPECT - x0;
        dy = py + rx * sa + ry * ca - y0;
      }
      const wt = band(u, P.tail[0], P.tail[1], 0.08) * band(v, P.tail[2], P.tail[3], 0.15) * THREE.MathUtils.clamp((v - P.tail[2]) / (P.tail[3] - P.tail[2]), 0, 1);
      if (wt > 0) dx += tailSw * wt;
      arr[i] = x0 + dx;
      arr[i + 1] = y0 + dy;
      // 두께: 몸 가운데가 카메라 쪽으로 아주 조금 나오게 판을 둥글게 휜다 (정면에서 보이는 그림은 그대로)
      arr[i + 2] = SPR_BULGE * Math.sin(Math.PI * THREE.MathUtils.clamp(u, 0, 1)) * Math.sin(Math.PI * THREE.MathUtils.clamp(v, 0, 1));
    }
    pa.needsUpdate = true;
  }

  // 인형 털 느낌 재질 (v3 모형에만 쓴다). 낮은 품질에서는 털결 무늬와 반사를 뺀다
  const furMats: THREE.MeshStandardMaterial[] = [];
  let softEnv: THREE.Texture | null = null;
  if (!low) {
    try {
      const pm = new THREE.PMREMGenerator(renderer);
      softEnv = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      pm.dispose();
    } catch {
      softEnv = null; // 반사 지도를 못 만드는 기기에서는 반사 없이 그린다
    }
  }
  const FUR_GLSL = `
varying vec3 vFurP;
float fh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float fnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fh(i), fh(i + vec3(1, 0, 0)), f.x), mix(fh(i + vec3(0, 1, 0)), fh(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(fh(i + vec3(0, 0, 1)), fh(i + vec3(1, 0, 1)), f.x), mix(fh(i + vec3(0, 1, 1)), fh(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;
  function plushMat(src: THREE.MeshStandardMaterial): THREE.Material {
    const n = src.name || '';
    const eye = /ink|blue|white|mouth|nose/.test(n);
    const fur = /red|deep|cream|vest|body|head_m/.test(n);
    // GL 방식은 모형 안 그림을 못 읽어서, 미리 풀어 둔 무늬를 입힌다
    const map = src.map ?? (/head_m/.test(n) ? host.modelTextures?.head : /body/.test(n) ? host.modelTextures?.body : undefined) ?? null;
    const base = map ? new THREE.Color(1, 1, 1) : src.color.clone();
    if (low) return new THREE.MeshStandardMaterial({ color: base, map, roughness: eye ? 0.2 : 0.9 });
    const m = new THREE.MeshPhysicalMaterial({
      color: base, map, envMap: softEnv, envMapIntensity: 0.5,
      roughness: eye ? 0.12 : 0.95, clearcoat: eye ? 1 : 0, clearcoatRoughness: 0.04,
      sheen: fur ? 0.7 : 0, sheenRoughness: 0.45, sheenColor: map ? new THREE.Color('#ff9f8c') : base.clone().lerp(new THREE.Color(1, 1, 1), 0.3),
    });
    if (fur) {
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = 'varying vec3 vFurP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFurP = position;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\n' + FUR_GLSL)
          .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.86 + 0.14 * fnoise(vFurP * 420.0);')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 fp = vFurP * 300.0; normal = normalize(normal + (vec3(fnoise(fp), fnoise(fp + 17.3), fnoise(fp + 41.7)) - 0.5) * 0.6); }');
      };
      furMats.push(m);
    }
    return m;
  }
  let disposed = false;
  // 진짜 하랑이(점·메시·그림·v3)를 다 받기 전에는 코드로 그린 임시 하랑이를 숨긴다.
  // 안 숨기면 받는 동안 옛 모양이 1초쯤 먼저 보인다. 모두 실패했을 때만 임시 모형을 보여 준다.
  let loadingReal = true;
  function revealHarangi() {
    loadingReal = false;
    harangi.visible = true;
  }
  function useModel(root: THREE.Object3D) {
    if (disposed || spriteMode) return;
    const model = root.getObjectByName('harangi_v3_root') || root;
    const cache = new Map<THREE.Material, THREE.Material>();
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial;
      if (!cache.has(src)) cache.set(src, plushMat(src));
      m.material = cache.get(src)!;
      m.castShadow = m.receiveShadow = true;
      if (/tail_(tip|patch)/.test(m.name)) m.visible = false; // 꼬리 위 크림색 무늬 두 개는 뺀다
    });
    const by = (n: string) => {
      let f: THREE.Object3D | null = null;
      model.traverse((o) => { if (!f && [n, 'h3_' + n, n + '001'].includes(o.name)) f = o; });
      return f as THREE.Object3D | null;
    };
    const parts = { l0: by('leg_0'), l1: by('leg_1'), a0: by('arm_0'), a1: by('arm_1'), e0: by('eye_0'), e1: by('eye_1'), up: by('upper'), hd: by('head'), tl: by('tail') };
    if (Object.values(parts).some((p) => !p)) {
      host.emit({ type: 'error', message: '하랑이 v3 모형의 부품 이름이 달라 임시 모형을 씁니다' });
      revealHarangi();
      return;
    }
    model.position.set(0, 0, 0);
    model.scale.setScalar(1.5);
    harangi.clear();
    harangi.add(model);
    baseScale = 1;
    harangi.scale.setScalar(1);
    revealHarangi();
    legs.splice(0, legs.length, parts.l0!, parts.l1!);
    arms.splice(0, arms.length, parts.a0!, parts.a1!);
    eyes.splice(0, eyes.length, parts.e0!, parts.e1!);
    upper = parts.up!;
    head = parts.hd!;
    tail = parts.tl!;
    head.rotation.x = -0.2; // 위에서 내려다보는 구도라서 얼굴을 살짝 든다
    if (handFan) {
      upper.add(handFan);
      handFan.scale.setScalar(0.55);
      handFan.position.set(-0.2, 0.42, 0.2);
    }
    harangi.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(harangi);
    headTop = box.max.y - harangi.position.y;
  }
  const gltf = new GLTFLoader();
  const modelFail = (e: unknown) => {
    host.emit({ type: 'error', message: `하랑이 v3 모형을 못 불러와 임시 모형을 씁니다: ${String(e)}` });
    revealHarangi(); // 마지막 단계 실패: 임시 모형을 보여 준다
  };
  function startModel() {
    if (dom && host.urls?.model) gltf.load(host.urls.model, (r) => useModel(r.scene), undefined, modelFail);
    else if (host.loadModel) {
      host.loadModel().then((buf) => {
        if (buf) gltf.parse(buf, '', (r) => useModel(r.scene), modelFail);
        else modelFail('빈 모형 파일');
      }, modelFail);
    } else revealHarangi(); // 불러올 방법이 없으면 임시 모형
  }
  // ───────── 하랑이 메시 모형 (2026-12-03 사용자 요청: 팀이 만든 3D 모형을 방에 적용) ─────────
  // 부품(다리·팔)이 나뉘지 않은 한 덩어리 모형이라, 몸 전체를 통통 튀고 좌우로 흔들어 걷는 느낌을 낸다.
  // WebView·웹(dom)에서만 쓴다. GL 방식은 모형 안 그림(JPEG)을 못 풀어서 전처럼 v3 모형을 쓴다.
  // 못 불러오면 전처럼 그림 하랑이 → v3 모형 순서로 넘어간다.
  const MESH_H = 1.5; // 메시 하랑이 키
  let meshMode = false;
  function useMesh(root: THREE.Object3D) {
    if (disposed || splatMode) return;
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (softEnv && mat.isMeshStandardMaterial) {
        mat.envMap = softEnv;
        mat.envMapIntensity = 0.5;
        furMats.push(mat); // 방 밝기에 맞춰 반사 세기를 바꾼다
      }
    });
    // 크기·자리: 키를 MESH_H로 맞추고, 발(아래 30%) 가운데를 하랑이 자리(원점)에 둔다. 꼬리가 옆으로 나와 있어 몸 전체 가운데를 쓰지 않는다.
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const s = MESH_H / Math.max(0.01, box.max.y - box.min.y);
    const footY = box.min.y + (box.max.y - box.min.y) * 0.3;
    const foot = new THREE.Box3();
    const v = new THREE.Vector3();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 7) {
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
        if (v.y < footY) foot.expandByPoint(v);
      }
    });
    const c = (foot.isEmpty() ? box : foot).getCenter(new THREE.Vector3());
    root.position.set(-c.x * s, -box.min.y * s, -c.z * s);
    root.scale.multiplyScalar(s);
    const body = new THREE.Group();
    body.add(root);
    harangi.clear();
    harangi.add(body);
    meshMode = true;
    spriteMode = false;
    revealHarangi();
    baseScale = 1;
    harangi.scale.setScalar(1);
    // 몸짓 코드가 쓰는 부품 자리: 몸 전체(upper)만 움직이고, 다리·팔·눈·머리·꼬리는 빈 자리로 둔다
    upper = body;
    const dummy = () => new THREE.Group();
    legs.splice(0, legs.length, dummy(), dummy());
    arms.splice(0, arms.length, dummy(), dummy());
    eyes.splice(0, eyes.length, dummy(), dummy());
    head = dummy();
    tail = dummy();
    if (handFan) {
      body.add(handFan);
      handFan.scale.setScalar(0.6);
      handFan.position.set(-0.36, 0.62, 0.28);
    }
    harangi.updateMatrixWorld(true);
    headTop = new THREE.Box3().setFromObject(harangi).max.y - harangi.position.y;
  }
  // ───────── 하랑이 점 모형 (2026-12-03 사용자 요청: 사과 다람쥐 마스코트 .ply를 방에 적용, 테두리 추가) ─────────
  // 3D 가우시안 스플랫(색이 칠해진 반투명 점 약 18만 개)이라 three.js 기본 기능으로는 못 그린다 → @mkkellogg/gaussian-splats-3d로 그린다.
  // 점은 방 조명을 받지 않는다 (색이 고정). 그림자는 방 전체가 쓰지 않으므로 따로 만들지 않는다.
  // 테두리는 화면에서 그린다 (아래 "점 하랑이 테두리"). WebView·웹(dom)에서만 쓰고, 못 불러오면 메시 → 그림 → v3 모형 순서로 넘어간다.
  // 라이브러리는 필요할 때만 불러온다 (앱 GL 방식 번들에서는 실행되지 않는다).
  type SplatViewer = THREE.Object3D & {
    addSplatScene: (url: string, o: Record<string, unknown>) => Promise<unknown>;
    splatMesh: { getSplatCount: () => number; getSplatCenter: (i: number, out: THREE.Vector3) => void } | null;
    dispose?: () => Promise<void>;
  };
  let splatMode = false;
  let splatViewer: SplatViewer | null = null;
  function startSplat(url: string) {
    const fail = (e: unknown) => {
      if (disposed) return;
      host.emit({ type: 'error', message: `하랑이 점 모형을 못 불러와 메시 모형을 씁니다: ${String(e)}` });
      if (splatViewer) splatViewer.removeFromParent();
      splatViewer = null;
      startMesh();
    };
    import('@mkkellogg/gaussian-splats-3d')
      .then((GS) => {
        if (disposed) return;
        // WebView에는 공유 메모리(SharedArrayBuffer)가 없을 수 있어서 끈다. 하랑이가 돌 때마다 점 순서를 다시 맞추도록 dynamicScene을 켠다.
        const viewer = new GS.DropInViewer({ sharedMemoryForWorkers: false, gpuAcceleratedSort: false, dynamicScene: true }) as unknown as SplatViewer;
        splatViewer = viewer;
        // 점 내용이 비어 있으면 조용히 멈추지 않고 실패로 보내 메시 → 그림 → 모형 순서로 넘어간다
        return viewer.addSplatScene(url, { format: GS.SceneFormat.Ply, showLoadingUI: false }).then(() => {
          if (!viewer.splatMesh) throw new Error('점 모형 내용이 비었어요');
          useSplat(viewer);
        });
      })
      .catch(fail);
  }
  function useSplat(viewer: SplatViewer) {
    const sm = viewer.splatMesh;
    if (disposed || !sm) return;
    // 점 파일은 위쪽이 Z축이다 → X축으로 -90° 돌려 위쪽을 Y축으로, 정면(-Y 쪽)을 +Z 쪽(하랑이 앞)으로 맞춘다
    const turn = new THREE.Group();
    turn.rotation.x = -Math.PI / 2;
    turn.add(viewer);
    // 크기·자리: 메시와 같은 방식 (키를 MESH_H로, 발 가운데를 원점에)
    const n = sm.getSplatCount();
    const p = new THREE.Vector3();
    const box = new THREE.Box3();
    for (let i = 0; i < n; i += 13) {
      sm.getSplatCenter(i, p);
      box.expandByPoint(p.set(p.x, p.z, -p.y)); // 돌린 뒤 좌표
    }
    const s = MESH_H / Math.max(0.01, box.max.y - box.min.y);
    const footY = box.min.y + (box.max.y - box.min.y) * 0.3;
    const foot = new THREE.Box3();
    for (let i = 0; i < n; i += 13) {
      sm.getSplatCenter(i, p);
      p.set(p.x, p.z, -p.y);
      if (p.y < footY) foot.expandByPoint(p);
    }
    const c = (foot.isEmpty() ? box : foot).getCenter(new THREE.Vector3());
    const root = new THREE.Group();
    root.add(turn);
    root.position.set(-c.x * s, -box.min.y * s, -c.z * s);
    root.scale.setScalar(s);
    const body = new THREE.Group();
    body.add(root);
    harangi.clear();
    harangi.add(body);
    splatMode = true;
    meshMode = true; // 걷는 몸짓은 메시와 같다 (몸 전체를 뒤뚱이기)
    spriteMode = false;
    revealHarangi();
    baseScale = 1;
    harangi.scale.setScalar(1);
    upper = body;
    const dummy = () => new THREE.Group();
    legs.splice(0, legs.length, dummy(), dummy());
    arms.splice(0, arms.length, dummy(), dummy());
    eyes.splice(0, eyes.length, dummy(), dummy());
    head = dummy();
    tail = dummy();
    if (handFan) {
      body.add(handFan);
      handFan.scale.setScalar(0.6);
      handFan.position.set(-0.36, 0.62, 0.28);
    }
    headTop = MESH_H;
  }
  function startMesh() {
    if (dom && host.urls?.mesh) {
      gltf.load(host.urls.mesh, (r) => useMesh(r.scene), undefined, (e) => {
        host.emit({ type: 'error', message: `하랑이 메시 모형을 못 불러와 그림 하랑이를 씁니다: ${String(e)}` });
        startSprites();
      });
    } else startSprites();
  }
  const sprUrls = dom ? [host.urls?.hr_front, host.urls?.hr_side, host.urls?.hr_back] : [];
  if (dom && host.urls?.splat) startSplat(host.urls.splat);
  else startMesh();
  function startSprites() {
  if (sprUrls.every(Boolean)) {
    // 그림 3장을 먼저 불러온다. 하나라도 못 불러오면 전처럼 모형을 쓴다.
    let loaded = 0;
    let failed = false;
    sprUrls.forEach((url, i) => {
      texLoader.load(
        url!,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 4;
          sprTex[i] = t;
          try {
            sprNrm[i] = makeNormalTex(t.image as HTMLImageElement);
          } catch {
            sprNrm[i] = null; // 굴곡을 못 만들면 전처럼 평평하게 보인다
          }
          if (++loaded < 3 || failed || disposed) return;
          spriteMode = true;
          for (const c of harangi.children) c.visible = c === spr;
          sprMat.map = sprTex[0];
          sprU.nMap.value = sprNrm[0] ?? null;
          sprView = 0;
          sprMat.needsUpdate = true;
          headTop = SPR_H;
          baseScale = 1;
          harangi.scale.setScalar(1);
          revealHarangi();
        },
        undefined,
        () => {
          if (failed) return;
          failed = true;
          startModel();
        },
      );
    });
  } else startModel();
  }

  // ───────── 걷기 ─────────
  const pos = { ...START };
  let target: { x: number; z: number } | null = null;
  let yaw = 0.72; // 처음에는 카메라 쪽을 본다
  let idleT = 0; // 멈춘 뒤 지난 시간 (초)
  let walkT = 0;
  let blinkT = 2;
  let hopAt = -9;
  function blockedAt(x: number, z: number) {
    if (x < -HALF + 0.3 || x > HALF - 0.3 || z < -HALF + 0.3 || z > HALF - 0.3) return true;
    return layout.some((it) => {
      if (SIZE[it.kind].flat || SIZE[it.kind].wall) return false; // 깔개·벽 물건은 걸음을 막지 않는다
      const f = fp(it);
      return x > f.x0 - 0.25 && x < f.x1 + 0.25 && z > f.z0 - 0.25 && z < f.z1 + 0.25;
    });
  }

  // ───────── 날씨 ─────────
  let state: RoomState = { weather: 'day', doorReady: false, departing: false, editing: false };
  const skyCanvas = dom ? document.createElement('canvas') : null;
  const skyTex = skyCanvas ? new THREE.CanvasTexture(skyCanvas) : null;
  if (skyCanvas && skyTex) {
    skyCanvas.width = 2;
    skyCanvas.height = 256;
    skyTex.colorSpace = THREE.SRGBColorSpace;
    scene.background = skyTex;
  }
  function drawView() {
    if (!viewCanvas || !viewTex) return;
    const w = WEATHER[state.weather];
    const g = viewCanvas.getContext('2d')!;
    const S = 512;
    g.imageSmoothingEnabled = false;
    if (alleyImg?.naturalWidth) {
      const side = alleyImg.naturalWidth;
      g.drawImage(alleyImg, 0, alleyImg.naturalHeight * 0.3, side, side, 0, 0, S, S);
    } else {
      g.fillStyle = w.sky[1];
      g.fillRect(0, 0, S, S);
    }
    const tint = w.stars ? 'rgba(20,30,80,.62)' : w.snow ? 'rgba(235,242,255,.45)' : w.rain ? 'rgba(70,85,110,.42)' : w.clouds ? 'rgba(150,155,165,.3)' : state.weather === 'heat' ? 'rgba(255,150,40,.22)' : null;
    if (tint) { g.fillStyle = tint; g.fillRect(0, 0, S, S); }
    if (w.stars) { g.fillStyle = 'rgba(255,210,120,.85)'; for (const [x, y] of [[60, 300], [430, 290], [150, 360], [360, 355]]) g.fillRect(x, y, 22, 18); }
    if (w.rain) { g.strokeStyle = 'rgba(220,235,255,.8)'; g.lineWidth = 3; for (let i = 0; i < 60; i++) { const x = (i * 73) % S, y = (i * 118) % S; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + 28); g.stroke(); } }
    if (w.snow) { g.fillStyle = '#fff'; for (let i = 0; i < 80; i++) g.fillRect((i * 83) % S, (i * 131) % S, 6, 6); }
    viewTex.needsUpdate = true;
  }
  // 벽: 그림을 다 읽었으면 그림 벽, 아니면 단색 벽 + 입체 문·창·선반
  function applyWall() {
    const pic = drawWallPics(state.weather);
    wallMat.map = pic ? backPic!.t : null;
    wallMatL.map = pic ? leftPic!.t : null;
    wallMat.color.set(pic ? '#ffffff' : C.wall);
    wallMatL.color.set(pic ? '#ffffff' : C.wall);
    wallMat.needsUpdate = wallMatL.needsUpdate = true;
    for (const o of painted) o.visible = !pic;
  }

  // 바깥 효과: 비(선), 눈(점), 별, 구름
  const OUT = (x: number, z: number) => Math.abs(x) > 3.6 || Math.abs(z) > 3.6;
  const outsideXZ = () => {
    let x: number, z: number;
    do { x = (Math.random() * 2 - 1) * 10; z = (Math.random() * 2 - 1) * 10; } while (!OUT(x, z));
    return [x, z];
  };
  const RAIN_N = low ? 350 : 700;
  const rainPos = new Float32Array(RAIN_N * 6);
  for (let i = 0; i < RAIN_N; i++) { const [x, z] = outsideXZ(); const y = Math.random() * 14 - 3; rainPos.set([x, y, z, x - 0.05, y - 0.4, z], i * 6); }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#d6e6ff', transparent: true, opacity: 0.7 }));
  scene.add(rain);
  const dotTex = paint(32, 32, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill(); });
  const SNOW_N = low ? 250 : 500;
  const snowPos = new Float32Array(SNOW_N * 3);
  for (let i = 0; i < SNOW_N; i++) { const [x, z] = outsideXZ(); snowPos.set([x, Math.random() * 14 - 3, z], i * 3); }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPts = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.16, map: dotTex, transparent: true, alphaTest: 0.3, color: '#ffffff' }));
  scene.add(snowPts);
  const starPos = new Float32Array(400 * 3);
  for (let i = 0; i < 400; i++) { const a = Math.random() * Math.PI * 2, e = 0.15 + Math.random() * 1.2, r = 60; starPos.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3); }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.5, map: dotTex, transparent: true, alphaTest: 0.3, color: '#fffbe0', fog: false })); // 별은 멀어서 흐림에서 뺀다
  scene.add(stars);
  const clouds = new THREE.Group();
  scene.add(clouds);
  const cloudMat = toon({ color: '#ffffff' });
  for (let k = 0; k < 7; k++) {
    const c = new THREE.Group();
    const a = Math.PI + 0.72 + (k / 6 - 0.5) * 2.6, r = 12 + (k % 3) * 1.5; // 섬 뒤쪽에만 둔다
    c.position.set(Math.sin(a) * r, 1 + (k % 3) * 2, Math.cos(a) * r);
    c.userData.x0 = c.position.x;
    for (let j = 0; j < 4; j++) mesh(new THREE.SphereGeometry(0.7 + (j % 2) * 0.3, 12, 10), cloudMat, (j - 1.5) * 0.8, (j % 2) * 0.3, 0, c).castShadow = false;
    clouds.add(c);
  }

  // ───────── 하늘 손님 (B2): 낮엔 연·새, 밤엔 풍등. 방을 가리지 않게 섬 뒤쪽 하늘에만 둔다 ─────────
  const BACK_AZ = Math.PI + 0.72; // 처음 카메라 반대편 (섬 뒤쪽)
  const setBack = (v: THREE.Vector3, da: number, r: number, y: number) => v.set(Math.sin(BACK_AZ + da) * r, y, Math.cos(BACK_AZ + da) * r);
  const fliers = new THREE.Group();
  scene.add(fliers);

  // 연 2개 (방패연): 네모난 한지 + 가운데 둥근 구멍(방구멍) + 위쪽 색 동그라미(꼭지) + 아래 색 띠 + 대나무 살 + 줄
  // 바깥 묶음은 섬 쪽을 보고, 안쪽 몸통만 흔들린다
  type Kite = { g: THREE.Group; y0: number; body: THREE.Group; tail: THREE.Mesh[] };
  const kites: Kite[] = [];
  const KW = 0.34, KH = 0.44; // 연 가로·세로의 반
  const kiteShape = new THREE.Shape();
  kiteShape.moveTo(-KW, -KH);
  kiteShape.lineTo(KW, -KH);
  kiteShape.lineTo(KW, KH);
  kiteShape.lineTo(-KW, KH);
  kiteShape.closePath();
  const kiteHole = new THREE.Path();
  kiteHole.absarc(0, 0, 0.11, 0, Math.PI * 2, true);
  kiteShape.holes.push(kiteHole);
  const kitePaper = new THREE.ShapeGeometry(kiteShape, 16);
  const kiteSticks = new THREE.BufferGeometry().setFromPoints(
    [[-KW, KH, KW, -KH], [KW, KH, -KW, -KH], [0, KH, 0, -KH], [-KW, KH * 0.55, KW, KH * 0.55]].flatMap(([a, b, c, d]) => [new THREE.Vector3(a, b, 0.004), new THREE.Vector3(c, d, 0.004)]),
  );
  const paperMat = toon({ color: '#fbf3e4', side: THREE.DoubleSide });
  const stickMat = new THREE.LineBasicMaterial({ color: '#8a6a48' });
  for (const [da, y, color] of [[-0.16, 2.55, '#e0392c'], [0.2, 2.35, '#3a78c8']] as const) {
    const g = new THREE.Group();
    setBack(g.position, da, 9, y);
    g.lookAt(0, y, 0);
    const body = new THREE.Group();
    g.add(body);
    body.add(new THREE.Mesh(kitePaper, paperMat));
    const colorMat = toon({ color, side: THREE.DoubleSide });
    const knob = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), colorMat); // 꼭지
    knob.position.set(0, KH * 0.62, 0.002);
    body.add(knob);
    const skirt = new THREE.Mesh(new THREE.PlaneGeometry(KW * 2, 0.12), colorMat); // 아래 색 띠
    skirt.position.set(0, -KH + 0.06, 0.002);
    body.add(skirt);
    body.add(new THREE.LineSegments(kiteSticks, stickMat));
    body.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0.5, -6, 0.5)]), new THREE.LineBasicMaterial({ color: '#6a5a48' })));
    fliers.add(g);
    kites.push({ g, y0: y, body, tail: [] }); // 방패연은 꼬리가 없다
  }

  // 새: 삼각형 날개 두 장이 위아래로 펄럭이며 섬 뒤를 가로지른다
  const birdMat = toon({ color: '#3b3346', side: THREE.DoubleSide });
  const wing = (s: number) => new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -0.08), new THREE.Vector3(0, 0, 0.08), new THREE.Vector3(0.3 * s, 0, 0)]);
  type Bird = { g: THREE.Group; L: THREE.Mesh; R: THREE.Mesh; t: number; y: number };
  const birds: Bird[] = [];
  for (let i = 0; i < (low ? 2 : 3); i++) {
    const g = new THREE.Group();
    const L = new THREE.Mesh(wing(1), birdMat), R = new THREE.Mesh(wing(-1), birdMat);
    g.add(L, R);
    fliers.add(g);
    birds.push({ g, L, R, t: i * 0.31, y: 2.9 + i * 0.25 });
  }

  // 풍등 (날씨와 상관없이 늘 같은 모습): 아래가 좁고 위가 넓은 한지 주머니 + 아래 입구의 대나무 테 + 안쪽 불씨 + 부드러운 빛 무리
  // 빛 무리 그림은 숫자로 만든다 (캔버스·그림 파일 없음 → expo-gl 방식에서도 같다)
  const GLOW_N = 64;
  const glowData = new Uint8Array(GLOW_N * GLOW_N * 4);
  for (let y = 0; y < GLOW_N; y++) {
    for (let x = 0; x < GLOW_N; x++) {
      const d = Math.hypot(x - GLOW_N / 2 + 0.5, y - GLOW_N / 2 + 0.5) / (GLOW_N / 2);
      glowData.set([255, 255, 255, Math.round(Math.max(0, 1 - d) ** 2 * 255)], (y * GLOW_N + x) * 4);
    }
  }
  const glowTex = new THREE.DataTexture(glowData, GLOW_N, GLOW_N);
  glowTex.needsUpdate = true;

  const LANTERN_SHAPE = [[0.11, -0.2], [0.13, -0.1], [0.155, 0.05], [0.165, 0.16], [0.15, 0.22], [0.09, 0.255], [0.001, 0.265]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const lanternGeo = new THREE.LatheGeometry(LANTERN_SHAPE, 16);
  {
    // 아래(불 가까이)는 밝은 노랑 → 가운데 주황 → 위 진한 주홍
    const p = lanternGeo.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c0 = new THREE.Color('#fff4c8'), c1 = new THREE.Color('#ffb04a'), c2 = new THREE.Color('#d9542a'), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 0.2) / 0.465;
      if (t < 0.45) c.lerpColors(c0, c1, t / 0.45);
      else c.lerpColors(c1, c2, (t - 0.45) / 0.55);
      col.set([c.r, c.g, c.b], i * 3);
    }
    lanternGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const ringGeo = new THREE.TorusGeometry(0.11, 0.008, 4, 16);
  const flameGeo = new THREE.SphereGeometry(0.035, 8, 6);
  type Lantern = {
    g: THREE.Group;
    paper: THREE.MeshBasicMaterial;
    ring: THREE.MeshBasicMaterial;
    flame: THREE.MeshBasicMaterial;
    glow: THREE.SpriteMaterial;
    da: number;
    r: number;
    t: number;
    s: number;
  };
  const lanterns: Lantern[] = [];
  const LANTERN_N = low ? 4 : 7;
  for (let i = 0; i < LANTERN_N; i++) {
    const g = new THREE.Group();
    // 불빛이라 먼 거리 흐림(fog)에 묻히지 않게 한다
    const paper = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, fog: false });
    const ring = new THREE.MeshBasicMaterial({ color: '#5a3a22', transparent: true, fog: false });
    const flame = new THREE.MeshBasicMaterial({ color: '#fffbe0', transparent: true, fog: false });
    const glow = new THREE.SpriteMaterial({ map: glowTex, color: '#ffb347', transparent: true, depthWrite: false, fog: false }); // 하늘색에 더하지 않고 덮는다 (낮·눈 하늘에서도 같게)
    g.add(new THREE.Mesh(lanternGeo, paper));
    const rim = new THREE.Mesh(ringGeo, ring);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.2;
    g.add(rim);
    const f = new THREE.Mesh(flameGeo, flame);
    f.position.y = -0.17;
    g.add(f);
    const halo = new THREE.Sprite(glow);
    halo.scale.setScalar(1.6);
    halo.position.y = -0.02;
    g.add(halo);
    fliers.add(g);
    lanterns.push({
      g, paper, ring, flame, glow,
      da: -0.5 + (i / (LANTERN_N - 1)) * 1.0, // 화면 위쪽에 고르게 퍼진다
      r: 9, // 모두 같은 거리 → 화면에서 같은 크기로 보인다
      t: (i * 0.37) % 1, // 오르는 때가 겹치지 않게
      s: 1.1, // 모두 같은 크기
    });
  }

  // ───────── 들판: 앞마당(풀밭) 바깥을 넓은 잔디로 채운다. 멀리 갈수록 하늘색으로 흐려져 끝선이 안 보인다 ─────────
  const FIELD_Y = -0.305; // 앞마당 판 없이 들판이 곧 마당이다 (판 테두리가 선으로 보이던 문제)
  const fieldMat = toon({ color: '#6fb35e' });
  const field = mesh(new THREE.CircleGeometry(120, 48), fieldMat, 0, FIELD_Y, 0, scene);
  field.rotation.x = -Math.PI / 2;
  field.castShadow = false;
  // 흐림: 집(카메라에서 최대 약 26)보다 먼 들판을 하늘 아래쪽 색으로 흐린다. 화면 위쪽은 하늘로 남는다.
  // 거리는 확대·축소에 맞춰 frame()에서 카메라 거리 + 5 ~ + 18로 옮긴다. 색은 applyWeather가 맞춘다.
  const fog = new THREE.Fog('#d8f0ff', 27, 40);
  scene.fog = fog;

  // 장식 [창작 후보 1]: 마당 앞 모서리(카메라 쪽)에서 화면 아래로 이어지는 디딤돌 + 꽃 무리
  const stoneMat = M('#cfc4b2');
  const FRONT = new THREE.Vector2(Math.SQRT1_2, Math.SQRT1_2); // 마당 앞 모서리 방향 (+x, +z)
  for (let k = 0; k < 7; k++) {
    const d = 6.6 + k * 1.15, side = (k % 2 ? 1 : -1) * 0.28;
    mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.04, 10), stoneMat, FRONT.x * d - FRONT.y * side, FIELD_Y + 0.03, FRONT.y * d + FRONT.x * side, scene).castShadow = false;
  }
  const FLOWER_COLORS = ['#f6c34a', '#ffffff', '#f2a99a', '#e0392c'];
  const flowerGeo = new THREE.SphereGeometry(0.07, 8, 6);
  for (let k = 0; k < (low ? 8 : 14); k++) {
    const a = 0.72 + (((k * 0.618) % 1) - 0.5) * 2.4; // 카메라 쪽 반원 안에 고르게
    const r = 7 + ((k * 37) % 9);
    const cx = Math.sin(a) * r, cz = Math.cos(a) * r;
    for (let j = 0; j < 3; j++) mesh(flowerGeo, M(FLOWER_COLORS[(k + j) % 4]), cx + j * 0.16, FIELD_Y + 0.05, cz + (j % 2) * 0.12, scene).castShadow = false;
  }

  // 하늘 그러데이션: 화면 맨 아래가 아니라 지평선(들판 끝) 높이에서 아래색(sky[1])에 닿게 한다.
  // 멀리 있는 들판은 안개로 sky[1]이 되므로, 그 위 하늘이 아직 진한 색이면 경계가 선으로 보인다 (2026-12-04 폰 밤 화면에서 확인).
  let skyH = -1; // 지금 칠한 지평선 높이 (0 = 화면 위, 1 = 화면 아래)
  const skyFwd = new THREE.Vector3(), skyFar = new THREE.Vector3();
  function horizonY() {
    // 카메라가 보는 쪽으로 멀리 있는 들판 끝 점을 화면에 투영한다
    camera.getWorldDirection(skyFwd);
    skyFwd.y = 0;
    skyFwd.normalize();
    skyFar.copy(camera.position).addScaledVector(skyFwd, 115);
    skyFar.y = FIELD_Y;
    skyFar.project(camera);
    return (1 - skyFar.y) / 2;
  }
  function drawSky(h: number) {
    if (!skyCanvas || !skyTex) return;
    const w = WEATHER[state.weather];
    const sg = skyCanvas.getContext('2d')!;
    const gr = sg.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, w.sky[0]);
    gr.addColorStop(Math.min(1, Math.max(0.05, h)), w.sky[1]); // 지평선부터 아래는 안개색과 같게
    sg.fillStyle = gr;
    sg.fillRect(0, 0, 2, 256);
    skyTex.needsUpdate = true;
    skyH = h;
  }

  let flash = 0;
  let nextFlash = 3;

  function applyWeather() {
    const id = state.weather;
    const w = WEATHER[id];
    if (skyCanvas && skyTex) drawSky(horizonY());
    else scene.background = new THREE.Color(w.sky[1]);
    hemi.color.set(w.hemi[0]);
    hemi.groundColor.set(w.hemi[1]);
    hemiBase = hemi.intensity = w.hemi[2];
    sun.color.set(w.sun[0]);
    sun.intensity = w.sun[1];
    indoor.intensity = w.indoor;
    rain.visible = !!w.rain;
    snowPts.visible = !!w.snow;
    stars.visible = !!w.stars;
    clouds.visible = !!w.clouds;
    if (w.clouds) cloudMat.color.set(w.clouds);
    for (const k of kites) k.g.visible = id === 'day' || id === 'heat' || id === 'cloudy';
    for (const b of birds) b.g.visible = id === 'day' || id === 'heat' || id === 'cloudy' || id === 'snow';
    fieldMat.color.set(w.snow ? '#e4ebf1' : id === 'heat' ? '#9cae52' : '#6fb35e');
    (scene.fog as THREE.Fog).color.set(w.sky[1]); // 하늘 아래쪽 색과 맞춘다
    bushMat.color.set(w.snow ? '#dfe8ee' : '#5fae52');
    for (const l of lampLights) {
      if (l.light) l.light.intensity = w.lamp;
      for (const m of l.mats) m.emissiveIntensity = w.lamp > 0 ? Math.min(1.2, w.lamp / 6) : 0;
    }
    drawView();
    applyWall();
  }
  addInk(room);
  applyWeather();

  // ───────── 카메라 (직접 돌리기: 끌면 돌고, 두 손가락·휠로 확대) ─────────
  const HOME = { az: 0.72, polar: 0.98, target: new THREE.Vector3(-0.2, 0.4, -0.2) };
  const HOME_ZOOM = 0.62; // 처음 거리 = 방이 화면 폭에 딱 맞는 거리 × 0.62 (작을수록 크게 보임)
  // p1: 가장 낮은 카메라 (1.42 ≈ 바닥에서 8° 위, 거의 눈높이로 정면을 볼 수 있다. 2026-12-03 1.15(24°)에서 낮춤. 바닥 아래는 못 본다)
  const LIM = { az0: -0.2, az1: 1.75, p0: 0.45, p1: 1.42 };
  const cam = { az: HOME.az, polar: HOME.polar, dist: 30 * HOME_ZOOM, wantAz: HOME.az, wantPolar: HOME.polar, wantDist: 30 * HOME_ZOOM };
  let fitD = 30;
  let viewW = 1;
  let viewH = 1;
  function placeCamera() {
    const s = Math.sin(cam.polar);
    camera.position.set(s * Math.sin(cam.az), Math.cos(cam.polar), s * Math.cos(cam.az)).multiplyScalar(cam.dist).add(HOME.target);
    camera.lookAt(HOME.target);
  }

  // ───────── 입력 ─────────
  const keys = new Set<RoomDir>();
  const pointers = new Map<number, { x: number; y: number }>();
  let press: { id: number; x: number; y: number; t: number; moved: boolean } | null = null;
  let pinch: { d: number; dist: number } | null = null;
  const ray = new THREE.Raycaster();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const twoDist = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  function tap(x: number, y: number) {
    if (state.editing) {
      // 꾸미기 중에는 누른 물건을 고르기만 한다 (장부·게임·문으로 가지 않음)
      select(itemAt(x, y)?.id ?? null);
      return;
    }
    ray.setFromCamera(new THREE.Vector2((x / viewW) * 2 - 1, -(y / viewH) * 2 + 1), camera);
    const hits = ray.intersectObjects([harangi, itemsGroup, doorHit], true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.tap) o = o.parent;
      const what = o?.userData.tap as 'book' | 'game' | 'door' | 'harangi' | undefined;
      if (!what) continue;
      if (what === 'harangi') {
        hopAt = performance.now() / 1000;
        target = null;
      }
      host.emit({ type: what });
      return;
    }
    if (state.departing) return;
    const at = ray.ray.intersectPlane(floorPlane, new THREE.Vector3());
    if (at) target = { x: THREE.MathUtils.clamp(at.x, -HALF + 0.3, HALF - 0.3), z: THREE.MathUtils.clamp(at.z, -HALF + 0.3, HALF - 0.3) };
  }

  // ───────── 꾸미기 ─────────
  // 물건을 누르면 고르고(바닥에 노란 판), 끌면 0.25칸 단위로 옮긴다. 방 밖·겹침·문 앞은 막는다.
  let selected: string | null = null;
  let snapshot: Item[] = []; // 꾸미기를 시작할 때 배치 (되돌리기용)
  let drag: { id: number; item: string; dx: number; dz: number } | null = null;
  const SNAP = 0.25;
  const pickMat = new THREE.MeshBasicMaterial({ color: '#fff06a', transparent: true, opacity: 0.85, depthWrite: false, fog: false });
  const pick = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), pickMat);
  pick.rotation.x = -Math.PI / 2;
  pick.position.y = 0.03;
  pick.renderOrder = 2;
  pick.visible = false;
  scene.add(pick);
  const aim = (x: number, y: number) => ray.setFromCamera(new THREE.Vector2((x / viewW) * 2 - 1, -(y / viewH) * 2 + 1), camera);
  const floorAt = (x: number, y: number) => {
    aim(x, y);
    return ray.ray.intersectPlane(floorPlane, new THREE.Vector3());
  };
  const itemAt = (x: number, y: number) => {
    aim(x, y);
    for (const h of ray.intersectObject(itemsGroup, true)) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.item) o = o.parent;
      if (o) {
        const id = o.userData.item as string;
        return layout.find((it) => it.id === id) ?? null;
      }
    }
    return null;
  };
  const overlap = (a: Footprint, b: Footprint) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
  const DOOR_ZONE: Footprint = { x0: DOOR_FRONT.x - 0.5, x1: DOOR_FRONT.x + 0.5, z0: DOOR_FRONT.z - 0.5, z1: DOOR_FRONT.z + 0.5 };
  function fits(it: Item) {
    const f = fp(it);
    if (SIZE[it.kind].wall) {
      // 벽 물건: 벽 구간 안에서 다른 벽 물건과만 겹치지 않으면 된다
      return it.rot === 0 && f.x0 >= WALL_X0 - 0.001 && f.x1 <= WALL_X1 + 0.001 && layout.every((o) => o.id === it.id || !SIZE[o.kind].wall || !overlap(f, fp(o)));
    }
    if (f.x0 < -HALF + 0.05 || f.x1 > HALF - 0.05 || f.z0 < -HALF + 0.05 || f.z1 > HALF - 0.05) return false; // 방 밖
    if (SIZE[it.kind].flat) return true; // 깔개는 다른 물건 밑에 깔려도 된다
    if (overlap(f, DOOR_ZONE)) return false; // 문 앞은 비워 둔다 (출발 길)
    return layout.every((o) => o.id === it.id || SIZE[o.kind].flat || SIZE[o.kind].wall || !overlap(f, fp(o)));
  }
  function place(it: Item) {
    place0(it);
    if (selected === it.id) {
      const f = fp(it);
      pick.scale.set(f.x1 - f.x0 + 0.4, f.z1 - f.z0 + 0.4, 1);
      pick.position.set(it.x, 0.03, SIZE[it.kind].wall ? WALL_Z + 0.3 : it.z); // 벽 물건은 벽 앞 바닥에 깐다
    }
  }
  function select(id: string | null) {
    selected = id;
    const it = layout.find((o) => o.id === id);
    pick.visible = !!it;
    if (it) place(it);
    host.emit({ type: 'select', id: it?.id ?? null, kind: it?.kind ?? null });
  }
  function dragTo(x: number, y: number) {
    if (!drag) return;
    const d = drag;
    const it = layout.find((o) => o.id === d.item);
    const at = floorAt(x, y);
    if (!it || !at) return;
    const next = { ...it, x: Math.round((at.x - d.dx) / SNAP) * SNAP, z: SIZE[it.kind].wall ? it.z : Math.round((at.z - d.dz) / SNAP) * SNAP }; // 벽 물건은 좌우로만
    if ((next.x !== it.x || next.z !== it.z) && fits(next)) {
      Object.assign(it, next);
      place(it);
    }
  }
  // 빈자리 찾기: 방 가운데에서 가까운 칸부터. 하랑이가 서 있는 자리는 피한다
  function freeSpot(kind: Kind): Item | null {
    const id = `${kind}_${++serial}`;
    const cells: [number, number][] = [];
    if (SIZE[kind].wall) {
      for (let x = WALL_X0 + SIZE[kind].w / 2; x <= WALL_X1 - SIZE[kind].w / 2 + 0.001; x += SNAP) cells.push([Math.round(x / SNAP) * SNAP, WALL_Z]);
    } else {
      for (let x = -2.5; x <= 2.5; x += SNAP) for (let z = -2.5; z <= 2.5; z += SNAP) cells.push([x, z]);
      cells.sort((a, b) => Math.hypot(a[0] - 0.5, a[1] - 0.5) - Math.hypot(b[0] - 0.5, b[1] - 0.5));
    }
    for (const [x, z] of cells) {
      const it: Item = { id, kind, x, z, rot: 0 };
      const f = fp(it);
      const onHarangi = !SIZE[kind].wall && !SIZE[kind].flat && pos.x > f.x0 - 0.3 && pos.x < f.x1 + 0.3 && pos.z > f.z0 - 0.3 && pos.z < f.z1 + 0.3;
      if (!onHarangi && fits(it)) return it;
    }
    return null;
  }
  // 새로 만든 등은 지금 날씨의 밝기를 바로 받는다 (밤에 넣으면 바로 켜진다)
  function lightUp(id: string) {
    const lamp = WEATHER[state.weather].lamp;
    for (const l of lampLights) {
      if (l.g !== nodes.get(id)) continue;
      if (l.light) l.light.intensity = lamp;
      for (const m of l.mats) m.emissiveIntensity = lamp > 0 ? Math.min(1.2, lamp / 6) : 0;
    }
  }
  function editAction(a: RoomEditAction) {
    if (a.startsWith('add:')) {
      if (layout.length >= ROOM_MAX_ITEMS) return host.emit({ type: 'editNote', note: 'full' });
      const it = freeSpot(a.slice(4) as Kind);
      if (!it) return host.emit({ type: 'editNote', note: 'noSpace' });
      layout.push(it);
      makeNode(it);
      lightUp(it.id);
      select(it.id);
      return;
    }
    if (a === 'remove') {
      const it = layout.find((o) => o.id === selected);
      if (!it) return;
      if (ROOM_LOCKED.includes(it.kind)) return host.emit({ type: 'editNote', note: 'locked' });
      layout.splice(layout.indexOf(it), 1);
      dropNode(it.id);
      select(null);
      return;
    }
    if (a === 'rotate') {
      const it = layout.find((o) => o.id === selected);
      if (!it || SIZE[it.kind].wall) return; // 벽 물건은 돌리지 않는다
      // 그 자리에서 안 맞으면 90°씩 더 돌려 본다
      for (let k = 1; k <= 3; k++) {
        const next = { ...it, rot: (it.rot + k) % 4 };
        if (fits(next)) {
          Object.assign(it, next);
          place(it);
          return;
        }
      }
    } else if (a === 'cancel') {
      // 꾸미기 중에 넣은 물건은 치우고, 뺀 물건은 다시 만든다
      for (const id of [...nodes.keys()]) if (!snapshot.some((o) => o.id === id)) dropNode(id);
      layout.splice(0, layout.length, ...snapshot.map((o) => ({ ...o })));
      for (const it of layout) {
        if (!nodes.has(it.id)) {
          makeNode(it);
          lightUp(it.id);
        }
        place(it);
      }
    } else host.emit({ type: 'layout', items: layout.map((it) => ({ ...it })) });
  }
  // 저장한 배치로 방을 다시 꾸민다. 서버는 겹침을 보지 않으므로 여기 규칙(fits)으로 다시 걸러,
  // 맞지 않는 물건은 뺀다. 탁자·게임 상자는 먼저 그대로 놓는다 (기본 자리부터 벽에 붙어 있어 옮기기 규칙으로는 안 맞는다).
  // 탁자·게임 상자가 하나씩 있지 않으면 기본 배치를 쓴다.
  function setLayout(items: RoomItem[]) {
    if (state.editing) return;
    for (const it of layout) dropNode(it.id);
    layout.splice(0, layout.length);
    const locked = (k: Kind) => ROOM_LOCKED.includes(k);
    for (const src of [...items.filter((o) => locked(o.kind)), ...items.filter((o) => !locked(o.kind))]) {
      if (layout.length >= ROOM_MAX_ITEMS || !(src.kind in BUILD) || layout.some((o) => o.id === src.id)) continue;
      const it: Item = { id: src.id, kind: src.kind, x: src.x, z: src.z, rot: ((src.rot % 4) + 4) % 4 };
      if (locked(it.kind) && layout.some((o) => o.kind === it.kind)) continue; // 하나씩만
      layout.push(it);
      if (!locked(it.kind) && !fits(it)) layout.pop();
    }
    if (!ROOM_LOCKED.every((k) => layout.filter((it) => it.kind === k).length === 1)) layout.splice(0, layout.length, ...ITEMS.map((it) => ({ ...it })));
    for (const it of layout) {
      makeNode(it);
      lightUp(it.id);
    }
    serial = Math.max(0, ...layout.map((it) => Number(it.id.split('_')[1]) || 0)); // 새 물건 번호가 겹치지 않게
    if (blockedAt(pos.x, pos.z)) Object.assign(pos, START); // 물건이 하랑이 자리에 오면 처음 자리로
  }

  // ───────── 꾸미기 목록 그림: 물건 3D 모형을 작은 사진으로 찍는다 ─────────
  // 웹·WebView(dom)만 찍는다. GL 방식은 사진을 꺼낼 수 없어 목록이 이름 글자로 나온다.
  function makeThumbs(): Partial<Record<Kind, string>> {
    const out: Partial<Record<Kind, string>> = {};
    if (!dom || typeof document === 'undefined') return out;
    const S = 128;
    const rt = new THREE.WebGLRenderTarget(S, S);
    rt.texture.colorSpace = THREE.SRGBColorSpace; // 화면과 같은 색으로 찍는다
    const ts = new THREE.Scene();
    ts.add(new THREE.HemisphereLight('#ffffff', '#c9a27a', 2.2));
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.6);
    keyLight.position.set(3, 5, 4);
    ts.add(keyLight);
    const tc = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    const dir = new THREE.Vector3(Math.sin(0.72), 0.55, Math.cos(0.72)).normalize(); // 방을 보는 방향과 같게
    const buf = new Uint8Array(S * S * 4);
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g2 = cv.getContext('2d')!;
    const img = g2.createImageData(S, S);
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    renderer.setClearColor('#000000', 0); // 투명 배경
    for (const kind of ROOM_ADDABLE) {
      const g = new THREE.Group();
      BUILD[kind](g);
      addInk(g);
      for (let i = lampLights.length - 1; i >= 0; i--) if (lampLights[i].g === g) lampLights.splice(i, 1); // 사진용 등은 밤 밝기 목록에 넣지 않는다
      ts.add(g);
      const box = new THREE.Box3().setFromObject(g);
      const c = box.getCenter(new THREE.Vector3());
      const r = box.getSize(new THREE.Vector3()).length() / 2;
      tc.position.copy(c).addScaledVector(dir, (r / Math.sin(THREE.MathUtils.degToRad(15))) * 1.05);
      tc.lookAt(c);
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(ts, tc);
      renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf);
      for (let y = 0; y < S; y++) img.data.set(buf.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); // 위아래를 뒤집는다
      g2.putImageData(img, 0, 0);
      out[kind] = cv.toDataURL('image/png');
      ts.remove(g);
      g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevClear, prevAlpha);
    rt.dispose();
    return out;
  }

  // ───────── 매 프레임 ─────────
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  let last = -1;
  let doorFired = false;
  let wasDeparting = false;
  let fade = 1; // 출발 때 문에서 작아지며 사라짐 1 → 0
  let departedSent = false;
  let readySent = false;
  let lastAnchors = '';
  const project = (x: number, y: number, z: number): RoomPoint => {
    const v = new THREE.Vector3(x, y, z).project(camera);
    if (v.z > 1 || v.x < -1.2 || v.x > 1.2 || v.y < -1.2 || v.y > 1.2) return null;
    return { x: Math.round(((v.x + 1) / 2) * viewW), y: Math.round(((1 - v.y) / 2) * viewH) };
  };

  // 꾸미기 중 고른 물건 꼭대기 바로 위 (화면이 [돌리기]·[빼기]를 겹쳐 그린다)
  const pickBox = new THREE.Box3();
  function pickAnchor(): RoomPoint {
    const it = layout.find((o) => o.id === selected);
    const g = it && nodes.get(it.id);
    if (!it || !g) return null;
    const top = pickBox.setFromObject(g).max.y;
    return project(it.x, top + 0.15, SIZE[it.kind].wall ? WALL_Z : it.z);
  }

  // ───────── 점 하랑이 테두리 ─────────
  // 점 모형에는 면이 없어 껍질을 씌우는 테두리를 못 쓴다 → 화면에서 그린다.
  // ① 가림판(maskRT)에 방의 깊이만 먼저 적고(색은 안 칠함) ② 그 위에 하랑이 점만 그린다 → 가구에 가려진 부분은 빠진 "보이는 하랑이 모양"이 남는다.
  // ③ 화면의 각 점에서 둘레 OUTLINE_PX 안에 하랑이가 있는데 그 자리는 비어 있으면 검게 칠한다 → 몸 바로 바깥에 선이 생긴다.
  // ④ 몸 안쪽 선: 팔처럼 몸통에 붙은 부분은 바깥 윤곽이 아니라 ③으로는 선이 안 생긴다 (2026-12-03).
  //    팔 점에는 눈에 거의 안 띄는 표시 색이 있다 (scripts/tint_splat.mjs). 가림판의 색으로 팔을 알아보고,
  //    팔이 아닌 자리 바로 옆(EDGE_PX)에 팔이 있으면 검게 칠한다 → 조끼 앞이든 빨간 몸 앞이든 팔 한 바퀴에 선.
  //    색 경계 전체에 선을 그으면 얼굴 둘레에도 생겨서 팔만 고른다 (얼굴 선은 빼 달라는 사용자 요청, 2026-12-03).
  const OUTLINE_PX = 2.5; // 테두리 굵기 (화면 점 단위, 기기 배율을 곱한다)
  const EDGE_PX = 1.5; // 몸 안쪽 선 굵기
  let maskRT: THREE.WebGLRenderTarget | null = null;
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });
  const outlineMat = new THREE.ShaderMaterial({
    uniforms: { mask: { value: null as THREE.Texture | null }, px: { value: new THREE.Vector2() }, epx: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D mask; uniform vec2 px; uniform vec2 epx; varying vec2 vUv;
      // 팔인지: 팔의 빨간 털 점에는 파랑을 0.04 올린 표시가 있다 (scripts/tint_splat.mjs).
      // 몸의 빨간 털은 파랑 - 초록이 0 안팎, 팔은 약 0.04 → 그 사이(0.016)로 가른다
      bool isArm(vec2 p) {
        vec4 c = texture2D(mask, p);
        vec3 k = c.rgb / max(c.a, 0.001);
        return c.a > 0.6 && k.r - k.g > 0.55 && k.b - k.g > 0.016;
      }
      void main() {
        float a = texture2D(mask, vUv).a;
        float m = 0.0;
        for (int i = 0; i < 16; i++) {
          float t = 6.2831853 * float(i) / 16.0;
          m = max(m, texture2D(mask, vUv + vec2(cos(t), sin(t)) * px).a);
        }
        float inside = smoothstep(0.35, 0.65, a);
        float ring = smoothstep(0.35, 0.65, m) * (1.0 - inside);
        float edge = 0.0;
        // 팔이 아닌 하랑이 자리(조끼·빨간 몸 등) 바로 옆에 팔이 있으면 검게 → 팔 한 바퀴에 선이 생긴다
        if (inside > 0.9 && !isArm(vUv)) {
          for (int i = 0; i < 8; i++) {
            float t = 6.2831853 * float(i) / 8.0;
            if (isArm(vUv + vec2(cos(t), sin(t)) * epx)) edge = 1.0;
          }
        }
        gl_FragColor = vec4(0.0, 0.0, 0.0, max(ring, edge));
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const outlineQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), outlineMat);
  outlineQuad.frustumCulled = false;
  const outlineCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const drawSize = new THREE.Vector2();
  function drawSplatOutline() {
    if (!splatMode || !splatViewer || !harangi.visible) return;
    renderer.getDrawingBufferSize(drawSize);
    if (!maskRT || maskRT.width !== drawSize.x || maskRT.height !== drawSize.y) {
      maskRT?.dispose();
      maskRT = new THREE.WebGLRenderTarget(drawSize.x, drawSize.y, { type: THREE.HalfFloatType });
      outlineMat.uniforms.mask.value = maskRT.texture;
    }
    outlineMat.uniforms.px.value.set((OUTLINE_PX * renderer.getPixelRatio()) / drawSize.x, (OUTLINE_PX * renderer.getPixelRatio()) / drawSize.y);
    outlineMat.uniforms.epx.value.set((EDGE_PX * renderer.getPixelRatio()) / drawSize.x, (EDGE_PX * renderer.getPixelRatio()) / drawSize.y);
    const prevTarget = renderer.getRenderTarget();
    const prevAuto = renderer.autoClear;
    const prevBg = scene.background;
    const prevClear = renderer.getClearAlpha();
    const prevColor = renderer.getClearColor(new THREE.Color());
    renderer.setRenderTarget(maskRT);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    // ① 방의 깊이만 (하늘 배경·하랑이는 빼고)
    scene.background = null;
    scene.overrideMaterial = depthOnly;
    splatViewer.visible = false;
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = prevBg;
    splatViewer.visible = true;
    // ② 하랑이 점만 (방 깊이에 가려지는 부분은 빠진다)
    renderer.autoClear = false;
    renderer.render(splatViewer, camera);
    // ③ 화면에 테두리만 겹쳐 그린다
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevColor, prevClear);
    renderer.render(outlineQuad, outlineCam);
    renderer.autoClear = prevAuto;
  }

  function frame(now: number) {
    if (disposed) return;
    const dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;

    // 출발이 풀리면 처음 자리로
    if (wasDeparting && !state.departing) {
      Object.assign(pos, START);
      target = null;
      fade = 1;
      departedSent = false;
      harangi.visible = !loadingReal; // 진짜 모형이 아직이면 임시 모형은 계속 숨긴다
    }
    if (!state.doorReady && !state.departing) doorFired = false;
    wasDeparting = state.departing;

    // 걷기 방향 (화면 기준: 위 = 카메라가 보는 쪽)
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    right.crossVectors(fwd, camera.up).normalize();
    let vx = 0;
    let vz = 0;
    if (state.departing) target = { ...DOOR_FRONT };
    const ky = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0);
    const kx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    if (!state.departing && (kx || ky)) {
      vx = fwd.x * ky + right.x * kx;
      vz = fwd.z * ky + right.z * kx;
      target = null;
    } else if (target) {
      vx = target.x - pos.x;
      vz = target.z - pos.z;
      if (Math.hypot(vx, vz) < 0.06) {
        target = state.departing ? target : null;
        vx = vz = 0;
      }
    }
    const len = Math.hypot(vx, vz);
    const moving = len > 0;
    if (moving) {
      const m = Math.min(SPEED * dt, target ? len : Infinity);
      const nx = pos.x + (vx / len) * m;
      const nz = pos.z + (vz / len) * m;
      const ox = pos.x;
      const oz = pos.z;
      if (!blockedAt(nx, pos.z)) pos.x = nx;
      if (!blockedAt(pos.x, nz)) pos.z = nz;
      if (target && !state.departing && pos.x === ox && pos.z === oz) target = null;
      let d = Math.atan2(vx, vz) - yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw += d * Math.min(1, dt * 12);
    }
    walkT = moving ? walkT + dt : 0;
    // 모형 하랑이는 멈추고 0.6초 뒤 카메라 쪽으로 천천히 돌아선다 → 카메라를 어디로 돌려도 얼굴이 보인다 (2026-12-03)
    // (그림 하랑이는 따로 늘 카메라를 본다. 문으로 나가는 중에는 돌아서지 않는다)
    idleT = moving ? 0 : idleT + dt;
    if (meshMode && !state.departing && idleT > 0.6) {
      const d = Math.atan2(Math.sin(cam.az - yaw), Math.cos(cam.az - yaw)); // 카메라 쪽과의 각 차이 (-180°~180°)
      yaw += d * Math.min(1, dt * 3);
    }

    // 문: 출발 준비 중 문 앞에 닿으면 출발, 출발 중 문 앞에 닿으면 작아지며 사라진다
    const nearDoor = Math.hypot(pos.x - DOOR_FRONT.x, pos.z - DOOR_FRONT.z);
    if (state.doorReady && !state.departing && !doorFired && nearDoor < 0.45) {
      doorFired = true;
      host.emit({ type: 'door' });
    }
    if (state.departing && nearDoor < 0.12) {
      yaw += (-Math.PI / 2 - yaw) * Math.min(1, dt * 8); // 문 쪽으로 돌아선다
      fade = Math.max(0, fade - dt / 0.5);
      if (fade === 0 && !departedSent) {
        departedSent = true;
        harangi.visible = false;
        host.emit({ type: 'departed' });
      }
    }

    // 하랑이 몸짓
    const sw = Math.sin(walkT * 11);
    legs[0].rotation.x = moving ? sw * 0.6 : 0;
    legs[1].rotation.x = moving ? -sw * 0.6 : 0;
    const armSw = moving ? sw * 0.55 : Math.sin(now / 700) * 0.05;
    arms[0].rotation.set(-armSw, 0, -0.35);
    arms[1].rotation.set(armSw, 0, 0.35);
    const hot = state.weather === 'heat';
    if (hot && handFan) arms[0].rotation.set(-1.15, 0, -0.15); // 부채를 든 팔
    if (handFan) {
      handFan.visible = hot;
      handFan.rotation.y = Math.sin(now / (moving ? 140 : 380)) * 0.3;
    }
    upper.position.y = moving ? Math.abs(sw) * 0.06 : Math.max(0, Math.sin(now / 700)) * 0.015;
    upper.scale.set(1 - (moving ? 0 : Math.sin(now / 700) * 0.01), moving ? 1 - Math.abs(sw) * 0.03 : 1 + Math.sin(now / 700) * 0.018, 1);
    upper.rotation.z = moving ? sw * 0.035 : Math.sin(now / 1600) * 0.025;
    if (meshMode) {
      // 한 덩어리 모형: 다리 대신 몸 전체를 좌우로 뒤뚱이며 걷고, 걸을 때 앞으로 살짝 숙인다
      upper.rotation.z = moving ? sw * 0.09 : Math.sin(now / 1600) * 0.025;
      upper.rotation.x = moving ? 0.06 : 0;
      upper.rotation.y = moving ? sw * 0.05 : 0;
    }
    for (const m of furMats) m.envMapIntensity = 0.05 + hemi.intensity * 0.18;
    tail.rotation.z = Math.sin(now / (moving ? 160 : 600)) * (moving ? 0.25 : 0.12);
    head.rotation.z = moving ? sw * 0.04 : Math.sin(now / 1300) * 0.03;
    blinkT -= dt;
    const blink = blinkT < 0.12 && blinkT > 0;
    if (blinkT <= 0) blinkT = 2.5 + Math.random() * 2.5;
    eyes.forEach((e) => (e.scale.y = blink ? 0.15 : 1));
    const ht = now / 1000 - hopAt;
    harangi.position.set(pos.x, ht < 0.35 ? Math.sin((ht / 0.35) * Math.PI) * 0.22 : 0, pos.z);
    if (ht < 2.4) arms[1].rotation.set(0, 0, 2.5 + Math.sin(now / 110) * 0.35); // 누르면 손 흔들기
    harangi.rotation.y = yaw;
    harangi.scale.setScalar(baseScale * (0.3 + 0.7 * fade));
    if (spriteMode) {
      // 카메라 쪽을 0으로 본 하랑이의 향한 각: 앞(0) · 옆(±90°) · 뒤(180°)
      const a = Math.atan2(Math.sin(yaw - cam.az), Math.cos(yaw - cam.az));
      const ca = Math.cos(a);
      const view = ca > 0.55 ? 0 : ca < -0.55 ? 2 : 1;
      if (view !== sprView) {
        if (sprView >= 0) sprTurn = 0; // 앞·옆·뒤가 바뀌면 몸을 돌리는 것처럼 폭을 잠깐 좁혔다 편다
        sprView = view;
        sprMat.map = sprTex[view];
        sprMat.needsUpdate = true;
        sprU.nMap.value = sprNrm[view] ?? null;
      }
      const flip = view === 1 && Math.sin(a) > 0 ? -1 : 1; // 오른쪽을 볼 때는 옆모습을 뒤집는다
      spr.rotation.order = 'YXZ';
      // 부모(하랑이)의 돌림을 지워서 그림이 늘 카메라를 본다.
      // 걷는 쪽으로 몸을 트는 동작은 뺐다: 둥글게 휜 판을 틀면 몸이 옆으로 휘어 보였다 (2026-12-03 사용자 지적)
      spr.rotation.y = cam.az - yaw;
      // 위에서 내려다보는 카메라 쪽으로 그림을 조금 눕혀서, 납작하게 눌려 보이지 않게 한다 (발끝이 축)
      spr.rotation.x = -(Math.PI / 2 - cam.polar) * 0.75;
      sprTurn = Math.min(1, sprTurn + dt / 0.16);
      // 걷기: 통통 튀지 않고, 다리를 번갈아 내딛으며 몸이 좌우로 아주 조금 기운다
      sprAmp += ((moving ? 1 : 0) - sprAmp) * Math.min(1, dt * 8);
      if (moving) sprPhase += dt * 9;
      walkSprite(view, now);
      spr.position.y = -0.008 * sprAmp * Math.abs(Math.cos(sprPhase)); // 두 발이 땅에 닿을 때 아주 살짝 내려앉음
      const breath = 1 + Math.sin(now / 700) * 0.01 * (1 - sprAmp);
      const turn = 0.45 + 0.55 * Math.sin((sprTurn * Math.PI) / 2);
      sprMesh.scale.set(SPR_H * SPR_ASPECT * flip * turn, SPR_H * breath, 1);
      // 몸은 늘 똑바로: 걸을 때 좌우로 기울이던 동작도 옆으로 휘어 보여서 뺐다 (2026-12-03 사용자 지적). 다리·팔·꼬리만 움직인다
      sprMesh.rotation.z = 0;
      sprMat.color.setScalar(Math.min(1, 0.4 + hemi.intensity * 0.55)); // 날씨(밤·비)에 따라 조금 어둡게
      // 빛 방향(해 + 위에서 오는 하늘빛)을 그림 판 기준으로 바꿔 넘긴다. 해가 약한 날(밤·비)은 입체감도 약하게
      if (sprU.nMap.value) {
        sprMesh.updateWorldMatrix(true, false);
        sprMesh.getWorldQuaternion(sprQ).invert();
        sprLight.copy(sun.position).normalize().multiplyScalar(sun.intensity);
        sprLight.y += hemi.intensity * 0.8;
        sprLight.applyQuaternion(sprQ).normalize();
        if (flip < 0) sprLight.x = -sprLight.x;
        sprU.uL.value.copy(sprLight);
        // 입체감 세기: 앞·옆·뒤 모두 같게 (2026-12-03 사용자 요청으로 앞 → 뒤 → 옆 차례로 세게 올림)
        sprU.uStr.value = THREE.MathUtils.clamp(0.3 + sun.intensity * 0.15, 0.3, 0.6) * 2.5;
        sprU.uSpec.value = 0.18 * THREE.MathUtils.clamp(sun.intensity / 1.9, 0, 1);
      } else sprU.uStr.value = 0;
    }

    // 비·눈·구름·번개
    const w = WEATHER[state.weather];
    if (rain.visible && w.rain) {
      const p = rainGeo.attributes.position.array as Float32Array;
      const sp = w.rain * dt;
      for (let i = 0; i < RAIN_N; i++) { const o = i * 6; p[o + 1] -= sp; p[o + 4] -= sp; if (p[o + 4] < -4) { p[o + 1] += 15; p[o + 4] += 15; } }
      rainGeo.attributes.position.needsUpdate = true;
    }
    if (snowPts.visible) {
      const p = snowGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < SNOW_N; i++) { const o = i * 3; p[o + 1] -= 0.9 * dt; p[o] += Math.sin(now / 900 + i) * 0.004; if (p[o + 1] < -4) p[o + 1] += 15; }
      snowGeo.attributes.position.needsUpdate = true;
    }
    if (clouds.visible) clouds.children.forEach((c, i) => (c.position.x = c.userData.x0 + Math.sin(now / 4000 + i) * 0.8));

    // 하늘 손님 움직임
    const sec = now / 1000;
    for (const k of kites) {
      if (!k.g.visible) continue;
      k.g.position.y = k.y0 + Math.sin(sec * 0.8 + k.y0) * 0.2;
      k.body.rotation.z = Math.sin(sec * 1.1 + k.y0) * 0.18;
      k.tail.forEach((t, i) => (t.position.x = Math.sin(sec * 2.4 - i * 0.7) * 0.06 * (i + 1)));
    }
    birds.forEach((b, i) => {
      if (!b.g.visible) return;
      const da = -0.45 + ((sec / 16 + b.t) % 1) * 0.9;
      setBack(b.g.position, da, 9 + i, b.y + Math.sin(sec * 1.5 + i) * 0.15);
      b.g.rotation.y = BACK_AZ + da;
      const f = Math.sin(sec * 9 + i * 2) * 0.6;
      b.L.rotation.z = f;
      b.R.rotation.z = -f;
    });
    for (const l of lanterns) {
      if (!l.g.visible) continue;
      const t = (sec / 30 + l.t) % 1;
      const drift = Math.sin(sec * 0.25 + l.t * 9) * 0.06 + t * 0.08; // 오르면서 옆으로 살짝 흘러간다
      setBack(l.g.position, l.da + drift, l.r, -0.2 + t * 10); // 섬 뒤 땅 위에서 떠오른다
      l.g.scale.setScalar(l.s);
      l.g.rotation.set(0, sec * 0.3 + l.t * 6, Math.sin(sec * 1.1 + l.t * 9) * 0.06);
      const fade = Math.min(1, t / 0.12, (1 - t) / 0.18); // 처음 12%에 나타나고 마지막 18%에 사라진다
      const flick = 0.88 + Math.sin(sec * 11 + l.t * 20) * 0.12; // 불씨 깜빡임
      l.paper.opacity = 0.95 * fade;
      l.ring.opacity = fade;
      l.flame.opacity = flick * fade;
      l.glow.opacity = 0.45 * flick * fade;
    }
    if (state.weather === 'storm') {
      nextFlash -= dt;
      if (nextFlash <= 0) { flash = 0.18; nextFlash = 3 + Math.random() * 5; }
      if (flash > 0) { flash -= dt; hemi.intensity = hemiBase + (flash > 0.09 || flash < 0.04 ? 2.2 : 0.3); } else hemi.intensity = hemiBase;
    }

    // 카메라: 원하는 값으로 부드럽게 따라간다
    const k = Math.min(1, dt * 10);
    cam.az += (cam.wantAz - cam.az) * k;
    cam.polar += (cam.wantPolar - cam.polar) * k;
    cam.dist += (cam.wantDist - cam.dist) * k;
    placeCamera();
    const hz = horizonY();
    if (skyTex && Math.abs(hz - skyH) > 0.004) drawSky(hz); // 지평선이 움직였을 때만 하늘을 다시 칠한다
    fog.near = cam.dist + 5;
    fog.far = cam.dist + 18;
    renderer.render(scene, camera);
    drawSplatOutline();

    // 화면이 겹쳐 그릴 자리 (2px 넘게 움직였을 때만 알린다)
    const table = nodes.get('table')!.position;
    const box = nodes.get('toybox')!.position;
    const anchors: RoomAnchors = {
      head: harangi.visible ? project(pos.x, harangi.position.y + headTop, pos.z) : null,
      book: project(table.x - 0.35, 1.25, table.z),
      game: project(box.x, 1.15, box.z),
      door: project(-HALF + 0.1, 2.35, DOOR.z),
      pick: pickAnchor(),
    };
    const key = JSON.stringify(Object.values(anchors).map((a) => (a ? [a.x >> 1, a.y >> 1] : 0)));
    if (key !== lastAnchors) {
      lastAnchors = key;
      host.emit({ type: 'anchors', anchors });
    }
    if (!readySent) {
      readySent = true;
      host.emit({ type: 'ready' });
      const thumbs = makeThumbs();
      if (Object.keys(thumbs).length) host.emit({ type: 'thumbs', thumbs });
    }
  }

  return {
    resize(w, h, pixelRatio) {
      if (w <= 0 || h <= 0) return;
      viewW = w;
      viewH = h;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      // 방(가로 약 9.5)이 화면 폭에 들어가는 거리. 세로 화면일수록 멀어진다
      const a = Math.min(camera.aspect, 1.5);
      const prev = fitD;
      fitD = THREE.MathUtils.clamp(9.5 / (2 * Math.tan(THREE.MathUtils.degToRad(16)) * a), 14, 42);
      cam.wantDist = THREE.MathUtils.clamp(cam.wantDist * (fitD / prev), fitD * 0.45, fitD * 1.35);
      if (last < 0) cam.dist = cam.wantDist;
    },
    setState(s) {
      const weatherChanged = s.weather !== state.weather;
      const editChanged = s.editing !== state.editing;
      state = { ...s };
      if (weatherChanged) applyWeather();
      if (editChanged) {
        drag = null;
        if (s.editing) {
          snapshot = layout.map((it) => ({ ...it }));
          keys.clear();
          target = null;
        } else {
          select(null);
          if (blockedAt(pos.x, pos.z)) Object.assign(pos, START); // 물건이 하랑이 자리로 오면 처음 자리로
        }
      }
    },
    setKeys(list) {
      keys.clear();
      if (state.editing) return; // 꾸미기 중에는 걷지 않는다
      for (const k of list) keys.add(k);
    },
    pointerDown(id, x, y) {
      pointers.set(id, { x, y });
      if (pointers.size === 1) {
        press = { id, x, y, t: performance.now(), moved: false };
        // 꾸미기 중 물건 위에서 누르면 그 물건을 집는다 (아니면 평소처럼 방 돌리기)
        const it = state.editing ? itemAt(x, y) : null;
        const at = it ? floorAt(x, y) : null;
        if (it && at) {
          if (selected !== it.id) select(it.id);
          drag = { id, item: it.id, dx: at.x - it.x, dz: at.z - it.z };
        }
      } else if (pointers.size === 2) {
        press = null;
        drag = null;
        pinch = { d: twoDist(), dist: cam.wantDist };
      }
    },
    pointerMove(id, x, y) {
      const prev = pointers.get(id);
      if (!prev) return;
      pointers.set(id, { x, y });
      if (pointers.size === 2 && pinch) {
        const d = twoDist();
        if (d > 0) cam.wantDist = THREE.MathUtils.clamp(pinch.dist * (pinch.d / d), fitD * 0.45, fitD * 1.35);
        return;
      }
      if (pointers.size !== 1) return;
      if (press && Math.hypot(x - press.x, y - press.y) > 6) press.moved = true;
      if (drag?.id === id) {
        dragTo(x, y);
        return;
      }
      if (press?.moved) {
        cam.wantAz = THREE.MathUtils.clamp(cam.wantAz - ((x - prev.x) / viewW) * Math.PI * 1.2, LIM.az0, LIM.az1);
        cam.wantPolar = THREE.MathUtils.clamp(cam.wantPolar - ((y - prev.y) / viewH) * Math.PI * 0.8, LIM.p0, LIM.p1);
      }
    },
    pointerUp(id, x, y) {
      if (press && press.id === id && !press.moved && performance.now() - press.t < 500) tap(x, y);
      if (press?.id === id) press = null;
      if (drag?.id === id) drag = null;
      pointers.delete(id);
      if (pointers.size < 2) pinch = null;
    },
    zoom(factor) {
      cam.wantDist = THREE.MathUtils.clamp(cam.wantDist * factor, fitD * 0.45, fitD * 1.35);
    },
    edit: editAction,
    setLayout,
    frame,
    dispose() {
      disposed = true;
      maskRT?.dispose();
      outlineMat.dispose();
      outlineQuad.geometry.dispose();
      depthOnly.dispose();
      void splatViewer?.dispose?.();
      const seen = new Set<unknown>();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry && !seen.has(m.geometry)) { seen.add(m.geometry); m.geometry.dispose(); }
        const list = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of list) {
          if (seen.has(mat)) continue;
          seen.add(mat);
          const mm = mat as THREE.MeshStandardMaterial;
          if (mm.map && !seen.has(mm.map)) { seen.add(mm.map); mm.map.dispose(); }
          mat.dispose();
        }
      });
      grad.dispose();
      softEnv?.dispose();
      skyTex?.dispose();
    },
  };
}
