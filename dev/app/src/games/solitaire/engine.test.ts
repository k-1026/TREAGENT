/*
 * [engine.test.ts] 카드 쌓기 규칙 단위 시험 (고정 난수)
 *
 * 앱에는 시험 도구가 없어서, tsc로 JS로 바꾼 뒤 node 내장 시험(node:test)으로 돌린다.
 *   cd dev/app
 *   npx tsc src/games/solitaire/engine.test.ts --ignoreConfig --outDir <임시 폴더> --module commonjs --target es2022 --skipLibCheck --types node
 *   node --test <임시 폴더>/engine.test.js
 */
/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Card, Game, makeDeck, newGameBase, Pile, Rand, shuffle, undo } from './engine';
import { freecellCapacity } from './freecell';
import { K_STOCK, K_WASTE } from './klondike';
import { autoFinishGame, canAutoFinish, dropGame, hintGame, isStuck, isWon, newGame, tapGame } from './modes';
import { P_FOUND, P_REDEALS, P_STOCK, P_WASTE } from './pyramid';
import { S_STOCK, spiderDealBlocked } from './spider';
import { T_STOCK, T_WASTE, tripeaksChildren } from './tripeaks';

// 고정 난수 (mulberry32)
function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const card = (id: number, suit: Card['suit'], rank: number, up = true): Card => ({ id, suit, rank, up });
const countCards = (g: Game) => g.piles.reduce((n, p) => n + p.cards.length, 0);
const snapshot = (g: Game) => JSON.stringify(g);

test('덱과 섞기', () => {
  assert.equal(makeDeck().length, 52);
  assert.equal(new Set(makeDeck(['S', 'H'], 4).map((c) => c.id)).size, 104);
  const a = shuffle(makeDeck(), seeded(7)).map((c) => c.id);
  const b = shuffle(makeDeck(), seeded(7)).map((c) => c.id);
  assert.deepEqual(a, b); // 같은 씨앗이면 같은 판
});

test('클론다이크: 깔기', () => {
  const g = newGame('klondike', 1, seeded(1));
  const cols = g.piles.filter((p) => p.kind === 'tableau');
  assert.deepEqual(cols.map((p) => p.cards.length), [1, 2, 3, 4, 5, 6, 7]);
  assert.ok(cols.every((p) => p.cards[p.cards.length - 1].up && p.cards.slice(0, -1).every((c) => !c.up)));
  assert.equal(g.piles[K_STOCK].cards.length, 24);
  assert.equal(countCards(g), 52);
});

test('클론다이크: 뽑기 · 다시 채우기 · 되돌리기', () => {
  let g = newGame('klondike', 3, seeded(2));
  const before = snapshot(g);
  const g1 = tapGame(g, K_STOCK, -1);
  assert.equal(snapshot(g), before); // 받은 상태는 바꾸지 않는다
  assert.equal(g1.piles[K_WASTE].cards.length, 3);
  assert.equal(g1.piles[K_STOCK].cards.length, 21);
  g = g1;
  for (let i = 0; i < 7; i++) g = tapGame(g, K_STOCK, -1);
  assert.equal(g.piles[K_STOCK].cards.length, 0);
  g = tapGame(g, K_STOCK, -1); // 다시 채우기
  assert.equal(g.piles[K_STOCK].cards.length, 24);
  assert.ok(g.piles[K_STOCK].cards.every((c) => !c.up));
  assert.equal(snapshot(undo(g1)), snapshot({ ...newGame('klondike', 3, seeded(2)) }));
});

// 시험용 클론다이크 판: 열 0에 검정 8, 열 1에 빨강 7, 뒤집은 더미에 하트 A
function klondikeFixture(): Game {
  const piles: Pile[] = [
    { kind: 'stock', cards: [] },
    { kind: 'waste', cards: [card(1, 'H', 1)] },
    ...Array.from({ length: 4 }, (): Pile => ({ kind: 'foundation', cards: [] })),
    { kind: 'tableau', cards: [card(2, 'S', 8)] },
    { kind: 'tableau', cards: [card(3, 'C', 5, false), card(4, 'D', 7)] },
    { kind: 'tableau', cards: [card(5, 'H', 8)] },
    ...Array.from({ length: 4 }, (): Pile => ({ kind: 'tableau', cards: [] })),
  ];
  return newGameBase('klondike', 1, piles);
}

test('클론다이크: 색 번갈아 놓기, 뒷면 뒤집기, 두 번 눌러 기초 더미로', () => {
  let g = klondikeFixture();
  // 고르기만 하고(auto 끔) 놓을 곳을 누른다. 빨강 7 → 빨강 8 은 안 된다
  g = tapGame(tapGame(g, 7, 1, false), 8, 0, false);
  assert.equal(g.piles[8].cards.length, 1);
  // 빨강 7 → 검정 8 은 된다. 드러난 클럽 5는 앞면이 된다
  g = tapGame(tapGame(g, 7, 1, false), 6, 0, false);
  assert.equal(g.piles[6].cards.length, 2);
  assert.equal(g.piles[7].cards[0].up, true);
  assert.equal(g.moves, 1);
  // 하트 A를 고른 뒤 다시 누르면 기초 더미로
  const good = g.good;
  g = tapGame(tapGame(g, K_WASTE, 0, false), K_WASTE, 0, false);
  assert.equal(g.piles[2].cards[0].rank, 1);
  assert.equal(g.good, good + 1);
  // 빈 열에는 K만
  g = tapGame(tapGame(g, 7, 0, false), 9, -1, false);
  assert.equal(g.piles[9].cards.length, 0);
});

test('한 번 눌러 옮기기: 놓을 곳이 있으면 바로 옮기고, 없으면 고르기만 한다', () => {
  let g = klondikeFixture();
  // 하트 A는 한 번만 눌러도 기초 더미로
  g = tapGame(g, K_WASTE, 0);
  assert.equal(g.piles[2].cards[0].rank, 1);
  assert.equal(g.selected, null);
  // 빨강 7은 한 번만 눌러도 검정 8 위로 (빨강 8 위로는 가지 않는다)
  g = tapGame(g, 7, 1);
  assert.equal(g.piles[6].cards.length, 2);
  assert.equal(g.piles[8].cards.length, 1);
  assert.equal(g.moves, 2);
  // 갈 곳이 없는 클럽 5는 고르기만 한다
  const before = g.moves;
  g = tapGame(g, 7, 0);
  assert.equal(g.moves, before);
  assert.deepEqual(g.selected, { pile: 7, index: 0 });
  // 끌어서 놓기는 사람이 정한 곳으로만 간다 (빨강 8 위 검정 7 같은 다른 자리로 새지 않는다)
  const dragged = dropGame(klondikeFixture(), { pile: 7, index: 1 }, 8);
  assert.equal(dragged.piles[8].cards.length, 1);
  assert.equal(dragged.piles[6].cards.length, 1);
});

test('스파이더: 깔기 · 빈 열이면 나눠 받기 막힘 · 다 이으면 치우기', () => {
  const g = newGame('spider', 2, seeded(3));
  assert.equal(countCards(g), 104);
  assert.equal(g.piles[S_STOCK].cards.length, 50);
  const dealt = tapGame(g, S_STOCK, -1);
  assert.equal(dealt.piles[S_STOCK].cards.length, 40);

  const run = Array.from({ length: 12 }, (_, i) => card(100 + i, 'S', 13 - i)); // K ~ 2
  const piles: Pile[] = [
    { kind: 'stock', cards: [card(1, 'H', 5, false)] },
    ...Array.from({ length: 8 }, (): Pile => ({ kind: 'foundation', cards: [] })),
    { kind: 'tableau', cards: [card(2, 'H', 9, false), ...run] },
    { kind: 'tableau', cards: [card(3, 'S', 1)] },
    ...Array.from({ length: 8 }, (): Pile => ({ kind: 'tableau', cards: [] })),
  ];
  let s = newGameBase('spider', 1, piles);
  assert.equal(spiderDealBlocked(s), true);
  assert.equal(tapGame(s, S_STOCK, -1), s);
  s = tapGame(tapGame(s, 10, 0), 9, 12); // 스페이드 A를 2 위로 → K~A 완성
  assert.equal(s.piles[1].cards.length, 13);
  assert.equal(s.piles[9].cards.length, 1);
  assert.equal(s.piles[9].cards[0].up, true);
  assert.equal(s.good, 1);
});

test('프리셀: 깔기 · 옮길 수 있는 장수', () => {
  const g = newGame('freecell', 0, seeded(4));
  const cols = g.piles.filter((p) => p.kind === 'tableau').map((p) => p.cards.length);
  assert.deepEqual(cols, [7, 7, 7, 7, 6, 6, 6, 6]);
  assert.equal(freecellCapacity(g, false), 5); // 빈칸 4 + 1
  const g2 = tapGame(tapGame(g, 8, 6), 0, -1); // 맨 위 카드를 빈칸으로
  assert.equal(g2.piles[0].cards.length, 1);
  assert.equal(freecellCapacity(g2, false), 4);
});

test('피라미드: K 혼자 지우기 · 합 13 · 다시 채우기 2번까지', () => {
  const peaks: Pile[] = Array.from({ length: 28 }, (_, i): Pile => ({ kind: 'peak', cards: i >= 21 ? [card(i, 'S', 2, true)] : [] }));
  peaks[21] = { kind: 'peak', cards: [card(21, 'S', 13)] };
  peaks[22] = { kind: 'peak', cards: [card(22, 'H', 6)] };
  const piles: Pile[] = [...peaks, { kind: 'stock', cards: [card(50, 'D', 7, false)] }, { kind: 'waste', cards: [] }, { kind: 'foundation', cards: [] }];
  let g = newGameBase('pyramid', 0, piles);
  g = tapGame(g, 21, 0); // K
  assert.equal(g.piles[21].cards.length, 0);
  g = tapGame(g, P_STOCK, -1); // 다이아 7을 뒤집는다
  g = tapGame(g, 22, 0); // 짝(7)이 하나뿐이라 한 번만 눌러도 6 + 7 = 13으로 지운다
  assert.equal(g.piles[22].cards.length, 0);
  assert.equal(g.piles[P_FOUND].cards.length, 3);
  for (let i = 0; i < 10; i++) g = tapGame(g, P_STOCK, -1);
  assert.ok(g.redeals <= P_REDEALS);
});

test('트라이픽스: 덮는 관계 · 1 차이로 보내기', () => {
  for (let i = 0; i < 18; i++) {
    const ch = tripeaksChildren(i);
    assert.equal(ch.length, 2);
    assert.ok(ch.every((k) => k > i && k < 28));
  }
  const g = newGame('tripeaks', 0, seeded(5));
  assert.ok(g.piles.slice(18, 28).every((p) => p.cards[0].up));
  assert.ok(g.piles.slice(0, 18).every((p) => !p.cards[0].up));
  assert.equal(g.piles[T_WASTE].cards.length, 1);
  assert.equal(g.piles[T_STOCK].cards.length, 23);
  const h = hintGame(g);
  assert.ok(h.hint);
  const after = tapGame(g, h.hint!.from.pile, 0);
  assert.notEqual(after, g);
});

// 힌트대로만 계속 두어도 카드 수가 그대로이고 오류가 없는지
test('모든 모드: 힌트를 따라 200번 두기', () => {
  const cases: [Game['mode'], number, number][] = [
    ['klondike', 1, 52],
    ['klondike', 3, 52],
    ['spider', 1, 104],
    ['spider', 2, 104],
    ['freecell', 0, 52],
    ['pyramid', 0, 52],
    ['tripeaks', 0, 52],
  ];
  for (const [mode, option, total] of cases) {
    for (let seed = 1; seed <= 5; seed++) {
      let g = newGame(mode, option, seeded(seed));
      for (let step = 0; step < 200 && !isWon(g) && !isStuck(g); step++) {
        const h = hintGame(g);
        if (!h.hint) break;
        g = tapGame(h, h.hint.from.pile, h.hint.from.index);
        if (h.hint.to !== null) g = tapGame(g, h.hint.to, g.piles[h.hint.to].cards.length - 1);
        assert.equal(countCards(g), total, `${mode} ${seed} ${step}`);
      }
      assert.equal(countCards(undo(g)), total);
    }
  }
});

test('끌어서 놓기: 되는 곳이면 옮기고, 안 되는 곳이면 그대로', () => {
  const g = klondikeFixture();
  const bad = dropGame(g, { pile: 7, index: 1 }, 8); // 빨강 7 → 빨강 8
  assert.equal(bad.moves, 0);
  assert.equal(bad.selected, null);
  const ok = dropGame(g, { pile: 7, index: 1 }, 6); // 빨강 7 → 검정 8
  assert.equal(ok.piles[6].cards.length, 2);
  assert.equal(ok.moves, 1);
  const same = dropGame(g, { pile: 1, index: 0 }, 1); // 제자리
  assert.equal(same.moves, 0);
  const found = dropGame(g, { pile: 1, index: 0 }, 2); // 하트 A → 기초 더미
  assert.equal(found.piles[2].cards.length, 1);
});

// 자동 채우기: 뒷면이 없고 뽑을 더미가 비었을 때 기초 더미로 끝까지 올린다
test('자동 채우기: 3♠·2♠·A♠가 열 맨 위부터 기초로 올라간다', () => {
  const c = (suit: 'S' | 'H', rank: number, id: number): Card => ({ id, suit, rank, up: true });
  const g = newGameBase('klondike', 1, [
    { kind: 'stock', cards: [] },
    { kind: 'foundation', cards: [] },
    { kind: 'tableau', cards: [c('S', 3, 1), c('S', 2, 2), c('S', 1, 3)] },
    { kind: 'tableau', cards: [c('H', 13, 4)] },
  ]);
  assert.equal(canAutoFinish(g), true);
  const out = autoFinishGame(g);
  assert.equal(out.piles[1].cards.length, 3);
  assert.equal(out.piles[2].cards.length, 0);
  assert.equal(out.good, 3);
  assert.equal(autoFinishGame(out), out); // 더 올릴 것이 없으면 그대로
});
test('자동 채우기: 뒷면 카드가 남아 있으면 못 쓴다', () => {
  const g = newGameBase('klondike', 1, [
    { kind: 'stock', cards: [] },
    { kind: 'foundation', cards: [] },
    { kind: 'tableau', cards: [{ id: 1, suit: 'S', rank: 1, up: false }, { id: 2, suit: 'S', rank: 2, up: true }] },
  ]);
  assert.equal(canAutoFinish(g), false);
});
