import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createGamesRouter } from '../src/routes/games.js';
import { createMemoryBoardStore } from '../src/games/board_store.js';
import { BOARD_LIMITS, weekStart } from '../src/games/board_rules.js';
import { CODES } from '../src/games/replay.js';
import { seededRand } from '../src/games/engines/shared/seeded_rand.js';
import * as mole from '../src/games/engines/mole/engine.js';
import * as cardFlip from '../src/games/engines/card_flip/engine.js';
import { createApp } from '../src/app.js';
import { createWeatherService } from '../src/weather/index.js';

// 순위표 라우터: 시작(씨앗·도착 확인) → 끝(다시 계산·기록) → 순위 조회
const PLACES = [{ id: 'J01', name: '약령시', status: 'open', lat: 35.87, lng: 128.59 }];
const AT_PLACE = { latitude: 35.87, longitude: 128.59 };
const FAR = { latitude: 35.9, longitude: 128.7 };

async function withRouter(run, { nicknames, limits = BOARD_LIMITS } = {}) {
  let clock = new Date('2026-12-02T03:00:00Z').getTime(); // 한국 시간 수요일 12시
  const store = createMemoryBoardStore({ nicknames });
  const app = express();
  const smallJson = express.json({ limit: '1kb' });
  app.use((req, res, next) => (req.path === '/games/finish' ? next() : smallJson(req, res, next))); // app.js와 같게: /games/finish만 라우터가 따로 읽는다
  app.use((req, res, next) => { req.userId = req.get('x-user') ?? 'u1'; next(); });
  app.use('/games', createGamesRouter({ store, placeLoader: async () => ({ ok: true, places: PLACES }), now: () => new Date(clock), limits }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/games`;
  const call = (path, { user = 'u1', body } = {}) =>
    fetch(base + path, body === undefined ? { headers: { 'x-user': user } } : { method: 'POST', headers: { 'x-user': user, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const tick = (ms) => { clock += ms; };
  try { await run({ call, tick, store }); } finally { await new Promise((r) => server.close(r)); }
}

// 서버가 준 씨앗으로 두더지 한 판 (최소 누르기 n번)
function moleLog(seed, whackEvery) {
  const rand = seededRand(seed);
  let g = mole.newGame();
  const log = [];
  let k = 0;
  while (!g.over) {
    const i = g.holes.findIndex((h) => h.kind && h.up && !h.hit);
    if (i >= 0 && k++ % whackEvery === 0) { g = mole.whack(g, i, rand); log.push(i); }
    g = mole.tick(g, mole.TICK_MS, rand); log.push(CODES.mole.tick);
  }
  return { log, score: g.score };
}

async function playMole({ call, tick }, { user = 'u1', whackEvery = 1, placeId, position } = {}) {
  const s = await (await call('/start', { user, body: { game: 'mole', mode: 'default', placeId, position } })).json();
  const { log, score } = moleLog(s.seed, whackEvery);
  tick(31_000);
  const res = await call('/finish', { user, body: { ticketId: s.ticketId, log } });
  return { start: s, res, body: await res.json(), score };
}

test('이번 주 시작은 한국 시간 월요일 00:00', () => {
  assert.equal(weekStart(new Date('2026-12-02T03:00:00Z')).toISOString(), '2026-11-29T15:00:00.000Z'); // 수요일 → 11/30(월) 0시 KST
  assert.equal(weekStart(new Date('2026-11-29T15:30:00Z')).toISOString(), '2026-11-29T15:00:00.000Z'); // 월요일 0시 30분 KST
  assert.equal(weekStart(new Date('2026-11-29T14:59:00Z')).toISOString(), '2026-11-22T15:00:00.000Z'); // 일요일 23시 59분 KST
});

test('한 판 하고 끝내면 서버가 다시 계산한 점수로 순위에 오른다 (앱 점수는 받지 않는다)', async () => {
  await withRouter(async (ctx) => {
    const { res, body, score } = await playMole(ctx);
    assert.equal(res.status, 200);
    assert.equal(body.score, score);
    assert.equal(body.durationMs, mole.PLAY_MS);
    const board = await (await ctx.call('/board?game=mole&mode=default&period=week')).json();
    assert.equal(board.top.length, 1);
    assert.deepEqual(board.top[0], { rank: 1, name: '길동무', score, durationMs: mole.PLAY_MS, moves: board.top[0].moves, me: true });
    assert.equal(board.me.rank, 1);
    assert.equal(JSON.stringify(board).includes('u1'), false); // 사용자 id는 내보내지 않는다
  });
});

test('티켓은 한 번만, 본인만 쓸 수 있다', async () => {
  await withRouter(async (ctx) => {
    const s = await (await ctx.call('/start', { body: { game: 'mole', mode: 'default' } })).json();
    const { log } = moleLog(s.seed, 1);
    ctx.tick(31_000);
    assert.equal((await ctx.call('/finish', { user: 'u2', body: { ticketId: s.ticketId, log } })).status, 404);
    assert.equal((await ctx.call('/finish', { body: { ticketId: s.ticketId, log } })).status, 200);
    assert.equal((await ctx.call('/finish', { body: { ticketId: s.ticketId, log } })).status, 404);
  });
});

test('실제로 흐른 시간보다 게임 시간이 길면 거절한다 (TOO_FAST)', async () => {
  await withRouter(async (ctx) => {
    const s = await (await ctx.call('/start', { body: { game: 'mole', mode: 'default' } })).json();
    const { log } = moleLog(s.seed, 1);
    ctx.tick(5_000); // 30초 판인데 5초만 흘렀다
    const res = await ctx.call('/finish', { body: { ticketId: s.ticketId, log } });
    assert.equal(res.status, 422);
    assert.equal((await res.json()).error, 'TOO_FAST');
  });
});

test('조작한 기록은 거절하고 순위에 넣지 않는다', async () => {
  await withRouter(async (ctx) => {
    const s = await (await ctx.call('/start', { body: { game: 'mole', mode: 'default' } })).json();
    ctx.tick(31_000);
    const res = await ctx.call('/finish', { body: { ticketId: s.ticketId, log: [99], score: 999999 } });
    assert.equal(res.status, 422);
    const board = await (await ctx.call('/board?game=mole&mode=default&period=all')).json();
    assert.deepEqual(board.top, []);
  });
});

test('장소 순위에는 도착 확인 뒤 시작한 판만, 주머니 순위에는 모두 들어간다', async () => {
  await withRouter(async (ctx) => {
    const here = await playMole(ctx, { user: 'u1', whackEvery: 3, placeId: 'J01', position: AT_PLACE });
    const away = await playMole(ctx, { user: 'u2', whackEvery: 1, placeId: 'J01', position: FAR });
    assert.equal(here.start.onSite, true);
    assert.equal(away.start.onSite, false);
    const place = await (await ctx.call('/board?game=mole&mode=default&place=J01&period=all')).json();
    assert.equal(place.top.length, 1);
    assert.equal(place.top[0].me, true); // u1만
    const pouch = await (await ctx.call('/board?game=mole&mode=default&period=all')).json();
    assert.equal(pouch.top.length, 2);
    assert.ok(pouch.top[0].score >= pouch.top[1].score);
    assert.equal(JSON.stringify(place).includes('35.87'), false); // 좌표는 답에 없다
  });
});

test('이용자마다 가장 잘한 판 하나만 세고, 지난주 판은 이번 주 순위에 없다', async () => {
  await withRouter(async (ctx) => {
    await playMole(ctx, { user: 'u1', whackEvery: 4 });
    ctx.tick(7 * 24 * 60 * 60 * 1000); // 다음 주로
    await playMole(ctx, { user: 'u1', whackEvery: 1 });
    await playMole(ctx, { user: 'u1', whackEvery: 6 });
    const week = await (await ctx.call('/board?game=mole&mode=default&period=week')).json();
    const all = await (await ctx.call('/board?game=mole&mode=default&period=all')).json();
    assert.equal(week.top.length, 1);
    assert.equal(all.top.length, 1);
    assert.equal(ctx.store.plays.length, 3);
  });
});

test('짝 맞추기는 다 깬 판만, 시간이 짧은 순', async () => {
  await withRouter(async (ctx) => {
    for (const [user, gap] of [['slow', 900], ['fast', 300]]) {
      const s = await (await ctx.call('/start', { user, body: { game: 'card_flip', mode: '4x3' } })).json();
      const g0 = cardFlip.newGame('4x3', ['a', 'b', 'c', 'd', 'e', 'f'], seededRand(s.seed));
      const byItem = new Map();
      g0.deck.forEach((c, i) => byItem.set(c.itemId, [...(byItem.get(c.itemId) ?? []), i]));
      const log = [...byItem.values()].flat();
      ctx.tick(gap * log.length + 1000); // 실제로 흐른 시간도 게임 시간과 비슷하게
      const res = await ctx.call('/finish', { user, body: { ticketId: s.ticketId, log, times: log.map((_, i) => gap * (i + 1)) } });
      assert.equal(res.status, 200);
    }
    const s = await (await ctx.call('/start', { user: 'quit', body: { game: 'card_flip', mode: '4x3' } })).json();
    ctx.tick(1000);
    assert.equal((await ctx.call('/finish', { user: 'quit', body: { ticketId: s.ticketId, log: [0], times: [10] } })).status, 200);
    const board = await (await ctx.call('/board?game=card_flip&mode=4x3&period=week', { user: 'fast' })).json();
    assert.deepEqual(board.top.map((r) => [r.rank, r.durationMs, r.me]), [[1, 3600, true], [2, 10800, false]]);
  });
});

test('잘못된 입력은 400', async () => {
  await withRouter(async (ctx) => {
    assert.equal((await ctx.call('/start', { body: { game: 'chess', mode: 'default' } })).status, 400);
    assert.equal((await ctx.call('/start', { body: { game: 'card_flip', mode: 'default' } })).status, 400);
    assert.equal((await ctx.call('/start', { body: { game: 'mole', mode: 'default', placeId: '../x' } })).status, 400);
    assert.equal((await ctx.call('/board?game=mole&mode=default&period=month')).status, 400);
    assert.equal((await ctx.call('/board?game=mole')).status, 400);
  });
});

test('createApp에 연결: 로그인 필요, 끝내기는 1KB보다 큰 기록도 받는다', async () => {
  const NOW = () => new Date('2026-12-02T03:00:00Z');
  const server = createApp({
    weatherService: createWeatherService({ source: 'mock', scenario: 'normal', now: NOW, clientDeps: { sleep: () => Promise.resolve(), random: () => 0 } }),
    placeLoader: async () => ({ ok: true, places: PLACES }),
    courseLoader: async () => ({ ok: true, courses: [] }),
    tokenVerifier: { verify: async (h) => (h === 'Bearer t' ? { ok: true, userId: '00000000-0000-4000-8000-000000000001' } : { ok: false }) },
    now: NOW,
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await fetch(`${base}/games/board?game=mole&mode=default`)).status, 401);
    const s = await (await fetch(`${base}/games/start`, { method: 'POST', headers: { Authorization: 'Bearer t', 'content-type': 'application/json' }, body: JSON.stringify({ game: 'mole', mode: 'default' }) })).json();
    const { log } = moleLog(s.seed, 1);
    assert.ok(JSON.stringify({ ticketId: s.ticketId, log }).length > 1024);
    // 시계를 고정했으므로 TOO_FAST(422)가 나와야 한다. 413(본문이 너무 큼)이 아니면 큰 본문을 받은 것이다
    const res = await fetch(`${base}/games/finish`, { method: 'POST', headers: { Authorization: 'Bearer t', 'content-type': 'application/json' }, body: JSON.stringify({ ticketId: s.ticketId, log }) });
    assert.equal(res.status, 422);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('열린 판은 한 사람당 3개: 넘으면 그 사람의 가장 오래된 판만 지운다', async () => {
  await withRouter(async (ctx) => {
    const other = await (await ctx.call('/start', { user: 'u2', body: { game: 'mole', mode: 'default' } })).json();
    const mine = [];
    for (let i = 0; i < 4; i++) mine.push(await (await ctx.call('/start', { user: 'u1', body: { game: 'mole', mode: 'default' } })).json());
    const { log } = moleLog(mine[0].seed, 1);
    ctx.tick(31_000);
    assert.equal((await ctx.call('/finish', { user: 'u1', body: { ticketId: mine[0].ticketId, log } })).status, 404); // 밀려남
    assert.equal((await ctx.call('/finish', { user: 'u1', body: { ticketId: mine[3].ticketId, log: moleLog(mine[3].seed, 1).log } })).status, 200);
    assert.equal((await ctx.call('/finish', { user: 'u2', body: { ticketId: other.ticketId, log: moleLog(other.seed, 1).log } })).status, 200); // 남의 판은 그대로
  });
});

test('서버의 열린 판이 꽉 차면 남의 판을 지우지 않고 새 시작을 거절한다 (503 BOARD_BUSY)', async () => {
  await withRouter(async (ctx) => {
    const a = await (await ctx.call('/start', { user: 'a', body: { game: 'mole', mode: 'default' } })).json();
    await ctx.call('/start', { user: 'b', body: { game: 'mole', mode: 'default' } });
    const r = await ctx.call('/start', { user: 'c', body: { game: 'mole', mode: 'default' } });
    assert.equal(r.status, 503);
    assert.equal((await r.json()).error, 'BOARD_BUSY');
    ctx.tick(31_000);
    assert.equal((await ctx.call('/finish', { user: 'a', body: { ticketId: a.ticketId, log: moleLog(a.seed, 1).log } })).status, 200);
  }, { limits: { ...BOARD_LIMITS, ticketMax: 2 } });
});

test('시간 게임: 앱이 적은 시간이 실제 흐른 시간의 절반보다 짧으면 받지 않는다 (TIME_MISMATCH)', async () => {
  await withRouter(async (ctx) => {
    const s = await (await ctx.call('/start', { body: { game: 'card_flip', mode: '4x3' } })).json();
    const g0 = cardFlip.newGame('4x3', ['a', 'b', 'c', 'd', 'e', 'f'], seededRand(s.seed));
    const byItem = new Map();
    g0.deck.forEach((c, i) => byItem.set(c.itemId, [...(byItem.get(c.itemId) ?? []), i]));
    const log = [...byItem.values()].flat();
    ctx.tick(60_000); // 실제로는 1분 걸렸는데
    const res = await ctx.call('/finish', { body: { ticketId: s.ticketId, log, times: log.map((_, i) => 300 * (i + 1)) } }); // 3.6초라고 적음
    assert.equal(res.status, 422);
    assert.equal((await res.json()).error, 'TIME_MISMATCH');
  });
});

test('게임 미션 확인(hasClear): 그 시각 뒤에 이 장소에서 도착 확인 후 그 게임을 깬 판만 찾는다', async () => {
  await withRouter(async (ctx) => {
    const since = new Date('2026-12-02T03:00:00Z').getTime();
    const ask = (o = {}) => ctx.store.hasClear({ userId: 'u1', placeId: 'J01', since, game: 'mole', ...o });
    assert.equal(await ask(), false);
    await playMole(ctx, { placeId: 'J01', position: FAR }); // 도착 확인 없이 한 판
    assert.equal(await ask(), false);
    await playMole(ctx, { placeId: 'J01', position: AT_PLACE });
    assert.equal(await ask(), true);
    assert.equal(await ask({ game: 'card_flip' }), false); // 다른 게임
    assert.equal(await ask({ userId: 'u2' }), false); // 다른 사람
    assert.equal(await ask({ since: since + 60 * 60 * 1000 }), false); // 미션을 받기 전에 한 판
  });
});
