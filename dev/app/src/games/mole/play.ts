/*
 * [play.ts] 두더지잡기 상태 바꾸기(reducer)와 한 수 기록 (React 없음)
 *
 *  - use_mole.ts가 useReducer로 쓴다. 서버 시험도 이 파일의 사본으로 앱 기록과 서버 계산이 같은지 확인한다.
 *  - 50ms 한 번(tick)도 한 수로 적는다. 그래서 시간 정보가 따로 필요 없다.
 */
import { MOLE } from '../shared/play_codes';
import { newRec, push, Rec, withRand } from '../shared/play_record';
import { Game, newGame, tick, TICK_MS, whack } from './engine';

export type Status = 'ready' | 'playing' | 'paused' | 'over';
export type MoleState = { game: Game; status: Status; rec: Rec };
export type MoleAction = { type: 'start'; seed: number } | { type: 'tick' } | { type: 'whack'; i: number } | { type: 'togglePause' } | { type: 'pause' };

export const initMole = (seed: number): MoleState => ({ game: newGame(), status: 'ready', rec: newRec(seed) });

export function moleReducer(s: MoleState, a: MoleAction): MoleState {
  if (a.type === 'start') return { ...initMole(a.seed), status: 'playing' };
  if (a.type === 'togglePause') {
    if (s.status === 'playing') return { ...s, status: 'paused' };
    if (s.status === 'paused') return { ...s, status: 'playing' };
    return s;
  }
  if (a.type === 'pause') return s.status === 'playing' ? { ...s, status: 'paused' } : s;
  if (s.status !== 'playing') return s; // 멈춤·끝에서는 누르기를 무시한다

  const { value: game, rs } = withRand(s.rec, (r) => (a.type === 'tick' ? tick(s.game, TICK_MS, r) : whack(s.game, a.i, r)));
  if (game === s.game) return s;
  return { game, status: game.over ? 'over' : 'playing', rec: push(s.rec, a.type === 'tick' ? MOLE.tick : a.i, rs) };
}
