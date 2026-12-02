// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/solitaire/freecell.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [freecell.ts] 프리셀 규칙 (React 없음)
 *
 *  - 더미: 0~3 빈칸(cell, 한 장씩 잠깐 두는 곳), 4~7 기초 더미, 8~15 아래 열 8개.
 *  - 52장을 모두 앞면으로 아래 열에 7·7·7·7·6·6·6·6장 깐다. 뽑을 더미는 없다.
 *  - 아래 열: 빨강·검정을 번갈아 1씩 내려가게. 빈 열에는 아무 카드나.
 *  - 여러 장을 한 번에 옮기는 것은 빈칸·빈 열로 한 장씩 옮기는 것과 같은 만큼만 된다:
 *    (빈칸 수 + 1) × 2^(빈 열 수). 빈 열로 옮길 때는 그 열은 빼고 센다.
 */
import { faceUp, fitsFoundation, isAltRun, isRed, makeDeck, newGameBase, pilesOf, shuffle, stackHint, stackTap, top } from './engine.js';

export function dealFreecell(rand      )       {
  const deck = shuffle(makeDeck(), rand).map(faceUp);
  const piles         = [
    ...Array.from({ length: 4 }, ()       => ({ kind: 'cell', cards: [] })),
    ...Array.from({ length: 4 }, ()       => ({ kind: 'foundation', cards: [] })),
  ];
  const cols           = Array.from({ length: 8 }, () => []);
  deck.forEach((c, i) => cols[i % 8].push(c));
  cols.forEach((cards) => piles.push({ kind: 'tableau', cards }));
  return newGameBase('freecell', 0, piles);
}

// 한 번에 옮길 수 있는 장수
export function freecellCapacity(g      , toEmptyColumn         )         {
  const free = pilesOf(g, 'cell').filter((i) => g.piles[i].cards.length === 0).length;
  const empty = pilesOf(g, 'tableau').filter((i) => g.piles[i].cards.length === 0).length - (toEmptyColumn ? 1 : 0);
  return (free + 1) * 2 ** Math.max(0, empty);
}

function isParent(below      , c      ) {
  return isRed(below.suit) !== isRed(c.suit) && below.rank === c.rank + 1;
}

const rules             = {
  movable(g, s) {
    const p = g.piles[s.pile];
    if (!p.cards[s.index]) return false;
    if (p.kind === 'cell' || p.kind === 'foundation') return s.index === p.cards.length - 1;
    if (p.kind !== 'tableau') return false;
    const run = p.cards.slice(s.index);
    return isAltRun(run) && run.length <= freecellCapacity(g, false);
  },
  canDrop(g, s, to) {
    const moving = g.piles[s.pile].cards.slice(s.index);
    const target = g.piles[to];
    if (!moving.length) return false;
    if (target.kind === 'cell') return moving.length === 1 && target.cards.length === 0;
    if (target.kind === 'foundation') return moving.length === 1 && fitsFoundation(target, moving[0]);
    if (target.kind !== 'tableau') return false;
    const t = top(target);
    if (!t) return moving.length <= freecellCapacity(g, true);
    return isParent(t, moving[0]) && moving.length <= freecellCapacity(g, false);
  },
  after(_g, piles) {
    return { piles, good: 0 };
  },
  stockTap(g) {
    return g;
  },
  autoTargets(g) {
    const cols = pilesOf(g, 'tableau');
    const filled = cols.filter((i) => g.piles[i].cards.length > 0);
    const empty = cols.filter((i) => g.piles[i].cards.length === 0);
    return [...pilesOf(g, 'foundation'), ...filled, ...empty, ...pilesOf(g, 'cell')];
  },
  useful(g, s, to) {
    const from = g.piles[s.pile];
    const target = g.piles[to];
    if (target.kind === 'foundation') return true;
    if (target.kind === 'cell' || from.kind === 'foundation') return false;
    if (from.kind === 'cell') return true;
    if (s.index === 0) return target.cards.length > 0; // 열을 비우는 이동
    return !isParent(from.cards[s.index - 1], from.cards[s.index]); // 이어진 줄을 그냥 옮기는 것은 뺀다
  },
};

export function freecellTap(g      , pile        , index        , auto = true)       {
  return stackTap(g, pile, index, rules, auto);
}

export function freecellHint(g      )       {
  return stackHint(g, rules);
}

export function freecellWon(g      )          {
  return pilesOf(g, 'foundation').every((i) => g.piles[i].cards.length === 13);
}
