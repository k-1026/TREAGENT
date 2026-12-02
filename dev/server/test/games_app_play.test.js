import test from 'node:test';
import assert from 'node:assert/strict';
import { replay } from '../src/games/replay.js';
import { seededRand } from '../src/games/engines/shared/seeded_rand.js';
import { toArrays } from '../src/games/engines/shared/play_record.js';
import { solitaireModeKey } from '../src/games/engines/shared/play_codes.js';
import { tetrisReducer, initTetris } from '../src/games/engines/tetris/play.js';
import { moleReducer, initMole } from '../src/games/engines/mole/play.js';
import { stairsReducer, initStairs } from '../src/games/engines/stairs/play.js';
import { cardFlipReducer, CARD_FLIP_EMPTY } from '../src/games/engines/card_flip/play.js';
import { sacheonReducer, SACHEON_EMPTY } from '../src/games/engines/sacheon/play.js';
import { solitaireReducer, SOLITAIRE_EMPTY } from '../src/games/engines/solitaire/play.js';

// 앱 훅이 쓰는 reducer(play.ts 사본)로 판을 두고, 앱이 보낼 기록(toArrays)을 서버 replay에 넣어 결과가 같은지 본다.
// 사람의 손 대신 "누르는 쪽 난수"(press)로 아무 버튼이나 누른다. 판 난수(씨앗)와는 따로다.
const APP_ITEM_IDS = ['key', 'ledger', 'fan', 'dumpling', 'apple', 'water', 'handkerchief', 'cap', 'a9', 'a10', 'a11', 'a12', 'a13', 'a14', 'a15', 'a16'];
const pick = (press, n) => Math.floor(press() * n);

function check(game, mode, seed, s, sentTimes, expect) {
  const { log, times } = toArrays(s.rec);
  const r = replay({ game, mode, seed, log, times: sentTimes ? times : undefined });
  assert.equal(r.ok, true, `${game} ${mode} seed ${seed}: ${r.code}`);
  for (const [k, v] of Object.entries(expect)) assert.equal(r[k], v, `${game} ${mode} seed ${seed} ${k}`);
  return r;
}

test('테트리스: 앱 reducer 기록을 서버가 같은 점수로 다시 계산한다', () => {
  const moves = ['left', 'right', 'rotate', 'soft', 'hard', 'tick', 'tick', 'tick', 'finishClear'];
  for (const seed of [1, 42, 99999, 2 ** 31 + 5]) {
    const press = seededRand(seed + 7);
    let s = tetrisReducer(initTetris(seed), { type: 'start', seed });
    for (let i = 0; i < 20000 && s.status !== 'over'; i++) s = tetrisReducer(s, { type: moves[pick(press, moves.length)] });
    check('tetris', 'default', seed, s, false, { score: s.game.score, cleared: s.game.over });
  }
});

test('두더지: 앱 reducer 기록을 서버가 같은 점수로 다시 계산한다', () => {
  for (const seed of [3, 77, 123456]) {
    const press = seededRand(seed + 7);
    let s = moleReducer(initMole(seed), { type: 'start', seed });
    for (let i = 0; i < 100000 && s.status !== 'over'; i++) {
      s = press() < 0.6 ? moleReducer(s, { type: 'tick' }) : moleReducer(s, { type: 'whack', i: pick(press, 9) });
    }
    check('mole', 'default', seed, s, false, { score: s.game.score, cleared: s.game.over });
  }
});

test('계단: 앱 reducer 기록을 서버가 같은 점수로 다시 계산한다', () => {
  for (const seed of [5, 808, 31337]) {
    const press = seededRand(seed + 7);
    let s = stairsReducer(initStairs(seed), { type: 'start', seed });
    for (let i = 0; i < 20000 && !s.game.over; i++) {
      s = press() < 0.5 ? stairsReducer(s, { type: 'frame', ms: 1 + pick(press, 50) }) : stairsReducer(s, { type: 'step', d: press() < 0.5 ? -1 : 1 });
    }
    check('stairs', 'default', seed, s, false, { score: s.game.score });
  }
});

test('짝 맞추기: 앱 reducer로 다 맞춘 판을 서버도 다 맞춘 판으로 본다', () => {
  for (const size of ['4x3', '4x4']) {
    for (const seed of [11, 2024]) {
      let s = cardFlipReducer(CARD_FLIP_EMPTY, { type: 'start', size, seed, itemIds: APP_ITEM_IDS });
      let t = 0;
      // 첫 번째로 한 번 틀려 본다 (0.4초 뒤 덮기), 그다음은 짝을 알고 맞춘다
      const deck = s.game.deck;
      const wrong = deck.findIndex((c) => c.itemId !== deck[0].itemId);
      s = cardFlipReducer(s, { type: 'flip', index: 0, t: (t += 500) });
      s = cardFlipReducer(s, { type: 'flip', index: wrong, t: (t += 500) });
      s = cardFlipReducer(s, { type: 'flip', index: 1, t: (t += 100) }); // 덮기 전에 누름: 앱도 서버도 무시
      s = cardFlipReducer(s, { type: 'hide' });
      const done = new Set();
      for (let i = 0; i < deck.length; i++) {
        if (done.has(i)) continue;
        const j = deck.findIndex((c, k) => k !== i && c.itemId === deck[i].itemId);
        done.add(i).add(j);
        s = cardFlipReducer(s, { type: 'flip', index: i, t: (t += 600) });
        s = cardFlipReducer(s, { type: 'flip', index: j, t: (t += 600) });
      }
      check('card_flip', size, seed, s, true, { cleared: true, moves: s.game.moves, gameMs: t });
    }
  }
});

test('사천성: 앱 reducer 기록(누르기·힌트)을 서버가 같게 다시 둔다', () => {
  for (const level of ['easy', 'normal']) {
    for (const seed of [8, 9090]) {
      const press = seededRand(seed + 7);
      let s = sacheonReducer(SACHEON_EMPTY, { type: 'start', level, seed, itemIds: APP_ITEM_IDS });
      let t = 0;
      for (let i = 0; i < 3000; i++) {
        t += 1 + pick(press, 900);
        s = press() < 0.05 ? sacheonReducer(s, { type: 'hint', t }) : sacheonReducer(s, { type: 'tap', index: pick(press, s.game.cells.length), t });
      }
      const r = check('sacheon', level, seed, s, true, { hints: s.game.hints });
      assert.ok(r.moves > 0);
    }
  }
});

test('카드 쌓기: 7개 모드 모두 앱 reducer 기록(누르기·끌어 놓기·힌트·자동·되돌리기)을 서버가 같게 다시 둔다', () => {
  const modes = [['klondike', 1], ['klondike', 3], ['spider', 1], ['spider', 2], ['freecell', 0], ['pyramid', 0], ['tripeaks', 0]];
  for (const [mode, option] of modes) {
    for (const seed of [21, 4242]) {
      const press = seededRand(seed + 7);
      let s = solitaireReducer(SOLITAIRE_EMPTY, { type: 'start', mode, option, seed });
      let t = 0;
      for (let i = 0; i < 4000; i++) {
        t += 1 + pick(press, 700);
        const piles = s.game.piles;
        const p = pick(press, piles.length);
        const index = piles[p].cards.length ? pick(press, piles[p].cards.length) : -1;
        const r = press();
        if (r < 0.02) s = solitaireReducer(s, { type: 'hint', t });
        else if (r < 0.04) s = solitaireReducer(s, { type: 'auto', t });
        else if (r < 0.08) s = solitaireReducer(s, { type: 'undo', t });
        else if (r < 0.3) s = solitaireReducer(s, { type: 'drop', from: { pile: p, index }, to: pick(press, piles.length), t });
        else s = solitaireReducer(s, { type: 'tap', pile: p, index, t });
      }
      const key = solitaireModeKey(mode, option);
      const { times } = toArrays(s.rec);
      check('solitaire', key, seed, s, true, { moves: s.game.moves, gameMs: times.at(-1) ?? 0 });
    }
  }
});

test('카드 쌓기: 모드 이름이 틀리거나 판이 끝난 뒤의 동작은 받지 않는다', () => {
  assert.deepEqual(replay({ game: 'solitaire', mode: 'golf', seed: 1, log: [-1], times: [10] }), { ok: false, code: 'BAD_MODE' });
  assert.deepEqual(replay({ game: 'solitaire', mode: 'freecell', seed: 1, log: [-999], times: [10] }), { ok: false, code: 'BAD_ACTION' });
  assert.deepEqual(replay({ game: 'solitaire', mode: 'freecell', seed: 1, log: [-1], times: undefined }), { ok: false, code: 'BAD_TIMES' });
});
