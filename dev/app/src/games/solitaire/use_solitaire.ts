/*
 * [use_solitaire.ts] 카드 쌓기 규칙(modes.ts)과 시간 흐름을 화면에 연결하는 훅
 *
 * 역할
 *  - 게임 상태를 들고 있고, 화면이 부를 동작(모드 고르기, 카드 누르기, 끌어서 놓기, 힌트, 되돌리기, 멈춤, 판 바꾸기)을 준다.
 *  - 타이머 2개. 조건이 맞는 동안에만 걸리고, 상태가 바뀌거나 화면이 사라지면 useEffect 정리 함수가 지운다.
 *    1) 걸린 시간: 하는 중일 때만 1초마다 1씩 센다 (멈춤·끝이면 멈춘다).
 *    2) 웃기: 잘한 일(game.good이 늘어남)을 하면 LAUGH_MS 동안 하랑이가 활짝 웃는다 (다 모은 뒤에는 계속 웃는다).
 *  - 다른 화면으로 가면 화면(app/games/solitaire.tsx)이 useFocusEffect로 pause를 부른다.
 *
 * 쓰는 곳: src/app/games/solitaire.tsx
 */
import { useCallback, useEffect, useReducer } from 'react';
import { usePlayClock } from '../shared/play_clock';
import { toArrays } from '../shared/play_record';
import { Game, Mode, Sel } from './engine';
import { canAutoFinish, isStuck, isWon } from './modes';
import { SOLITAIRE_EMPTY, solitaireReducer } from './play';

const LAUGH_MS = 900;

export type Status = 'choose' | 'playing' | 'paused' | 'won' | 'stuck';

// 상태 바꾸기와 순위표용 한 수 기록은 play.ts에 있다
export function useSolitaire() {
  const [{ game, paused, seconds, laugh, rec }, dispatch] = useReducer(solitaireReducer, SOLITAIRE_EMPTY);
  const status: Status = !game ? 'choose' : isWon(game) ? 'won' : isStuck(game) ? 'stuck' : paused ? 'paused' : 'playing';
  const { now, reset } = usePlayClock(status === 'playing');

  // 1) 걸린 시간
  useEffect(() => {
    if (status !== 'playing') return;
    const id = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(id);
  }, [status]);

  // 2) 웃기 (잘한 일을 할 때마다 good이 바뀌어 시간을 다시 센다)
  const good = game?.good ?? 0;
  useEffect(() => {
    if (!laugh) return;
    const t = setTimeout(() => dispatch({ type: 'endLaugh' }), LAUGH_MS);
    return () => clearTimeout(t);
  }, [laugh, good]);

  // seed: 서버가 준 씨앗 (서버에 닿지 못하면 localSeed)
  const start = useCallback(
    (mode: Mode, option: number, seed: number) => {
      reset();
      dispatch({ type: 'start', mode, option, seed });
    },
    [reset],
  );
  const tap = useCallback((pile: number, index: number) => dispatch({ type: 'tap', pile, index, t: now() }), [now]);
  const drop = useCallback((from: Sel, to: number) => dispatch({ type: 'drop', from, to, t: now() }), [now]);
  const hint = useCallback(() => dispatch({ type: 'hint', t: now() }), [now]);
  const autoFinish = useCallback(() => dispatch({ type: 'auto', t: now() }), [now]);
  const undoMove = useCallback(() => dispatch({ type: 'undo', t: now() }), [now]);
  const record = useCallback(() => toArrays(rec), [rec]);
  const togglePause = useCallback(() => dispatch({ type: 'togglePause' }), []);
  const pause = useCallback(() => dispatch({ type: 'pause' }), []);
  const chooseAgain = useCallback(() => dispatch({ type: 'choose' }), []);
  const loadDemo = useCallback((game: Game) => dispatch({ type: 'load', game }), []);

  return {
    game,
    status,
    seconds,
    laughing: laugh || status === 'won',
    start,
    tap,
    drop,
    hint,
    autoFinish,
    canAuto: !!game && status === 'playing' && canAutoFinish(game),
    undo: undoMove,
    togglePause,
    pause,
    chooseAgain,
    record,
    loadDemo,
  };
}

export type SolitaireControls = Pick<ReturnType<typeof useSolitaire>, 'hint' | 'autoFinish' | 'undo' | 'togglePause' | 'chooseAgain'>;
