/*
 * [demo_win.ts] 개발 확인용 판: 거의 다 모은 판 (A~J는 기초 더미, 각 무늬의 Q·K 두 장만 열에 남음)
 *
 *  - 화면에서 ?demo=win 으로 열 때만 쓴다 (__DEV__일 때만, 배포 앱에서는 쓰지 않음).
 *  - 자동 채우기를 누르면 8장이 기초 더미로 날아가고 판이 완성된다 → 날아가기·완성 연출을 바로 볼 수 있다.
 *  - 이 판에서 나온 기록은 서버가 다시 계산할 수 없으므로 순위표에 보내지 않는다 (개발 전용).
 */
import { Card, Game, makeDeck, newGameBase, Pile, SUITS, Suit } from './engine';

export function nearWinGame(): Game {
  const deck = makeDeck();
  const find = (suit: Suit, rank: number): Card => deck.find((c) => c.suit === suit && c.rank === rank)!;
  const piles: Pile[] = [
    { kind: 'stock', cards: [] },
    { kind: 'waste', cards: [] },
    ...SUITS.map((s): Pile => ({ kind: 'foundation', cards: Array.from({ length: 11 }, (_, i) => ({ ...find(s, i + 1), up: true })) })),
  ];
  SUITS.forEach((s) => piles.push({ kind: 'tableau', cards: [{ ...find(s, 13), up: true }, { ...find(s, 12), up: true }] }));
  piles.push({ kind: 'tableau', cards: [] }, { kind: 'tableau', cards: [] }, { kind: 'tableau', cards: [] });
  return newGameBase('klondike', 1, piles);
}
