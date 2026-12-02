// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/solitaire/pyramid.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [pyramid.ts] 피라미드 규칙 (React 없음)
 *
 *  - 더미: 0~27 피라미드 자리(7줄, 한 줄에 1~7장), 28 뽑을 더미, 29 뒤집은 더미, 30 지운 카드.
 *    r번째 줄 c번째 자리 번호 = r(r+1)/2 + c. 바로 아래 줄의 c, c+1 자리 카드가 모두 없어야 집을 수 있다.
 *  - 집을 수 있는 카드: 아래가 비어 있는 피라미드 카드, 뒤집은 더미 맨 위.
 *  - 두 장의 합이 13이면 지운다 (A=1, J=11, Q=12, K=13). K는 혼자 지운다.
 *  - 뽑을 더미를 누르면 한 장 뒤집는다. 다 뽑으면 2번까지 다시 채울 수 있다 (모두 3바퀴).
 *  - 피라미드 28장을 다 지우면 끝.
 */
import { commit, faceDown, faceUp, makeDeck, newGameBase, shuffle, top, clearMarks } from './engine.js';

export const P_ROWS = 7;
export const P_PEAKS = 28;
export const P_STOCK = 28;
export const P_WASTE = 29;
export const P_FOUND = 30;
export const P_REDEALS = 2;

export function pyramidPos(i        ) {
  let r = 0;
  while (((r + 1) * (r + 2)) / 2 <= i) r++;
  return { r, c: i - (r * (r + 1)) / 2 };
}

function children(i        )           {
  const { r, c } = pyramidPos(i);
  if (r === P_ROWS - 1) return [];
  const base = ((r + 1) * (r + 2)) / 2;
  return [base + c, base + c + 1];
}

export function dealPyramid(rand      )       {
  const deck = shuffle(makeDeck(), rand);
  const piles         = deck.slice(0, P_PEAKS).map((c)       => ({ kind: 'peak', cards: [faceUp(c)] }));
  piles.push({ kind: 'stock', cards: deck.slice(P_PEAKS) });
  piles.push({ kind: 'waste', cards: [] });
  piles.push({ kind: 'foundation', cards: [] });
  return newGameBase('pyramid', 0, piles);
}

export function pyramidExposed(g      , i        )          {
  return g.piles[i].cards.length > 0 && children(i).every((k) => g.piles[k].cards.length === 0);
}

// 지금 집을 수 있는 카드 목록
function available(g      )        {
  const out        = [];
  for (let i = 0; i < P_PEAKS; i++) if (pyramidExposed(g, i)) out.push({ pile: i, index: 0 });
  const w = g.piles[P_WASTE].cards.length;
  if (w) out.push({ pile: P_WASTE, index: w - 1 });
  return out;
}

function isAvailable(g      , pile        , index        ) {
  return available(g).some((s) => s.pile === pile && s.index === index);
}

function cardAt(g      , s     ) {
  return g.piles[s.pile].cards[s.index];
}

// 고른 카드들을 지운 카드 더미로 옮긴다
function remove(g      , sels       )       {
  const piles = g.piles.slice();
  const gone = sels.map((s) => cardAt(g, s));
  for (const s of sels) piles[s.pile] = { kind: piles[s.pile].kind, cards: piles[s.pile].cards.slice(0, s.index) };
  piles[P_FOUND] = { kind: 'foundation', cards: [...piles[P_FOUND].cards, ...gone] };
  return commit(g, piles, 1);
}

function stockTap(g      )       {
  const stock = g.piles[P_STOCK].cards;
  const waste = g.piles[P_WASTE].cards;
  const piles = g.piles.slice();
  if (stock.length) {
    piles[P_STOCK] = { kind: 'stock', cards: stock.slice(0, -1) };
    piles[P_WASTE] = { kind: 'waste', cards: [...waste, faceUp(stock[stock.length - 1])] };
    return commit(g, piles);
  }
  if (!waste.length || g.redeals >= P_REDEALS) return clearMarks(g);
  piles[P_STOCK] = { kind: 'stock', cards: waste.slice().reverse().map(faceDown) };
  piles[P_WASTE] = { kind: 'waste', cards: [] };
  return { ...commit(g, piles), redeals: g.redeals + 1 };
}

// auto가 true(손가락으로 누름)면, 고른 카드와 합이 13인 짝이 딱 하나일 때 한 번만 눌러도 바로 지운다.
// 짝이 여럿이면 어느 것과 지울지 모르니 고르기만 한다.
export function pyramidTap(g      , pile        , index        , auto = true)       {
  if (pile === P_STOCK) return stockTap(g);
  if (!isAvailable(g, pile, index)) return clearMarks(g);
  const s = { pile, index };
  const c = cardAt(g, s);
  if (c.rank === 13) return remove(g, [s]);
  const sel = g.selected;
  if (sel && sel.pile === pile && sel.index === index) return clearMarks(g);
  if (sel && isAvailable(g, sel.pile, sel.index) && cardAt(g, sel).rank + c.rank === 13) return remove(g, [sel, s]);
  if (auto) {
    const partners = available(g).filter((a) => !(a.pile === pile && a.index === index) && cardAt(g, a).rank + c.rank === 13);
    if (partners.length === 1) return remove(g, [partners[0], s]);
  }
  return { ...g, selected: s, hint: null, hintMiss: false };
}

function findMove(g      )                                          {
  const av = available(g);
  for (const a of av) if (cardAt(g, a).rank === 13) return { from: a, to: null };
  for (let i = 0; i < av.length; i++) {
    for (let j = i + 1; j < av.length; j++) {
      if (cardAt(g, av[i]).rank + cardAt(g, av[j]).rank === 13) return { from: av[i], to: av[j].pile };
    }
  }
  return null;
}

function canDraw(g      ) {
  return g.piles[P_STOCK].cards.length > 0 || (g.piles[P_WASTE].cards.length > 0 && g.redeals < P_REDEALS);
}

export function pyramidHint(g      )       {
  const hinted = { ...g, hints: g.hints + 1, selected: null };
  const m = findMove(g);
  if (m) return { ...hinted, hint: m, hintMiss: false };
  if (canDraw(g)) return { ...hinted, hint: { from: { pile: P_STOCK, index: -1 }, to: null }, hintMiss: false };
  return { ...hinted, hint: null, hintMiss: true };
}

export function pyramidWon(g      )          {
  return g.piles.slice(0, P_PEAKS).every((p) => p.cards.length === 0);
}

export function pyramidStuck(g      )          {
  return !pyramidWon(g) && !canDraw(g) && !findMove(g);
}

export function pyramidWasteTop(g      ) {
  return top(g.piles[P_WASTE]);
}
