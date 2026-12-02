/*
 * [use_card_flip.ts] 카드 뒤집기 규칙(engine.ts)과 시간 흐름을 화면에 연결하는 훅
 *
 * 역할
 *  - 게임 상태를 들고 있고, 화면이 부를 동작(판 고르기, 카드 뒤집기, 판 바꾸기)을 준다.
 *  - 타이머 2개. 둘 다 조건이 맞는 동안에만 걸리고, 상태가 바뀌거나 화면이 사라지면 useEffect 정리 함수가 지운다.
 *    1) 틀린 두 장을 MISMATCH_MS 동안 보여 준 뒤 다시 덮는다.
 *    2) 짝을 찾으면 LAUGH_MS 동안 하랑이가 활짝 웃는다 (다 찾은 뒤에는 계속 웃는다).
 *  - 시간 제한이 없는 게임이라 다른 화면으로 가도 멈출 것이 없다 (돌아오면 그대로 이어서 한다).
 *
 * 상태는 useReducer 하나로 다룬다. 카드를 아주 빠르게 연달아 눌러도 reducer는 늘 최신 상태를 받으므로
 * 세 번째 카드가 열리는 일이 없다.
 *
 * 쓰는 곳: src/app/games/card_flip.tsx
 */
import { useCallback, useEffect, useReducer } from 'react';
import { BoardSize, flip, Game, hideOpen, isDone, isMismatch, newGame, Rand } from './engine';
import { ITEM_IDS } from './items';

const MISMATCH_MS = 400; // 틀린 두 장을 보여 주는 시간. 0.4초보다 짧으면 그림을 보기 어렵다
const LAUGH_MS = 900; // 짝을 찾으면 하랑이가 웃는 시간

export type Status = 'choose' | 'playing' | 'done';

type State = { game: Game | null; laugh: boolean }; // game null = 판 크기를 고르는 중
type Action =
  | { type: 'start'; size: BoardSize; rand: Rand }
  | { type: 'flip'; index: number }
  | { type: 'hide' }
  | { type: 'endLaugh' }
  | { type: 'choose' };

function reducer(s: State, a: Action): State {
  if (a.type === 'start') return { game: newGame(a.size, ITEM_IDS, a.rand), laugh: false };
  if (a.type === 'choose') return { game: null, laugh: false };
  if (a.type === 'endLaugh') return s.laugh ? { ...s, laugh: false } : s;
  if (!s.game) return s;
  if (a.type === 'hide') {
    const game = hideOpen(s.game);
    return game === s.game ? s : { ...s, game };
  }
  const game = flip(s.game, a.index);
  if (game === s.game) return s;
  const found = game.matched.length > s.game.matched.length;
  return { game, laugh: found || s.laugh };
}

// rand: 시험할 때 고정 난수를 넣을 수 있게 밖에서 받는다
export function useCardFlip(rand: Rand = Math.random) {
  const [{ game, laugh }, dispatch] = useReducer(reducer, { game: null, laugh: false });
  const status: Status = !game ? 'choose' : isDone(game) ? 'done' : 'playing';

  // 틀린 두 장이 열려 있으면 잠깐 뒤에 덮는다
  const mismatch = game ? isMismatch(game) : false;
  useEffect(() => {
    if (!mismatch) return;
    const t = setTimeout(() => dispatch({ type: 'hide' }), MISMATCH_MS);
    return () => clearTimeout(t);
  }, [mismatch]);

  // 짝을 찾은 뒤 잠깐 웃고 원래 얼굴로 (마지막 짝의 matched 수가 바뀌면 다시 센다)
  const matchedCount = game?.matched.length ?? 0;
  useEffect(() => {
    if (!laugh) return;
    const t = setTimeout(() => dispatch({ type: 'endLaugh' }), LAUGH_MS);
    return () => clearTimeout(t);
  }, [laugh, matchedCount]);

  const start = useCallback((size: BoardSize) => dispatch({ type: 'start', size, rand }), [rand]);
  const flipCard = useCallback((index: number) => dispatch({ type: 'flip', index }), []);
  const chooseAgain = useCallback(() => dispatch({ type: 'choose' }), []);

  return { game, status, laughing: laugh || status === 'done', start, flip: flipCard, chooseAgain };
}
