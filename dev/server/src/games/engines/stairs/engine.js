// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/stairs/engine.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [engine.ts] 하랑이 계단 오르기 게임 규칙 (React 없음)
 *
 * 역할
 *  - 계단 만들기, 한 칸 오르기·헛디딤, 시간 막대, 떨어지기, 응원 색종이의 움직임을 계산한다.
 *  - 함수는 모두 "지금 상태를 받아 새 상태를 돌려준다". 받은 상태는 바꾸지 않는다.
 *  - 소리·저장·그리기는 모른다. use_stairs.ts와 board.tsx가 맡는다.
 *
 * 좌표: 가로 480 기준 논리 좌표. 위로 오를수록 y가 작아진다. 판 크기에 맞추는 일은 board.tsx가 한다.
 * 점수는 화면에 보여 주기만 한다 (dev/CLAUDE.md 절대 규칙 3).
 */

export const W = 480;
export const STEP_DX = 56; // 계단 1칸 가로 간격
export const STEP_DY = 46; // 계단 1칸 세로 간격
export const POINTS_PER_STEP = 10;
export const CHEER_EVERY = 100; // 이 점수마다 하랑이 응원
export const CHEER_SEC = 1.8; // 응원 말풍선을 보여 주는 시간
// 응원 문구 (말풍선과 소리에 함께 쓴다). 주의: 식민지 시기 관련 소재 — 게임 효과로 써도 되는지 팀 확인 전
export const CHEER_TEXT = '대한독립만세!';

const FALL_SEC = 1.1; // 떨어지는 모습을 보여 준 뒤 끝낸다
const TURN_CHANCE = 0.38; // 계단 방향이 바뀔 확률
const AHEAD = 40; // 미리 만들어 두는 계단 수
const CONFETTI = ['#e23b3b', '#2f5fd0', '#ffffff', '#ffd54a'];

                                 // 0 이상 1 미만. 시험할 때 고정값을 넣을 수 있게 밖에서 받는다
                         
                                            
                                                                                                    
                                                                   
                                                                                                            

                    
                  
                               
                     
                
                                      
                                             
                                
                                                                     
                    
                                               
                
  

export const stairX = (g      , i        ) => g.stairs[i].col * STEP_DX;
export const stairY = (i        ) => -i * STEP_DY;

function extend(stairs         , upTo        , rand      )          {
  if (stairs.length > upTo) return stairs;
  const out = stairs.slice();
  while (out.length <= upTo) {
    const last = out[out.length - 1];
    const d      = out.length < 3 ? 1 : rand() < TURN_CHANCE ? ((-last.d)       ) : last.d;
    out.push({ col: last.col + d, d });
  }
  return out;
}

export function newGame(rand       = Math.random)       {
  return {
    stairs: extend([{ col: 0, d: 1 }], 60, rand),
    idx: 0,
    dir: 1,
    score: 0,
    timeLeft: 1,
    hero: { x: 0, y: 0, fromX: 0, fromY: 0, t: 1, frame: 0 },
    cam: { x: 0, y: 0 },
    cheer: null,
    fall: null,
    particles: [],
    over: false,
  };
}

// 응원: 말풍선을 띄우고 판 위쪽에서 색종이를 뿌린다
function cheer(g      , rand      )       {
  const confetti             = Array.from({ length: 46 }, (_, i) => ({
    x: rand() * W,
    y: -10 - rand() * 60,
    vx: (rand() - 0.5) * 80,
    vy: 40 + rand() * 120,
    life: 1.4 + rand() * 0.6,
    c: CONFETTI[i % CONFETTI.length],
    r: 3 + rand() * 3,
  }));
  return { ...g, cheer: { seq: (g.cheer?.seq ?? 0) + 1, t: 0 }, particles: [...g.particles, ...confetti] };
}

// 왼쪽(-1)·오른쪽(1)을 눌렀을 때. 다음 계단이 그쪽이면 한 칸 오르고, 아니면 헛디뎌 떨어진다
export function step(g      , d     , rand       = Math.random)       {
  if (g.over || g.fall) return g;
  const h = g.hero;
  const hero = { ...h, fromX: h.x, fromY: h.y, t: 0, frame: (h.frame + 1) % 4 };
  if (g.stairs[g.idx + 1].col !== g.stairs[g.idx].col + d) {
    return { ...g, dir: d, hero, fall: { x: h.x + d * STEP_DX, y: h.y - STEP_DY, vy: -260, t: 0 } };
  }
  const idx = g.idx + 1;
  const score = g.score + POINTS_PER_STEP;
  const next       = {
    ...g,
    dir: d,
    hero,
    idx,
    score,
    stairs: extend(g.stairs, idx + AHEAD, rand),
    timeLeft: Math.min(1, g.timeLeft + 0.09),
  };
  return score % CHEER_EVERY === 0 ? cheer(next, rand) : next;
}

// 시간 흐름 한 번 (dt초). 오르는 동작, 시간 막대, 떨어지기, 응원·색종이, 카메라를 움직인다
export function frame(g      , dt        )       {
  let { hero, timeLeft, fall, over } = g;
  let ch = g.cheer;

  if (hero.t < 1) {
    const t = Math.min(1, hero.t + dt / 0.09);
    const tx = stairX(g, g.idx);
    const ty = stairY(g.idx);
    hero = { ...hero, t, x: hero.fromX + (tx - hero.fromX) * t, y: hero.fromY + (ty - hero.fromY) * t - Math.sin(t * Math.PI) * 10 };
  }

  if (!fall) {
    // 오를수록 시간 막대가 빨리 준다
    timeLeft -= Math.min(0.75, 0.2 + g.idx * 0.0016) * dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      fall = { x: hero.x, y: hero.y, vy: -120, t: 0 };
    }
  } else {
    const vy = fall.vy + 1500 * dt;
    fall = { ...fall, t: fall.t + dt, vy, y: fall.y + vy * dt };
    if (fall.t > FALL_SEC) over = true;
  }

  if (ch) ch = ch.t + dt > CHEER_SEC ? null : { ...ch, t: ch.t + dt };

  const particles = g.particles
    .map((p) => {
      const vy = p.vy + 120 * dt;
      return { ...p, vy, x: p.x + p.vx * dt, y: p.y + vy * dt, life: p.life - dt };
    })
    .filter((p) => p.life > 0);

  // 카메라는 하랑이(떨어지는 중이면 떨어지는 자리)를 부드럽게 따라간다
  const fx = fall ? fall.x : hero.x;
  const fy = fall ? Math.min(fall.y, hero.y) : hero.y;
  const k = Math.min(1, dt * 8);
  const cam = { x: g.cam.x + (fx - g.cam.x) * k, y: g.cam.y + (fy - g.cam.y) * k };

  return { ...g, hero, timeLeft, fall, cheer: ch, particles, cam, over };
}
