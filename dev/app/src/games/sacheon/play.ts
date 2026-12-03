/*
 * [play.ts] 사천성 상태 바꾸기(reducer)와 한 수 기록 (React 없음)
 *
 *  - use_sacheon.ts가 useReducer로 쓴다. 서버 시험도 이 파일의 사본으로 앱 기록과 서버 계산이 같은지 확인한다.
 *  - 누르기·힌트마다 노는 동안 흐른 시간(t, ms, 멈춘 시간 뺌)을 함께 적는다. 순위는 다 지운 시간이 짧은 순이다.
 *  - 그림 목록(itemIds)은 화면 쪽(items.ts)이 넘긴다. 이 파일은 그림 파일을 모른다 (서버도 쓰므로).
 */
import { SACHEON } from '../shared/play_codes';
import { newRec, push, Rec, withRand } from '../shared/play_record';
import { Game, isDone, Level, newGame, showHint, tap } from './engine';

export type SacheonState = { game: Game | null; paused: boolean; seconds: number; laugh: boolean; showLink: boolean; rec: Rec };
export type SacheonAction =
  | { type: 'start'; level: Level; seed: number; itemIds: readonly string[] }
  | { type: 'tap'; index: number; t: number }
  | { type: 'hint'; t: number }
  | { type: 'tick' }
  | { type: 'hideLink' }
  | { type: 'endLaugh' }
  | { type: 'togglePause' }
  | { type: 'pause' }
  | { type: 'choose' };

export const SACHEON_EMPTY: SacheonState = { game: null, paused: false, seconds: 0, laugh: false, showLink: false, rec: newRec(0) };

export function sacheonReducer(s: SacheonState, a: SacheonAction): SacheonState {
  if (a.type === 'start') {
    const { value, rs } = withRand(newRec(a.seed), (r) => newGame(a.level, a.itemIds, r));
    return { ...SACHEON_EMPTY, game: value, rec: { rs, log: null } };
  }
  if (a.type === 'choose') return SACHEON_EMPTY;
  if (a.type === 'hideLink') return s.showLink ? { ...s, showLink: false } : s;
  if (a.type === 'endLaugh') return s.laugh ? { ...s, laugh: false } : s;
  if (!s.game || isDone(s.game)) return s;
  if (a.type === 'togglePause') return { ...s, paused: !s.paused };
  if (a.type === 'pause') return s.paused ? s : { ...s, paused: true };
  if (s.paused) return s; // 멈춤 중에는 누르기·시간을 무시한다
  if (a.type === 'tick') return { ...s, seconds: s.seconds + 1 };
  if (a.type === 'hint') {
    const game = showHint(s.game);
    return game === s.game ? s : { ...s, game, rec: push(s.rec, SACHEON.hint, s.rec.rs, a.t) };
  }
  const { value: game, rs } = withRand(s.rec, (r) => tap(s.game as Game, a.index, r));
  if (game === s.game) return s;
  const cleared = game.link !== s.game.link;
  return { ...s, game, laugh: cleared || s.laugh, showLink: cleared || s.showLink, rec: push(s.rec, a.index, rs, a.t) };
}
