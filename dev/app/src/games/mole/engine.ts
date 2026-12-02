/*
 * [engine.ts] 하랑이 두더지잡기 규칙 (React 없음)
 *
 * 역할
 *  - 구멍 9개의 상태, 등장, 누르기, 점수, 30초 시간만 다룬다.
 *  - 시간은 tick(g, dt)로 받은 만큼만 흐른다. 그래서 타이머가 하나면 되고, 멈추면 tick을 안 부르면 된다.
 *  - 함수는 모두 "지금 상태를 받아 새 상태를 돌려준다". 받은 상태를 바꾸지 않는다.
 *  - 난수는 rand로 밖에서 받는다 (시험할 때 고정값).
 *
 * 점수는 화면에 보여 주기만 한다. 저장·스탬프·포인트로 바꾸지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 * 구멍에서 하랑이가 나온다. 기본 하랑이 10점, 가끔 나오는 놀란 하랑이 20점 [결정 필요].
 */

export const PLAY_MS = 30_000;
export const TICK_MS = 50;
export const NORMAL_SCORE = 10; // 기본 하랑이
export const BONUS_SCORE = 20; // 놀란 하랑이
export const BONUS_RATE = 0.12; // 나올 때마다 놀란 하랑이일 확률, 한 번에 하나만 [결정 필요]
const HIDE_MS = 160; // 내려가는 데 걸리는 시간
const HIT_HOLD_MS = 220; // 눌린 뒤 잠깐 보여 주는 시간
const TALK_MS = 800;

// 판 좌표 (가로 800 × 세로 760). 3줄 × 3칸, 같은 간격·같은 크기
export const BOARD = { w: 800, h: 760 };
export const SPOTS = [200, 440, 680].flatMap((y) => [150, 400, 650].map((x) => ({ x, y, w: 190 })));
export const HOLE_COUNT = SPOTS.length;

// [창작] 하랑이 문구. 해요체, 금칙어 없음. 팀 확인 전
const CHEER = ['찾았어요!', '빨라요!', '하나 더!', '좋아요!'] as const;
const BONUS = ['깜짝 놀랐어요!', '들켰어요!', '반가워요!'] as const;
const IDLE_LINE = '어디 있을까요?';

export type Rand = () => number; // 0 이상 1 미만
export type Kind = 'normal' | 'bonus';
export type Pop = { text: string; bonus: boolean; seq: number };
export type Hole = { kind: Kind | null; up: boolean; hit: boolean; until: number; pop: Pop | null };
export type Talk = { line: string; laugh: boolean; until: number };
export type Game = {
  now: number; // 시작 후 흐른 시간(ms)
  score: number;
  holes: Hole[];
  nextSpawn: number;
  seq: number; // 점수 글자(+10)를 매번 새로 띄우기 위한 번호
  talk: Talk;
  over: boolean;
};

const EMPTY: Hole = { kind: null, up: false, hit: false, until: 0, pop: null };
const pick = <T,>(a: readonly T[], rand: Rand): T => a[Math.floor(rand() * a.length)];

export function newGame(): Game {
  return {
    now: 0,
    score: 0,
    holes: Array.from({ length: HOLE_COUNT }, () => EMPTY),
    nextSpawn: 300,
    seq: 0,
    talk: { line: IDLE_LINE, laugh: false, until: 0 },
    over: false,
  };
}

export const secondsLeft = (g: Game) => Math.max(0, Math.ceil((PLAY_MS - g.now) / 1000));

// 흐른 시간(초)에 따라 한 번에 1~3명. 뒤로 갈수록 많이, 빨리
export function spawnCount(sec: number, r: number): number {
  if (sec < 8) return r < 0.25 ? 2 : 1;
  if (sec < 18) return r < 0.15 ? 3 : r < 0.55 ? 2 : 1;
  return r < 0.3 ? 3 : r < 0.75 ? 2 : 1;
}
export const stayMs = (sec: number) => Math.max(600, 1150 - sec * 18);
export const spawnGapMs = (sec: number) => Math.max(450, 900 - sec * 14);

// 시간이 다 된 구멍: 올라와 있으면 내려가기 시작, 다 내려갔으면 비운다. 바뀔 게 없으면 같은 객체를 돌려준다
function settle(h: Hole, now: number): Hole {
  if (!h.kind || now < h.until) return h;
  if (h.up) return { ...h, up: false, until: now + HIDE_MS };
  return EMPTY;
}

function spawn(g: Game, rand: Rand): Game {
  const sec = g.now / 1000;
  const free = g.holes.flatMap((h, i) => (h.kind ? [] : [i]));
  for (let i = free.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [free[i], free[j]] = [free[j], free[i]];
  }
  const n = Math.min(spawnCount(sec, rand()), free.length);
  const stay = stayMs(sec);
  const holes = g.holes.slice();
  let bonusOut = holes.some((h) => h.kind === 'bonus');
  for (let k = 0; k < n; k++) {
    const kind: Kind = !bonusOut && rand() < BONUS_RATE ? 'bonus' : 'normal';
    if (kind === 'bonus') bonusOut = true;
    holes[free[k]] = { kind, up: true, hit: false, until: g.now + (kind === 'bonus' ? Math.round(stay * 0.8) : stay), pop: null };
  }
  return { ...g, holes, nextSpawn: g.now + spawnGapMs(sec) };
}

export function tick(g: Game, dt: number, rand: Rand = Math.random): Game {
  if (g.over) return g;
  const now = g.now + dt;
  if (now >= PLAY_MS) {
    return { ...g, now: PLAY_MS, over: true, holes: g.holes.map(() => EMPTY), talk: { line: '수고했어요!', laugh: true, until: 0 } };
  }
  let next: Game = { ...g, now, holes: g.holes.map((h) => settle(h, now)) };
  if (g.talk.until && now >= g.talk.until) next = { ...next, talk: { line: IDLE_LINE, laugh: false, until: 0 } };
  if (now >= g.nextSpawn) next = spawn(next, rand);
  return next;
}

export function whack(g: Game, i: number, rand: Rand = Math.random): Game {
  const h = g.holes[i];
  if (g.over || !h?.kind || !h.up || h.hit) return g;
  const bonus = h.kind === 'bonus';
  const add = bonus ? BONUS_SCORE : NORMAL_SCORE;
  const seq = g.seq + 1;
  const holes = g.holes.slice();
  holes[i] = { ...h, hit: true, until: g.now + HIT_HOLD_MS, pop: { text: `+${add}`, bonus, seq } };
  return {
    ...g,
    holes,
    seq,
    score: g.score + add,
    talk: { line: pick(bonus ? BONUS : CHEER, rand), laugh: true, until: g.now + TALK_MS },
  };
}
