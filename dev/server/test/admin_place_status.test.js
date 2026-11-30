import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createAdminRouter } from '../src/admin/admin_router.js';
import { createAdminGuard } from '../src/admin/admin_guard.js';
import { createAdminAuth, hashPassword } from '../src/admin/admin_session.js';
import { createLoggedStore, createMemoryRunReader } from '../src/admin/run_reader.js';
import { createRecorder } from '../src/agents/common/recorder.js';
import { createMemoryRunStore } from '../src/agents/common/run_store_memory.js';
import { createPresence } from '../src/admin/presence.js';
import { createMemoryPlaceStatusStore, createPgPlaceStatusStore } from '../src/admin/place_status.js';
import { createRuleStatus, RULE_STATUS_POINT } from '../src/admin/rule_status.js';

// 운영자 웹 S-12(장소 운영 상태)·S-13(변경 이력)
const PLACES = [
  { id: 'J01', name: '약령시한의약박물관', district: '중구', status: 'open' },
  { id: 'J02', name: '근대골목', district: '중구', status: 'unknown' },
];
const LIMITS = { maxLlmCalls: 8, deadlineMs: 5000, llmTimeoutMs: 30, maxLoopAttempts: 2, dailyMax: 30 };
const PRESENCE_CFG = { windowMs: 60_000, recentMs: 600_000, maxUsers: 50 };

async function start({ placeStatus, auth = createAdminAuth({}), guard = createAdminGuard({ auth, devOpen: true }) } = {}) {
  const inner = createMemoryRunStore();
  const loggedStore = createLoggedStore(inner);
  const app = express();
  app.use('/admin', createAdminRouter({ guard, auth, reader: createMemoryRunReader(inner), recorder: createRecorder({ store: loggedStore }), loggedStore, storeKind: 'memory', limits: LIMITS, presence: createPresence({ secret: 't', config: PRESENCE_CFG }), presenceConfig: PRESENCE_CFG, placeStatus, delayMs: 0 }));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/admin`;
  const call = async (path, body) => {
    const res = await fetch(`${base}${path}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  return { call, close: () => new Promise((r) => server.close(r)) };
}

test('메모리 저장소: 상태를 바꾸면 목록과 이력에 남고, 같은 상태면 이력을 남기지 않는다', async () => {
  const store = createMemoryPlaceStatusStore({ places: PLACES, now: () => new Date('2026-11-30T01:00:00Z') });
  assert.deepEqual(await store.setStatus({ placeId: 'J01', status: 'paused' }), { ok: true, from: 'open', to: 'paused', changedAt: '2026-11-30T01:00:00.000Z' });
  assert.equal((await store.list()).find((p) => p.id === 'J01').status, 'paused');
  assert.deepEqual(await store.setStatus({ placeId: 'J01', status: 'paused' }), { ok: true, unchanged: true, from: 'paused', to: 'paused' });
  assert.deepEqual(await store.setStatus({ placeId: 'X99', status: 'open' }), { ok: false, reason: 'NOT_FOUND' });
  const hist = await store.history();
  assert.equal(hist.length, 1);
  assert.deepEqual(hist[0], { changedAt: '2026-11-30T01:00:00.000Z', operator: '관리자', placeId: 'J01', name: '약령시한의약박물관', from: 'open', to: 'paused' });
});

test('DB 저장소: 한 SQL 문으로 상태 변경과 이력 추가를 하고, 결과를 화면용으로 바꾼다', async () => {
  const calls = [];
  const fake = async (text, params) => {
    calls.push({ text, params });
    if (text.includes('with cur')) return [{ cur_status: 'open', from_status: 'open', changed_at: new Date('2026-11-30T02:00:00Z') }];
    if (text.includes('place_status_log l')) return [{ changed_at: new Date('2026-11-30T02:00:00Z'), operator: '관리자', place_id: 'J01', name: '약령시한의약박물관', from_status: 'open', to_status: 'paused' }];
    return [{ id: 'J01', name: '약령시한의약박물관', district: '중구', status: 'paused', status_updated_at: null }];
  };
  const store = createPgPlaceStatusStore({ query: fake });
  assert.deepEqual(await store.setStatus({ placeId: 'J01', status: 'paused' }), { ok: true, from: 'open', to: 'paused', changedAt: '2026-11-30T02:00:00.000Z' });
  assert.equal(calls.length, 1, '상태 변경은 SQL 한 번');
  assert.match(calls[0].text, /update public\.places/);
  assert.match(calls[0].text, /insert into public\.place_status_log/);
  assert.deepEqual(calls[0].params, ['J01', 'paused', '관리자']);
  assert.deepEqual((await store.list())[0], { id: 'J01', name: '약령시한의약박물관', district: '중구', status: 'paused', statusUpdatedAt: null });
  assert.equal((await store.history())[0].to, 'paused');
});

test('DB 저장소: 없는 장소는 NOT_FOUND, 같은 상태는 unchanged', async () => {
  const notFound = createPgPlaceStatusStore({ query: async () => [{ cur_status: null, from_status: null, changed_at: null }] });
  assert.deepEqual(await notFound.setStatus({ placeId: 'X99', status: 'open' }), { ok: false, reason: 'NOT_FOUND' });
  const same = createPgPlaceStatusStore({ query: async () => [{ cur_status: 'open', from_status: null, changed_at: null }] });
  assert.deepEqual(await same.setStatus({ placeId: 'J01', status: 'open' }), { ok: true, unchanged: true, from: 'open', to: 'open' });
});

test('관리자 API: 목록 → 상태 바꾸기 → 이력 (S-12 → S-13)', async () => {
  const s = await start({ placeStatus: createMemoryPlaceStatusStore({ places: PLACES }) });
  try {
    const list = await s.call('/api/place-status');
    assert.equal(list.status, 200);
    assert.deepEqual(list.body.places.map((p) => [p.id, p.status]), [['J01', 'open'], ['J02', 'unknown']]);
    const saved = await s.call('/api/place-status/J02', { status: 'open' });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.from, 'unknown');
    assert.equal(saved.body.to, 'open');
    const hist = await s.call('/api/place-status/history');
    assert.equal(hist.body.history.length, 1);
    assert.equal(hist.body.history[0].placeId, 'J02');
    assert.equal(hist.body.history[0].operator, '관리자');
  } finally { await s.close(); }
});

test('관리자 API: 잘못된 상태·장소 번호는 400, 없는 장소는 404, 저장 실패는 500', async () => {
  const failing = { kind: 'db', list: async () => [], history: async () => [], setStatus: async () => { throw new Error('db down'); } };
  const s = await start({ placeStatus: createMemoryPlaceStatusStore({ places: PLACES }) });
  const f = await start({ placeStatus: failing });
  try {
    assert.equal((await s.call('/api/place-status/J01', { status: 'closed' })).status, 400);
    assert.equal((await s.call('/api/place-status/J01', {})).status, 400);
    assert.equal((await s.call('/api/place-status/bad%20id', { status: 'open' })).status, 400);
    assert.equal((await s.call('/api/place-status/X99', { status: 'open' })).status, 404);
    const err = await f.call('/api/place-status/J01', { status: 'paused' });
    assert.equal(err.status, 500);
    assert.deepEqual(err.body, { ok: false, reason: 'SAVE_FAILED' });
  } finally { await s.close(); await f.close(); }
});

test('관리자 API: 저장소가 없으면 501, 로그인 전이면 401', async () => {
  const none = await start({});
  const auth = createAdminAuth({ username: 'admin', passwordHash: await hashPassword('correct horse battery'), secret: 'k'.repeat(40) });
  const locked = await start({ placeStatus: createMemoryPlaceStatusStore({ places: PLACES }), auth, guard: createAdminGuard({ auth }) });
  try {
    assert.equal((await none.call('/api/place-status')).status, 501);
    assert.equal((await locked.call('/api/place-status')).status, 401);
    assert.equal((await locked.call('/api/place-status/J01', { status: 'paused' })).status, 401);
  } finally { await none.close(); await locked.close(); }
});

// 규칙 상태 (읽기 전용, F-19): 길 추천과 같은 규칙으로 지금 모드를 보여 준다

test('규칙 상태: 날씨로 모드를 계산하고, 특보는 연결 전이라 null', async () => {
  const seen = [];
  const weatherService = { getWeather: async (p) => { seen.push(p); return { status: 'ok', temperatureC: 20, apparentTemperatureC: null, hour: 14, baseTime: '2026-11-30T14:00:00+09:00' }; } };
  const out = await createRuleStatus({ weatherService })();
  assert.deepEqual(out, { district: '중구', mode: 'EXPLORE', reason: 'TEMPERATURE', hour: 14, baseTime: '2026-11-30T14:00:00+09:00', alert: null });
  assert.deepEqual(seen[0], { latitude: RULE_STATUS_POINT.latitude, longitude: RULE_STATUS_POINT.longitude });
  const unknown = await createRuleStatus({ weatherService: { getWeather: async () => ({ status: 'unavailable' }) } })();
  assert.equal(unknown.mode, 'UNKNOWN');
  assert.equal(unknown.hour, null);
});

test('관리자 API: 규칙 상태는 있으면 200, 없으면 501', async () => {
  const ruleStatus = async () => ({ district: '중구', mode: 'SHADE', reason: 'TEMPERATURE', hour: 14, baseTime: null, alert: null });
  const inner = createMemoryRunStore();
  const loggedStore = createLoggedStore(inner);
  const auth = createAdminAuth({});
  const make = (rs) => {
    const app = express();
    app.use('/admin', createAdminRouter({ guard: createAdminGuard({ auth, devOpen: true }), auth, reader: createMemoryRunReader(inner), recorder: createRecorder({ store: loggedStore }), loggedStore, storeKind: 'memory', limits: LIMITS, presence: createPresence({ secret: 't', config: PRESENCE_CFG }), presenceConfig: PRESENCE_CFG, ruleStatus: rs, delayMs: 0 }));
    return http.createServer(app);
  };
  for (const [rs, code] of [[ruleStatus, 200], [null, 501]]) {
    const server = make(rs);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const res = await fetch(`http://127.0.0.1:${server.address().port}/admin/api/rule-status`);
    assert.equal(res.status, code);
    if (code === 200) assert.equal((await res.json()).mode, 'SHADE');
    await new Promise((r) => server.close(r));
  }
});
