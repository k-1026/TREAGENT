// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/shared/play_record.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [play_record.ts] 한 판 기록 (난수 위치 + 한 수 목록)
 *
 *  - rs: 지금 난수 위치 (seeded_rand.ts randAt). 판을 시작할 때 서버가 준 씨앗에서 출발한다.
 *  - log: 판에서 실제로 일어난 동작 목록 (play_codes.ts의 숫자). 서버가 이걸로 판을 다시 둔다.
 *
 * 왜 이렇게 만들었나
 *  - 훅의 reducer는 같은 상태로 두 번 불려도 결과가 같아야 한다 (React 개발 모드가 일부러 두 번 부를 수 있다).
 *    그래서 난수와 목록을 바깥 변수에 쌓지 않고, 상태 안에 "바뀌지 않는 값"으로 들고 다닌다.
 *  - 목록은 앞 칸을 가리키는 연결 목록이다. 한 수 붙일 때 배열 전체를 복사하지 않아서 긴 판(계단 1만 장)도 빠르다.
 */
import { randAt } from './seeded_rand.js';

                                                                   

                                                   

export const newRec = (seed        )      => ({ rs: seed >>> 0, log: null });

// 난수가 필요한 규칙 함수를 부르고, 다 쓴 뒤의 난수 위치를 함께 돌려준다
export function withRand   (rec     , fn                   )                           {
  const r = randAt(rec.rs);
  const value = fn(r.rand);
  return { value, rs: r.state() };
}

// 한 수 붙이기. t: 판 시작 후 흐른 시간(ms). 시간을 쓰지 않는 게임은 0
export function push(rec     , a        , rs         = rec.rs, t = 0)      {
  return { rs, log: { a, t, prev: rec.log, n: (rec.log?.n ?? 0) + 1 } };
}

export const logLength = (rec     ) => rec.log?.n ?? 0;

// 서버에 보낼 배열로 바꾼다 (오래된 수가 앞)
export function toArrays(rec     )                                     {
  const n = logLength(rec);
  const log = new Array        (n);
  const times = new Array        (n);
  let node = rec.log;
  for (let i = n - 1; node; i--, node = node.prev) {
    log[i] = node.a;
    times[i] = node.t;
  }
  return { log, times };
}
