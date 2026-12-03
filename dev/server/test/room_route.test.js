import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createWeatherService } from '../src/weather/index.js';
import { createComposeRoute } from '../src/ai/compose_route.js';
import { createMemoryRoomStore } from '../src/room/room_store.js';
import { readRoomInput } from '../src/room/room_rules.js';

const fast = { sleep: () => Promise.resolve(), random: () => 0 };
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// 가짜 로그인 확인: "Bearer tok-숫자" 이면 그 숫자의 사용자로 본다.
const verifier = {
  verify: async (header) => {
    const m = /^Bearer tok-(\d+)$/.exec(header ?? '');
    return m ? { ok: true, userId: uid(Number(m[1])) } : { ok: false };
  },
};

// 기본 배치와 같은 모양
const BASE = [
  { id: 'table', kind: 'table', x: 0.25, z: -2.5, rot: 0 },
  { id: 'cushion', kind: 'cushion', x: 2.25, z: -2.25, rot: 0 },
  { id: 'rug', kind: 'rug', x: -1, z: -0.75, rot: 0 },
  { id: 'lamp', kind: 'lamp', x: -2.45, z: -2.45, rot: 0 },
  { id: 'toybox', kind: 'toybox', x: 2.2, z: 1.4, rot: 0 },
];

// 서버를 띄우고 run(api)을 실행한다. api(n, method, body)는 tok-n 사용자로 /room을 부른다.
async function withServer({ verifierOverride } = {}, run) {
  const logs = [];
  const original = console.log;
  console.log = (...args) => logs.push(args.join(' '));
  const server = createApp({
    weatherService: createWeatherService({ source: 'mock', scenario: 'ok', clientDeps: fast }),
    placeLoader: async () => ({ ok: true, places: [] }),
    composeRoute: createComposeRoute({ llm: null }),
    roomStore: createMemoryRoomStore(),
    tokenVerifier: verifierOverride === undefined ? verifier : verifierOverride,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function api(n, method, body) {
    const res = await fetch(`${base}/room`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(n === null ? {} : { Authorization: `Bearer tok-${n}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null };
  }
  try {
    await run(api);
    await new Promise((resolve) => setImmediate(resolve));
  } finally {
    console.log = original;
    await new Promise((resolve) => server.close(resolve));
  }
  return logs;
}

test('로그인이 없거나 틀리면 401, 확인 설정이 없으면 503', async () => {
  await withServer({}, async (api) => {
    assert.equal((await api(null, 'GET')).status, 401);
    assert.equal((await api(null, 'PUT', { items: BASE })).status, 401);
  });
  await withServer({ verifierOverride: null }, async (api) => {
    const res = await api(1, 'GET');
    assert.equal(res.status, 503);
    assert.deepEqual(res.json, { error: 'AUTH_NOT_CONFIGURED' });
  });
});

test('저장한 적 없으면 items: null', async () => {
  await withServer({}, async (api) => {
    const res = await api(1, 'GET');
    assert.equal(res.status, 200);
    assert.deepEqual(res.json, { items: null });
  });
});

test('저장하면 같은 배치를 돌려주고, 다시 저장하면 바뀌고, 사람마다 따로다', async () => {
  await withServer({}, async (api) => {
    const first = [...BASE, { id: 'plant_1', kind: 'plant', x: -2.5, z: 1.5, rot: 1 }];
    assert.deepEqual((await api(1, 'PUT', { items: first })).json, { items: first });
    assert.deepEqual((await api(1, 'GET')).json, { items: first });

    const second = BASE.map((it) => (it.kind === 'table' ? { ...it, rot: 2 } : it));
    assert.equal((await api(1, 'PUT', { items: second })).status, 200);
    assert.deepEqual((await api(1, 'GET')).json, { items: second });

    assert.deepEqual((await api(2, 'GET')).json, { items: null }); // 다른 사람 배치는 보이지 않는다
  });
});

test('물건 12개(2KB 이하 본문)도 저장된다', async () => {
  await withServer({}, async (api) => {
    const items = [
      ...BASE,
      ...Array.from({ length: 7 }, (_, i) => ({ id: `starcushion_${100 + i}`, kind: 'starcushion', x: -2.75 + i * 0.25, z: 2.75, rot: 3 })),
    ];
    const res = await api(1, 'PUT', { items });
    assert.equal(res.status, 200);
    assert.equal(res.json.items.length, 12);
  });
});

test('규칙에 맞지 않는 배치는 400 INVALID_INPUT', async () => {
  const bad = {
    '목록 아님': { items: 'x' },
    '모르는 물건': { items: [...BASE, { id: 'sofa', kind: 'sofa', x: 0, z: 0, rot: 0 }] },
    '방 밖 위치': { items: [...BASE, { id: 'jar_1', kind: 'jar', x: 3.5, z: 0, rot: 0 }] },
    '숫자 아닌 위치': { items: [...BASE, { id: 'jar_1', kind: 'jar', x: '1', z: 0, rot: 0 }] },
    '돌리기 4': { items: [...BASE, { id: 'jar_1', kind: 'jar', x: 0, z: 0, rot: 4 }] },
    '13개': { items: [...BASE, ...Array.from({ length: 8 }, (_, i) => ({ id: `jar_${i}`, kind: 'jar', x: 0, z: 0, rot: 0 }))] },
    '탁자 없음': { items: BASE.filter((it) => it.kind !== 'table') },
    '게임 상자 두 개': { items: [...BASE, { id: 'toybox_2', kind: 'toybox', x: 0, z: 0, rot: 0 }] },
    'id 겹침': { items: [...BASE, { id: 'rug', kind: 'jar', x: 0, z: 0, rot: 0 }] },
    'id 모양 이상': { items: [...BASE, { id: '../x', kind: 'jar', x: 0, z: 0, rot: 0 }] },
  };
  await withServer({}, async (api) => {
    for (const [name, body] of Object.entries(bad)) {
      const res = await api(1, 'PUT', body);
      assert.equal(res.status, 400, name);
      assert.deepEqual(res.json, { error: 'INVALID_INPUT' }, name);
    }
    assert.deepEqual((await api(1, 'GET')).json, { items: null }); // 아무것도 저장되지 않았다
  });
});

test('다른 필드는 버리고 위치는 소수 둘째 자리로 다듬는다', () => {
  const items = readRoomInput({ items: [...BASE.slice(0, 4), { ...BASE[4], x: 2.20001, extra: 'secret' }] });
  assert.deepEqual(items[4], { id: 'toybox', kind: 'toybox', x: 2.2, z: 1.4, rot: 0 });
});

test('로그에 토큰·사용자 id·배치 내용이 남지 않는다', async () => {
  const logs = await withServer({}, async (api) => {
    await api(7, 'PUT', { items: BASE });
    await api(7, 'PUT', { items: 'bad' });
    await api(7, 'GET');
  });
  const all = logs.join('\n');
  for (const secret of ['tok-7', uid(7), 'toybox', '2.25']) assert.ok(!all.includes(secret), secret);
});
