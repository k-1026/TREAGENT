/*
 * [use_sacheon.ts] 사천성 규칙(engine.ts)과 시간 흐름을 화면에 연결하는 훅
 *
 * 역할
 *  - 게임 상태를 들고 있고, 화면이 부를 동작(단계 고르기, 타일 누르기, 힌트, 멈춤, 판 바꾸기)을 준다.
 *  - 타이머 3개. 모두 조건이 맞는 동안에만 걸리고, 상태가 바뀌거나 화면이 사라지면 useEffect 정리 함수가 지운다.
 *    1) 걸린 시간: 하는 중일 때만 1초마다 1씩 센다 (멈춤·끝이면 멈춘다).
 *    2) 연결선: 짝을 지우면 LINK_MS 동안 이은 길을 보여 준 뒤 지운다.
 *    3) 웃기: 짝을 지우면 LAUGH_MS 동안 하랑이가 활짝 웃는다 (다 지운 뒤에는 계속 웃는다).
 *  - 다른 화면으로 가면 화면(app/games/sacheon.tsx)이 useFocusEffect로 pause를 부른다.
 *
 * 상태는 useReducer 하나로 다룬다. 타일을 아주 빠르게 눌러도 reducer는 늘 최신 상태를 받는다.
 * 쓰는 곳: src/app/games/sacheon.tsx
 */
import { useCallback, useEffect, useReducer, useState } from 'react';
import { usePlayClock } from '../shared/play_clock';
import { toArrays } from '../shared/play_record';
import { isDone, Level } from './engine';
import { ITEM_IDS } from './items';
import { SACHEON_EMPTY, sacheonReducer } from './play';

const LINK_MS = 320; // 이은 선을 보여 주는 시간
const LAUGH_MS = 900; // 짝을 지우면 하랑이가 웃는 시간

export type Status = 'choose' | 'playing' | 'paused' | 'done';

const SHUFFLE_NOTE_MS = 1800; // 다시 섞였다는 안내를 보여 주는 시간

// 상태 바꾸기와 순위표용 한 수 기록은 play.ts에 있다
export function useSacheon() {
  const [{ game, paused, seconds, laugh, showLink, rec }, dispatch] = useReducer(sacheonReducer, SACHEON_EMPTY);
  const status: Status = !game ? 'choose' : isDone(game) ? 'done' : paused ? 'paused' : 'playing';
  const { now, reset } = usePlayClock(status === 'playing');

  // 1) 걸린 시간
  useEffect(() => {
    if (status !== 'playing') return;
    const id = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(id);
  }, [status]);

  // 2) 연결선 (짝을 새로 지울 때마다 link.id가 바뀌어 시간을 다시 센다)
  const linkId = game?.link?.id ?? 0;
  useEffect(() => {
    if (!showLink) return;
    const t = setTimeout(() => dispatch({ type: 'hideLink' }), LINK_MS);
    return () => clearTimeout(t);
  }, [showLink, linkId]);

  // 2-1) 다시 섞였을 때 안내 (섞인 횟수가 늘 때마다 잠깐 보여 준다)
  // 안내가 이미 지나간 섞임 횟수를 기억해 두고, 그보다 새 섞임이 있으면 보여 준다 (효과 안에서 상태를 바로 바꾸지 않는다)
  const shuffles = game?.shuffles ?? 0;
  const [noteDone, setNoteDone] = useState(0);
  useEffect(() => {
    if (shuffles === 0) return;
    const t = setTimeout(() => setNoteDone(shuffles), SHUFFLE_NOTE_MS);
    return () => clearTimeout(t);
  }, [shuffles]);
  const reshuffled = shuffles > 0 && noteDone !== shuffles;

  // 3) 웃기
  useEffect(() => {
    if (!laugh) return;
    const t = setTimeout(() => dispatch({ type: 'endLaugh' }), LAUGH_MS);
    return () => clearTimeout(t);
  }, [laugh, linkId]);

  // seed: 서버가 준 씨앗 (서버에 닿지 못하면 localSeed)
  const start = useCallback(
    (level: Level, seed: number) => {
      reset();
      dispatch({ type: 'start', level, seed, itemIds: ITEM_IDS });
    },
    [reset],
  );
  const tapTile = useCallback((index: number) => dispatch({ type: 'tap', index, t: now() }), [now]);
  const hint = useCallback(() => dispatch({ type: 'hint', t: now() }), [now]);
  const record = useCallback(() => toArrays(rec), [rec]);
  const togglePause = useCallback(() => dispatch({ type: 'togglePause' }), []);
  const pause = useCallback(() => dispatch({ type: 'pause' }), []);
  const chooseAgain = useCallback(() => dispatch({ type: 'choose' }), []);

  return {
    game,
    status,
    seconds,
    link: showLink ? (game?.link ?? null) : null,
    laughing: laugh || status === 'done',
    reshuffled,
    start,
    tap: tapTile,
    hint,
    togglePause,
    pause,
    chooseAgain,
    record,
  };
}

export type SacheonControls = Pick<ReturnType<typeof useSacheon>, 'hint' | 'togglePause' | 'chooseAgain'>;
