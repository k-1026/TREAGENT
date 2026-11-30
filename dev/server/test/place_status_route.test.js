import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createWeatherService } from '../src/weather/index.js';

// 여행 지도 "다음 장소 일시 중단": 여행 중인 장소의 운영 상태만 알려 준다 (이름·좌표 없음)
const NOW = () => new Date('2026-11-30T05:30:00Z');
const fast = { sleep: () => Promise.resolve(), random: () => 0 };
const tokenVerifier = { verify: async () => ({ ok: true, userId: '00000000-0000-4000-8000-000000000001' }) };
const AUTH = { Authorization: 'Bearer test' };
const PLACES = [
  { id: 'J01', name: '약령시', status: 'open', lat: 35.87, lng: 128.59 },
  { id: 'J04', name: '근대골목', status: 'paused', lat: 35.86, lng: 128.59 },
  { id: 'J09', name: '기념관', status: 'unknown' },
];

async function withServer(placeLoader, run) {
  const server = createApp({
    weatherService: createWeatherService({ source: 'mock', scenario: 'normal', now: NOW, clientDeps: fast }),
    placeLoader, courseLoader: async () => ({ ok: true, courses: [] }), tokenVerifier, now: NOW,
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await run(base); } finally { await new Promise((r) => server.close(r)); }
}
const ok = async () => ({ ok: true, places: PLACES });

test('장소 번호를 주면 상태만 돌려준다 (없는 번호는 빠지고, 이름·좌표는 없다)', async () => {
  await withServer(ok, async (base) => {
    const res = await fetch(`${base}/place-status?ids=J04,J01,J99`, { headers: AUTH });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, { places: [{ id: 'J04', status: 'paused' }, { id: 'J01', status: 'open' }] });
    assert.equal(JSON.stringify(body).includes('lat'), false);
  });
});

test('잘못된 번호·너무 많은 번호·빈 값은 400, 장소를 못 읽으면 503', async () => {
  await withServer(ok, async (base) => {
    assert.equal((await fetch(`${base}/place-status?ids=`, { headers: AUTH })).status, 400);
    assert.equal((await fetch(`${base}/place-status?ids=J01,bad%20id`, { headers: AUTH })).status, 400);
    const many = Array.from({ length: 11 }, (_, i) => `J${i}`).join(',');
    assert.equal((await fetch(`${base}/place-status?ids=${many}`, { headers: AUTH })).status, 400);
  });
  await withServer(async () => ({ ok: false, reason: 'PLACES_UNAVAILABLE' }), async (base) => {
    assert.equal((await fetch(`${base}/place-status?ids=J01`, { headers: AUTH })).status, 503);
  });
});
