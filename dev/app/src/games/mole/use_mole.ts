/*
 * [use_mole.ts] 하랑이 두더지잡기 규칙(engine.ts)과 시간 흐름을 화면에 연결하는 훅
 *
 *  - 타이머는 하나: 50ms마다 tick. 멈춤·끝이면 타이머를 걸지 않는다.
 *  - 화면이 사라지면 useEffect 정리 함수가 타이머를 지운다.
 * 쓰는 곳: src/app/games/mole.tsx
 */
import { useCallback, useEffect, useReducer } from 'react';
import { Game, newGame, tick, TICK_MS, whack } from './engine';

export type Status = 'ready' | 'playing' | 'paused' | 'over';
type State = { game: Game; status: Status };
type Action = { type: 'start' } | { type: 'tick' } | { type: 'whack'; i: number } | { type: 'togglePause' } | { type: 'pause' };

function reducer(s: State, a: Action): State {
  if (a.type === 'start') return { game: newGame(), status: 'playing' };
  if (a.type === 'togglePause') {
    if (s.status === 'playing') return { ...s, status: 'paused' };
    if (s.status === 'paused') return { ...s, status: 'playing' };
    return s;
  }
  if (a.type === 'pause') return s.status === 'playing' ? { ...s, status: 'paused' } : s;
  if (s.status !== 'playing') return s; // 멈춤·끝에서는 누르기를 무시한다

  const game = a.type === 'tick' ? tick(s.game, TICK_MS) : whack(s.game, a.i);
  if (game === s.game) return s;
  return { game, status: game.over ? 'over' : 'playing' };
}

export function useMole() {
  const [{ game, status }, dispatch] = useReducer(reducer, undefined, () => ({ game: newGame(), status: 'ready' as Status }));

  useEffect(() => {
    if (status !== 'playing') return;
    const id = setInterval(() => dispatch({ type: 'tick' }), TICK_MS);
    return () => clearInterval(id);
  }, [status]);

  const whackAt = useCallback((i: number) => dispatch({ type: 'whack', i }), []);
  const start = useCallback(() => dispatch({ type: 'start' }), []);
  const togglePause = useCallback(() => dispatch({ type: 'togglePause' }), []);
  const pause = useCallback(() => dispatch({ type: 'pause' }), []);

  return { game, status, whackAt, start, togglePause, pause };
}
