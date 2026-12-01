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

async function get(t, { devOpen = true, toolcallEval } = {}) {
  const auth = createAdminAuth({});
  const store = createMemoryRunStore();
  const loggedStore = createLoggedStore(store);
  const app = express();
  app.use('/admin', createAdminRouter({ guard: createAdminGuard({ auth, devOpen }), auth, reader: createMemoryRunReader(store), recorder: createRecorder({ store: loggedStore }), loggedStore, storeKind: 'memory', limits: LIMITS, presence: createPresence({ secret: 's', config: PRESENCE_CFG }), presenceConfig: PRESENCE_CFG, ...(toolcallEval ? { toolcallEval } : {}) }));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const res = await fetch(`http://127.0.0.1:${server.address().port}/admin/api/toolcall-eval`);
  return { status: res.status, body: await res.json() };
}

test('관리자 API: 저장된 시험 회차를 돌려준다', async (t) => {
  const r = await get(t, { toolcallEval: async () => [{ round: 1, summary: { score: 90 } }] });
  assert.deepEqual(r, { status: 200, body: { rounds: [{ round: 1, summary: { score: 90 } }], maxRounds: 10 } });
});

test('관리자 API: 로그인 설정이 없으면 닫혀 있다', async (t) => {
  const r = await get(t, { devOpen: false, toolcallEval: async () => [] });
  assert.equal(r.status, 503);
});
