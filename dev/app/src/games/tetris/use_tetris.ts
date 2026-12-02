/*
 * [use_tetris.ts] 테트리스 규칙(engine.ts)과 시간 흐름을 화면에 연결하는 훅
 *
 * 역할
 *  - 게임 상태를 들고 있고, 화면이 부를 동작(왼쪽, 오른쪽, 회전, 내리기, 바로 떨어뜨리기, 멈춤)을 준다.
 *  - 타이머 3개를 관리한다
 *    1) 중력: 레벨에 맞는 간격마다 한 칸씩 내린다
 *    2) 줄 반짝임: 꽉 찬 줄을 0.26초 반짝인 뒤 지운다
 *    3) 웃음: 줄을 지우면 1.5초 동안 모든 하랑이가 활짝 웃는다
 *  - 화면이 사라지면(다른 화면으로 이동) 타이머를 모두 정리한다.
 *  - 상태 바꾸기(reducer)와 순위표용 한 수 기록은 play.ts에 있다.
 *
 * 쓰는 곳: src/app/games/tetris.tsx
 */
import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { localSeed } from '../shared/seeded_rand';
import { toArrays } from '../shared/play_record';
import { dropInterval } from './engine';
import { initTetris, tetrisReducer } from './play';

export type { Status } from './play';

const FLASH_MS = 260; // 서버 replay.js TETRIS_FLASH_MS와 같은 값
const LAUGH_MS = 1500;

export type TetrisControls = {
  left: () => void;
  right: () => void;
  rotate: () => void;
  soft: () => void;
  hard: () => void;
};

// demo: 개발용 미리보기 (engine.ts demoClearGame). 화면이 __DEV__일 때만 true로 넘긴다
export function useTetris(demo = false) {
  const [state, dispatch] = useReducer(tetrisReducer, undefined, () => initTetris(localSeed(), demo));
  const { game, status, rec } = state;

  // 1) 중력. 레벨·상태가 바뀌거나 줄을 지우는 중이면 다시 건다
  const clearingNow = game.clearing !== null;
  useEffect(() => {
    if (status !== 'playing' || clearingNow) return;
    const id = setInterval(() => dispatch({ type: 'tick' }), dropInterval(game.level));
    return () => clearInterval(id);
  }, [status, clearingNow, game.level]);

  // 2) 줄 반짝임이 끝나면 지운다
  useEffect(() => {
    if (status !== 'playing' || !clearingNow) return;
    const id = setTimeout(() => dispatch({ type: 'finishClear' }), FLASH_MS);
    return () => clearTimeout(id);
  }, [status, clearingNow]);

  // 3) 웃음은 정해진 시간 뒤에 끝낸다. 멈춰 있어도 웃음은 끝난다
  const laughSeq = game.laugh?.seq;
  useEffect(() => {
    if (laughSeq === undefined) return;
    const id = setTimeout(() => dispatch({ type: 'endLaugh', seq: laughSeq }), LAUGH_MS);
    return () => clearTimeout(id);
  }, [laughSeq]);

  // dispatch는 바뀌지 않으므로 동작 함수들도 한 번만 만든다 (버튼이 쓸데없이 다시 그려지지 않게)
  const controls = useMemo<TetrisControls>(
    () => ({
      left: () => dispatch({ type: 'left' }),
      right: () => dispatch({ type: 'right' }),
      rotate: () => dispatch({ type: 'rotate' }),
      soft: () => dispatch({ type: 'soft' }),
      hard: () => dispatch({ type: 'hard' }),
    }),
    [],
  );
  // seed: 서버가 준 씨앗 (서버에 닿지 못하면 localSeed). 순위 기록은 화면이 끝날 때 record()로 꺼내 보낸다
  const start = useCallback((seed: number) => dispatch({ type: 'start', seed, demo }), [demo]);
  const record = useCallback(() => toArrays(rec), [rec]);
  const togglePause = useCallback(() => dispatch({ type: 'togglePause' }), []);
  const pause = useCallback(() => dispatch({ type: 'pause' }), []);

  return { game, status, laughing: game.laugh !== null, controls, start, togglePause, pause, record };
}
