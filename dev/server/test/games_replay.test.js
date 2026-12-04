import test from 'node:test';
import assert from 'node:assert/strict';
import * as nodeModule from 'node:module';
import { readFileSync } from 'node:fs';
import { replay, CODES } from '../src/games/replay.js';
import { seededRand } from '../src/games/engines/shared/seeded_rand.js';
import * as tetris from '../src/games/engines/tetris/engine.js';
import * as mole from '../src/games/engines/mole/engine.js';
import * as stairs from '../src/games/engines/stairs/engine.js';
import * as cardFlip from '../src/games/engines/card_flip/engine.js';
import * as sacheon from '../src/games/engines/sacheon/engine.js';

// 앱이 하는 것처럼 같은 씨앗으로 판을 두고 기록(log)을 남긴 뒤, 서버 replay가 같은 결과를 내는지 본다.
// 앱 그림 이름(열쇠·장부 …)을 써도 서버의 자리표시 id와 결과가 같아야 한다.
const APP_ITEM_IDS = ['key', 'ledger', 'fan', 'dumpling', 'apple', 'water', 'handkerchief', 'cap', 'a9', 'a10', 'a11', 'a12'];

function playTetris(seed, maxPieces = 400) {
  const rand = seededRand(seed);
  let g = tetris.newGame(rand);
  const log = [];
  let k = 0;
  while (!g.over && k < maxPieces) {
    if (g.clearing) { g = tetris.finishClear(g, rand); log.push(CODES.tetris.finishClear); continue; }
    // 조각을 번갈아 왼쪽·오른쪽으로 옮기고, 중력 몇 번 뒤에 바로 떨어뜨린다
    const dir = k % 3 === 0 ? CODES.tetris.left : k % 3 === 1 ? CODES.tetris.right : CODES.tetris.rotate;
    for (let i = 0; i < (k % 5); i++) {
      g = dir === CODES.tetris.left ? tetris.move(g, -1) : dir === CODES.tetris.right ? tetris.move(g, 1) : tetris.rotate(g, 1);
      log.push(dir);
    }
    g = tetris.tick(g, rand); log.push(CODES.tetris.tick);
    g = tetris.softDrop(g, rand); log.push(CODES.tetris.soft);
    if (!g.over && !g.clearing) { g = tetris.hardDrop(g, rand); log.push(CODES.tetris.hard); }
    k++;
  }
  return { g, log };
}

function playMole(seed) {
  const rand = seededRand(seed);
  let g = mole.newGame();
  const log = [];
  while (!g.over) {
    const i = g.holes.findIndex((h) => h.kind && h.up && !h.hit);
    if (i >= 0 && g.now % 200 === 0) { g = mole.whack(g, i, rand); log.push(i); }
    g = mole.tick(g, mole.TICK_MS, rand); log.push(CODES.mole.tick);
  }
  return { g, log };
}

function playStairs(seed, steps = 40) {
  const rand = seededRand(seed);
  let g = stairs.newGame(rand);
  const log = [];
  for (let s = 0; s < steps && !g.over; s++) {
    const d = g.stairs[g.idx + 1].col - g.stairs[g.idx].col;
    g = stairs.step(g, d, rand); log.push(d === -1 ? CODES.stairs.left : CODES.stairs.right);
    for (const dt of [16, 17, 16]) { g = stairs.frame(g, dt / 1000); log.push(dt); }
  }
  while (!g.over) { g = stairs.frame(g, 0.05); log.push(50); }
  return { g, log };
}

test('씨앗이 같으면 난수 순서가 같고, 다르면 다르다', () => {
  const a = seededRand(42), b = seededRand(42), c = seededRand(43);
  const xs = [a(), a(), a()];
  assert.deepEqual(xs, [b(), b(), b()]);
  assert.notDeepEqual(xs, [c(), c(), c()]);
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});

test('테트리스: 앱과 같은 점수·줄을 다시 계산한다', () => {
  const { g, log } = playTetris(7);
  const r = replay({ game: 'tetris', mode: 'default', seed: 7, log });
  assert.equal(r.ok, true);
  assert.equal(r.score, g.score);
  assert.equal(r.cleared, g.over);
  assert.ok(r.gameMs > 0);
  // 다른 씨앗이면 같은 기록이라도 결과가 달라진다 (다른 판)
  const other = replay({ game: 'tetris', mode: 'default', seed: 8, log });
  assert.ok(!other.ok || other.score !== g.score || other.cleared !== g.over);
});

test('두더지: 30초 판을 다시 돌려 같은 점수, 게임 시간 30초', () => {
  const { g, log } = playMole(11);
  const r = replay({ game: 'mole', mode: 'default', seed: 11, log });
  assert.deepEqual([r.ok, r.score, r.cleared, r.gameMs], [true, g.score, true, mole.PLAY_MS]);
  assert.ok(g.score > 0);
});

test('계단: 같은 점수, 게임 시간은 화면 장 수의 합', () => {
  const { g, log } = playStairs(5);
  const r = replay({ game: 'stairs', mode: 'default', seed: 5, log });
  assert.equal(r.ok, true);
  assert.equal(r.score, g.score);
  assert.equal(r.gameMs, log.filter((a) => a > 0).reduce((s, a) => s + a, 0));
  assert.ok(g.score >= 400);
});

test('계단: 한 장이 0.05초보다 길면 거절한다', () => {
  assert.equal(replay({ game: 'stairs', mode: 'default', seed: 1, log: [51] }).code, 'BAD_ACTION');
});

test('짝 맞추기: 앱 그림 이름으로 둔 판을 서버 자리표시 id로 다시 돌려도 결과가 같다', () => {
  const seed = 99;
  const g0 = cardFlip.newGame('4x3', APP_ITEM_IDS, seededRand(seed));
  // 앱 쪽: 한 번 틀리고, 나머지는 짝을 알고 맞춘다
  const byItem = new Map();
  g0.deck.forEach((c, i) => byItem.set(c.itemId, [...(byItem.get(c.itemId) ?? []), i]));
  const pairs = [...byItem.values()];
  const log = [pairs[0][0], pairs[1][0], ...pairs.flat()];
  const times = log.map((_, i) => 500 * (i + 1));
  let g = g0;
  for (let k = 0; k < log.length; k++) { if (g.open.length === 2) g = cardFlip.hideOpen(g); g = cardFlip.flip(g, log[k]); }
  assert.equal(cardFlip.isDone(g), true);
  const r = replay({ game: 'card_flip', mode: '4x3', seed, log, times });
  assert.deepEqual([r.ok, r.cleared, r.moves, r.gameMs], [true, true, g.moves, times.at(-1)]);
});

test('짝 맞추기: 틀린 두 장을 덮기 전(0.4초 안)에 누른 것은 무시된다', () => {
  const seed = 3;
  const g0 = cardFlip.newGame('4x3', APP_ITEM_IDS, seededRand(seed));
  const a = 0;
  const b = g0.deck.findIndex((c, i) => i !== a && c.itemId !== g0.deck[a].itemId);
  const r = replay({ game: 'card_flip', mode: '4x3', seed, log: [a, b, a], times: [100, 200, 250] });
  assert.equal(r.ok, true);
  assert.equal(r.moves, 1);
  assert.equal(r.gameMs, 200); // 무시된 수는 시간에도 들어가지 않는다
});

test('사천성: 앱 그림 이름으로 끝까지 지운 판을 서버가 깬 판으로 인정한다', () => {
  const seed = 21;
  const rand = seededRand(seed);
  let g = sacheon.newGame('easy', APP_ITEM_IDS, rand);
  const log = [];
  let hinted = false;
  while (!sacheon.isDone(g)) {
    if (!hinted) { g = sacheon.showHint(g); log.push(CODES.sacheon.hint); hinted = true; }
    const m = sacheon.findMove(g);
    assert.ok(m, '짝이 있어야 한다 (막히면 엔진이 다시 섞는다)');
    g = sacheon.tap(g, m[0], rand); log.push(m[0]);
    g = sacheon.tap(g, m[1], rand); log.push(m[1]);
  }
  const times = log.map((_, i) => 300 * (i + 1));
  const r = replay({ game: 'sacheon', mode: 'easy', seed, log, times });
  assert.deepEqual([r.ok, r.cleared, r.moves, r.hints], [true, true, log.length - 1, 1]);
});

test('틀린 기록은 거절한다: 빈 기록, 모르는 동작, 끝난 뒤의 동작, 줄어드는 시간, 모르는 모드', () => {
  assert.equal(replay({ game: 'tetris', mode: 'default', seed: 1, log: [] }).code, 'NO_LOG');
  assert.equal(replay({ game: 'tetris', mode: 'default', seed: 1, log: [9] }).code, 'BAD_ACTION');
  assert.equal(replay({ game: 'tetris', mode: 'default', seed: 1, log: [1.5] }).code, 'BAD_ACTION');
  const { log } = playMole(2);
  assert.equal(replay({ game: 'mole', mode: 'default', seed: 2, log: [...log, CODES.mole.tick] }).code, 'ACTION_AFTER_END');
  assert.equal(replay({ game: 'card_flip', mode: '4x3', seed: 1, log: [0, 1], times: [200, 100] }).code, 'BAD_TIMES');
  assert.equal(replay({ game: 'card_flip', mode: '4x3', seed: 1, log: [0, 1] }).code, 'BAD_TIMES');
  assert.equal(replay({ game: 'card_flip', mode: '9x9', seed: 1, log: [0], times: [1] }).code, 'BAD_MODE');
  assert.equal(replay({ game: 'tetris', mode: 'default', seed: 1, log: Array(11).fill(5), maxLog: 10 }).code, 'LOG_TOO_LONG');
});

test('서버의 게임 규칙 파일이 앱 규칙과 같다 (앱만 고치고 스크립트를 잊으면 실패)', { skip: typeof nodeModule.stripTypeScriptTypes !== 'function' && 'Node에 stripTypeScriptTypes가 없음' }, async () => {
  const { expected } = await import('../scripts/copy_game_engines.mjs');
  for (const { out, body } of expected()) assert.equal(readFileSync(out, 'utf8'), body, `${out}: node scripts/copy_game_engines.mjs 를 다시 실행하세요`);
});

test('게임 시간 없이 동작만 잔뜩 적은 기록은 TOO_FAST', () => {
  // 계단: 시간 칸 없이 오르기만
  const stairsLog = Array.from({ length: 2000 }, (_, i) => (i % 2 ? CODES.stairs.left : CODES.stairs.right));
  assert.deepEqual(replay({ game: 'stairs', mode: 'default', seed: 1, log: stairsLog }), { ok: false, code: 'TOO_FAST' });
  // 테트리스: 중력 없이 바로 떨어뜨리기만 (판이 끝나기 전까지)
  const rand = seededRand(1);
  let g = tetris.newGame(rand);
  const tetrisLog = [];
  while (!g.over && tetrisLog.length < 500) {
    if (g.clearing) { g = tetris.finishClear(g, rand); tetrisLog.push(CODES.tetris.finishClear); continue; }
    g = tetris.hardDrop(g, rand); tetrisLog.push(CODES.tetris.hard);
    for (let i = 0; i < 4 && !g.over && !g.clearing; i++) { g = tetris.move(g, i % 2 ? 1 : -1); tetrisLog.push(i % 2 ? CODES.tetris.right : CODES.tetris.left); }
  }
  assert.deepEqual(replay({ game: 'tetris', mode: 'default', seed: 1, log: tetrisLog }), { ok: false, code: 'TOO_FAST' });
  // 시간 게임: 동작 100번을 0.1초 안에
  const times = Array.from({ length: 100 }, (_, i) => i);
  assert.deepEqual(replay({ game: 'solitaire', mode: 'freecell', seed: 1, log: Array(100).fill(-1), times }), { ok: false, code: 'TOO_FAST' });
});

test('짝 맞추기·사천성: 깬 판인데 times를 거의 0으로 적은 기록은 TOO_FAST (BURST 안에 숨기지 못한다)', () => {
  const seed = 5;
  const g0 = cardFlip.newGame('4x3', APP_ITEM_IDS, seededRand(seed));
  const byItem = new Map();
  g0.deck.forEach((c, i) => byItem.set(c.itemId, [...(byItem.get(c.itemId) ?? []), i]));
  const log = [...byItem.values()].flat();
  assert.equal(replay({ game: 'card_flip', mode: '4x3', seed, log, times: log.map(() => 0) }).code, 'TOO_FAST');
  const ok = replay({ game: 'card_flip', mode: '4x3', seed, log, times: log.map((_, i) => 300 * (i + 1)) });
  assert.equal(ok.ok, true);
  assert.equal(ok.cleared, true);
  const rand = seededRand(21);
  let g = sacheon.newGame('easy', APP_ITEM_IDS, rand);
  const slog = [];
  while (!sacheon.isDone(g)) {
    const m = sacheon.findMove(g);
    g = sacheon.tap(g, m[0], rand); slog.push(m[0]);
    g = sacheon.tap(g, m[1], rand); slog.push(m[1]);
  }
  assert.equal(replay({ game: 'sacheon', mode: 'easy', seed: 21, log: slog, times: slog.map((_, i) => i * 10) }).code, 'TOO_FAST');
});

test('두더지: 틱마다 구멍을 모두 누르는 기록은 TOO_FAST', () => {
  const log = [];
  for (let i = 0; i < 600; i++) log.push(CODES.mole.tick, 0, 1, 2, 3, 4, 5, 6, 7, 8);
  const r = replay({ game: 'mole', mode: 'default', seed: 1, log });
  assert.equal(r.code === 'TOO_FAST' || r.code === 'ACTION_AFTER_END', true);
  const short = [];
  for (let i = 0; i < 200; i++) short.push(CODES.mole.tick, 0, 1, 2, 3, 4, 5, 6, 7, 8); // 판이 끝나기 전
  assert.equal(replay({ game: 'mole', mode: 'default', seed: 1, log: short }).code, 'TOO_FAST');
});
