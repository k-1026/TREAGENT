/*
 * [tutorial_sound.ts] 첫 만남 튜토리얼 배경음악: 장소(골목길·그늘길·집)마다 곡이 바뀐다 (WAV 세트, 2026-12-04)
 *
 * - 골목길·그늘길: 시작 곡(_start, 한 번만)이 끝나면 반복 곡(_loop)으로 이어 돈다. 시작 곡에는 잔향이 겹쳐 있지 않다.
 * - 집(기능 안내): 반복 곡(_loop)만 쓴다. 홈 BGM과 같은 노래의 앞부분이다.
 * - 세 곡은 화면이 보이는 동안 함께 돌아가 있고 음량만 바꾼다. 장소를 바꾸면 1.2초(집은 1.5초) 교차한다.
 * - 처음 켤 때는 0.5초 페이드인, 멈출 때(화면 떠나기·소리 끄기·건너뛰기)는 0.8초 줄인 뒤 멈춘다.
 *   멈췄다가 다시 켜면 멈춘 위치에서 이어 튼다.
 * - 소리 켜기·끄기는 게임과 같은 값을 쓴다 (game_sound.tsx useGameSound).
 * - 튜토리얼이 끝나 홈으로 가면 홈 BGM(home_sound.ts)이 새로 시작한다 (1.5초 페이드인).
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useGameSound } from '../games/shared/game_sound';

const SOURCES = {
  alley: {
    start: require('../../assets/bgm/tutorial_1_alley_start.wav'),
    loop: require('../../assets/bgm/tutorial_1_alley_loop.wav'),
  },
  shade: {
    start: require('../../assets/bgm/tutorial_2_shade_start.wav'),
    loop: require('../../assets/bgm/tutorial_2_shade_loop.wav'),
  },
  home: {
    loop: require('../../assets/bgm/tutorial_3_home_loop.wav'),
  },
} as const;

export type TutorialPlace = keyof typeof SOURCES;
const PLACES = Object.keys(SOURCES) as TutorialPlace[];

const VOLUME = 0.35; // 게임·홈 배경음악과 같은 크기
const FIRST_FADE_MS = 500; // 처음 켤 때 페이드인
const CHANGE_MS = 1200; // 골목길·그늘길 교차 (대본 안내 1~1.5초)
const HOME_FADE_MS = 1500; // 집 장면으로 들어올 때
const STOP_MS = 800; // 멈출 때 음량을 줄이는 시간
const STEP_MS = 50;

type Voices = { start: AudioPlayer | null; loop: AudioPlayer };
type Vols = Record<TutorialPlace, number>;

const zero = (): Vols => ({ alley: 0, shade: 0, home: 0 });

function targetsFor(place: TutorialPlace): Vols {
  const t = zero();
  t[place] = VOLUME;
  return t;
}

function setVol(map: Partial<Record<TutorialPlace, Voices>>, v: TutorialPlace, x: number) {
  const vo = map[v];
  if (!vo) return;
  try {
    if (vo.start) vo.start.volume = x;
    vo.loop.volume = x;
  } catch {
    // 무시
  }
}

export function useTutorialBgm(place: TutorialPlace) {
  const { sound } = useGameSound();
  const focused = useIsFocused();
  const go = sound && focused;

  const voices = useRef<Partial<Record<TutorialPlace, Voices>>>({});
  const vols = useRef<Vols>(zero());
  const ended = useRef<Record<TutorialPlace, boolean>>({ alley: false, shade: false, home: false });
  const playing = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const primed = useRef(false);
  const started = useRef(false);

  const stopTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  // 음량을 from에서 to로 ms 동안 바꾼다
  const ramp = (from: Vols, to: Vols, ms: number) => {
    stopTimer();
    const steps = Math.max(1, Math.round(ms / STEP_MS));
    let i = 0;
    timer.current = setInterval(() => {
      i += 1;
      const k = Math.min(1, i / steps);
      for (const v of PLACES) {
        const x = from[v] + (to[v] - from[v]) * k;
        vols.current[v] = x;
        setVol(voices.current, v, x);
      }
      if (i >= steps) stopTimer();
    }, STEP_MS);
  };

  // 화면이 열릴 때 곡을 만들고, 닫힐 때 0.8초 줄인 뒤 정리한다 (홈으로 넘어갈 때도 이 경로)
  useEffect(() => {
    const made: Partial<Record<TutorialPlace, Voices>> = {};
    for (const v of PLACES) {
      try {
        const src = SOURCES[v];
        const loop = createAudioPlayer(src.loop);
        loop.loop = true;
        loop.volume = 0;
        let start: AudioPlayer | null = null;
        if ('start' in src) {
          start = createAudioPlayer(src.start);
          start.loop = false;
          start.volume = 0;
          // 시작 곡이 끝나면 반복 곡으로 이어 튼다 (보이는 동안에만)
          start.addListener('playbackStatusUpdate', (s) => {
            if (!s.didJustFinish) return;
            ended.current[v] = true;
            if (playing.current) {
              try {
                loop.volume = vols.current[v];
                loop.play();
              } catch {
                // 무시
              }
            }
          });
        }
        made[v] = { start, loop };
      } catch {
        // 소리를 못 내는 곳에서도 튜토리얼은 그대로
      }
    }
    voices.current = made;
    return () => {
      stopTimer();
      playing.current = false;
      voices.current = {};
      const from = { ...vols.current };
      const steps = Math.max(1, Math.round(STOP_MS / STEP_MS));
      let i = 0;
      const t = setInterval(() => {
        i += 1;
        const k = Math.max(0, 1 - i / steps);
        for (const v of PLACES) setVol(made, v, from[v] * k);
        if (i >= steps) {
          clearInterval(t);
          for (const v of PLACES) {
            const vo = made[v];
            try {
              vo?.start?.pause();
              vo?.loop.pause();
              vo?.start?.remove();
              vo?.loop.remove();
            } catch {
              // 무시
            }
          }
        }
      }, STEP_MS);
    };
  }, []);

  // 장소가 바뀌면 교차한다. 처음에는 바로 맞추고, 켤 때 페이드인한다
  useEffect(() => {
    const to = targetsFor(place);
    if (!primed.current) {
      primed.current = true;
      vols.current = { ...to };
      return;
    }
    ramp({ ...vols.current }, to, place === 'home' ? HOME_FADE_MS : CHANGE_MS);
    // ramp는 매번 새로 만들어도 같은 동작이라 의존성에서 뺀다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place]);

  // 보이는 동안(소리 켜짐) 곡을 돌린다. 멈출 때는 0.8초 줄인 뒤 멈춘다
  useEffect(() => {
    if (go) {
      playing.current = true;
      stopTimer();
      const target = { ...vols.current };
      const first = !started.current;
      started.current = true;
      const startVols = first ? zero() : target;
      vols.current = { ...startVols };
      for (const v of PLACES) {
        setVol(voices.current, v, startVols[v]);
        const vo = voices.current[v];
        if (!vo) continue;
        try {
          // 시작 곡이 아직 안 끝났으면 시작 곡, 끝났으면 반복 곡을 튼다
          if (vo.start && !ended.current[v]) vo.start.play();
          else vo.loop.play();
        } catch {
          // 소리를 못 내도 튜토리얼은 그대로
        }
      }
      if (first) ramp(zero(), target, FIRST_FADE_MS);
      return;
    }
    playing.current = false;
    stopTimer();
    const map = voices.current;
    const from = { ...vols.current };
    const steps = Math.max(1, Math.round(STOP_MS / STEP_MS));
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      const k = Math.max(0, 1 - i / steps);
      for (const v of PLACES) setVol(map, v, from[v] * k);
      if (i >= steps) {
        clearInterval(t);
        for (const v of PLACES) {
          const vo = map[v];
          try {
            vo?.start?.pause();
            vo?.loop.pause();
          } catch {
            // 무시
          }
        }
      }
    }, STEP_MS);
    return () => clearInterval(t);
  }, [go]);
}
