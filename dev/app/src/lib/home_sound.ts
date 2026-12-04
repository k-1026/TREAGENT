/*
 * [home_sound.ts] 홈 소리: 낮/밤 배경음악 교차 + 날씨 효과음(비·더위) 겹쳐 두기
 *
 * - 배경음악: 낮 곡과 밤 곡을 항상 같이 재생해 두고 음량만 3초 동안 바꾼다.
 *   두 곡은 같은 템포·같은 길이라서 같이 돌면 박자가 어긋나지 않는다 (make_bgm_home_v1.py).
 * - 효과음: 비(weather_rain_loop), 더위(weather_heat_loop)는 40초 루프 (WAV, 스테레오). BGM과 길이가 달라 따로 되풀이한다.
 *   날씨가 바뀌면 3초 동안 서서히 올리거나 내린다. 비가 오면 BGM은 75%로 낮춘다 (음성 참고 안내).
 * - 화면이 가려지거나 소리 끄기 상태면 모두 멈춘다. 다시 보이면 멈춘 곳부터 이어 튼다.
 * - 로그인 전(타이틀·로그인·가입)에는 소리를 내지 않는다. 로그인하고 프로필이 준비돼 홈에 들어가야 재생한다
 *   (_layout.tsx Gate가 로그인 전에도 홈 화면을 잠깐 마운트하므로 화면 포커스만으로는 부족하다).
 * - 소리 켜기·끄기는 게임과 같은 값을 쓴다 (game_sound.tsx useGameSound).
 * - 낮/밤은 room 날씨(roomWeather)가 정한 값을 그대로 쓴다. 비·더위는 꾸미기의 '비'·'더위'나 미리보기에서만 켜진다.
 *   [확인 필요] 실제 강수 데이터로 비를 자동으로 켜는 연결은 아직 없다. 폭풍(storm)에는 효과음을 넣지 않았다 [결정 필요].
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useGameSound } from '../games/shared/game_sound';
import { useAuth } from '../lib/auth_context';
import { useProfile } from '../lib/profile_context';
import type { RoomWeather } from '../room3d/protocol';

const SOURCES = {
  // WAV(16비트 44.1kHz) 반복용. MP3·M4A는 앞에 무음이 붙어 반복할 때 '툭' 끊길 수 있어서 WAV로 바꿨다 (2026-12-04)
  day: require('../../assets/bgm/home_day_loop.wav'),
  night: require('../../assets/bgm/home_night_loop.wav'),
  rain: require('../../assets/bgm/weather_rain_loop.wav'),
  heat: require('../../assets/bgm/weather_heat_loop.wav'),
} as const;

type Key = keyof typeof SOURCES;

const BGM_VOLUME = 0.35; // 게임 배경음악과 같은 크기
const RAIN_BGM_RATIO = 0.75; // 비 올 때 BGM을 75%로 (음성 참고 안내)
const AMB_VOLUME = 0.5; // 효과음 크기
const FADE_MS = 3000; // 날씨가 바뀔 때 교차 시간 (2~4초 권장)
const STOP_FADE_MS = 800; // 멈출 때 음량을 줄이는 시간
const START_FADE_MS = 1500; // 처음 켤 때 0에서 올라가는 시간 (곡 앞부분은 잔향이 미리 겹쳐 있어 바로 켜면 갑자기 들린다)
const STEP_MS = 50;

export function useHomeSound(sky: RoomWeather) {
  const { sound } = useGameSound();
  const focused = useIsFocused();
  const { session } = useAuth();
  const { status } = useProfile();
  // 로그인하고 프로필이 준비된 홈에서만 낸다 (타이틀·로그인·가입·첫 만남 중에는 조용)
  const home = !!session && status === 'ready';
  const go = sound && focused && home;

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
      // 켤 때는 0에서 목표 음량까지 올린다 (시작 페이드인). 목표값은 날씨 쪽 effect가 vols에 적어 둔 값이다
      try {
        for (const key of all) {
          const p = players.current[key];
          if (!p) continue;
          const target = vols.current[key] ?? 0;
          vols.current[key] = 0;
          p.volume = 0;
          p.play();
          fade(key, target, START_FADE_MS);
        }
      } catch {
        // 소리를 못 내도 홈은 그대로
      }
      return;
    }
    for (const key of all) clearInterval(timers.current[key]);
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
