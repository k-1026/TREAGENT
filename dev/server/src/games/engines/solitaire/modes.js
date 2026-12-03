// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/solitaire/modes.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [modes.ts] 모드 고르기 표와 모드별 규칙 연결 (React 없음)
 *
 * 화면과 훅은 이 파일의 newGame · tapGame · hintGame · isWon · isStuck만 부른다.
 * 모드마다 다른 규칙은 klondike.ts · spider.ts · freecell.ts · pyramid.ts · tripeaks.ts가 맡는다.
 * 문구는 [임시 문구] (팀 확인 전).
 */
import { clearMarks, commit, fitsFoundation, pilesOf, setPile } from './engine.js';
import { dealFreecell, freecellHint, freecellTap, freecellWon } from './freecell.js';
import { dealKlondike, klondikeHint, klondikeTap, klondikeWon } from './klondike.js';
import { dealPyramid, pyramidHint, pyramidStuck, pyramidTap, pyramidWon } from './pyramid.js';
import { dealSpider, spiderHint, spiderTap, spiderWon } from './spider.js';
import { dealTripeaks, T_WASTE, tripeaksHint, tripeaksStuck, tripeaksTap, tripeaksWon } from './tripeaks.js';

                           
             
               
                            
                                                                      
 

export const MODES             = [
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

export function modeName(mode      ) {
  return MODES.find((m) => m.mode === mode)?.name ?? '';
}

export function newGame(mode      , option        , rand      )       {
  if (mode === 'klondike') return dealKlondike(option === 3 ? 3 : 1, rand);
  if (mode === 'spider') return dealSpider(option === 2 ? 2 : 1, rand);
  if (mode === 'freecell') return dealFreecell(rand);
  if (mode === 'pyramid') return dealPyramid(rand);
  return dealTripeaks(rand);
}

// pile: 누른 더미, index: 그 더미 안 카드 번호 (빈 자리를 누르면 -1)
// auto: 한 번 눌러 바로 옮기기 (손가락으로 누를 때 켠다. 끌어서 놓기는 끈다)
export function tapGame(g      , pile        , index        , auto = true)       {
  if (g.mode === 'klondike') return klondikeTap(g, pile, index, auto);
  if (g.mode === 'spider') return spiderTap(g, pile, index, auto);
  if (g.mode === 'freecell') return freecellTap(g, pile, index, auto);
  if (g.mode === 'pyramid') return pyramidTap(g, pile, index, auto);
  return tripeaksTap(g, pile);
}

// 끌어서 놓기: from 카드(와 그 위 카드들)를 to 더미에 놓아 본다. 안 되면 고른 것만 지운 판을 돌려준다
export function dropGame(g      , from     , to        )       {
  const base = clearMarks(g);
  if (to === from.pile) return base; // 제자리에 놓으면 아무것도 안 한다
  if (g.mode === 'tripeaks') return to === T_WASTE ? tripeaksTap(base, from.pile) : base;
  const picked = tapGame(base, from.pile, from.index, false); // 먼저 고른다 (피라미드 K는 여기서 바로 지워진다)
  if (picked.moves > g.moves) return picked;
  if (!picked.selected) return base;
  const target = g.piles[to];
  const dropped = tapGame(picked, to, target ? target.cards.length - 1 : -1, false);
  return dropped.moves > g.moves ? dropped : base;
}

export function hintGame(g      )       {
  if (g.mode === 'klondike') return klondikeHint(g);
  if (g.mode === 'spider') return spiderHint(g);
  if (g.mode === 'freecell') return freecellHint(g);
  if (g.mode === 'pyramid') return pyramidHint(g);
  return tripeaksHint(g);
}

export function isWon(g      )          {
  if (g.mode === 'klondike') return klondikeWon(g);
  if (g.mode === 'spider') return spiderWon(g);
  if (g.mode === 'freecell') return freecellWon(g);
  if (g.mode === 'pyramid') return pyramidWon(g);
  return tripeaksWon(g);
}

// 더 할 수 있는 것이 없는 상태 (규칙상 확실히 알 수 있는 피라미드·트라이픽스만)
export function isStuck(g      )          {
  if (g.mode === 'pyramid') return pyramidStuck(g);
  if (g.mode === 'tripeaks') return tripeaksStuck(g);
  return false;
}

// 자동 채우기 (클론다이크 · 프리셀): 뒷면 카드가 없고 뽑을 더미가 비었으면, 기초 더미로 올릴 수 있는 카드를 끝까지 올린다.
// 스파이더는 K→A 줄로 치우는 규칙이라 여기서 다루지 않는다.
export function canAutoFinish(g      )          {
  if (g.mode !== 'klondike' && g.mode !== 'freecell') return false;
  if (isWon(g) || isStuck(g)) return false;
  const stockLeft = pilesOf(g, 'stock').some((i) => g.piles[i].cards.length > 0);
  const hidden = g.piles.some((p) => p.kind === 'tableau' && p.cards.some((c) => !c.up));
  return !stockLeft && !hidden;
}

// 자동 채우기 한 수: 어느 카드를 어느 더미에서 기초 더미(to)로 올리는지
                           
             
               
                    
             
 

// 기초 더미로 올릴 수 있는 카드 한 장을 옮긴 새 더미 배열과 그 한 수. 없으면 null
function oneFoundationStep(piles        )                                           {
  for (let i = 0; i < piles.length; i++) {
    const p = piles[i];
    if (p.kind !== 'tableau' && p.kind !== 'cell' && p.kind !== 'waste') continue;
    const c = p.cards[p.cards.length - 1];
    if (!c) continue;
    for (let f = 0; f < piles.length; f++) {
      if (piles[f].kind !== 'foundation' || !fitsFoundation(piles[f], c)) continue;
      const next = setPile(setPile(piles, i, p.cards.slice(0, -1)), f, [...piles[f].cards, c]);
      return { piles: next, step: { card: c, from: i, fromIndex: p.cards.length - 1, to: f } };
    }
  }
  return null;
}

// 자동 채우기가 할 수들의 목록 (화면이 카드가 날아가는 모습을 먼저 그릴 때 쓴다). 판은 바꾸지 않는다
export function autoFinishPlan(g      )             {
  if (!canAutoFinish(g)) return [];
  let piles = g.piles;
  const steps             = [];
  for (let guard = 0; guard < 52; guard++) {
    const next = oneFoundationStep(piles);
    if (!next) break;
    piles = next.piles;
    steps.push(next.step);
  }
  return steps;
}

export function autoFinishGame(g      )       {
  if (!canAutoFinish(g)) return g;
  let piles = g.piles;
  let good = 0;
  for (let guard = 0; guard < 52; guard++) {
    const next = oneFoundationStep(piles);
    if (!next) break;
    piles = next.piles;
    good++;
  }
  return good ? commit(g, piles, good) : g;
}
