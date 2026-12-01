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
