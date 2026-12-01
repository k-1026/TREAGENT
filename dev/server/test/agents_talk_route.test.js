import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createAgentsRouter } from '../src/routes/agents.js';
import { createMemoryGameStores } from '../src/agents/stores/game_stores.js';

const PLACES = [
  { id: 'J10', name: '계산성당', type: 'indoor', lat: 35.8665, lng: 128.5882 },
  { id: 'J02', name: '약전골목', type: 'outdoor', lat: 35.869, lng: 128.59 },
];

async function serve(t, orchestrator) {
  const app = express();
  app.use((req, _res, next) => { req.userId = 'user-1'; next(); });
  app.use('/agents', createAgentsRouter({ agents: {}, stores: createMemoryGameStores(), placeLoader: async () => ({ ok: true, places: PLACES }), orchestrator }));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/agents/talk`;
  const post = async (body) => {
    const res = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  };
  t.after(() => { server.closeAllConnections(); server.close(); });
  return { post };
}
function spy() {
  const seen = [];
  const fn = async (req) => { seen.push(req); return { reply: '네!', kind: 'answer', toolsCalled: ['talk'], results: [] }; };
  fn.seen = seen;
  return fn;
}

test('talk: 지휘자가 없으면(스위치 꺼짐) 503 AGENT_OFF', async (t) => {
  const s = await serve(t, null);
  assert.deepEqual(await s.post({ text: '안녕' }), { status: 503, body: { error: 'AGENT_OFF' } });
});

test('talk: 말과 상태를 지휘자에게 넘기고, 장소는 서버 목록에서 찾고, 계정은 로그인에서 온다', async (t) => {
  const orch = spy();
  const s = await serve(t, orch);
  const r = await s.post({ text: '도착했어', context: { step: 'travel', placeIds: ['J10', 'NOPE'], ticketId: 't1', courseTitle: '근대길', theme: 'history' }, position: { latitude: 35.8665, longitude: 128.5882 }, userKey: 'hacker' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { reply: '네!', kind: 'answer', toolsCalled: ['talk'], results: [] });
  const q = orch.seen[0];
  assert.equal(q.userKey, 'user-1');
  assert.deepEqual(q.places.map((p) => p.id), ['J10']);
  assert.equal(q.allPlaces.length, 2);
  assert.deepEqual(q.context, { step: 'travel', placeIds: ['J10'], ticketId: 't1', courseTitle: '근대길', theme: 'history' });
  assert.equal(q.submission, undefined);
});

test('talk: 제출은 말 없이 보낼 수 있다', async (t) => {
  const orch = spy();
  const s = await serve(t, orch);
  assert.equal((await s.post({ submission: { ticketId: 't1', answer: '종' } })).status, 200);
  assert.deepEqual(orch.seen[0].submission, { ticketId: 't1', answer: '종', imageBase64: undefined });
});

test('talk: 잘못된 입력은 400이고 지휘자를 부르지 않는다', async (t) => {
  const orch = spy();
  const s = await serve(t, orch);
  const bad = [
    {},
    { text: '' },
    { text: 'a'.repeat(201) },
    { text: '안녕', position: { latitude: 999, longitude: 1 } },
    { text: '안녕', context: { placeIds: 'J10' } },
    { text: '안녕', context: { step: 'hack' } },
    { text: '안녕', context: { ticketId: '../x' } },
    { submission: { answer: '종' } },
  ];
  for (const body of bad) assert.deepEqual(await s.post(body), { status: 400, body: { error: 'INVALID_INPUT' } }, JSON.stringify(body).slice(0, 60));
  assert.equal(orch.seen.length, 0);
});

test('talk: 칩 명령(command)은 도구 이름이 목록에 있을 때만 지휘자에게 넘긴다', async (t) => {
  const orch = spy();
  const s = await serve(t, orch);
  assert.equal((await s.post({ command: { tool: 'history_course', args: { count: 3 } }, context: { step: 'routes' } })).status, 200);
  assert.deepEqual(orch.seen[0].command, { tool: 'history_course', args: { count: 3 } });
  for (const command of [{ tool: 'hack' }, { tool: 'mission', args: [] }, 'history_course', null]) {
    assert.deepEqual(await s.post({ command }), { status: 400, body: { error: 'INVALID_INPUT' } });
  }
  assert.equal(orch.seen.length, 1);
});

test('talk: stream이면 단계를 한 줄씩 보내고 마지막 줄에 결과를 보낸다 (단계에는 이름·결과·시간만)', async (t) => {
  const { reportProgress } = await import('../src/agents/common/progress.js');
  const orch = async () => {
    reportProgress({ phase: 'start', agent: 'course', node: 'history', attempt: 1 });
    reportProgress({ phase: 'end', agent: 'course', node: 'history', attempt: 1, ok: false, code: 'NO_EVIDENCE', ms: 1234, prompt: '비밀 프롬프트' });
    return { reply: '좋아요!', kind: 'command', toolsCalled: [], results: [] };
  };
  const app = express();
  app.use((req, _res, next) => { req.userId = 'user-1'; next(); });
  app.use('/agents', createAgentsRouter({ agents: {}, stores: createMemoryGameStores(), placeLoader: async () => ({ ok: true, places: PLACES }), orchestrator: orch }));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const res = await fetch(`http://127.0.0.1:${server.address().port}/agents/talk`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: '역사 길', stream: true }) });
  assert.match(res.headers.get('content-type'), /ndjson/);
  const lines = (await res.text()).trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(lines[0], { type: 'step', phase: 'start', agent: 'course', node: 'history', attempt: 1 });
  assert.deepEqual(lines[1], { type: 'step', phase: 'end', agent: 'course', node: 'history', attempt: 1, ok: false, code: 'NO_EVIDENCE', ms: 1234 });
  assert.deepEqual(lines[2], { type: 'done', body: { reply: '좋아요!', kind: 'command', toolsCalled: [], results: [] } });
  assert.ok(!JSON.stringify(lines).includes('비밀'));
});

test('progress: 알릴 곳이 없으면 아무것도 하지 않고, 요청마다 따로 묶인다', async () => {
  const { withProgress, reportProgress } = await import('../src/agents/common/progress.js');
  reportProgress({ phase: 'start', node: 'history' }); // 알릴 곳 없음: 에러 없음
  const a = [];
  const b = [];
  await Promise.all([
    withProgress((e) => a.push(e.node), async () => { await new Promise((r) => setTimeout(r, 5)); reportProgress({ phase: 'start', node: 'order' }); }),
    withProgress((e) => b.push(e.node), async () => { reportProgress({ phase: 'start', node: 'checker' }); }),
  ]);
  assert.deepEqual(a, ['order']);
  assert.deepEqual(b, ['checker']);
});
