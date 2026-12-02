// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/solitaire/spider.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [spider.ts] 스파이더 규칙 (React 없음)
 *
 *  - 카드 104장(2벌). option = 무늬 수: 1이면 스페이드만 8벌, 2이면 스페이드·하트 4벌씩.
 *  - 더미: 0 뽑을 더미, 1~8 다 맞춘 줄을 치우는 자리, 9~18 아래 열 10개.
 *  - 아래 열 앞 4개에는 6장, 나머지 6개에는 5장. 맨 위 한 장만 앞면. 남은 50장은 뽑을 더미.
 *  - 카드는 무늬와 상관없이 1 큰 카드 위에 놓을 수 있다. 여러 장을 함께 옮길 때는 같은 무늬로 1씩 내려가는 줄만.
 *  - 같은 무늬로 K부터 A까지 다 이어지면 그 줄을 치운다. 8줄을 다 치우면 끝.
 *  - 뽑을 더미를 누르면 열마다 한 장씩 10장을 나눠 준다. 빈 열이 있으면 나눠 줄 수 없다.
 */
import { commit, faceUp, flipTops, isSuitRun, makeDeck, newGameBase, pilesOf, setPile, shuffle, stackHint, stackTap, top } from './engine.js';

export const S_STOCK = 0;

export function dealSpider(suits       , rand      )       {
  const list         = suits === 1 ? ['S'] : ['S', 'H'];
  const deck = shuffle(makeDeck(list, 8 / list.length), rand);
  const piles         = [{ kind: 'stock', cards: [] }, ...Array.from({ length: 8 }, ()       => ({ kind: 'foundation', cards: [] }))];
  let k = 0;
  for (let i = 0; i < 10; i++) {
    const n = i < 4 ? 6 : 5;
    piles.push({ kind: 'tableau', cards: deck.slice(k, k + n).map((c, j) => (j === n - 1 ? faceUp(c) : c)) });
    k += n;
  }
  piles[S_STOCK] = { kind: 'stock', cards: deck.slice(k) };
  return newGameBase('spider', suits, piles);
}

// 열 끝에 K~A가 같은 무늬로 다 모였으면 치운다
function clearRuns(piles        )                                  {
  let out = piles;
  let good = 0;
  let again = true;
  while (again) {
    again = false;
    for (let i = 0; i < out.length; i++) {
      const p = out[i];
      if (p.kind !== 'tableau' || p.cards.length < 13) continue;
      const run = p.cards.slice(-13);
      if (run[0].rank !== 13 || !isSuitRun(run)) continue;
      const slot = out.findIndex((q) => q.kind === 'foundation' && q.cards.length === 0);
      if (slot < 0) continue;
      out = setPile(out, i, p.cards.slice(0, -13));
      out = setPile(out, slot, run);
      out = flipTops(out);
      good += 1;
      again = true;
    }
  }
  return { piles: out, good };
}

const rules             = {
  movable(g, s) {
    const p = g.piles[s.pile];
    return p.kind === 'tableau' && !!p.cards[s.index]?.up && isSuitRun(p.cards.slice(s.index));
  },
  canDrop(g, s, to) {
    const moving = g.piles[s.pile].cards.slice(s.index);
    const target = g.piles[to];
    if (!moving.length || target.kind !== 'tableau') return false;
    const t = top(target);
    return !t || (t.up && t.rank === moving[0].rank + 1);
  },
  after(_g, piles) {
    return clearRuns(flipTops(piles));
  },
  stockTap(g) {
    const stock = g.piles[S_STOCK].cards;
    const cols = pilesOf(g, 'tableau');
    if (!stock.length || cols.some((i) => g.piles[i].cards.length === 0)) return g;
    let piles = setPile(g.piles, S_STOCK, stock.slice(0, -cols.length));
    cols.forEach((col, k) => {
      const card = faceUp(stock[stock.length - 1 - k]);
      piles = setPile(piles, col, [...piles[col].cards, card]);
    });
    const done = clearRuns(piles);
    return commit(g, done.piles, done.good);
  },
  autoTargets(g, s) {
    const first = g.piles[s.pile].cards[s.index];
    const cols = pilesOf(g, 'tableau');
    const score = (i        ) => {
      const t = top(g.piles[i]);
      if (!t) return 0; // 빈 열은 마지막
      return t.suit === first.suit ? 2 : 1;
    };
    return cols.slice().sort((a, b) => score(b) - score(a));
  },
  useful(g, s, to) {
    const from = g.piles[s.pile].cards;
    const target = top(g.piles[to]);
    if (s.index === 0) return !!target; // 열을 비우는 이동
    const below = from[s.index - 1];
    if (!below.up) return true; // 뒷면 카드가 드러난다
    if (!target) return false;
    // 무늬가 다른 줄에서 떼어 같은 무늬 위로 옮기는 이동
    return below.suit !== from[s.index].suit && target.suit === from[s.index].suit;
  },
};

export function spiderTap(g      , pile        , index        , auto = true)       {
  return stackTap(g, pile, index, rules, auto);
}

export function spiderHint(g      )       {
  return stackHint(g, rules);
}

export function spiderWon(g      )          {
  return pilesOf(g, 'foundation').every((i) => g.piles[i].cards.length === 13);
}

// 빈 열이 있어서 나눠 줄 수 없는 상태인지 (화면 안내용)
export function spiderDealBlocked(g      )          {
  return g.piles[S_STOCK].cards.length > 0 && pilesOf(g, 'tableau').some((i) => g.piles[i].cards.length === 0);
}
