// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/solitaire/klondike.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [klondike.ts] 클론다이크 규칙 (React 없음)
 *
 *  - 더미: 0 뽑을 더미(stock), 1 뒤집은 더미(waste), 2~5 기초 더미 4개, 6~12 아래 열 7개.
 *  - 아래 열 i에는 i+1장을 깔고 맨 위 한 장만 앞면. 남은 24장은 뽑을 더미.
 *  - 아래 열: 빨강·검정을 번갈아 1씩 내려가게 쌓는다. 빈 열에는 K(또는 K로 시작하는 줄)만.
 *  - 기초 더미: 무늬별로 A부터 K까지.
 *  - 뽑을 더미를 누르면 option장(1 또는 3)을 뒤집는다. 다 뽑으면 뒤집은 더미를 다시 뽑을 더미로 돌린다 (횟수 제한 없음).
 *  - 고른 카드를 다시 누르면 기초 더미 → 아래 열 순서로 놓을 수 있는 곳에 자동으로 옮긴다.
 */
import { commit, faceDown, faceUp, fitsFoundation, isAltRun, isRed, makeDeck, newGameBase, pilesOf, shuffle, stackHint, stackTap, top, flipTops } from './engine.js';

export const K_STOCK = 0;
export const K_WASTE = 1;

export function dealKlondike(draw       , rand      )       {
  const deck = shuffle(makeDeck(), rand);
  const piles         = [
    { kind: 'stock', cards: [] },
    { kind: 'waste', cards: [] },
    ...Array.from({ length: 4 }, ()       => ({ kind: 'foundation', cards: [] })),
  ];
  let k = 0;
  for (let i = 0; i < 7; i++) {
    const cards = deck.slice(k, k + i + 1).map((c, j) => (j === i ? faceUp(c) : c));
    k += i + 1;
    piles.push({ kind: 'tableau', cards });
  }
  piles[K_STOCK] = { kind: 'stock', cards: deck.slice(k) };
  return newGameBase('klondike', draw, piles);
}

const rules             = {
  movable(g, s) {
    const p = g.piles[s.pile];
    const c = p.cards[s.index];
    if (!c || !c.up) return false;
    if (p.kind === 'waste' || p.kind === 'foundation') return s.index === p.cards.length - 1;
    if (p.kind === 'tableau') return isAltRun(p.cards.slice(s.index));
    return false;
  },
  canDrop(g, s, to) {
    const moving = g.piles[s.pile].cards.slice(s.index);
    const target = g.piles[to];
    if (!moving.length) return false;
    if (target.kind === 'foundation') return moving.length === 1 && fitsFoundation(target, moving[0]);
    if (target.kind !== 'tableau') return false;
    const t = top(target);
    if (!t) return moving[0].rank === 13;
    return t.up && isRed(t.suit) !== isRed(moving[0].suit) && t.rank === moving[0].rank + 1;
  },
  after(_g, piles) {
    return { piles: flipTops(piles), good: 0 };
  },
  stockTap(g) {
    const stock = g.piles[K_STOCK].cards;
    const waste = g.piles[K_WASTE].cards;
    const piles = g.piles.slice();
    if (stock.length) {
      const n = Math.min(g.option, stock.length);
      const drawn = stock.slice(-n).reverse().map(faceUp); // 위에서부터 한 장씩 뒤집어 올린다
      piles[K_STOCK] = { kind: 'stock', cards: stock.slice(0, -n) };
      piles[K_WASTE] = { kind: 'waste', cards: [...waste, ...drawn] };
      return commit(g, piles);
    }
    if (!waste.length) return g;
    piles[K_STOCK] = { kind: 'stock', cards: waste.slice().reverse().map(faceDown) };
    piles[K_WASTE] = { kind: 'waste', cards: [] };
    return commit(g, piles);
  },
  autoTargets(g) {
    return [...pilesOf(g, 'foundation'), ...pilesOf(g, 'tableau')];
  },
  useful(g, s, to) {
    const from = g.piles[s.pile];
    const target = g.piles[to];
    if (target.kind === 'foundation') return true;
    if (from.kind === 'waste') return true;
    if (from.kind !== 'tableau') return false;
    if (s.index === 0) return target.cards.length > 0; // 열을 비우는 이동 (빈 열끼리 K를 옮기는 것은 뺀다)
    return !from.cards[s.index - 1].up; // 아래 뒷면 카드가 드러나는 이동
  },
};

export function klondikeTap(g      , pile        , index        , auto = true)       {
  return stackTap(g, pile, index, rules, auto);
}

export function klondikeHint(g      )       {
  return stackHint(g, rules);
}

export function klondikeWon(g      )          {
  return pilesOf(g, 'foundation').every((i) => g.piles[i].cards.length === 13);
}

export function klondikeCanDrop(g      , s     , to        ) {
  return rules.canDrop(g, s, to);
}
