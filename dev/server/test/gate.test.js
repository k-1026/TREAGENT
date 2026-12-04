import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { checkOut, createGate, OUT_FALLBACK } from '../src/gate/gate.js';
import { SAFETY_REPLY } from '../src/agents/chat/agent.js';

test('출구: 금칙어가 든 글은 고정 문장으로 바꾼다', () => {
  assert.equal(checkOut('대구 최고의 길이에요.'), OUT_FALLBACK);
  assert.equal(checkOut('천천히 걷기 좋아요.'), '천천히 걷기 좋아요.');
});

test('출구: 날짜 같은 객체는 건드리지 않는다', async () => {
  const at = new Date('2026-12-01T00:00:00Z');
  const s = await serve((req, res) => res.json({ startedAt: at, reply: 'ok' }));
  try {
    assert.equal((await s.post('/agents/talk', { text: '안녕' })).body.startedAt, at.toISOString());
  } finally { await s.close(); }
});

test('출구: 좌표처럼 보이는 숫자는 지우고, 긴 글은 자르지 않는다', () => {
  assert.equal(checkOut('지금 35.871234, 128.601234 근처예요.'), '지금 (위치 숨김), (위치 숨김) 근처예요.');
  assert.equal(checkOut('가'.repeat(3000)).length, 3000); // 길이는 자르지 않는다 (2026-12-02)
  assert.equal(checkOut('운영은 09:00~18:00이에요.'), '운영은 09:00~18:00이에요.'); // 시각은 그대로
});

async function serve(handler) {
  const app = express(); // app.js처럼 /agents 앞에 전체 본문 파서를 두지 않는다
  const gate = createGate();
  app.use('/agents', gate.in, gate.out, handler);
  app.use('/recommend', gate.out, (req, res) => res.json({ route: { title: '맑은날 근대골목길', reason: '유일한 길이에요.', placeReasons: [{ placeId: 'a', reason: '최초의 성당이에요.' }] } }));
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (path, body) => {
    const res = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  return { post, close: () => new Promise((r) => server.close(r)) };
}

test('입구: 위험한 말은 에이전트에 닿기 전에 안전 안내로 끝난다 (대화·이야기하기)', async () => {
  let reached = 0;
  const s = await serve((req, res) => { reached += 1; res.json({ reply: '안녕하세요' }); });
  try {
    for (const [path, body] of [['/agents/talk', { text: '숨이 안 쉬어져요' }], ['/agents/chat', { question: '쓰러질 것 같아' }]]) {
      const r = await s.post(path, body);
      assert.deepEqual(r.body, { reply: SAFETY_REPLY, kind: 'safety' }, path);
    }
    assert.equal(reached, 0);
    assert.equal((await s.post('/agents/talk', { text: '안녕' })).body.reply, '안녕하세요');
    assert.equal(reached, 1);
  } finally { await s.close(); }
});

test('출구: 모든 에이전트 답의 글(reply·text·caption·hint·reason)을 한 번에 검사한다', async () => {
  const s = await serve((req, res) => res.json({ reply: '최고예요', diary: { text: '좋았어요' }, card: { caption: '유일한 카드' }, hint: '오후예요', results: [{ data: { reason: '최초' } }] }));
  try {
    const r = await s.post('/agents/talk', { text: '안녕' });
    assert.equal(r.body.reply, OUT_FALLBACK);
    assert.equal(r.body.diary.text, '좋았어요');
    assert.equal(r.body.card.caption, OUT_FALLBACK);
    assert.equal(r.body.hint, '오후예요');
    assert.equal(r.body.results[0].data.reason, OUT_FALLBACK);
    const rec = await s.post('/recommend', {});
    assert.equal(rec.body.route.reason, OUT_FALLBACK);
    assert.equal(rec.body.route.placeReasons[0].reason, OUT_FALLBACK);
    assert.equal(rec.body.route.title, '맑은날 근대골목길');
  } finally { await s.close(); }
});

test('입구: 주소 끝의 / 나 대문자로 바꿔도 위험한 말 검사를 건너뛰지 못한다', async () => {
  let reached = 0;
  const s = await serve((req, res) => { reached += 1; res.json({ reply: '안녕하세요' }); });
  try {
    for (const path of ['/agents/chat/', '/agents/CHAT', '/agents/Chat//', '/agents/TALK/']) {
      const body = /chat/i.test(path) ? { question: '쓰러질 것 같아' } : { text: '숨이 안 쉬어져요' };
      assert.deepEqual((await s.post(path, body)).body, { reply: SAFETY_REPLY, kind: 'safety' }, path);
    }
    assert.equal(reached, 0);
  } finally { await s.close(); }
});

test('입구: 문지기는 작은 본문 주소의 크기 제한을 풀지 않는다', async () => {
  const app = express();
  const gate = createGate();
  const router = express.Router();
  const small = express.json({ limit: '16kb' });
  const big = express.json({ limit: '8mb' });
  let reached = 0;
  const ok = (req, res) => { reached += 1; res.json({ reply: 'ok' }); };
  router.post('/chat', small, ok);
  router.post('/mission/hint', small, ok);
  router.post('/talk', big, ok);
  app.use('/agents', gate.in, gate.out, router);
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const send = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.status);
  try {
    const huge = 'a'.repeat(200 * 1024);
    assert.equal(await send('/agents/chat', { question: huge }), 413);
    assert.equal(await send('/agents/chat/', { question: huge }), 413);
    assert.equal(await send('/agents/mission/hint', { placeId: huge }), 413);
    assert.equal(reached, 0);
    assert.equal(await send('/agents/talk', { text: '안녕', imageBase64: huge }), 200); // 사진이 있는 /talk는 크게 받는다
    assert.equal(await send('/agents/chat', { question: '안녕' }), 200);
    assert.equal(reached, 2);
  } finally { await new Promise((r) => server.close(r)); }
});
