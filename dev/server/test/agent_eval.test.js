import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { AGENT_CASES, AGENTS, casesFor } from '../src/agents/eval/agent_cases.js';
import { createMeter, runTrial, summarizeCell, wilson } from '../src/agents/eval/agent_eval.js';
import { createAdminRouter } from '../src/admin/admin_router.js';
import { createAdminGuard } from '../src/admin/admin_guard.js';
import { createAdminAuth } from '../src/admin/admin_session.js';
import { createLoggedStore, createMemoryRunReader } from '../src/admin/run_reader.js';
import { createRecorder } from '../src/agents/common/recorder.js';
import { createMemoryRunStore } from '../src/agents/common/run_store_memory.js';
import { createPresence } from '../src/admin/presence.js';

test('반복 시험: 모든 에이전트에 문제가 있고, 가짜 LLM으로는 모두 통과한다 (채점 코드 확인)', async () => {
  for (const a of AGENTS) assert.ok(casesFor(a).length > 0, a);
  for (const c of AGENT_CASES) {
    const meter = createMeter();
    const row = await runTrial({ testCase: c, mode: 'mock', meter });
    assert.equal(row.ok, true, `${c.id}: ${row.code}`);
    assert.ok(row.llmCalls >= 0);
  }
});

test('반복 시험: 기록 한 줄에 키·AI 원문이 없다', async () => {
  const meter = createMeter();
  const row = await runTrial({ testCase: casesFor('chat')[0], mode: 'mock', meter });
  assert.deepEqual(Object.keys(row).sort(), ['at', 'caseId', 'code', 'errors', 'firstPass', 'group', 'llmCalls', 'llmMs', 'ms', 'ok', 'outcome', 'rejects', 'retries', 'type'].sort());
});

test('계량기: 5xx는 한 번 다시 부르고, 429는 다시 부르지 않으며, 몫을 넘기지 않는다', async () => {
  const meter = createMeter({ maxCalls: 3, retryWaitMs: 0 });
  let n = 0;
  meter.beginTrial();
  assert.equal(await meter.call(async () => { n += 1; if (n === 1) throw Object.assign(new Error('x'), { status: 503 }); return 'ok'; }), 'ok');
  await assert.rejects(meter.call(async () => { throw Object.assign(new Error('x'), { status: 429 }); }));
  assert.equal(meter.consecutive429, 1);
  await assert.rejects(meter.call(async () => 'never'), /EVAL_BUDGET/);
  const t = meter.endTrial();
  assert.deepEqual([t.llmCalls, t.retries, t.errors], [3, 1, ['HTTP_503', 'HTTP_429']]);
});

test('통계: 호출 오류는 통과율 분모에서 빼고, 신뢰구간과 시간을 낸다', () => {
  const at = new Date().toISOString();
  const tr = (ok, extra = {}) => ({ type: 'trial', caseId: 'c', group: 'tuning', ok, firstPass: ok, outcome: ok ? 'agent' : 'agent', code: ok ? null : 'COUNT', ms: 1000, llmCalls: 1, llmMs: [900], errors: [], retries: 0, at, ...extra });
  const cell = summarizeCell([
    { type: 'start', agent: 'course', model: 'm', mode: 'live', planned: 4, maxCalls: 10, at },
    tr(true), tr(true), tr(false),
    tr(false, { outcome: 'error', code: 'HTTP_429', errors: ['HTTP_429'] }),
  ]);
  assert.deepEqual([cell.done, cell.graded, cell.passed, cell.infraErrors, cell.passRate, cell.status], [4, 3, 2, 1, 66.7, 'running']);
  assert.deepEqual(cell.ci95, wilson(2, 3));
  assert.equal(cell.msMedian, 1000);
  assert.deepEqual(cell.failCodes, [{ code: 'COUNT', count: 1 }, { code: 'HTTP_429', count: 1 }]);
  assert.equal(wilson(0, 0), null);
});

test('관리자 API: 진행 기록이 있으면 실시간, 없으면 저장된 요약을 낸다', async (t) => {
  const auth = createAdminAuth({});
  const store = createMemoryRunStore();
  const loggedStore = createLoggedStore(store);
  const P = { windowMs: 60_000, recentMs: 600_000, maxUsers: 50 };
  let live = { cells: [{ file: 'a', agent: 'chat' }] };
  const app = express();
  app.use('/admin', createAdminRouter({ guard: createAdminGuard({ auth, devOpen: true }), auth, reader: createMemoryRunReader(store), recorder: createRecorder({ store: loggedStore }), loggedStore, storeKind: 'memory', limits: { maxLlmCalls: 8, deadlineMs: 5000, llmTimeoutMs: 30, maxLoopAttempts: 2, dailyMax: 30 }, presence: createPresence({ secret: 's', config: P }), presenceConfig: P, agentEval: async () => live, agentEvalSummary: async () => ({ cells: [{ file: 's' }], updatedAt: 'x' }) }));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const url = `http://127.0.0.1:${server.address().port}/admin/api/agent-eval/live`;
  assert.equal((await (await fetch(url)).json()).source, 'live');
  live = { cells: [] };
  const b = await (await fetch(url)).json();
  assert.deepEqual([b.source, b.cells[0].file], ['summary', 's']);
});
