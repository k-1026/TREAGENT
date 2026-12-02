/*
 * [use_mole.ts] 하랑이 두더지잡기 규칙(engine.ts)과 시간 흐름을 화면에 연결하는 훅
 *
 *  - 타이머는 하나: 50ms마다 tick. 멈춤·끝이면 타이머를 걸지 않는다.
 *  - 화면이 사라지면 useEffect 정리 함수가 타이머를 지운다.
 * 쓰는 곳: src/app/games/mole.tsx
 */
import { useCallback, useEffect, useReducer } from 'react';
import { toArrays } from '../shared/play_record';
import { localSeed } from '../shared/seeded_rand';
import { TICK_MS } from './engine';
import { initMole, moleReducer } from './play';

export type { Status } from './play';

export function useMole() {
  const [{ game, status, rec }, dispatch] = useReducer(moleReducer, undefined, () => initMole(localSeed()));

  useEffect(() => {
    if (status !== 'playing') return;
    const id = setInterval(() => dispatch({ type: 'tick' }), TICK_MS);
    return () => clearInterval(id);
  }, [status]);

  const whackAt = useCallback((i: number) => dispatch({ type: 'whack', i }), []);
  // seed: 서버가 준 씨앗 (서버에 닿지 못하면 localSeed). 상태 바꾸기와 한 수 기록은 play.ts
  const start = useCallback((seed: number) => dispatch({ type: 'start', seed }), []);
  const record = useCallback(() => toArrays(rec), [rec]);
  const togglePause = useCallback(() => dispatch({ type: 'togglePause' }), []);
  const pause = useCallback(() => dispatch({ type: 'pause' }), []);

  return { game, status, whackAt, start, togglePause, pause, record };
}
