// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/sacheon/engine.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [engine.ts] 사천성 게임 규칙 (React 없음)
 *
 * 규칙 (장르 규칙만 참고, 화면·그림은 새로 만든다)
 *  - 판에 그림 타일이 모두 보이게 깔려 있다. 같은 그림 두 개를 차례로 누르면 지워진다.
 *  - 단, 두 타일을 잇는 길이 있어야 한다. 길은 가로·세로 직선으로만 가고 꺾이는 곳은 2번까지(선분 3개까지)다.
 *  - 길은 빈칸과 판 바깥 테두리 한 줄로만 지나갈 수 있다.
 *  - 지울 짝이 하나도 없으면 남은 타일의 그림만 다시 섞는다 (자리는 그대로). 섞은 판에도 짝이 하나는 있게 한다.
 *
 * 역할
 *  - 판 만들기, 길 찾기, 고르기·지우기, 힌트, 다시 섞기만 한다.
 *  - 화면 그리기와 시간 흐름(연결선을 잠깐 보여 주기, 웃기, 걸린 시간)은 모른다. 그건 use_sacheon.ts와 화면이 맡는다.
 *  - 함수는 모두 "지금 상태를 받아 새 상태를 돌려준다". 받은 상태를 직접 바꾸지 않는다.
 *  - 난수는 밖에서 받는다(Rand). 시험할 때 고정값을 넣으면 매번 같은 판이 나온다.
 *
 * 걸린 시간·힌트 수는 화면에 보여 주기만 한다. 서버에 저장하거나 스탬프·포인트로 바꾸지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 */

                                      

// 그림 한 종류를 4장씩 둔다. rows × cols = kinds × COPIES
export const COPIES = 4;
export const LEVELS                                                                              = {
  easy: { label: '쉬움 · 6×6 (9종)', rows: 6, cols: 6, kinds: 9 },
  normal: { label: '보통 · 6×8 (12종)', rows: 8, cols: 6, kinds: 12 },
};

// 0 이상 1 미만의 수를 돌려주는 함수 (Math.random과 같은 모양)
                                

// 판 위 자리. 판 바깥 테두리는 r = -1 / rows, c = -1 / cols 로 나타낸다 (연결선이 지나갈 수 있는 곳)
                        
            
            
 

// 지운 두 타일과 이은 길 (화면이 잠깐 선을 그려 보여 준다)
                       
                                                          
                 
                          
                                       
 

                       
               
               
               
                                                                     
                                           
                                               
                                  
                            
                                   
 

const MAX_SHUFFLE_TRY = 200;

export function indexOf(g                    , p       )         {
  return p.r * g.cols + p.c;
}

export function pointOf(g                    , index        )        {
  return { r: Math.floor(index / g.cols), c: index % g.cols };
}

export function tilesLeft(g      )         {
  return g.cells.filter((id) => id !== null).length;
}

export function isDone(g      )          {
  return g.cells.length > 0 && tilesLeft(g) === 0;
}

// 피셔-예이츠 섞기: 모든 순서가 같은 확률로 나온다. 받은 배열은 그대로 두고 새 배열을 돌려준다
function shuffled   (list              , rand      )      {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// 네 방향: 위, 오른쪽, 아래, 왼쪽
const DIRS                   = [
  { r: -1, c: 0 },
  { r: 0, c: 1 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
];

/*
 * 두 칸을 꺾임 2번 이하로 잇는 길을 찾는다. 없으면 null.
 *
 * 방법: "0-1 너비 우선 탐색". 상태는 (칸, 들어온 방향)이고, 같은 방향으로 한 칸 가면 비용 0, 방향을 바꾸면 비용 1(꺾임)이다.
 * 비용 0인 이동은 줄 앞에, 1인 이동은 줄 뒤에 넣으면 꺾임이 적은 길부터 살펴본다. 판이 작아서(최대 10×8) 금방 끝난다.
 */
export function findPath(g      , a        , b        )                 {
  const item = g.cells[a];
  if (a === b || item == null || g.cells[b] !== item) return null;

  const start = pointOf(g, a);
  const goal = pointOf(g, b);
  // 테두리 한 줄을 더한 판에서의 범위
  const inside = (p       ) => p.r >= -1 && p.r <= g.rows && p.c >= -1 && p.c <= g.cols;
  const isEmpty = (p       ) =>
    p.r < 0 || p.r >= g.rows || p.c < 0 || p.c >= g.cols || g.cells[indexOf(g, p)] === null;

                                                                        
  const W = g.cols + 2;
  const key = (p       , d        ) => ((p.r + 1) * W + (p.c + 1)) * 4 + d;
  const best = new Map                ();

  const deque         = [];
  for (let d = 0; d < 4; d++) deque.push({ p: start, d, turns: 0, prev: null });

  while (deque.length > 0) {
    const node = deque.shift()        ;
    for (let nd = 0; nd < 4; nd++) {
      if (nd === (node.d + 2) % 4) continue; // 왔던 길로 되돌아가지 않는다
      const turns = node.turns + (nd === node.d ? 0 : 1);
      if (turns > 2) continue;
      const p = { r: node.p.r + DIRS[nd].r, c: node.p.c + DIRS[nd].c };
      if (!inside(p)) continue;
      const next       = { p, d: nd, turns, prev: node };
      if (p.r === goal.r && p.c === goal.c) return corners(next);
      if (!isEmpty(p)) continue;
      const k = key(p, nd);
      if ((best.get(k) ?? Infinity) <= turns) continue;
      best.set(k, turns);
      if (nd === node.d) deque.unshift(next);
      else deque.push(next);
    }
  }
  return null;
}

// 지나온 칸 목록을 "시작, 꺾이는 곳, 끝"만 남겨 돌려준다
function corners(end                             )          {
  const cells          = [];
  for (let n = end                                      ; n; n = n.prev            ) cells.unshift(n.p);
  const out          = [cells[0]];
  for (let i = 1; i < cells.length - 1; i++) {
    const before = cells[i - 1];
    const after = cells[i + 1];
    const straight = before.r === after.r || before.c === after.c;
    if (!straight) out.push(cells[i]);
  }
  out.push(cells[cells.length - 1]);
  return out;
}

// 지금 지울 수 있는 짝 하나 (없으면 null)
export function findMove(g      )                          {
  for (let a = 0; a < g.cells.length; a++) {
    if (g.cells[a] == null) continue;
    for (let b = a + 1; b < g.cells.length; b++) {
      if (g.cells[b] === g.cells[a] && findPath(g, a, b)) return [a, b];
    }
  }
  return null;
}

// 남은 타일의 그림만 다시 섞는다 (빈칸 자리는 그대로). 짝이 하나는 생길 때까지 섞는다
export function reshuffle(g      , rand      )       {
  const filled = g.cells.flatMap((id, i) => (id == null ? [] : [i]));
  const ids = filled.map((i) => g.cells[i]          );
  let next = g;
  for (let t = 0; t < MAX_SHUFFLE_TRY; t++) {
    const mixed = shuffled(ids, rand);
    const cells = [...g.cells];
    filled.forEach((cell, k) => (cells[cell] = mixed[k]));
    next = { ...g, cells, selected: null, hint: null };
    if (findMove(next)) break;
  }
  return { ...next, shuffles: g.shuffles + 1 };
}

// 새 판. itemIds: 쓸 그림 id 목록. 앞에서부터 단계의 종류 수만큼 쓴다
export function newGame(level       , itemIds                   , rand      )       {
  const { rows, cols, kinds } = LEVELS[level];
  const ids = itemIds.slice(0, kinds).flatMap((id) => Array        (COPIES).fill(id));
  const empty       = { level, rows, cols, cells: ids, selected: null, hint: null, link: null, hints: 0, shuffles: 0 };
  for (let t = 0; t < MAX_SHUFFLE_TRY; t++) {
    const g = { ...empty, cells: shuffled(ids, rand) };
    if (findMove(g)) return g;
  }
  return { ...empty, cells: shuffled(ids, rand) };
}

/*
 * 타일 하나 누르기. 바뀌는 것이 없으면 받은 상태를 그대로 돌려준다.
 *  - 고른 것이 없으면: 이 타일을 고른다.
 *  - 같은 타일을 다시 누르면: 고르기를 푼다.
 *  - 같은 그림이고 길이 있으면: 둘 다 지운다. 지운 뒤 막혔으면 다시 섞는다 (rand는 이때 쓴다).
 *  - 그 밖(다른 그림, 길이 없음): 새로 누른 타일을 고른다.
 */
export function tap(g      , index        , rand      )       {
  if (g.cells[index] == null) return g;
  if (g.selected === null) return { ...g, selected: index };
  if (g.selected === index) return { ...g, selected: null };

  const a = g.selected;
  const path = findPath(g, a, index);
  if (!path) return { ...g, selected: index };

  const cells = [...g.cells];
  const itemId = cells[a]          ;
  cells[a] = null;
  cells[index] = null;
  const link       = { id: (g.link?.id ?? 0) + 1, itemId, cells: [a, index], path };
  const next       = { ...g, cells, selected: null, hint: null, link };
  if (isDone(next) || findMove(next)) return next;
  return reshuffle(next, rand);
}

// 힌트: 지울 수 있는 짝 하나를 표시한다 (이미 보여 주는 중이면 그대로)
// (이름을 use로 시작하지 않는다: React 훅으로 오해받아 린트에 걸린다)
export function showHint(g      )       {
  if (g.hint) return g;
  const move = findMove(g);
  return move ? { ...g, hint: move, hints: g.hints + 1 } : g;
}
