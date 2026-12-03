// [tint_splat.mjs] 점 하랑이(ply)의 조끼·배 색을 바꾸고 조끼에 옅은 그림자를 칠한다
//
// 받은 점 모형은 조끼와 배가 둘 다 옅은 살구색이라 잘 구분되지 않는다 (2026-12-03 확인).
// 점 하나하나가 한 가지 색만 쓰고 있어서, 색이 같은 점끼리 골라 새 색을 입힌다.
// - 조끼: 밝은 크림색. 옆구리·아랫단으로 갈수록 조금 어둡게 (그림자)
// - 조끼 단(가장자리): 조끼보다 한 단계 어두운 색
// - 배(가운데 줄): 진한 살구색. 조끼에 닿는 쪽을 조금 어둡게 (조끼가 드리운 그림자)
// 그림자는 빛 계산이 아니라 점 색을 칠한 것이라 하랑이가 돌아도 그대로 붙어 있다.
// 위치·크기·투명도는 바꾸지 않는다.
//
// 실행: dev/app에서 `node scripts/tint_splat.mjs assets/models/harangi_splat_v1.ply assets/models/harangi_splat_v2.ply`
import { readFileSync, writeFileSync } from 'node:fs';

const [src, dst] = process.argv.slice(2);
if (!src || !dst) {
  console.error('사용법: node scripts/tint_splat.mjs <원본.ply> <결과.ply>');
  process.exit(1);
}

// 원본 점 색 (C0 계산 뒤 0~1 값) → 무엇인지
const FIND = {
  vest: [0.957, 0.839, 0.721],
  trim: [0.941, 0.812, 0.682],
  belly: [0.965, 0.816, 0.71], // 같은 색이 꼬리에도 있어서 앞쪽(y < 0.1) 점만 배로 본다
};
// 새 색 (시안 A, 2026-12-03 사용자 선택)
const TO = {
  vest: [0.99, 0.96, 0.89],
  trim: [0.86, 0.74, 0.6],
  belly: [0.96, 0.78, 0.66],
};
const VEST_SIDE = 0.12; // 옆구리 그림자 (최대 12% 어둡게)
const VEST_LOW = 0.1; // 아랫단 그림자 (최대 10% 어둡게)
const BELLY_SHADOW = 0.22; // 배에서 조끼에 닿는 쪽 (최대 22% 어둡게)
const SHADOW_W = 0.04; // 배 그림자 너비 (모형 단위)

// ply 머리말의 값 이름으로 자리를 찾는다 (받은 파일: x y z, scale_0~2, rot_0~3, f_dc_0~2, opacity → 점 하나 56바이트)
const buf = Buffer.from(readFileSync(src));
const head = buf.indexOf('end_header\n') + 'end_header\n'.length;
const header = buf.toString('ascii', 0, head);
const props = [...header.matchAll(/^property float (\S+)$/gm)].map((m) => m[1]);
const at = (name) => {
  const i = props.indexOf(name);
  if (i < 0) throw new Error(`ply에 ${name} 값이 없습니다`);
  return i;
};
const STRIDE = props.length * 4;
const N = (buf.length - head) / STRIDE;
const [X, Y, Z, R] = [at('x'), at('y'), at('z'), at('f_dc_0')];
const C0 = 0.28209479; // 구면 조화 0차 계수: 색 = 0.5 + C0 * f_dc
const get = (i, k) => buf.readFloatLE(head + i * STRIDE + k * 4);
const put = (i, k, v) => buf.writeFloatLE(v, head + i * STRIDE + k * 4);
const color = (i) => [0, 1, 2].map((d) => 0.5 + C0 * get(i, R + d));
const paint = (i, c) => c.forEach((v, d) => put(i, R + d, (v - 0.5) / C0));
const same = (c, t) => c.every((v, d) => Math.abs(v - t[d]) < 0.004);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const vest = [], trim = [], belly = [];
for (let i = 0; i < N; i++) {
  const c = color(i);
  if (same(c, FIND.vest)) vest.push(i);
  else if (same(c, FIND.trim)) trim.push(i);
  else if (same(c, FIND.belly) && get(i, Y) < 0.1) belly.push(i);
}

// 배 그림자용: 조끼·단 점을 2cm 칸에 나눠 담아, 배 점마다 가장 가까운 조끼 점까지 거리를 빨리 찾는다
const CELL = 0.02;
const grid = new Map();
const cell = (x, y, z) => [x, y, z].map((v) => Math.floor(v / CELL));
for (const i of [...vest, ...trim]) {
  const k = cell(get(i, X), get(i, Y), get(i, Z)).join();
  (grid.get(k) ?? grid.set(k, []).get(k)).push(i);
}
function nearestVest(x, y, z) {
  const [a, b, c] = cell(x, y, z);
  let best = Infinity;
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) {
    for (const j of grid.get([a + dx, b + dy, c + dz].join()) ?? []) {
      best = Math.min(best, Math.hypot(get(j, X) - x, get(j, Y) - y, get(j, Z) - z));
    }
  }
  return best;
}

for (const i of vest) {
  const x = get(i, X), y = get(i, Y), z = get(i, Z);
  const angle = Math.atan2(x, -(y - 0.02)); // 0 = 정면(-y), 옆으로 갈수록 커진다
  const side = smooth(0.6, 1.6, Math.abs(angle));
  const low = 1 - smooth(0.2, 0.42, z);
  const k = 1 - VEST_SIDE * side - VEST_LOW * low;
  paint(i, TO.vest.map((v) => v * k));
}
for (const i of trim) paint(i, TO.trim);
for (const i of belly) {
  const d = nearestVest(get(i, X), get(i, Y), get(i, Z));
  const shade = BELLY_SHADOW * (1 - smooth(0.008, SHADOW_W, d));
  paint(i, TO.belly.map((v) => v * (1 - shade)));
}

// 팔 표시: 두 팔의 빨간 털 점은 파랑을 ARM_TAG만큼 올린다 (눈에는 거의 띄지 않는다).
// 팔은 몸통에 붙어 있어 바깥 윤곽 테두리가 안 생긴다 → 테두리 셰이더(scene_core.ts)가 이 표시로 팔을 알아보고 팔 둘레에 선을 긋는다.
// 팔 자리 (모형 단위, 위쪽이 z): 몸 가운데(x = ARM_CX)에서 옆으로 ARM_SIDE 바깥, 높이 0.205~0.42, 앞뒤 |y| ≤ 0.12.
// 조끼 아래(높이 0.25 밑)에서는 몸통이 섞이지 않게 옆 0.19 바깥, 앞뒤 0.06 안쪽만 팔로 본다.
// (2026-12-03 팔만 진한 색으로 칠해 앞·옆·뒤에서 두 팔만 골라지는 것을 확인)
const ARM_TAG = 0.04;
const ARM_CX = -0.01;
let armCount = 0;
for (let i = 0; i < N; i++) {
  const x = get(i, X), y = get(i, Y), z = get(i, Z);
  const low = z < 0.25;
  const side = low ? 0.19 : 0.14;
  const depth = low ? 0.06 : 0.12;
  if (z < 0.205 || z > 0.42 || Math.abs(y) > depth || Math.abs(x - ARM_CX) < side) continue;
  const [r, g, b] = color(i);
  if (r < 0.8 || g > 0.4) continue; // 빨간 털만 (가방끈처럼 어두운 빨강은 뺀다)
  paint(i, [r, g, b + ARM_TAG]);
  armCount++;
}

writeFileSync(dst, buf);
console.log(`점 ${N}개 중 조끼 ${vest.length}, 조끼 단 ${trim.length}, 배 ${belly.length}, 팔 ${armCount}개 색을 바꿨습니다 → ${dst}`);
