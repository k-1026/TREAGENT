/*
 * [use_stairs.ts] 계단 오르기 규칙(engine.ts)과 시간 흐름·소리·최고 기록을 화면에 연결하는 훅
 *
 * 역할
 *  - 게임 상태와 상태 이름(ready, playing, paused, over)을 들고 있고, 화면이 부를 동작을 준다.
 *  - 노는 동안에만 화면이 새로 그려질 때마다(requestAnimationFrame) engine.frame을 부른다.
 *  - 응원이 새로 시작되면 응원 문구를 소리로 읽는다 (expo-speech). 소리는 끌 수 있다.
 *  - 최고 점수는 이 기기에도 저장한다 (AsyncStorage). 순위표 기록은 화면이 끝날 때 record()로 서버에 보낸다.
 *  - 시작 전(ready)에 왼쪽·오른쪽을 눌러도 시작하지 않는다. 화면이 서버 씨앗을 받아 start를 부른다.
 *
 * 쓰는 곳: src/app/games/stairs.tsx
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { toArrays } from '../shared/play_record';
import { localSeed } from '../shared/seeded_rand';
import { CHEER_TEXT } from './engine';
import { initStairs, stairsReducer } from './play';

export type { Status } from './play';

const BEST_KEY = 'harangi_stair_best';

export type StairControls = { left: () => void; right: () => void };

export function useStairs() {
  const [state, dispatch] = useReducer(stairsReducer, undefined, () => initStairs(localSeed()));
  const { game, status, best, rec } = state;
  const [sound, setSound] = useState(true);

  // 노는 동안만 화면이 그려질 때마다 한 번씩 진행한다 (한 번에 최대 0.05초).
  // 시간은 정수 ms로 반올림해 넘긴다 (서버가 같은 값으로 다시 계산한다). 1ms가 안 되면 다음 장에 합친다
  useEffect(() => {
    if (status !== 'playing') return;
    let raf = 0;
    let last = Date.now();
    const loop = () => {
      const now = Date.now();
      const ms = Math.min(50, Math.round(now - last));
      if (ms >= 1) {
        dispatch({ type: 'frame', ms });
        last = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [status]);

  // 최고 기록: 처음에 기기에서 읽고, 바뀌면 기기에 저장한다
  useEffect(() => {
    AsyncStorage.getItem(BEST_KEY)
      .then((v) => dispatch({ type: 'best', value: Number(v) || 0 }))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (best > 0) AsyncStorage.setItem(BEST_KEY, String(best)).catch(() => {});
  }, [best]);

  // 응원이 새로 시작되면 소리로 읽는다
  const cheerSeq = game.cheer?.seq;
  useEffect(() => {
    if (cheerSeq === undefined || !sound) return;
    Speech.stop();
    Speech.speak(CHEER_TEXT, { language: 'ko-KR', pitch: 1.5, rate: 1.1 });
  }, [cheerSeq, sound]);
  useEffect(() => () => void Speech.stop(), []);

  const controls = useMemo<StairControls>(
    () => ({
      left: () => dispatch({ type: 'step', d: -1 }),
      right: () => dispatch({ type: 'step', d: 1 }),
    }),
    [],
  );
  // seed: 서버가 준 씨앗 (서버에 닿지 못하면 localSeed). 상태 바꾸기와 한 수 기록은 play.ts
  const start = useCallback((seed: number) => dispatch({ type: 'start', seed }), []);
  const record = useCallback(() => toArrays(rec), [rec]);
  const togglePause = useCallback(() => dispatch({ type: 'togglePause' }), []);
  const pause = useCallback(() => dispatch({ type: 'pause' }), []);
  const toggleSound = useCallback(() => {
    if (sound) Speech.stop();
    setSound(!sound);
  }, [sound]);

  return { game, status, best, sound, controls, start, togglePause, pause, toggleSound, record };
}
