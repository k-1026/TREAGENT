/*
 * [use_game_keys.ts] 게임 공통: 웹 키보드 입력
 *
 * keys: { 키 이름: 할 일 } 표. 키 이름은 브라우저 KeyboardEvent.key 값이다 (예: 'ArrowLeft', ' ', 'p').
 * 표에 있는 키는 페이지 스크롤 같은 기본 동작을 막는다. 앱(휴대폰)에서는 아무것도 하지 않는다.
 * keys 표는 useMemo로 만들어 넘긴다 (매번 새 표를 넘기면 키 연결을 계속 다시 건다).
 * allowRepeat=false 이면 키를 꾹 눌러도 한 번만 한다 (계단 오르기처럼 한 번 = 한 칸인 게임).
 */
import { useEffect } from 'react';
import { Platform } from 'react-native';

export function useGameKeys(keys: Record<string, () => void>, enabled: boolean, allowRepeat = true) {
  useEffect(() => {
    if (Platform.OS !== 'web' || !enabled || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      const fn = keys[e.key];
      if (!fn) return;
      e.preventDefault();
      if (e.repeat && !allowRepeat) return;
      fn();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keys, enabled, allowRepeat]);
}
