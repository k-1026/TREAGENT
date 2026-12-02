/*
 * [play_clock.ts] 판 시작 후 "노는 동안" 흐른 시간(ms) 재기. 멈춘 시간은 빼고 센다.
 *
 *  - 짝 맞추기·사천성·카드 쌓기가 한 수마다 이 시간을 함께 적는다 (순위는 걸린 시간이 짧은 순).
 *  - running: 지금 노는 중인지 (멈춤·끝·고르는 중이면 false). reset(): 새 판을 시작할 때 0으로.
 *  - 값은 ref에만 두고 이벤트 처리(누르기)에서만 읽는다. 화면 그리기에는 쓰지 않는다.
 */
import { useCallback, useEffect, useRef } from 'react';

export function usePlayClock(running: boolean) {
  const acc = useRef(0);
  const since = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    since.current = Date.now();
    return () => {
      if (since.current !== null) acc.current += Date.now() - since.current;
      since.current = null;
    };
  }, [running]);

  const reset = useCallback(() => {
    acc.current = 0;
    since.current = Date.now(); // 곧 running이 켜지면 위 effect가 다시 맞춘다
  }, []);

  const now = useCallback(() => Math.round(acc.current + (since.current === null ? 0 : Date.now() - since.current)), []);

  return { now, reset };
}
