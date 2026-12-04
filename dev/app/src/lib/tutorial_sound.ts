/*
 * [tutorial_sound.ts] 첫 만남 튜토리얼 배경음악: 장소(골목길·그늘길·집)마다 곡이 바뀐다
 *
 * - 세 곡을 항상 같이 재생해 두고 음량만 바꾼다. 같은 시작 시각이라 장소를 바꿔도 박자가 맞는다.
 * - 장소가 바뀔 때는 1.2초 교차한다 (대본 안내: 1~1.5초).
 * - 처음 재생될 때는 페이드 없이 바로 튼다. 멈출 때(화면 떠나기·소리 끄기·튜토리얼 끝)는 0.8초 줄인 뒤 멈춘다.
 * - 소리 켜기·끄기는 게임과 같은 값을 쓴다 (game_sound.tsx useGameSound).
 * - 튜토리얼이 끝나 홈으로 가면 홈 BGM(home_sound.ts)이 새로 시작한다. 집 곡은 홈 곡 앞부분과 같은 노래다 (make_tutorial_v1.py).
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useGameSound } from '../games/shared/game_sound';

const SOURCES = {
  alley: require('../../assets/bgm/tutorial_alley_v1.mp3'),
  shade: require('../../assets/bgm/tutorial_shade_v1.mp3'),
  home: require('../../assets/bgm/tutorial_home_v1.mp3'),
} as const;

export type TutorialPlace = keyof typeof SOURCES;
const PLACES = Object.keys(SOURCES) as TutorialPlace[];

const VOLUME = 0.35; // 게임·홈 배경음악과 같은 크기
const CHANGE_MS = 1200; // 장소가 바뀔 때 교차 시간
const STOP_MS = 800; // 멈출 때 음량을 줄이는 시간
const STEP_MS = 50;

function targetsFor(place: TutorialPlace): Record<TutorialPlace, number> {
  const t: Record<TutorialPlace, number> = { alley: 0, shade: 0, home: 0 };
  t[place] = VOLUME;
  return t;
}

export function useTutorialBgm(place: TutorialPlace) {
  const { sound } = useGameSound();
  const focused = useIsFocused();
  const go = sound && focused;

  const players = useRef<Partial<Record<TutorialPlace, AudioPlayer>>>({});
  const vols = useRef<Record<TutorialPlace, number>>({ alley: 0, shade: 0, home: 0 });
  const rampTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const primed = useRef(false);

  // 화면이 열릴 때 세 곡을 만들고, 닫힐 때 0.8초 줄인 뒤 정리한다 (홈으로 넘어갈 때도 이 경로)
  useEffect(() => {
    const made: Partial<Record<TutorialPlace, AudioPlayer>> = {};
    for (const key of PLACES) {
      try {
        const p = createAudioPlayer(SOURCES[key]);
        p.loop = true;
        p.volume = 0;
        made[key] = p;
      } catch {
        // 소리를 못 내는 곳에서도 튜토리얼은 그대로
      }
    }
    players.current = made;
    const vol = vols.current;
    return () => {
      if (rampTimer.current) clearInterval(rampTimer.current);
      players.current = {};
      const from = { ...vol };
      const steps = Math.max(1, Math.round(STOP_MS / STEP_MS));
      let i = 0;
      const t = setInterval(() => {
        i += 1;
        const k = Math.max(0, 1 - i / steps);
        for (const key of PLACES) {
          try {
            const p = made[key];
            if (p) p.volume = from[key] * k;
          } catch {
            // 무시
          }
        }
        if (i >= steps) {
          clearInterval(t);
          for (const key of PLACES) {
            try {
              made[key]?.pause();
              made[key]?.remove();
            } catch {
              // 무시
            }
          }
        }
      }, STEP_MS);
    };
  }, []);

  // 장소가 바뀌면 교차한다. 처음에는 페이드 없이 바로 맞춘다
  useEffect(() => {
    const to = targetsFor(place);
    if (!primed.current) {
      primed.current = true;
      vols.current = { ...to };
      for (const key of PLACES) {
        try {
          const p = players.current[key];
          if (p) p.volume = to[key];
        } catch {
          // 무시
        }
      }
      return;
    }
    if (rampTimer.current) clearInterval(rampTimer.current);
    const from = { ...vols.current };
    const steps = Math.max(1, Math.round(CHANGE_MS / STEP_MS));
    let i = 0;
    rampTimer.current = setInterval(() => {
      i += 1;
      const k = Math.min(1, i / steps);
      for (const key of PLACES) {
        const v = from[key] + (to[key] - from[key]) * k;
        vols.current[key] = v;
        try {
          const p = players.current[key];
          if (p) p.volume = v;
        } catch {
          // 무시
        }
      }
      if (i >= steps && rampTimer.current) {
        clearInterval(rampTimer.current);
        rampTimer.current = null;
      }
    }, STEP_MS);
  }, [place]);

  // 보이는 동안(소리 켜짐) 세 곡을 같이 재생한다. 멈출 때는 0.8초 줄인 뒤 멈춘다
  useEffect(() => {
    if (go) {
      for (const key of PLACES) {
        try {
          const p = players.current[key];
          if (!p) continue;
          p.volume = vols.current[key];
          p.play();
        } catch {
          // 소리를 못 내도 튜토리얼은 그대로
        }
      }
      return;
    }
    const steps = Math.max(1, Math.round(STOP_MS / STEP_MS));
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      const k = Math.max(0, 1 - i / steps);
      for (const key of PLACES) {
        try {
          const p = players.current[key];
          if (p) p.volume = vols.current[key] * k;
        } catch {
          // 무시
        }
      }
      if (i >= steps) {
        clearInterval(t);
        for (const key of PLACES) {
          try {
            players.current[key]?.pause();
          } catch {
            // 무시
          }
        }
      }
    }, STEP_MS);
    return () => clearInterval(t);
  }, [go]);
}
