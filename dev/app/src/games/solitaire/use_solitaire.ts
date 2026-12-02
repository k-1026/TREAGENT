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
import { Game, Mode, Rand, Sel, undo } from './engine';
import { autoFinishGame, canAutoFinish, dropGame, hintGame, isStuck, isWon, newGame, tapGame } from './modes';

const LAUGH_MS = 900;

export type Status = 'choose' | 'playing' | 'paused' | 'won' | 'stuck';

type State = { game: Game | null; paused: boolean; seconds: number; laugh: boolean };
type Action =
  | { type: 'start'; mode: Mode; option: number; rand: Rand }
  | { type: 'tap'; pile: number; index: number }
  | { type: 'drop'; from: Sel; to: number }
  | { type: 'hint' }
  | { type: 'auto' }
  | { type: 'undo' }
  | { type: 'tick' }
  | { type: 'endLaugh' }
  | { type: 'togglePause' }
  | { type: 'pause' }
  | { type: 'choose' };

const EMPTY: State = { game: null, paused: false, seconds: 0, laugh: false };

function over(g: Game) {
  return isWon(g) || isStuck(g);
}

function reducer(s: State, a: Action): State {
  if (a.type === 'start') return { ...EMPTY, game: newGame(a.mode, a.option, a.rand) };
  if (a.type === 'choose') return EMPTY;
  if (a.type === 'endLaugh') return s.laugh ? { ...s, laugh: false } : s;
  if (!s.game) return s;
  // 막혔을 때도 되돌리기는 된다
  if (a.type === 'undo' && !isWon(s.game) && !s.paused) {
    const game = undo(s.game);
    return game === s.game ? s : { ...s, game };
  }
  if (over(s.game)) return s;
  if (a.type === 'togglePause') return { ...s, paused: !s.paused };
  if (a.type === 'pause') return s.paused ? s : { ...s, paused: true };
  if (s.paused) return s; // 멈춤 중에는 누르기·시간을 무시한다
  if (a.type === 'tick') return { ...s, seconds: s.seconds + 1 };
  const game =
    a.type === 'hint'
      ? hintGame(s.game)
      : a.type === 'auto'
        ? autoFinishGame(s.game)
        : a.type === 'tap'
        ? tapGame(s.game, a.pile, a.index)
        : a.type === 'drop'
          ? dropGame(s.game, a.from, a.to)
          : s.game;
  if (game === s.game) return s;
  return { ...s, game, laugh: s.laugh || game.good > s.game.good };
}

// rand: 시험할 때 고정 난수를 넣을 수 있게 밖에서 받는다
export function useSolitaire(rand: Rand = Math.random) {
  const [{ game, paused, seconds, laugh }, dispatch] = useReducer(reducer, EMPTY);
  const status: Status = !game ? 'choose' : isWon(game) ? 'won' : isStuck(game) ? 'stuck' : paused ? 'paused' : 'playing';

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

  const start = useCallback((mode: Mode, option: number) => dispatch({ type: 'start', mode, option, rand }), [rand]);
  const tap = useCallback((pile: number, index: number) => dispatch({ type: 'tap', pile, index }), []);
  const drop = useCallback((from: Sel, to: number) => dispatch({ type: 'drop', from, to }), []);
  const hint = useCallback(() => dispatch({ type: 'hint' }), []);
  const autoFinish = useCallback(() => dispatch({ type: 'auto' }), []);
  const undoMove = useCallback(() => dispatch({ type: 'undo' }), []);
  const togglePause = useCallback(() => dispatch({ type: 'togglePause' }), []);
  const pause = useCallback(() => dispatch({ type: 'pause' }), []);
  const chooseAgain = useCallback(() => dispatch({ type: 'choose' }), []);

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
  };
}

export type SolitaireControls = Pick<ReturnType<typeof useSolitaire>, 'hint' | 'autoFinish' | 'undo' | 'togglePause' | 'chooseAgain'>;
