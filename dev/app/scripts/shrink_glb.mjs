// [shrink_glb.mjs] 큰 glb 모형의 면 수를 줄여 앱에 넣을 크기로 만든다
//
// 홈 3D 방은 WebView HTML 안에 모형을 통째로 넣는다 (scripts/build_room_scene.mjs).
// 받은 모형(15MB, 정점 27만 개)을 그대로 넣으면 HTML이 너무 커져서, 면이 많은 부품만 줄인다.
// - 면 줄이기: meshoptimizer(three가 함께 설치하는 라이브러리)의 simplify. 모양 오차 한도 안에서만 줄인다.
// - 재질·그림(텍스처)·부품 이름·노드 구조는 그대로 둔다.
//
// 실행: dev/app에서 `node scripts/shrink_glb.mjs <원본.glb> <결과.glb> [남길 비율 0~1, 기본 0.2]`
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';

const [src, dst, ratioArg] = process.argv.slice(2);
if (!src || !dst) {
  console.error('사용법: node scripts/shrink_glb.mjs <원본.glb> <결과.glb> [비율]');
  process.exit(1);
}
const RATIO = Number(ratioArg ?? 0.2);
const MIN_INDICES = 30000; // 이보다 작은 부품(눈·코·잎 등)은 줄이지 않는다
const MAX_ERROR = 0.004; // 모형 크기 대비 모양 오차 한도

const glb = readFileSync(src);
const jsonLen = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.subarray(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;
const bin = glb.subarray(binStart, binStart + glb.readUInt32LE(20 + jsonLen));

const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

// 접근자(accessor)를 촘촘한 배열로 읽는다 (byteStride가 있어도 처리)
function read(ai) {
  const a = gltf.accessors[ai];
  const bv = gltf.bufferViews[a.bufferView];
  const T = COMP[a.componentType];
  const n = SIZE[a.type];
  const stride = bv.byteStride ?? n * T.BYTES_PER_ELEMENT;
  const out = new T(a.count * n);
  const base = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
  for (let i = 0; i < a.count; i++) {
    const row = new T(bin.buffer.slice(bin.byteOffset + base + i * stride, bin.byteOffset + base + i * stride + n * T.BYTES_PER_ELEMENT));
    out.set(row, i * n);
  }
  return { arr: out, n, a };
}

await MeshoptSimplifier.ready;

// 새 버퍼에 다시 쓴다
const chunks = [];
let offset = 0;
const views = [];
const accessors = [];
function push(bytes, target, stride) {
  const pad = (4 - (offset % 4)) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  const bv = { buffer: 0, byteOffset: offset, byteLength: bytes.byteLength };
  if (target) bv.target = target;
  if (stride) bv.byteStride = stride;
  chunks.push(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
  offset += bytes.byteLength;
  views.push(bv);
  return views.length - 1;
}
function addAccessor(arr, type, componentType, target, withMinMax) {
  const n = SIZE[type];
  const view = push(arr, target, target === 34962 ? n * arr.BYTES_PER_ELEMENT : undefined);
  const acc = { bufferView: view, componentType, count: arr.length / n, type };
  if (withMinMax) {
    const min = Array(n).fill(Infinity);
    const max = Array(n).fill(-Infinity);
    for (let i = 0; i < arr.length; i++) { min[i % n] = Math.min(min[i % n], arr[i]); max[i % n] = Math.max(max[i % n], arr[i]); }
    acc.min = min; acc.max = max;
  }
  accessors.push(acc);
  return accessors.length - 1;
}

let before = 0;
let after = 0;
for (const mesh of gltf.meshes) {
  for (const prim of mesh.primitives) {
    const pos = read(prim.attributes.POSITION);
    let idx = prim.indices != null ? Uint32Array.from(read(prim.indices).arr) : Uint32Array.from({ length: pos.a.count }, (_, i) => i);
    before += idx.length / 3;
    if (idx.length > MIN_INDICES) {
      const target = Math.floor((idx.length * RATIO) / 3) * 3;
      const [out] = MeshoptSimplifier.simplify(idx, pos.arr, 3, target, MAX_ERROR, ['LockBorder']);
      idx = out;
    }
    after += idx.length / 3;
    // 쓰지 않게 된 정점을 빼고 번호를 다시 매긴다
    const remap = new Int32Array(pos.a.count).fill(-1);
    let count = 0;
    for (const i of idx) if (remap[i] < 0) remap[i] = count++;
    const newIdx = new Uint32Array(idx.length);
    for (let k = 0; k < idx.length; k++) newIdx[k] = remap[idx[k]];
    const attrs = {};
    for (const [name, ai] of Object.entries(prim.attributes)) {
      const { arr, n, a } = read(ai);
      const T = COMP[a.componentType];
      const outArr = new T(count * n);
      for (let v = 0; v < pos.a.count; v++) if (remap[v] >= 0) for (let c = 0; c < n; c++) outArr[remap[v] * n + c] = arr[v * n + c];
      attrs[name] = addAccessor(outArr, a.type, a.componentType, 34962, name === 'POSITION');
      if (a.normalized) accessors[attrs[name]].normalized = true;
    }
    prim.attributes = attrs;
    const small = count < 65536 ? Uint16Array.from(newIdx) : newIdx;
    prim.indices = addAccessor(small, 'SCALAR', small instanceof Uint16Array ? 5123 : 5125, 34963, false);
  }
}
// 그림(이미지)은 그대로 옮긴다
for (const img of gltf.images ?? []) {
  if (img.bufferView == null) continue;
  const bv = gltf.bufferViews[img.bufferView];
  img.bufferView = push(bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength));
}
gltf.accessors = accessors;
gltf.bufferViews = views;
const body = Buffer.concat(chunks);
const binPad = Buffer.concat([body, Buffer.alloc((4 - (body.length % 4)) % 4)]);
gltf.buffers = [{ byteLength: binPad.length }];
let json = Buffer.from(JSON.stringify(gltf), 'utf8');
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const header = Buffer.alloc(12);
header.write('glTF', 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + json.length + 8 + binPad.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(json.length, 0); jh.write('JSON', 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(binPad.length, 0); bh.write('BIN\0', 4);
writeFileSync(dst, Buffer.concat([header, jh, json, bh, binPad]));
console.log(`면 ${before} → ${after}, 파일 ${(glb.length / 1048576).toFixed(1)}MB → ${((12 + 16 + json.length + binPad.length) / 1048576).toFixed(1)}MB`);
