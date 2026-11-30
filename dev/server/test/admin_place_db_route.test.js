import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createAdminRouter } from '../src/admin/admin_router.js';
import { createAdminGuard } from '../src/admin/admin_guard.js';
import { createAdminAuth } from '../src/admin/admin_session.js';
import { createLoggedStore, createMemoryRunReader } from '../src/admin/run_reader.js';
import { createRecorder } from '../src/agents/common/recorder.js';
import { createMemoryRunStore } from '../src/agents/common/run_store_memory.js';
import { createPresence } from '../src/admin/presence.js';

const LIMITS = { maxLlmCalls: 8, deadlineMs: 5000, llmTimeoutMs: 30, maxLoopAttempts: 2, dailyMax: 30 };
const PRESENCE_CFG = { windowMs: 60_000, recentMs: 600_000, maxUsers: 50 };
const PLACES = [{ id: 'J10', name: '계산성당', closeHour: 18 }, { id: 'J02', name: '약전골목' }];

async function serve(t, ai) {
  const auth = createAdminAuth({});
  const store = createMemoryRunStore();
  const loggedStore = createLoggedStore(store);
  const app = express();
  app.use('/admin', createAdminRouter({ guard: createAdminGuard({ auth, devOpen: true }), auth, reader: createMemoryRunReader(store), recorder: createRecorder({ store: loggedStore }), loggedStore, storeKind: 'memory', limits: LIMITS, presence: createPresence({ secret: 's', config: PRESENCE_CFG }), presenceConfig: PRESENCE_CFG, ai }));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}/admin/api`;
  return {
    post: async (path, body) => { const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; },
    get: async (path) => (await fetch(base + path)).json(),
  };
}

test('관리자 API: 고른 장소를 기존 정보 갱신에 넘기고, 변경 후보 목록을 돌려준다', async (t) => {
  const seen = [];
  const placeDb = { refresh: async ({ places }) => (seen.push(places.map((p) => p.id)), { ok: true, status: 'waiting_approval', approvalId: 'a1' }), pendingList: () => [] };
  const updates = { list: async () => [{ id: 'u1', placeId: 'J10', field: 'closeHour', oldValue: '18', newValue: '17', status: 'pending' }] };
  const s = await serve(t, { placeDb, updates, loadPlaces: async () => ({ ok: true, places: PLACES }), candidates: { list: async () => [] } });
  const r = await s.post('/place-db/refresh', { placeIds: ['J10', 'NOPE'] });
  assert.equal(r.body.status, 'waiting_approval');
  assert.deepEqual(seen, [['J10']]);
  assert.equal((await s.get('/place-db/candidates')).updates[0].newValue, '17');
});

test('관리자 API: 장소는 1~5곳, id 형식이 맞아야 한다', async (t) => {
  const placeDb = { refresh: async () => ({ ok: true }), pendingList: () => [] };
  const s = await serve(t, { placeDb, loadPlaces: async () => ({ ok: true, places: PLACES }) });
  for (const body of [{}, { placeIds: [] }, { placeIds: ['a', 'b', 'c', 'd', 'e', 'f'] }, { placeIds: ['../x'] }]) {
    assert.equal((await s.post('/place-db/refresh', body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await s.post('/place-db/refresh', { placeIds: ['ZZ'] })).status, 404);
});
