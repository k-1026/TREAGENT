/*
 * [use_stairs.ts] 계단 오르기 규칙(engine.ts)과 시간 흐름·소리·최고 기록을 화면에 연결하는 훅
 *
 * 역할
 *  - 게임 상태와 상태 이름(ready, playing, paused, over)을 들고 있고, 화면이 부를 동작을 준다.
 *  - 노는 동안에만 화면이 새로 그려질 때마다(requestAnimationFrame) engine.frame을 부른다.
 *  - 응원이 새로 시작되면 응원 문구를 소리로 읽는다 (expo-speech). 소리는 끌 수 있다.
 *  - 최고 점수는 이 기기에만 저장한다 (AsyncStorage). 서버에는 보내지 않는다.
 *    [확인 필요] 게임 규칙 파일의 "점수는 보여 주기만"과 맞는지 팀 확인
 *
 * 쓰는 곳: src/app/games/stairs.tsx
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { CHEER_TEXT, Dir, frame, Game, newGame, step } from './engine';

export type Status = 'ready' | 'playing' | 'paused' | 'over';

const BEST_KEY = 'harangi_stair_best';

type State = { game: Game; status: Status; best: number };
type Action =
  | { type: 'start' }
  | { type: 'step'; d: Dir }
  | { type: 'frame'; dt: number }
  | { type: 'togglePause' }
  | { type: 'pause' }
  | { type: 'best'; value: number };

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'start':
      return { ...s, game: newGame(), status: 'playing' };
    case 'best':
      return { ...s, best: Math.max(s.best, a.value) };
    case 'togglePause':
      if (s.status === 'playing') return { ...s, status: 'paused' };
      if (s.status === 'paused') return { ...s, status: 'playing' };
      return s;
    case 'pause':
      return s.status === 'playing' ? { ...s, status: 'paused' } : s;
    case 'step':
      // 시작 전에 버튼을 누르면 바로 시작한다. 멈춤·끝에서는 무시한다
      if (s.status !== 'playing' && s.status !== 'ready') return s;
      return { ...s, game: step(s.game, a.d), status: 'playing' };
    case 'frame': {
      if (s.status !== 'playing') return s;
      const game = frame(s.game, a.dt);
      if (!game.over) return { ...s, game };
      // 끝날 때 응원 배너를 지운다 (게임 오버 화면에 남지 않게)
      return { game: { ...game, cheer: null }, status: 'over', best: Math.max(s.best, game.score) };
    }
  }
}

export type StairControls = { left: () => void; right: () => void };

export function useStairs() {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({ game: newGame(), status: 'ready' as Status, best: 0 }));
  const { game, status, best } = state;
  const [sound, setSound] = useState(true);

  // 노는 동안만 화면이 그려질 때마다 한 번씩 진행한다 (한 번에 최대 0.05초)
  useEffect(() => {
    if (status !== 'playing') return;
    let raf = 0;
    let last = Date.now();
    const loop = () => {
      const now = Date.now();
      dispatch({ type: 'frame', dt: Math.min(0.05, (now - last) / 1000) });
      last = now;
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
  const start = useCallback(() => dispatch({ type: 'start' }), []);
  const togglePause = useCallback(() => dispatch({ type: 'togglePause' }), []);
  const pause = useCallback(() => dispatch({ type: 'pause' }), []);
  const toggleSound = useCallback(() => {
    if (sound) Speech.stop();
    setSound(!sound);
  }, [sound]);

  return { game, status, best, sound, controls, start, togglePause, pause, toggleSound };
}
