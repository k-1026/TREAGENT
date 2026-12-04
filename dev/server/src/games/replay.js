// 판 다시 돌리기: 앱이 보낸 "한 수 목록(log)"을 앱과 같은 규칙(engines/)과 같은 씨앗 난수로 처음부터 다시 둔다.
// 점수·걸린 시간은 여기서 나온 값만 쓴다. 앱이 보낸 점수는 받지도 않는다 (절대 규칙 3).
//
// 기록 형식 (앱 PR 2가 이대로 보낸다)
//   log:   숫자 배열. 게임마다 뜻이 다르다 (아래 CODES).
//   times: 짝 맞추기·사천성·카드 쌓기만. log와 길이가 같고, 판 시작 후 흐른 시간(ms, 멈춘 시간 뺌)이다. 줄어들면 안 된다.
//   테트리스·두더지·계단은 시간도 동작(중력 한 칸, 50ms 한 번, 화면 한 장)으로 기록하므로 times가 없다.
//
// 막는 것: 규칙상 나올 수 없는 점수, 실제 흐른 시간보다 긴 게임 시간, 게임 시간에 비해 너무 많은 동작(RATE).
// 못 막는 것: 사람 대신 잘 두는 프로그램(봇)이 만든 기록 [확인 필요].
import * as tetris from './engines/tetris/engine.js';
import * as mole from './engines/mole/engine.js';
import * as stairs from './engines/stairs/engine.js';
import * as cardFlip from './engines/card_flip/engine.js';
import * as sacheon from './engines/sacheon/engine.js';
import { undo as solitaireUndo } from './engines/solitaire/engine.js';
import { newGame as solitaireNewGame, isWon as solitaireWon } from './engines/solitaire/modes.js';
import { applySolitaire, solitaireOver } from './engines/solitaire/play.js';
import { CARD_FLIP, MOLE, SACHEON, STAIRS, TETRIS, decodeSolitaire, solitaireModeOf } from './engines/shared/play_codes.js';
import { seededRand } from './engines/shared/seeded_rand.js';

// 한 수 숫자표는 앱 shared/play_codes.ts 사본에서 가져온다 (앱과 서버가 같은 표를 쓴다)
export const CODES = {
  tetris: TETRIS,
  mole: MOLE, // 0~8은 그 구멍 누르기
  stairs: { left: STAIRS.left, right: STAIRS.right }, // 1~50은 화면 한 장(dt, ms)
  card_flip: {}, // 0 이상은 그 칸 뒤집기
  sacheon: SACHEON, // 0 이상은 그 칸 누르기
};

export const TETRIS_FLASH_MS = 260; // 앱 use_tetris.ts FLASH_MS와 같은 값
export const CARD_MISMATCH_MS = CARD_FLIP.mismatchMs; // 앱 use_card_flip.ts와 같은 값
const MISMATCH_SLACK_MS = 50; // 앱 타이머 오차 허용
export const STAIRS_MAX_DT_MS = STAIRS.maxDtMs; // 앱 use_stairs.ts가 한 장에 최대 0.05초

// 사람이 낼 수 있는 빠르기의 상한. 게임 시간에 비해 동작이 너무 많으면 TOO_FAST로 거절한다.
//   시간 없이 동작만 잔뜩 적은 기록(예: 계단 오르기만 만 번)을 막는다. 값은 넉넉하게 잡았다 [확인 필요: 실제 플레이로 맞추기].
//   - 꾹 누르기 반복은 50ms(앱 HoldButton), 웹 키 반복은 약 30ms라서 그보다 빠른 25~30ms를 한 동작 몫으로 둔다.
//   - BURST: 짧은 판에서 몰아 누른 것을 봐주는 몫.
export const RATE = {
  tetrisActionMs: 25, // 테트리스: 옮기기·돌리기·내리기 한 번에 게임 시간 25ms
  tetrisClearMs: 1000, // 줄을 지우면 앱 중력 타이머가 새로 걸려 게임 시간이 덜 세지므로 지운 번마다 1초를 더 쳐 준다
  stairsStepMs: 30, // 계단: 한 칸에 게임 시간 30ms
  timedActionMs: 40, // 짝 맞추기·사천성·카드 쌓기: 한 동작에 40ms
  timedMinActionMs: 150, // 시간 게임: 판 전체 게임 시간이 동작 수 × 150ms보다 짧으면 거절 (BURST로 봐주지 않는다) [확인 필요: 실제 플레이로 맞추기]
  moleTapMs: 60, // 두더지: 누르기 한 번에 게임 시간 60ms
  burst: 20,
};
const tooFast = (actions, gameMs, perMs) => actions > RATE.burst + gameMs / perMs;
// 시간 게임(깬 판)은 앱이 보낸 times로 줄을 세우므로, 몇 번 안 되는 동작을 0ms로 적어 BURST 안에 숨기는 기록을 막는다.
const tooQuick = (actions, gameMs) => gameMs < actions * RATE.timedMinActionMs;

// 그림 이름 대신 쓰는 id. 짝 규칙은 "같은 id인가"만 보므로 이름이 달라도 결과가 같다.
const PLACEHOLDER_IDS = Array.from({ length: 16 }, (_, i) => `i${i}`);

const fail = (code) => ({ ok: false, code });
const isInt = (v) => Number.isInteger(v);

function replayTetris(log, rand) {
  const C = CODES.tetris;
  let g = tetris.newGame(rand);
  let gameMs = 0;
  let n = 0;
  let acts = 0; // 중력·줄 지우기를 뺀 동작 수
  let clears = 0;
  for (const a of log) {
    if (g.over) return fail('ACTION_AFTER_END');
    n++;
    if (a !== C.tick && a !== C.finishClear) acts++;
    if (a === C.left) g = tetris.move(g, -1);
    else if (a === C.right) g = tetris.move(g, 1);
    else if (a === C.rotate) g = tetris.rotate(g, 1);
    else if (a === C.soft) g = tetris.softDrop(g, rand);
    else if (a === C.hard) g = tetris.hardDrop(g, rand);
    else if (a === C.tick) {
      // 줄을 지우는 동안 들어온 중력은 규칙에서도 아무 일이 없다. 시간도 세지 않는다.
      if (!g.clearing) gameMs += tetris.dropInterval(g.level);
      g = tetris.tick(g, rand);
    } else if (a === C.finishClear) {
      if (g.clearing) {
        gameMs += TETRIS_FLASH_MS;
        clears++;
      }
      g = tetris.finishClear(g, rand);
    } else return fail('BAD_ACTION');
  }
  if (tooFast(acts, gameMs + clears * RATE.tetrisClearMs, RATE.tetrisActionMs)) return fail('TOO_FAST');
  return { ok: true, score: g.score, cleared: g.over, gameMs, moves: n };
}

function replayMole(log, rand) {
  let g = mole.newGame();
  let n = 0;
  for (const a of log) {
    if (g.over) return fail('ACTION_AFTER_END');
    if (a === CODES.mole.tick) g = mole.tick(g, mole.TICK_MS, rand);
    else if (isInt(a) && a >= 0 && a < mole.HOLE_COUNT) {
      n++;
      g = mole.whack(g, a, rand);
    } else return fail('BAD_ACTION');
  }
  if (tooFast(n, g.now, RATE.moleTapMs)) return fail('TOO_FAST'); // 틱마다 구멍을 모두 누르는 기록을 막는다
  return { ok: true, score: g.score, cleared: g.over, gameMs: g.now, moves: n };
}

function replayStairs(log, rand) {
  let g = stairs.newGame(rand);
  let gameMs = 0;
  let n = 0;
  for (const a of log) {
    if (g.over) return fail('ACTION_AFTER_END');
    if (a === CODES.stairs.left || a === CODES.stairs.right) {
      n++;
      g = stairs.step(g, a === CODES.stairs.left ? -1 : 1, rand);
    } else if (isInt(a) && a >= 1 && a <= STAIRS_MAX_DT_MS) {
      gameMs += a;
      g = stairs.frame(g, a / 1000);
    } else return fail('BAD_ACTION');
  }
  if (tooFast(n, gameMs, RATE.stairsStepMs)) return fail('TOO_FAST');
  return { ok: true, score: g.score, cleared: g.over, gameMs, moves: n };
}

function replayCardFlip(log, times, rand, mode) {
  if (!(mode in cardFlip.BOARD_SIZES)) return fail('BAD_MODE');
  let g = cardFlip.newGame(mode, PLACEHOLDER_IDS, rand);
  let mismatchAt = null;
  let lastT = 0;
  for (let k = 0; k < log.length; k++) {
    const a = log[k];
    const t = times[k];
    if (cardFlip.isDone(g)) return fail('ACTION_AFTER_END');
    if (!isInt(a) || a < 0 || a >= g.deck.length) return fail('BAD_ACTION');
    // 앱은 틀린 두 장을 0.4초 보여 준 뒤 덮는다. 그 전에 누른 것은 무시된다.
    if (g.open.length === 2) {
      if (t - mismatchAt < CARD_MISMATCH_MS - MISMATCH_SLACK_MS) continue;
      g = cardFlip.hideOpen(g);
    }
    g = cardFlip.flip(g, a);
    if (g.open.length === 2) mismatchAt = t;
    lastT = t;
  }
  if (tooFast(log.length, lastT, RATE.timedActionMs)) return fail('TOO_FAST');
  const cleared = cardFlip.isDone(g);
  if (cleared && tooQuick(log.length, lastT)) return fail('TOO_FAST'); // 깬 판만 줄을 세우고 미션을 통과하므로 깬 판만 본다
  return { ok: true, score: cleared ? 1 : 0, cleared, gameMs: lastT, moves: g.moves };
}

function replaySacheon(log, times, rand, mode) {
  if (!(mode in sacheon.LEVELS)) return fail('BAD_MODE');
  let g = sacheon.newGame(mode, PLACEHOLDER_IDS, rand);
  let lastT = 0;
  let taps = 0;
  for (let k = 0; k < log.length; k++) {
    const a = log[k];
    if (sacheon.isDone(g)) return fail('ACTION_AFTER_END');
    if (a === CODES.sacheon.hint) g = sacheon.showHint(g);
    else if (isInt(a) && a >= 0 && a < g.cells.length) {
      taps++;
      g = sacheon.tap(g, a, rand);
    } else return fail('BAD_ACTION');
    lastT = times[k];
  }
  if (tooFast(log.length, lastT, RATE.timedActionMs)) return fail('TOO_FAST');
  const cleared = sacheon.isDone(g);
  if (cleared && tooQuick(log.length, lastT)) return fail('TOO_FAST'); // 깬 판만 줄을 세우고 미션을 통과하므로 깬 판만 본다
  return { ok: true, score: cleared ? 1 : 0, cleared, gameMs: lastT, moves: taps, hints: g.hints };
}

// 카드 쌓기: 앱 solitaire/play.ts의 solitaireReducer와 같은 순서로 둔다.
//   되돌리기는 막힌 판에서도 되지만 다 모은 판에서는 안 된다. 그 밖의 동작은 판이 끝나면(다 모음·막힘) 받지 않는다.
function replaySolitaire(log, times, rand, modeKey) {
  const m = solitaireModeOf(modeKey);
  if (!m) return fail('BAD_MODE');
  let g = solitaireNewGame(m.mode, m.option, rand);
  let lastT = 0;
  for (let k = 0; k < log.length; k++) {
    const a = decodeSolitaire(log[k]);
    if (!a) return fail('BAD_ACTION');
    if (a.type === 'undo') {
      if (solitaireWon(g)) return fail('ACTION_AFTER_END');
      g = solitaireUndo(g);
    } else {
      if (solitaireOver(g)) return fail('ACTION_AFTER_END');
      g = applySolitaire(g, a);
    }
    lastT = times[k];
  }
  if (tooFast(log.length, lastT, RATE.timedActionMs)) return fail('TOO_FAST');
  const cleared = solitaireWon(g);
  if (cleared && tooQuick(log.length, lastT)) return fail('TOO_FAST');
  return { ok: true, score: cleared ? 1 : 0, cleared, gameMs: lastT, moves: g.moves };
}

const TIMED = new Set(['card_flip', 'sacheon', 'solitaire']);

// game·mode·seed: 판을 시작할 때 서버가 정한 값. log·times: 앱이 보낸 기록.
// 돌려주는 값: { ok: true, score, cleared, gameMs, moves } 또는 { ok: false, code }
export function replay({ game, mode, seed, log, times, maxLog = 60000 }) {
  if (!Array.isArray(log) || log.length === 0) return fail('NO_LOG');
  if (log.length > maxLog) return fail('LOG_TOO_LONG');
  if (!log.every(isInt)) return fail('BAD_ACTION');
  if (TIMED.has(game)) {
    if (!Array.isArray(times) || times.length !== log.length) return fail('BAD_TIMES');
    let prev = 0;
    for (const t of times) {
      if (!isInt(t) || t < prev) return fail('BAD_TIMES');
      prev = t;
    }
  }
  const rand = seededRand(seed);
  switch (game) {
    case 'tetris': return replayTetris(log, rand);
    case 'mole': return replayMole(log, rand);
    case 'stairs': return replayStairs(log, rand);
    case 'card_flip': return replayCardFlip(log, times, rand, mode);
    case 'sacheon': return replaySacheon(log, times, rand, mode);
    case 'solitaire': return replaySolitaire(log, times, rand, mode);
    default: return fail('UNKNOWN_GAME');
  }
}
