/*
 * [controls.tsx] 하랑이 두더지잡기 조작
 *  - 폰·웹: 판 위 그림을 누른다 (board.tsx의 View responder)
 *  - 웹 키보드: 1~9 = 구멍 번호(뒤 줄 왼쪽부터), P·Esc = 멈춤. shared/use_game_keys.ts로 붙인다
 */
import { HOLE_COUNT } from './engine';

export function moleKeys(whackAt: (i: number) => void, togglePause: () => void): Record<string, () => void> {
  const keys: Record<string, () => void> = { p: togglePause, Escape: togglePause };
  for (let i = 0; i < HOLE_COUNT; i++) keys[String(i + 1)] = () => whackAt(i);
  return keys;
}
