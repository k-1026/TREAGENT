// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/shared/seeded_rand.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [seeded_rand.ts] 씨앗(seed) 숫자 하나로 늘 같은 순서의 난수를 만드는 함수 (mulberry32)
 *
 * 왜 필요한가
 *  - 순위표 점수는 앱이 보낸 숫자를 믿지 않고, 서버가 같은 판을 다시 돌려 계산한다.
 *  - 그러려면 앱과 서버가 "같은 씨앗 → 같은 난수 순서"를 써야 한다. Math.random은 씨앗을 정할 수 없어서 쓸 수 없다.
 *  - 씨앗은 서버가 판을 시작할 때 정해 준다 (POST /games/start).
 *
 * 서버도 이 파일을 그대로 쓴다: dev/server/scripts/copy_game_engines.mjs가 dev/server/src/games/engines/로 옮겨 적는다.
 * 이 파일을 고치면 그 스크립트를 다시 돌린다.
 */
                                 // 0 이상 1 미만

// state에서 이어서 뽑는 난수. 다 뽑은 뒤 state()로 다음 상태를 읽어 게임 상태에 넣어 둔다.
// (훅의 reducer가 같은 상태로 두 번 불려도 같은 결과가 나오게, 난수 위치를 숫자로 들고 다닌다)
export function randAt(state        )                                      {
  let a = state >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { rand, state: () => a };
}

// seed: 0 이상 2^32 미만의 정수
export function seededRand(seed        )       {
  return randAt(seed).rand;
}

// 서버에 닿지 못했을 때 쓸 씨앗 (그 판은 순위에 기록되지 않는다)
export function localSeed()         {
  return Math.floor(Math.random() * 4294967296);
}
