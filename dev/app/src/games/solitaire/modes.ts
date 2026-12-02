/*
 * [modes.ts] 모드 고르기 표와 모드별 규칙 연결 (React 없음)
 *
 * 화면과 훅은 이 파일의 newGame · tapGame · hintGame · isWon · isStuck만 부른다.
 * 모드마다 다른 규칙은 klondike.ts · spider.ts · freecell.ts · pyramid.ts · tripeaks.ts가 맡는다.
 * 문구는 [임시 문구] (팀 확인 전).
 */
import { clearMarks, Game, Mode, Rand, Sel } from './engine';
import { dealFreecell, freecellHint, freecellTap, freecellWon } from './freecell';
import { dealKlondike, klondikeHint, klondikeTap, klondikeWon } from './klondike';
import { dealPyramid, pyramidHint, pyramidStuck, pyramidTap, pyramidWon } from './pyramid';
import { dealSpider, spiderHint, spiderTap, spiderWon } from './spider';
import { dealTripeaks, T_WASTE, tripeaksHint, tripeaksStuck, tripeaksTap, tripeaksWon } from './tripeaks';

export interface ModeInfo {
  mode: Mode;
  name: string;
  rule: string; // 한 줄 규칙 설명
  options: { value: number; label: string }[]; // 고를 것이 없으면 value 0 하나
}

export const MODES: ModeInfo[] = [
  {
    mode: 'klondike',
    name: '클론다이크',
    rule: '빨강·검정을 번갈아 내려 쌓고, 무늬별로 A부터 K까지 모아요.',
    options: [
      { value: 1, label: '1장씩 뽑기' },
      { value: 3, label: '3장씩 뽑기' },
    ],
  },
  {
    mode: 'spider',
    name: '스파이더',
    rule: '같은 무늬로 K부터 A까지 이으면 그 줄이 치워져요. 빈 열이 있으면 카드를 나눠 받을 수 없어요.',
    options: [
      { value: 1, label: '1무늬' },
      { value: 2, label: '2무늬' },
    ],
  },
  { mode: 'freecell', name: '프리셀', rule: '빈칸 4개에 카드를 잠깐 두면서 무늬별로 모아요.', options: [{ value: 0, label: '시작' }] },
  { mode: 'pyramid', name: '피라미드', rule: '두 장의 합이 13이면 지워요. K는 혼자 지워요.', options: [{ value: 0, label: '시작' }] },
  { mode: 'tripeaks', name: '트라이픽스', rule: '바닥 카드보다 1 크거나 작은 카드를 눌러 보내요.', options: [{ value: 0, label: '시작' }] },
];

export function modeName(mode: Mode) {
  return MODES.find((m) => m.mode === mode)?.name ?? '';
}

export function newGame(mode: Mode, option: number, rand: Rand): Game {
  if (mode === 'klondike') return dealKlondike(option === 3 ? 3 : 1, rand);
  if (mode === 'spider') return dealSpider(option === 2 ? 2 : 1, rand);
  if (mode === 'freecell') return dealFreecell(rand);
  if (mode === 'pyramid') return dealPyramid(rand);
  return dealTripeaks(rand);
}

// pile: 누른 더미, index: 그 더미 안 카드 번호 (빈 자리를 누르면 -1)
export function tapGame(g: Game, pile: number, index: number): Game {
  if (g.mode === 'klondike') return klondikeTap(g, pile, index);
  if (g.mode === 'spider') return spiderTap(g, pile, index);
  if (g.mode === 'freecell') return freecellTap(g, pile, index);
  if (g.mode === 'pyramid') return pyramidTap(g, pile, index);
  return tripeaksTap(g, pile);
}

// 끌어서 놓기: from 카드(와 그 위 카드들)를 to 더미에 놓아 본다. 안 되면 고른 것만 지운 판을 돌려준다
export function dropGame(g: Game, from: Sel, to: number): Game {
  const base = clearMarks(g);
  if (to === from.pile) return base; // 제자리에 놓으면 아무것도 안 한다
  if (g.mode === 'tripeaks') return to === T_WASTE ? tripeaksTap(base, from.pile) : base;
  const picked = tapGame(base, from.pile, from.index); // 먼저 고른다 (피라미드 K는 여기서 바로 지워진다)
  if (picked.moves > g.moves) return picked;
  if (!picked.selected) return base;
  const target = g.piles[to];
  const dropped = tapGame(picked, to, target ? target.cards.length - 1 : -1);
  return dropped.moves > g.moves ? dropped : base;
}

export function hintGame(g: Game): Game {
  if (g.mode === 'klondike') return klondikeHint(g);
  if (g.mode === 'spider') return spiderHint(g);
  if (g.mode === 'freecell') return freecellHint(g);
  if (g.mode === 'pyramid') return pyramidHint(g);
  return tripeaksHint(g);
}

export function isWon(g: Game): boolean {
  if (g.mode === 'klondike') return klondikeWon(g);
  if (g.mode === 'spider') return spiderWon(g);
  if (g.mode === 'freecell') return freecellWon(g);
  if (g.mode === 'pyramid') return pyramidWon(g);
  return tripeaksWon(g);
}

// 더 할 수 있는 것이 없는 상태 (규칙상 확실히 알 수 있는 피라미드·트라이픽스만)
export function isStuck(g: Game): boolean {
  if (g.mode === 'pyramid') return pyramidStuck(g);
  if (g.mode === 'tripeaks') return tripeaksStuck(g);
  return false;
}
