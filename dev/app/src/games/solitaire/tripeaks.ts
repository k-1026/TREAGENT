/*
 * [tripeaks.ts] 트라이픽스 규칙 (React 없음)
 *
 *  - 더미: 0~27 봉우리 자리, 28 뽑을 더미, 29 바닥(뒤집은 더미).
 *    줄마다 3 · 6 · 9 · 10장 (0~2, 3~8, 9~17, 18~27번). 맨 아랫줄 10장만 처음에 앞면.
 *    덮고 있는 카드 두 장이 모두 없어지면 앞면이 된다.
 *  - 앞면 카드가 바닥 맨 위 카드보다 1 크거나 1 작으면 눌러서 바닥으로 보낸다. K와 A도 이어진다.
 *  - 뽑을 더미를 누르면 한 장을 바닥으로 뒤집는다. 다시 채우기는 없다.
 *  - 봉우리 28장을 다 보내면 끝. 뽑을 더미가 비었고 보낼 카드가 없으면 더 할 수 없다.
 */
import { clearMarks, commit, faceUp, Game, makeDeck, newGameBase, Pile, Rand, setPile, shuffle, top } from './engine';

export const T_PEAKS = 28;
export const T_STOCK = 28;
export const T_WASTE = 29;
export const T_ROWS = [3, 6, 9, 10];
const ROW_START = [0, 3, 9, 18];

export function tripeaksPos(i: number) {
  let r = 0;
  while (r < 3 && i >= ROW_START[r + 1]) r++;
  return { r, k: i - ROW_START[r] };
}

// i번 카드를 덮고 있는 아랫줄 카드 두 장
export function tripeaksChildren(i: number): number[] {
  const { r, k } = tripeaksPos(i);
  if (r === 0) return [3 + 2 * k, 4 + 2 * k];
  if (r === 1) {
    const b = 9 + k + Math.floor(k / 2);
    return [b, b + 1];
  }
  if (r === 2) return [18 + k, 19 + k];
  return [];
}

function exposed(piles: Pile[], i: number) {
  return piles[i].cards.length > 0 && tripeaksChildren(i).every((k) => piles[k].cards.length === 0);
}

// 덮개가 없어진 카드를 앞면으로
function reveal(piles: Pile[]): Pile[] {
  let out = piles;
  for (let i = 0; i < T_PEAKS; i++) {
    const c = out[i].cards[0];
    if (c && !c.up && exposed(out, i)) out = setPile(out, i, [faceUp(c)]);
  }
  return out;
}

export function dealTripeaks(rand: Rand): Game {
  const deck = shuffle(makeDeck(), rand);
  let piles: Pile[] = deck.slice(0, T_PEAKS).map((c): Pile => ({ kind: 'peak', cards: [c] }));
  const rest = deck.slice(T_PEAKS);
  piles.push({ kind: 'stock', cards: rest.slice(0, -1) });
  piles.push({ kind: 'waste', cards: [faceUp(rest[rest.length - 1])] });
  piles = reveal(piles);
  return newGameBase('tripeaks', 0, piles);
}

export function tripeaksFits(a: number, b: number) {
  const d = Math.abs(a - b);
  return d === 1 || d === 12; // K(13)와 A(1)도 이어진다
}

function playable(g: Game, i: number) {
  const w = top(g.piles[T_WASTE]);
  return exposed(g.piles, i) && !!w && tripeaksFits(g.piles[i].cards[0].rank, w.rank);
}

export function tripeaksTap(g: Game, pile: number): Game {
  if (pile === T_STOCK) {
    const stock = g.piles[T_STOCK].cards;
    if (!stock.length) return clearMarks(g);
    let piles = setPile(g.piles, T_STOCK, stock.slice(0, -1));
    piles = setPile(piles, T_WASTE, [...g.piles[T_WASTE].cards, faceUp(stock[stock.length - 1])]);
    return commit(g, piles);
  }
  if (pile >= T_PEAKS || !playable(g, pile)) return clearMarks(g);
  let piles = setPile(g.piles, pile, []);
  piles = setPile(piles, T_WASTE, [...g.piles[T_WASTE].cards, g.piles[pile].cards[0]]);
  return commit(g, reveal(piles), 1);
}

function firstPlayable(g: Game) {
  for (let i = 0; i < T_PEAKS; i++) if (playable(g, i)) return i;
  return -1;
}

export function tripeaksHint(g: Game): Game {
  const hinted = { ...g, hints: g.hints + 1, selected: null };
  const i = firstPlayable(g);
  if (i >= 0) return { ...hinted, hint: { from: { pile: i, index: 0 }, to: null }, hintMiss: false };
  if (g.piles[T_STOCK].cards.length) return { ...hinted, hint: { from: { pile: T_STOCK, index: -1 }, to: null }, hintMiss: false };
  return { ...hinted, hint: null, hintMiss: true };
}

export function tripeaksWon(g: Game): boolean {
  return g.piles.slice(0, T_PEAKS).every((p) => p.cards.length === 0);
}

export function tripeaksStuck(g: Game): boolean {
  return !tripeaksWon(g) && g.piles[T_STOCK].cards.length === 0 && firstPlayable(g) < 0;
}
