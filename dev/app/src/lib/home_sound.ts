/*
 * [home_sound.ts] 홈 소리: 낮/밤 배경음악 교차 + 날씨 효과음(비·더위) 겹쳐 두기
 *
 * - 배경음악: 낮 곡과 밤 곡을 항상 같이 재생해 두고 음량만 3초 동안 바꾼다.
 *   두 곡은 같은 템포·같은 길이라서 같이 돌면 박자가 어긋나지 않는다 (make_bgm_home_v1.py).
 * - 효과음: 비(weather_rain_v1), 더위(weather_heat_v1)는 40초 루프. BGM과 길이가 달라 따로 되풀이한다.
 *   날씨가 바뀌면 3초 동안 서서히 올리거나 내린다. 비가 오면 BGM은 75%로 낮춘다 (음성 참고 안내).
 * - 화면이 가려지거나 소리 끄기 상태면 모두 멈춘다. 다시 보이면 멈춘 곳부터 이어 튼다.
 * - 소리 켜기·끄기는 게임과 같은 값을 쓴다 (game_sound.tsx useGameSound).
 * - 낮/밤은 room 날씨(roomWeather)가 정한 값을 그대로 쓴다. 비·더위는 꾸미기의 '비'·'더위'나 미리보기에서만 켜진다.
 *   [확인 필요] 실제 강수 데이터로 비를 자동으로 켜는 연결은 아직 없다. 폭풍(storm)에는 효과음을 넣지 않았다 [결정 필요].
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useGameSound } from '../games/shared/game_sound';
import type { RoomWeather } from '../room3d/protocol';

const SOURCES = {
  day: require('../../assets/bgm/bgm_home_day_v1.mp3'),
  night: require('../../assets/bgm/bgm_home_night_v1.mp3'),
  rain: require('../../assets/bgm/weather_rain_v1.mp3'),
  heat: require('../../assets/bgm/weather_heat_v1.mp3'),
} as const;

type Key = keyof typeof SOURCES;

const BGM_VOLUME = 0.35; // 게임 배경음악과 같은 크기
const RAIN_BGM_RATIO = 0.75; // 비 올 때 BGM을 75%로 (음성 참고 안내)
const AMB_VOLUME = 0.5; // 효과음 크기
const FADE_MS = 3000; // 날씨가 바뀔 때 교차 시간 (2~4초 권장)
const STOP_FADE_MS = 800; // 멈출 때 음량을 줄이는 시간
const STEP_MS = 50;

export function useHomeSound(sky: RoomWeather) {
  const { sound } = useGameSound();
  const focused = useIsFocused();
  const go = sound && focused;

  const players = useRef<Partial<Record<Key, AudioPlayer>>>({});
  const vols = useRef<Partial<Record<Key, number>>>({});
  const timers = useRef<Partial<Record<Key, ReturnType<typeof setInterval>>>>({});

  // 플레이어는 화면이 열릴 때 한 번 만들고, 닫힐 때 정리한다
  useEffect(() => {
    const made = players.current;
    const tm = timers.current;
    for (const key of Object.keys(SOURCES) as Key[]) {
      try {
        const p = createAudioPlayer(SOURCES[key]);
        p.loop = true;
        p.volume = 0;
        made[key] = p;
      } catch {
        // 소리를 못 내는 곳에서도 홈은 그대로
      }
    }
    return () => {
      for (const key of Object.keys(tm) as Key[]) clearInterval(tm[key]);
      for (const key of Object.keys(made) as Key[]) {
        try {
          made[key]?.pause();
          made[key]?.remove();
        } catch {
          // 정리 실패는 무시
        }
        delete made[key];
      }
    };
  }, []);

  // 같은 시간 동안 음량을 바꾼다 (ms가 0이면 바로)
  const fade = (key: Key, to: number, ms: number) => {
    const p = players.current[key];
    if (!p) return;
    clearInterval(timers.current[key]);
    const from = vols.current[key] ?? 0;
    if (ms <= 0) {
      vols.current[key] = to;
      try { p.volume = to; } catch { /* 무시 */ }
      return;
    }
    let elapsed = 0;
    timers.current[key] = setInterval(() => {
      elapsed += STEP_MS;
      const k = Math.min(1, elapsed / ms);
      const v = from + (to - from) * k;
      vols.current[key] = v;
      try { p.volume = v; } catch { /* 무시 */ }
      if (k >= 1) clearInterval(timers.current[key]);
    }, STEP_MS);
  };

  // 지금 날씨에 맞는 음량 목표. 처음 켤 때는 페이드 없이 바로 맞추고, 날씨가 바뀔 때만 교차한다
  const night = sky === 'night';
  const rain = sky === 'rain';
  const heat = sky === 'heat';
  const primed = useRef(false);
  useEffect(() => {
    const ms = primed.current ? FADE_MS : 0;
    primed.current = true;
    const bgm = BGM_VOLUME * (rain ? RAIN_BGM_RATIO : 1);
    fade('day', night ? 0 : bgm, ms);
    fade('night', night ? bgm : 0, ms);
    fade('rain', rain ? AMB_VOLUME : 0, ms);
    fade('heat', heat ? AMB_VOLUME : 0, ms);
  }, [night, rain, heat]);

  // 노는 것처럼 보이는 동안(화면이 보이고 소리 켜짐) 모두 같이 재생한다.
  // 멈출 때는 0.8초 동안 줄인 뒤 멈추고, 다시 켜면 줄이기 전 음량으로 바로 이어 튼다 (시작에는 페이드 없음)
  useEffect(() => {
    const all = Object.keys(SOURCES) as Key[];
    if (go) {
      try {
        for (const key of all) {
          const p = players.current[key];
          if (!p) continue;
          p.volume = vols.current[key] ?? 0;
          p.play();
        }
      } catch {
        // 소리를 못 내도 홈은 그대로
      }
      return;
    }
    const steps = Math.max(1, Math.round(STOP_FADE_MS / STEP_MS));
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      const k = Math.max(0, 1 - i / steps);
      for (const key of all) {
        const p = players.current[key];
        if (!p) continue;
        try {
          p.volume = (vols.current[key] ?? 0) * k;
        } catch {
          // 무시
        }
      }
      if (i >= steps) {
        clearInterval(timer);
        for (const key of all) {
          try {
            players.current[key]?.pause();
          } catch {
            // 무시
          }
        }
      }
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [go]);
}
