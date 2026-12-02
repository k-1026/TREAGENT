/*
 * [play.ts] 테트리스 상태 바꾸기(reducer)와 한 수 기록 (React 없음)
 *
 *  - use_tetris.ts가 useReducer로 쓴다. 서버 시험도 이 파일의 사본으로 "앱이 남긴 기록 = 서버가 다시 둔 판"인지 확인한다.
 *  - 난수는 서버가 준 씨앗에서 이어 뽑는다 (shared/play_record.ts). 판이 실제로 바뀐 동작만 기록한다.
 */
import { TETRIS } from '../shared/play_codes';
import { newRec, push, Rec, withRand } from '../shared/play_record';
import { demoClearGame, endLaugh, finishClear, Game, hardDrop, move, newGame, rotate, softDrop, tick } from './engine';

export type Status = 'ready' | 'playing' | 'paused' | 'over';
export type TetrisState = { game: Game; status: Status; rec: Rec };
type Move = 'left' | 'right' | 'rotate' | 'soft' | 'hard' | 'tick' | 'finishClear';
export type TetrisAction =
  | { type: 'start'; seed: number; demo?: boolean }
  | { type: Move }
  | { type: 'endLaugh'; seq: number }
  | { type: 'togglePause' }
  | { type: 'pause' };

// 시작 전 화면에 보여 줄 판 (기록하지 않는다)
export function initTetris(seed: number, demo = false): TetrisState {
  const { value, rs } = withRand(newRec(seed), (r) => (demo ? demoClearGame(r) : newGame(r)));
  return { game: value, status: 'ready', rec: { rs, log: null } };
}

function apply(g: Game, m: Move, r: () => number): Game {
  if (m === 'left') return move(g, -1);
  if (m === 'right') return move(g, 1);
  if (m === 'rotate') return rotate(g, 1);
  if (m === 'soft') return softDrop(g, r);
  if (m === 'hard') return hardDrop(g, r);
  if (m === 'tick') return tick(g, r);
  return finishClear(g, r);
}

export function tetrisReducer(s: TetrisState, a: TetrisAction): TetrisState {
  if (a.type === 'start') return { ...initTetris(a.seed, a.demo), status: 'playing' };
  if (a.type === 'togglePause') {
    if (s.status === 'playing') return { ...s, status: 'paused' };
    if (s.status === 'paused') return { ...s, status: 'playing' };
    return s;
  }
  if (a.type === 'pause') return s.status === 'playing' ? { ...s, status: 'paused' } : s;
  if (a.type === 'endLaugh') return { ...s, game: endLaugh(s.game, a.seq) };
  if (s.status !== 'playing') return s; // 멈춤·끝 상태에서는 조작을 무시한다 (기록도 하지 않는다)

  const { value: game, rs } = withRand(s.rec, (r) => apply(s.game, a.type, r));
  if (game === s.game) return s;
  return { game, status: game.over ? 'over' : 'playing', rec: push(s.rec, TETRIS[a.type], rs) };
}
