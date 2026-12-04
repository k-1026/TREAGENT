/*
 * [game_sound.tsx] 게임 공통: 소리 켜기·끄기, 배경음악, 소리 버튼
 *
 *  - useGameSound(): 모든 게임이 함께 쓰는 소리 켜짐/꺼짐. 기기에 저장해서 다음에 열어도 그대로다 (AsyncStorage).
 *  - useGameBgm(곡, 노는중): 노는 동안(playing)에만 배경음악을 되풀이해 튼다.
 *      멈춤·끝·판 고르기·다른 화면으로 가기·소리 끄기 때는 0.8초 줄인 뒤 멈춘다. 다시 놀면 멈춘 곳부터 이어 튼다.
 *  - <SoundButton />: 스피커 모양 버튼. 게임 화면 머리글 오른쪽에 둔다 (<ScreenHead right={<SoundButton />} />).
 *      점수 줄에 넣으면 좁은 폰(360px)에서 숨바꼭질 말풍선이 너무 줄어서 머리글로 옮겼다.
 *
 * 곡은 assets/games/bgm_<게임id>_v1.wav (dev/app/scripts/make_game_bgm.py로 코드로 만든 8비트 곡, 창작).
 * 2026-12-03 사용자 요청 "게임마다 각각 어울리는 배경음악", 팀 확인 전 [확인 필요].
 * 소리를 못 내는 기기·브라우저에서도 게임은 그대로 이어간다 (에러를 삼킨다).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AudioPlayer, createAudioPlayer } from 'expo-audio';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { PixelIcon } from '../../components/pixel_icons';
import { COLOR } from '../../lib/theme';

export const BGM = {
  stairs: require('../../../assets/games/bgm_stairs_v1.wav'),
  tetris: require('../../../assets/games/bgm_tetris_v1.wav'),
  mole: require('../../../assets/games/bgm_mole_v1.wav'),
  sacheon: require('../../../assets/games/bgm_sacheon_v1.wav'),
  card_flip: require('../../../assets/games/bgm_card_flip_v1.wav'),
  solitaire: require('../../../assets/games/bgm_solitaire_v1.wav'),
  chat: require('../../../assets/bgm/chat_theme_loop.wav'), // 하랑이와 대화하기 (게임 아님, 화면 배경음악). WAV 반복용 (2026-12-04)
} as const;

// 배경음악 크기 (효과음보다 작게). 0~1
const BGM_VOLUME = 0.35;
const STOP_FADE_MS = 800; // 멈출 때 음량을 줄이는 시간
const STEP_MS = 50;
const KEY = 'harangi_game_sound';

// ---- 소리 켜짐/꺼짐 (화면 여러 개가 같은 값을 보도록 모듈 하나에 둔다) ----
let soundOn = true;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());
AsyncStorage.getItem(KEY)
  .then((v) => {
    if (v === 'off') {
      soundOn = false;
      notify();
    }
  })
  .catch(() => {});

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
const read = () => soundOn;

export function useGameSound() {
  const on = useSyncExternalStore(subscribe, read, read);
  const toggle = useCallback(() => {
    soundOn = !soundOn;
    AsyncStorage.setItem(KEY, soundOn ? 'on' : 'off').catch(() => {});
    notify();
  }, []);
  return { sound: on, toggleSound: toggle };
}

// ---- 배경음악 ----
// fadeInMs: 켤 때 0에서 올라가는 시간(ms). 0이면 바로 최대 음량 (기본)
export function useGameBgm(song: keyof typeof BGM, playing: boolean, fadeInMs = 0) {
  const { sound } = useGameSound();
  const focused = useIsFocused();
  const go = playing && sound && focused;
  const player = useRef<AudioPlayer | null>(null);

  // 화면이 열릴 때 플레이어를 만들고(되풀이·크기 설정), 닫힐 때 정리한다.
  // useAudioPlayer가 준 값은 고칠 수 없어서(린트 react-hooks/immutability) 직접 만든다
  useEffect(() => {
    let p: AudioPlayer | null = null;
    try {
      p = createAudioPlayer(BGM[song]);
      p.loop = true;
      p.volume = BGM_VOLUME;
    } catch {
      p = null; // 소리를 못 내는 곳에서도 게임은 그대로
    }
    player.current = p;
    return () => {
      player.current = null;
      try {
        p?.pause();
        p?.remove();
      } catch {
        // 정리하다 실패해도 무시
      }
    };
  }, [song]);

  // 멈출 때(화면 떠나기·소리 끄기·멈춤)는 0.8초 동안 줄인 뒤 멈춘다. 켤 때는 페이드 없이 바로 최대 음량으로 튼다
  useEffect(() => {
    const p = player.current;
    if (!p) return;
    if (go) {
      try {
        if (fadeInMs > 0) {
          // 켤 때 0에서 올린다 (반복 곡 앞부분이 갑자기 들리지 않게)
          p.volume = 0;
          p.play();
          const steps = Math.max(1, Math.round(fadeInMs / STEP_MS));
          let n = 0;
          const up = setInterval(() => {
            n += 1;
            try {
              p.volume = BGM_VOLUME * Math.min(1, n / steps);
            } catch {
              // 무시
            }
            if (n >= steps) clearInterval(up);
          }, STEP_MS);
          return () => clearInterval(up);
        }
        p.volume = BGM_VOLUME;
        p.play();
      } catch {
        // 소리를 못 내도 게임은 그대로
      }
      return;
    }
    const steps = Math.max(1, Math.round(STOP_FADE_MS / STEP_MS));
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      try {
        p.volume = BGM_VOLUME * Math.max(0, 1 - i / steps);
      } catch {
        // 무시
      }
      if (i >= steps) {
        clearInterval(timer);
        try {
          p.pause();
        } catch {
          // 무시
        }
      }
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [go, song, fadeInMs]);
}

// ---- 소리 버튼 ----
// onToggle: 끄고 켤 때 더 할 일이 있으면 넘긴다 (예: 오르기는 읽어 주던 응원도 멈춤). 없으면 공통 켜기·끄기만 한다
export function SoundButton({ onToggle }: { onToggle?: () => void }) {
  const { sound, toggleSound } = useGameSound();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sound ? '소리 끄기' : '소리 켜기'}
      onPress={onToggle ?? toggleSound}
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.85 }]}
    >
      <PixelIcon name={sound ? 'sound' : 'mute'} color={COLOR.ink} cell={2} />
    </Pressable>
  );
}

// 머리글 뒤로 버튼과 같은 모양 (screen_head.tsx navButton)
const styles = StyleSheet.create({
  btn: {
    backgroundColor: COLOR.cream,
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLOR.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
