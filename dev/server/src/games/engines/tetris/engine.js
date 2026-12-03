// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/tetris/engine.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [engine.ts] 하랑이 테트리스 게임 규칙 (React 없음)
 *
 * 역할
 *  - 판(10 x 16), 조각 7종, 이동·회전·떨어뜨리기, 줄 지우기, 점수 계산만 한다.
 *  - 화면 그리기와 시간 흐름(타이머)은 모른다. 그건 use_tetris.ts와 화면(src/app/games/tetris.tsx)이 맡는다.
 *  - 함수는 모두 "지금 상태를 받아 새 상태를 돌려준다". 받은 상태를 직접 바꾸지 않는다 (React 상태와 잘 맞게).
 *
 * 근거: dev/game/harangi_tetris_v1.html (웹 시험판)의 규칙을 그대로 옮겼다.
 * 점수는 화면에 보여 주기만 한다. 서버에 저장하거나 스탬프·포인트로 바꾸지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 */

export const COLS = 10;
export const ROWS = 16; // 2026-12-03 20줄에서 줄임 (휴대폰에서 칸을 더 크게 보이려고, 사용자 결정)

                                                                
                                      // [x, y] 칸 단위

// 하랑이 몸통 빨강을 기준으로 명도만 조금씩 다르게 한 색
export const PIECES                                                     = {
  I: { color: '#ee3d31', cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },
  O: { color: '#df2f2a', cells: [[1, 0], [2, 0], [1, 1], [2, 1]] },
  T: { color: '#e8352b', cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },
  S: { color: '#d42a27', cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  Z: { color: '#f04a36', cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  J: { color: '#cc2526', cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  L: { color: '#e6402f', cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },
};
const BOX                            = { I: 4, O: 4, T: 3, S: 3, Z: 3, J: 3, L: 3 }; // 회전 기준 상자 크기
const TYPES = Object.keys(PIECES)               ;

                                            
                                                                            

                    
                 
                                                    
                  
                   
                
                
                
                
                                                                      
                                                                      
  

                                 // 0 이상 1 미만. 시험할 때 고정값을 넣을 수 있게 밖에서 받는다

const emptyRow = ()         => Array      (COLS).fill(null);

// 7개를 한 묶음으로 섞어 하나씩 꺼낸다 (같은 조각이 너무 오래 안 나오는 것을 막음)
function take(bag             , rand      )                                        {
  let rest = bag;
  if (rest.length === 0) {
    rest = [...TYPES];
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
  }
  return { type: rest[rest.length - 1], bag: rest.slice(0, -1) };
}

function makePiece(type           )        {
  // 판 가운데에서 나온다 (10칸이면 x 3)
  return { type, x: Math.floor((COLS - BOX[type]) / 2), y: type === 'I' ? -1 : 0, cells: PIECES[type].cells };
}

export function fits(grid          , cells                , ox        , oy        )          {
  for (const [cx, cy] of cells) {
    const x = cx + ox;
    const y = cy + oy;
    if (x < 0 || x >= COLS || y >= ROWS) return false;
    if (y >= 0 && grid[y][x]) return false;
  }
  return true;
}

function rotated(p       , dir        )        {
  if (p.type === 'O') return p.cells;
  const n = BOX[p.type] - 1;
  return p.cells.map(([x, y]) => (dir > 0 ? [n - y, x] : [y, n - x])       );
}

// 새 조각을 내보낸다. 들어갈 자리가 없으면 게임 끝
function spawn(g      , rand      )       {
  const piece = makePiece(g.next);
  const { type, bag } = take(g.bag, rand);
  const over = !fits(g.grid, piece.cells, piece.x, piece.y);
  return { ...g, piece, next: type, bag, over };
}

export function newGame(rand       = Math.random)       {
  const first = take([], rand);
  const base       = {
    grid: Array.from({ length: ROWS }, emptyRow),
    piece: null,
    next: first.type,
    bag: first.bag,
    score: 0,
    lines: 0,
    level: 1,
    over: false,
    clearing: null,
    laugh: null,
  };
  return spawn(base, rand);
}

// 개발용 미리보기 판: 맨 아래 줄이 I 조각이 떨어질 4칸만 비어 있고, 지금 조각이 I(가로 4칸)라
// 시작하자마자 Space 한 번이면 한 줄이 지워진다. 줄 지우기·웃음을 화면에서 바로 확인하는 데 쓴다.
export function demoClearGame(rand       = Math.random)       {
  const g = newGame(rand);
  const grid = g.grid.map((row) => row.slice());
  const s = makePiece('I').x;
  grid[ROWS - 1] = grid[ROWS - 1].map((_, x) => (x >= s && x <= s + 3 ? null : { color: PIECES.L.color }));
  return { ...g, grid, piece: makePiece('I') };
}

const canPlay = (g      )                               => !g.over && g.piece !== null;

export function move(g      , dx        )       {
  if (!canPlay(g)) return g;
  const p = g.piece;
  return fits(g.grid, p.cells, p.x + dx, p.y) ? { ...g, piece: { ...p, x: p.x + dx } } : g;
}

// 벽이나 다른 블록에 막히면 옆으로 조금 비켜서 돌려 본다 (0, 왼쪽 1, 오른쪽 1, 왼쪽 2, 오른쪽 2 순서)
export function rotate(g      , dir         = 1)       {
  if (!canPlay(g)) return g;
  const p = g.piece;
  const cells = rotated(p, dir);
  for (const k of [0, -1, 1, -2, 2]) {
    if (fits(g.grid, cells, p.x + k, p.y)) return { ...g, piece: { ...p, cells, x: p.x + k } };
  }
  return g;
}

// 조각을 판에 굳힌다. 꽉 찬 줄이 있으면 clearing으로 표시만 하고, 실제로 지우는 건 finishClear
function lock(g                         , rand      )       {
  const p = g.piece;
  const color = PIECES[p.type].color;
  const grid = g.grid.map((row) => row.slice());
  let topOut = false;
  for (const [cx, cy] of p.cells) {
    const x = cx + p.x;
    const y = cy + p.y;
    if (y < 0) topOut = true;
    else grid[y][x] = { color };
  }
  if (topOut) return { ...g, grid, piece: null, over: true };
  const full           = [];
  grid.forEach((row, y) => {
    if (row.every(Boolean)) full.push(y);
  });
  if (full.length > 0) return { ...g, grid, piece: null, clearing: full };
  return spawn({ ...g, grid, piece: null }, rand);
}

// 중력 한 칸 (타이머가 부른다). 더 내려갈 수 없으면 굳힌다
export function tick(g      , rand       = Math.random)       {
  if (!canPlay(g)) return g;
  const p = g.piece;
  if (fits(g.grid, p.cells, p.x, p.y + 1)) return { ...g, piece: { ...p, y: p.y + 1 } };
  return lock(g, rand);
}

// 사용자가 한 칸 내림: 1점
export function softDrop(g      , rand       = Math.random)       {
  if (!canPlay(g)) return g;
  const p = g.piece;
  if (fits(g.grid, p.cells, p.x, p.y + 1)) return { ...g, score: g.score + 1, piece: { ...p, y: p.y + 1 } };
  return lock(g, rand);
}

// 바로 떨어뜨리기: 내려간 칸마다 2점
export function hardDrop(g      , rand       = Math.random)       {
  if (!canPlay(g)) return g;
  const p = g.piece;
  const y = ghostY(g);
  return lock({ ...g, score: g.score + (y - p.y) * 2, piece: { ...p, y } }, rand);
}

// 조각이 바로 떨어지면 닿을 y (판에 흐린 윤곽으로 보여 줌)
export function ghostY(g      )         {
  const p = g.piece;
  if (!p) return 0;
  let y = p.y;
  while (fits(g.grid, p.cells, p.x, y + 1)) y++;
  return y;
}

const LINE_SCORE = [0, 100, 300, 500, 800];

// 반짝임이 끝나면 줄을 실제로 지우고, 점수·레벨을 올리고, 하랑이를 웃게 한 뒤 다음 조각을 내보낸다
export function finishClear(g      , rand       = Math.random)       {
  if (!g.clearing) return g;
  const n = g.clearing.length;
  const kept = g.grid.filter((_, y) => !g.clearing .includes(y));
  const grid = [...Array.from({ length: n }, emptyRow), ...kept];
  const lines = g.lines + n;
  return spawn(
    {
      ...g,
      grid,
      clearing: null,
      lines,
      score: g.score + LINE_SCORE[n] * g.level,
      level: 1 + Math.floor(lines / 10),
      laugh: { lines: n, seq: (g.laugh?.seq ?? 0) + 1 },
    },
    rand,
  );
}

export function endLaugh(g      , seq        )       {
  return g.laugh && g.laugh.seq === seq ? { ...g, laugh: null } : g;
}

// 레벨이 하나 오를 때마다 20%씩 빨라진다 (ms). 1레벨 520ms, 50ms(12레벨)가 바닥 [확인 필요: 팀 체감 확인]
export function dropInterval(level        )         {
  return Math.max(50, Math.round(520 * Math.pow(0.8, level - 1)));
}

// 그리기용: 굳은 칸 + 지금 조각 + 떨어질 자리(ghost)를 한 판으로 합친다
                                                                                               

export function viewGrid(g      )               {
  const out               = g.grid.map((row) => row.map((c) => (c ? { color: c.color, kind: 'locked'          } : null)));
  const p = g.piece;
  if (!p) return out;
  const gy = ghostY(g);
  const color = PIECES[p.type].color;
  for (const [cx, cy] of p.cells) {
    const x = cx + p.x;
    if (gy + cy >= 0 && !out[gy + cy][x]) out[gy + cy][x] = { kind: 'ghost' };
  }
  for (const [cx, cy] of p.cells) {
    if (cy + p.y >= 0) out[cy + p.y][cx + p.x] = { color, kind: 'active' };
  }
  return out;
}
