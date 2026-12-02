/*
 * [room_3d.web.tsx] 홈 3D 방 (웹) — three.js로 방을 입체로 그리고 하랑이를 움직인다
 *
 * 그리는 방법 (A안, 2026-12-02 사용자 확인)
 *  - 방 그림 한 장을 둘로 나눈다: 위쪽(벽)은 세우고, 아래쪽(바닥)은 눕힌다. 양옆 벽은 단색 판.
 *  - 하랑이는 늘 카메라 쪽을 보는 그림 판(Sprite)이다. 기존 홈 그림(harangi_pixel_idle_transparent.png) 한 장을
 *    걸을 때도 그대로 쓰고, 통통 튀기와 좌우 기우뚱으로 걷는 느낌을 낸다 (2026-12-02 사용자 요청).
 *  - 카메라가 하랑이를 조금씩 따라가서, 움직이면 방이 입체로 보인다.
 *
 * 조작
 *  - 키보드: 방향키, WASD (홈 화면이 보일 때만 받는다)
 *  - 방향 패드(오른쪽 아래): 누르고 있는 동안 걷는다
 *  - 바닥 누르기: 그 자리까지 걷는다. 책이나 '오늘 페이지' 라벨을 누르면 오늘 페이지가 열린다.
 *  - 출발 준비 중에는 문 앞 화살표가 뜨고, 문까지 걸어가거나 문·화살표를 누르면 출발한다.
 *
 * 걷기 계산(막힌 곳, 속도)은 lib/harangi_motion.ts에 있다.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './app_text';
import type { ImageSourcePropType } from 'react-native';
import * as THREE from 'three';
import {
  BOOK,
  clampToFloor,
  distance,
  DOOR,
  FLOOR_D,
  FloorPos,
  Room3DProps,
  ROOM_W,
  SPLIT,
  START,
  step,
  WALL_H,
} from '../lib/harangi_motion';
import { COLOR } from '../lib/theme';

export const ROOM_3D_SUPPORTED = true;

const IMG = {
  harangi: require('../../assets/harangi_pixel_idle_transparent.png'), // 기존 홈과 같은 그림, 걸을 때도 유지 (640 x 660)
  arrow: require('../../assets/depart_arrow.png'),
};

// require()로 받은 그림을 브라우저 주소로 바꾼다 (react-native-web Image와 같은 방법)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getAssetByID } = require('react-native-web/dist/modules/AssetRegistry');
function assetUri(src: ImageSourcePropType | number): string {
  if (typeof src === 'string') return src;
  if (typeof src === 'number') {
    const a = getAssetByID(src);
    return a ? `${a.httpServerLocation}/${a.name}.${a.type}` : '';
  }
  if (src && !Array.isArray(src) && typeof (src as { uri?: string }).uri === 'string') return (src as { uri: string }).uri;
  return '';
}

const loader = new THREE.TextureLoader();
function pixelTexture(src: ImageSourcePropType | number) {
  const t = loader.load(assetUri(src));
  t.magFilter = THREE.NearestFilter; // 픽셀 그림이 흐려지지 않게
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// '오늘 페이지 ▾' 라벨 (기존 홈 라벨과 같은 모양: 크림 바탕, 잉크색 테두리)
function labelTexture() {
  const s = 4; // 선명하게 4배로 그린다
  const c = document.createElement('canvas');
  c.width = 104 * s;
  c.height = 26 * s;
  const g = c.getContext('2d')!;
  g.scale(s, s);
  g.fillStyle = COLOR.cream;
  g.strokeStyle = COLOR.ink;
  g.lineWidth = 2.5;
  g.fillRect(1.25, 1.25, 101.5, 23.5);
  g.strokeRect(1.25, 1.25, 101.5, 23.5);
  g.fillStyle = COLOR.ink;
  g.font = '800 12px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('오늘 페이지 ▾', 52, 13.5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const HH = 0.95; // 하랑이 키 (장면 단위)
// 하랑이 그림(640 x 660)에서 몸은 위 55px ~ 아래 650px쯤이다. 판 크기와 발 위치를 그만큼 맞춘다.
const HSIZE = HH / (595 / 660); // 투명 여백을 뺀 몸 키가 HH가 되는 판 높이
const HFOOT = 10 / 660; // 그림 아래 투명 여백 비율
const BASE_HFOV = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(46) / 2) * (390 / 316)); // 390x316 화면에서 세로 46도일 때의 가로 시야 (방 양 끝이 보이게)
// 잘림 방지 여백 (화면 가장자리에서 남길 비율, NDC 기준 1 = 화면 끝). 아래는 패드가 덮는 곳이라 더 남긴다.
const KEEP_X = 0.1;
const KEEP_Y = 0.1;
const KEEP_B = 0.22;
const KEEP_PAD_R = 0.4; // 방향 패드가 보일 때 하랑이 오른쪽 끝 한계 (패드가 오른쪽 아래를 덮는다)
const CORR_GAIN = 1.5; // 여백 밖으로 나간 만큼 카메라를 옮기는 세기
const CORR_MAX = 2.5; // 보정 최대값 (장면 단위), 너무 멀리 밀리지 않게
const KEYMAP: Record<string, 'up' | 'down' | 'left' | 'right'> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};

export function Room3D(props: Room3DProps) {
  const hostRef = useRef<ComponentRef<typeof View>>(null);
  const [keys] = useState(() => new Set<string>()); // 지금 누르고 있는 방향
  // 매 프레임 읽는 최신 입력값 (다시 그리기 없이 바꾸려고 ref에 두고, 그린 뒤에 갱신한다)
  const live = useRef(props);
  useLayoutEffect(() => {
    live.current = props;
  });
  const api = useRef<{ resize: (w: number, h: number) => void; setRoom: (src: ImageSourcePropType) => void } | null>(null);

  // 장면 만들기 (한 번)
  useEffect(() => {
    const host = hostRef.current as unknown as HTMLElement | null;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    host.prepend(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(COLOR.beam);
    const camera = new THREE.PerspectiveCamera(42, 390 / 316, 0.1, 50);

    // 방: 그림 한 장을 벽과 바닥으로 나눠 붙인다
    const wallMat = new THREE.MeshBasicMaterial();
    const floorMat = new THREE.MeshBasicMaterial();
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, WALL_H), wallMat);
    wall.position.set(0, WALL_H / 2, 0);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, FLOOR_D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, FLOOR_D / 2);
    scene.add(wall, floor);
    let roomTex: THREE.Texture | null = null;
    const setRoom = (src: ImageSourcePropType) => {
      roomTex?.dispose();
      wallMat.map?.dispose();
      floorMat.map?.dispose();
      roomTex = pixelTexture(src);
      const w = roomTex.clone();
      w.repeat.set(1, SPLIT);
      w.offset.set(0, 1 - SPLIT);
      const f = roomTex.clone();
      f.repeat.set(1, 1 - SPLIT);
      // clone은 원본과 같은 그림(source)을 나눠 쓰므로, 원본 그림이 다 읽히면 벽·바닥도 함께 올라간다
      wallMat.map = w;
      floorMat.map = f;
      wallMat.needsUpdate = true;
      floorMat.needsUpdate = true;
    };
    setRoom(live.current.room);

    // 양옆 벽과 걸레받이
    const sideMat = new THREE.MeshBasicMaterial({ color: '#f3e3c8' });
    const baseMat = new THREE.MeshBasicMaterial({ color: COLOR.beam });
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_D, WALL_H), sideMat);
      side.rotation.y = (-sx * Math.PI) / 2;
      side.position.set((sx * ROOM_W) / 2, WALL_H / 2, FLOOR_D / 2);
      const base = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_D, 0.12), baseMat);
      base.rotation.y = side.rotation.y;
      base.position.set(((sx * ROOM_W) / 2) * 0.999, 0.06, FLOOR_D / 2);
      scene.add(side, base);
    }

    // 하랑이와 그림자
    // 하랑이는 그림 한 장을 계속 쓴다 (방향마다 그림을 바꾸지 않음). 걷는 느낌은 튀기·기우뚱으로 낸다.
    const harangiTex = pixelTexture(IMG.harangi);
    const harangiMat = new THREE.SpriteMaterial({ map: harangiTex, transparent: true, alphaTest: 0.5 });
    const harangi = new THREE.Sprite(harangiMat);
    harangi.center.set(0.5, HFOOT); // 그림 아래 투명 여백만큼 올려서 발이 바닥에 닿게
    harangi.scale.set(HSIZE * (640 / 660), HSIZE, 1);
    scene.add(harangi);
    const shadowMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.22, depthWrite: false });
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1, 0.55, 1);
    scene.add(shadow);

    // 오늘 페이지 라벨과 책 누르는 자리 (보이지 않는 판)
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(), transparent: true, depthTest: false }));
    label.scale.set(1.12, 0.28, 1);
    label.position.set((BOOK.x0 + BOOK.x1) / 2, BOOK.labelY, 0.05);
    label.renderOrder = 2;
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const bookHit = new THREE.Mesh(new THREE.PlaneGeometry(BOOK.x1 - BOOK.x0, BOOK.y1 - BOOK.y0), hitMat);
    bookHit.position.set((BOOK.x0 + BOOK.x1) / 2, (BOOK.y0 + BOOK.y1) / 2, 0.02);
    // 현관문 누르는 자리와 출발 화살표
    const doorHit = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.0), hitMat);
    doorHit.position.set(DOOR.x, 1.0, 0.02);
    const arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: pixelTexture(IMG.arrow), transparent: true, alphaTest: 0.5 }));
    arrow.center.set(0.5, 0);
    arrow.scale.set(0.5, 0.5, 1);
    scene.add(label, bookHit, doorHit, arrow);

    // 걷기 상태
    let pos: FloorPos = { ...START };
    let target: FloorPos | null = null;
    let walkT = 0;
    let fade = 1; // 출발 때 문에서 흐려짐 1 → 0
    let wasDeparting = false;
    let doorFired = false; // 문에 닿아 출발을 한 번만 부르게

    // 바닥·책·문 누르기
    const ray = new THREE.Raycaster();
    const onPointerDown = (e: PointerEvent) => {
      const p = live.current;
      if (p.departing) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1),
        camera,
      );
      const targets: THREE.Object3D[] = [label, bookHit, floor];
      if (p.doorReady) targets.unshift(arrow, doorHit);
      const hit = ray.intersectObjects(targets, false)[0];
      if (!hit) return;
      if (hit.object === label || hit.object === bookHit) p.onOpenBook();
      else if (hit.object === arrow || hit.object === doorHit) p.onDoor();
      else target = clampToFloor({ x: hit.point.x, z: hit.point.z });
    };
    canvas.addEventListener('pointerdown', onPointerDown);

    // 크기: 가로 시야를 미리보기와 같게 두고, 세로가 잘리면 위·아래가 함께 잘린다
    const resize = (w: number, h: number) => {
      if (w <= 0 || h <= 0) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(BASE_HFOV / 2) / camera.aspect));
      camera.updateProjectionMatrix();
    };
    resize(live.current.width, live.current.height);
    api.current = { resize, setRoom };

    const camBase = new THREE.Vector3(0, 2.3, 6.3);
    camera.position.copy(camBase);
    const look = new THREE.Vector3();
    const corr = { x: 0, y: 0 }; // 잘림 방지 보정 (카메라 x, 바라보는 높이 y)
    let lastHead: { x: number; y: number } | null = null; // 마지막으로 알린 머리 위치
    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = live.current;

      // 출발이 풀리면 처음 자리로 (개발용 [다시 보기], 새 길 고르기)
      if (wasDeparting && !p.departing) {
        pos = { ...START };
        target = null;
        fade = 1;
      }
      if (!p.doorReady && !p.departing) doorFired = false;
      wasDeparting = p.departing;

      // 입력 → 방향
      let dir: FloorPos = { x: 0, z: 0 };
      if (p.departing) {
        target = { x: DOOR.x, z: DOOR.z - 0.15 };
      } else {
        dir = {
          x: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
          z: (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0),
        };
        if (dir.x !== 0 || dir.z !== 0) target = null;
      }
      const r = step(pos, dir, target, dt);
      const moving = r.facing !== null; // 방향이 나오면 걷는 중
      pos = r.pos;
      target = r.target;
      walkT = moving ? walkT + dt : 0;

      // 출발 준비 중 문에 닿으면 출발
      if (p.doorReady && !p.departing && !doorFired && distance(pos, DOOR) < DOOR.r) {
        doorFired = true;
        p.onDoor();
      }
      // 출발 중 문에 닿으면 흐려지며 사라진다
      if (p.departing && fade > 0 && distance(pos, DOOR) < 0.25) {
        fade = Math.max(0, fade - dt / 0.4);
        if (fade === 0) p.onDeparted();
      }

      // 그림은 그대로 두고 움직임만 준다: 걷는 중에는 통통 튀기 + 좌우로 살짝 기우뚱, 서 있으면 숨쉬기
      let bob: number;
      let sway = 0;
      if (moving) {
        bob = Math.abs(Math.sin(walkT * 11)) * 0.06;
        sway = Math.sin(walkT * 11) * 0.06; // 라디안, 약 3.4도
      } else {
        bob = (Math.sin((now / 900) * Math.PI) * 0.5 + 0.5) * 0.03;
      }
      harangiMat.rotation = sway; // 그림 판 회전 (발 위치 기준)
      harangi.position.set(pos.x, bob, pos.z);
      harangiMat.opacity = fade;
      shadow.position.set(pos.x, 0.005, pos.z);
      shadowMat.opacity = 0.22 * fade;

      // 라벨은 0.5초마다 살짝 뜨고(기존 홈과 같음), 화살표는 출발 준비 중에만 보인다
      const up = Math.floor(now / 500) % 2 === 0;
      label.position.y = BOOK.labelY + (up ? 0.03 : 0);
      arrow.visible = p.doorReady && !p.departing;
      arrow.position.set(DOOR.x + 0.05, up ? 0.08 : 0, DOOR.z + 0.35);

      // 카메라가 하랑이를 살짝 따라간다 (잘림 보정값 corr만큼 더 옮긴다)
      const k = Math.min(1, dt * 3);
      camera.position.x += (camBase.x + pos.x * 0.35 + corr.x - camera.position.x) * k;
      camera.position.z += (camBase.z + (pos.z - START.z) * 0.25 - camera.position.z) * k;
      look.set(camera.position.x * 0.6, 1.05 + corr.y, 0.9);
      camera.lookAt(look);

      // 잘림 방지: 하랑이 몸이 화면 가장자리 여백 밖으로 나가면 카메라를 그쪽으로 조금씩 옮긴다
      // (화면이 좁거나 방 끝으로 걸어가도 머리·발·양옆이 잘리지 않게 한다. 다음 프레임부터 반영)
      camera.updateMatrixWorld();
      const halfW = (HSIZE * (640 / 660)) / 2;
      const midY = bob + HSIZE / 2;
      const ndc = (x: number, y: number) => new THREE.Vector3(x, y, pos.z).project(camera);
      const rightN = ndc(pos.x + halfW, midY).x;
      const leftN = ndc(pos.x - halfW, midY).x;
      const topN = ndc(pos.x, bob + HSIZE).y;
      const botN = ndc(pos.x, bob).y;
      // 방향 패드가 떠 있을 때는 오른쪽 끝을 패드 왼쪽 위로 넘기지 않게 더 안쪽까지 남긴다 (패드가 하랑이를 가렸음)
      const rightLimit = p.controlsHidden ? 1 - KEEP_X : KEEP_PAD_R;
      const errX = Math.max(0, rightN - rightLimit) - Math.max(0, -(1 - KEEP_X) - leftN);
      const errTop = Math.max(0, topN - (1 - KEEP_Y));
      const errBot = Math.max(0, -(1 - KEEP_B) - botN);
      const fix = Math.min(1, dt * 4);
      corr.x = THREE.MathUtils.clamp(corr.x + errX * fix * CORR_GAIN, -CORR_MAX, CORR_MAX);
      corr.y = THREE.MathUtils.clamp(corr.y + (errTop - errBot) * fix * CORR_GAIN, -CORR_MAX, CORR_MAX);

      // 말풍선이 머리 위를 따라가도록 머리 위치를 알린다 (2px 넘게 움직였을 때만 보내서 다시 그리기를 줄인다)
      if (p.onHead) {
        const h = ndc(pos.x, bob + HFOOT * HSIZE + HH); // 몸 맨 위 (귀 끝)
        const hx = ((h.x + 1) / 2) * p.width;
        const hy = ((1 - h.y) / 2) * p.height;
        if (!lastHead || Math.abs(lastHead.x - hx) > 2 || Math.abs(lastHead.y - hy) > 2) {
          lastHead = { x: hx, y: hy };
          p.onHead(hx, hy);
        }
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      api.current = null;
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose(); // Sprite는 three가 함께 쓰는 판이라 지우지 않는다
        if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
          const mat = o.material as THREE.MeshBasicMaterial | THREE.SpriteMaterial;
          mat.map?.dispose();
          mat.dispose();
        }
      });
      harangiTex.dispose();
      roomTex?.dispose();
      renderer.dispose();
      canvas.remove();
    };
    // 장면은 한 번만 만든다. 바뀌는 값은 live ref와 아래 effect로 넘긴다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => api.current?.resize(props.width, props.height), [props.width, props.height]);
  useEffect(() => api.current?.setRoom(props.room), [props.room]);

  // 키보드: 홈 화면이 보일 때만 받는다 (다른 화면에서 방향키 스크롤을 막지 않게)
  useFocusEffect(
    useCallback(() => {
      const typing = (e: KeyboardEvent) => {
        const t = e.target as HTMLElement | null;
        return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      };
      const down = (e: KeyboardEvent) => {
        const d = KEYMAP[e.code];
        if (!d || typing(e)) return;
        keys.add(d);
        e.preventDefault();
      };
      const up = (e: KeyboardEvent) => {
        const d = KEYMAP[e.code];
        if (d) keys.delete(d);
      };
      const clear = () => keys.clear();
      window.addEventListener('keydown', down);
      window.addEventListener('keyup', up);
      window.addEventListener('blur', clear);
      return () => {
        window.removeEventListener('keydown', down);
        window.removeEventListener('keyup', up);
        window.removeEventListener('blur', clear);
        keys.clear();
      };
    }, [keys]),
  );

  const padKey = (d: 'up' | 'down' | 'left' | 'right', label: string, accessibilityLabel: string) => (
    <Pressable
      onPressIn={() => keys.add(d)}
      onPressOut={() => keys.delete(d)}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.padKey, pressed && styles.padKeyOn]}
    >
      <Text style={styles.padText}>{label}</Text>
    </Pressable>
  );

  return (
    <View ref={hostRef} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {props.controlsHidden ? null : (
        <View style={[styles.pad, { bottom: props.padBottom }]}>
          <View style={styles.padCell} />
          {padKey('up', '▲', '하랑이 뒤로 걷기')}
          <View style={styles.padCell} />
          {padKey('left', '◀', '하랑이 왼쪽으로 걷기')}
          <View style={styles.padCell} />
          {padKey('right', '▶', '하랑이 오른쪽으로 걷기')}
          <View style={styles.padCell} />
          {padKey('down', '▼', '하랑이 앞으로 걷기')}
          <View style={styles.padCell} />
        </View>
      )}
    </View>
  );
}

const KEY = 30;
const styles = StyleSheet.create({
  // 방향 패드: 3 x 3 칸 중 십자 4칸만 버튼
  pad: { position: 'absolute', right: 10, width: KEY * 3 + 4, flexDirection: 'row', flexWrap: 'wrap', gap: 2, zIndex: 6 },
  padCell: { width: KEY, height: KEY },
  padKey: {
    width: KEY,
    height: KEY,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLOR.paper,
    borderWidth: 2.5,
    borderColor: COLOR.ink,
    opacity: 0.92,
  },
  padKeyOn: { backgroundColor: COLOR.yellow, transform: [{ translateY: 2 }] },
  padText: { fontSize: 13, fontWeight: '900', color: COLOR.ink },
});
