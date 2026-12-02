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
import { useCallback, useEffect, useReducer, useState } from 'react';
import { usePlayClock } from '../shared/play_clock';
import { toArrays } from '../shared/play_record';
import { BoardSize, isDone, isMismatch } from './engine';
import { ITEM_IDS } from './items';
import { CARD_FLIP_EMPTY, cardFlipReducer } from './play';

const MISMATCH_MS = 400; // 틀린 두 장을 보여 주는 시간. 0.4초보다 짧으면 그림을 보기 어렵다. 서버(play_codes.ts CARD_FLIP.mismatchMs)와 같은 값
const LAUGH_MS = 900; // 짝을 찾으면 하랑이가 웃는 시간
const PEEK_MS = 3000; // 판을 시작할 때 모든 카드를 먼저 보여 주는 시간. 이 동안은 뒤집을 수 없고 시간도 재지 않는다

export type Status = 'choose' | 'playing' | 'done';

// 상태 바꾸기와 순위표용 한 수 기록은 play.ts에 있다
export function useCardFlip() {
  const [{ game, laugh, rec }, dispatch] = useReducer(cardFlipReducer, CARD_FLIP_EMPTY);
  const status: Status = !game ? 'choose' : isDone(game) ? 'done' : 'playing';
  const [peeking, setPeeking] = useState(false);
  const clock = usePlayClock(status === 'playing' && !peeking);

  // 시작할 때 모든 카드를 잠깐 보여 준 뒤 덮고 게임을 시작한다
  useEffect(() => {
    if (!peeking) return;
    const t = setTimeout(() => setPeeking(false), PEEK_MS);
    return () => clearTimeout(t);
  }, [peeking]);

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

  // seed: 서버가 준 씨앗 (서버에 닿지 못하면 localSeed)
  const { now, reset } = clock;
  const start = useCallback(
    (size: BoardSize, seed: number) => {
      reset();
      setPeeking(true);
      dispatch({ type: 'start', size, seed, itemIds: ITEM_IDS });
    },
    [reset],
  );
  const flipCard = useCallback(
    (index: number) => {
      if (peeking) return;
      dispatch({ type: 'flip', index, t: now() });
    },
    [now, peeking],
  );
  const record = useCallback(() => toArrays(rec), [rec]);
  const chooseAgain = useCallback(() => {
    setPeeking(false);
    dispatch({ type: 'choose' });
  }, []);

  return { game, status, peeking, laughing: laugh || status === 'done', start, flip: flipCard, chooseAgain, record };
}
