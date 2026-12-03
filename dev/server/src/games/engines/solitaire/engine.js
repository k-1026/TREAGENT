// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/solitaire/engine.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [engine.ts] 하랑이 카드 쌓기(솔리테어) 공통 규칙 (React 없음)
 *
 * 모드 5개가 같이 쓰는 것만 둔다. 모드별 규칙은 같은 폴더의 klondike.ts · spider.ts · freecell.ts · pyramid.ts · tripeaks.ts.
 * (games/CLAUDE.md는 engine.ts 하나를 기본으로 하지만, 규칙이 5벌이라 한 파일이 너무 길어져 모드별로 나눴다.)
 *
 * 들어 있는 것
 *  - 카드·덱 만들기, 섞기(난수 Rand는 밖에서 받는다. 시험할 때 고정값을 넣으면 매번 같은 판).
 *  - 판 모양: 더미(Pile) 배열 하나. 더미 종류는 stock(뽑을 더미) · waste(뒤집은 더미) · foundation(기초 더미)
 *    · tableau(아래 열) · cell(프리셀 빈칸) · peak(피라미드·트라이픽스 자리, 카드 0~1장).
 *  - "쌓기" 모드(클론다이크·스파이더·프리셀) 공통 동작: 카드 고르기 → 놓을 더미 누르기, 같은 카드를 다시 누르면 자동으로 옮기기, 힌트.
 *  - 되돌리기: 움직이기 전 더미 상태를 history에 쌓아 두고 꺼낸다.
 *
 * 함수는 모두 "지금 상태를 받아 새 상태를 돌려준다". 받은 상태와 카드 객체는 바꾸지 않는다.
 * 이동 수·힌트 수는 화면에 보여 주기만 한다. 서버에 저장하거나 스탬프·포인트로 바꾸지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 * 규칙은 널리 알려진 클론다이크·스파이더·프리셀·피라미드·트라이픽스 규칙만 참고했고, 화면·그림은 새로 만든다.
 */

                                          // 스페이드 · 하트 · 다이아 · 클럽
export const SUITS         = ['S', 'H', 'D', 'C'];

                       
                                         
             
                               
                              
 

                                                                               
                                                                                      

                       
                 
                                      
 

// 고른 카드: 더미 번호와 그 더미 안 카드 번호 (그 카드부터 위로 전부를 함께 옮긴다)
                      
               
                
 

                       
            
                                                            
 

                    
                
                
                  
 

                       
             
                                                                   
                
                       
                    
                                                                 
                
                
                                                         
                                                                              
                      
 

// 0 이상 1 미만의 수를 돌려주는 함수 (Math.random과 같은 모양)
                                

export const HISTORY_MAX = 200;
export const RANK_LABEL = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUIT_MARK                       = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const SUIT_NAME                       = { S: '스페이드', H: '하트', D: '다이아', C: '클럽' };

export function isRed(suit      ) {
  return suit === 'H' || suit === 'D';
}

export function cardName(c      ) {
  return `${SUIT_NAME[c.suit]} ${RANK_LABEL[c.rank]}`;
}

// 덱 만들기: suits에 있는 무늬마다 A~K를 times벌. 모두 뒷면으로 시작
export function makeDeck(suits         = SUITS, times = 1)         {
  const out         = [];
  for (let t = 0; t < times; t++) {
    for (const suit of suits) {
      for (let rank = 1; rank <= 13; rank++) out.push({ id: out.length, suit, rank, up: false });
    }
  }
  return out;
}

// 피셔-예이츠 섞기. 새 배열을 돌려준다
export function shuffle   (arr              , rand      )      {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function faceUp(c      )       {
  return c.up ? c : { ...c, up: true };
}

export function faceDown(c      )       {
  return c.up ? { ...c, up: false } : c;
}

export function top(p      )                   {
  return p.cards[p.cards.length - 1];
}

export function newGameBase(mode      , option        , piles        )       {
  return { mode, option, piles, selected: null, hint: null, hintMiss: false, moves: 0, hints: 0, redeals: 0, good: 0, history: [] };
}

// 더미 하나만 바꾼 새 배열
export function setPile(piles        , i        , cards        )         {
  const out = piles.slice();
  out[i] = { kind: piles[i].kind, cards };
  return out;
}

// 실제로 판이 바뀌는 동작 전에 부른다: 되돌리기 기록을 쌓고, 고른 것·힌트를 지우고, 이동 수를 1 올린다
export function commit(g      , piles        , good = 0)       {
  const history = [...g.history, { piles: g.piles, moves: g.moves, redeals: g.redeals }].slice(-HISTORY_MAX);
  return { ...g, piles, history, selected: null, hint: null, hintMiss: false, moves: g.moves + 1, good: g.good + good };
}

export function undo(g      )       {
  const last = g.history[g.history.length - 1];
  if (!last) return g;
  return { ...g, piles: last.piles, moves: last.moves, redeals: last.redeals, history: g.history.slice(0, -1), selected: null, hint: null, hintMiss: false };
}

export function clearMarks(g      )       {
  return g.selected || g.hint || g.hintMiss ? { ...g, selected: null, hint: null, hintMiss: false } : g;
}

export function pilesOf(g      , kind          )           {
  const out           = [];
  g.piles.forEach((p, i) => p.kind === kind && out.push(i));
  return out;
}

// 각 tableau 열의 맨 위 카드가 뒷면이면 뒤집는다
export function flipTops(piles        )         {
  let out = piles;
  piles.forEach((p, i) => {
    const t = top(p);
    if (p.kind === 'tableau' && t && !t.up) out = setPile(out, i, [...p.cards.slice(0, -1), faceUp(t)]);
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* "쌓기" 모드(클론다이크·스파이더·프리셀) 공통 동작                       */
/* ------------------------------------------------------------------ */

                             
                             
                                    
                          
                                                
                                            
                                                                 
                                      
                          
                                 
                                         
                                         
                                               
 

export function moveCards(g      , s     , to        , rules            )       {
  const from = g.piles[s.pile];
  const moving = from.cards.slice(s.index);
  let piles = setPile(g.piles, s.pile, from.cards.slice(0, s.index));
  piles = setPile(piles, to, [...g.piles[to].cards, ...moving]);
  const toFoundation = g.piles[to].kind === 'foundation' ? moving.length : 0;
  const done = rules.after(g, piles);
  return commit(g, done.piles, toFoundation + done.good);
}

// 놓을 수 있는 곳으로 옮긴다. 쓸모 있는 이동(기초 더미, 뒷면 카드가 드러나는 이동 등)을 먼저 찾는다
function tryAuto(g      , s     , rules            )              {
  const targets = rules.autoTargets(g, s).filter((to) => to !== s.pile && rules.canDrop(g, s, to));
  const to = targets.find((t) => rules.useful(g, s, t)) ?? targets[0];
  return to === undefined ? null : moveCards(g, s, to, rules);
}

// 카드나 빈 더미를 눌렀을 때. index가 -1이면 더미 자체(빈 자리)를 누른 것
// auto가 true(손가락으로 누름)면 카드를 한 번만 눌러도 놓을 수 있는 곳으로 바로 옮긴다 (2026-12-02 사용자 요청).
// 끌어서 놓기(dropGame)는 놓을 곳을 사람이 정하므로 auto를 끄고 고르기만 한다.
export function stackTap(g      , pile        , index        , rules            , auto = true)       {
  const p = g.piles[pile];
  if (!p) return g;
  if (p.kind === 'stock') return rules.stockTap(clearMarks(g));

  const sel = g.selected;
  if (sel) {
    // 같은 카드를 다시 누르면 놓을 수 있는 곳으로 자동으로 옮긴다
    if (sel.pile === pile && sel.index === index) return tryAuto(g, sel, rules) ?? clearMarks(g);
    if (sel.pile !== pile && rules.canDrop(g, sel, pile)) return moveCards(g, sel, pile, rules);
  }
  if (index < 0) return clearMarks(g);
  const s = { pile, index };
  if (!rules.movable(g, s)) return clearMarks(g);
  if (auto) {
    const moved = tryAuto(clearMarks(g), s, rules);
    if (moved) return moved;
  }
  return { ...g, selected: s, hint: null, hintMiss: false };
}

export function stackHint(g      , rules            )       {
  const hinted = { ...g, hints: g.hints + 1, selected: null };
  // 1) 기초 더미로 가는 이동, 2) 그 밖의 쓸모 있는 이동
  const found         = [];
  g.piles.forEach((p, pi) => {
    if (p.kind === 'stock' || p.kind === 'foundation') return;
    for (let ci = 0; ci < p.cards.length; ci++) {
      const s = { pile: pi, index: ci };
      if (!rules.movable(g, s)) continue;
      g.piles.forEach((_, to) => {
        if (to === pi || !rules.canDrop(g, s, to) || !rules.useful(g, s, to)) return;
        found.push({ from: s, to });
      });
    }
  });
  found.sort((a, b) => rank(g, b) - rank(g, a));
  if (found[0]) return { ...hinted, hint: found[0], hintMiss: false };
  // 3) 뽑을 카드가 있으면 뽑기
  const stock = pilesOf(g, 'stock')[0];
  if (stock !== undefined && rules.stockTap(g) !== g) return { ...hinted, hint: { from: { pile: stock, index: -1 }, to: null }, hintMiss: false };
  return { ...hinted, hint: null, hintMiss: true };
}

function rank(g      , h      ) {
  return h.to !== null && g.piles[h.to].kind === 'foundation' ? 1 : 0;
}

// 사람이 고른 카드에서 맨 위까지가 "색 번갈아 + 1씩 내려가는" 줄인지 (클론다이크·프리셀)
export function isAltRun(cards        )          {
  for (let i = 1; i < cards.length; i++) {
    const a = cards[i - 1];
    const b = cards[i];
    if (!a.up || !b.up || isRed(a.suit) === isRed(b.suit) || a.rank !== b.rank + 1) return false;
  }
  return cards.length > 0 && cards[0].up;
}

// 같은 무늬로 1씩 내려가는 줄인지 (스파이더)
export function isSuitRun(cards        )          {
  for (let i = 1; i < cards.length; i++) {
    const a = cards[i - 1];
    const b = cards[i];
    if (!a.up || !b.up || a.suit !== b.suit || a.rank !== b.rank + 1) return false;
  }
  return cards.length > 0 && cards[0].up;
}

// 기초 더미(A부터 같은 무늬로 1씩)에 이 카드 한 장을 올릴 수 있나
export function fitsFoundation(f      , c      )          {
  const t = top(f);
  return t ? t.suit === c.suit && t.rank + 1 === c.rank : c.rank === 1;
}
