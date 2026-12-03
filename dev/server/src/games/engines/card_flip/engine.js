// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/card_flip/engine.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [engine.ts] 카드 뒤집기 게임 규칙 (React 없음)
 *
 * 역할
 *  - 판 크기, 카드 섞기, 뒤집기, 짝 확인만 한다.
 *  - 화면 그리기와 시간 흐름(틀린 카드를 다시 덮는 타이머)은 모른다. 그건 use_card_flip.ts와 화면(src/app/games/card_flip.tsx)이 맡는다.
 *  - 함수는 모두 "지금 상태를 받아 새 상태를 돌려준다". 받은 상태를 직접 바꾸지 않는다 (React 상태와 잘 맞게).
 *  - 난수는 밖에서 받는다(Rand). 시험할 때 고정값을 넣으면 매번 같은 순서로 섞인다.
 *
 * 카드: 처음 보이는 면은 모두 같은 하랑이, 뒤집으면 아이템. 장소마다 다른 것은 배경뿐이다 (shared/place_backgrounds.ts).
 * 시도 횟수는 화면에 보여 주기만 한다. 서버에 저장하거나 스탬프·포인트로 바꾸지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 */

                                      

// rows×cols. 휴대폰 세로 화면이라 세로 4줄로 둔다.
export const BOARD_SIZES                                                                                  = {
  '4x3': { label: '4×3 (6쌍)', rows: 4, cols: 3, pairs: 6 },
  '4x4': { label: '4×4 (8쌍)', rows: 4, cols: 4, pairs: 8 },
};

// 0 이상 1 미만의 수를 돌려주는 함수 (Math.random과 같은 모양)
                                

                       
                                                 
                 
 

                       
                  
               
                                                     
                                 
                               
 

// itemIds: 쓸 아이템 id 목록. 앞에서부터 판 크기의 쌍 수만큼 쓴다.
export function newGame(size           , itemIds                   , rand      )       {
  const pairs = BOARD_SIZES[size].pairs;
  const deck         = itemIds.slice(0, pairs).flatMap((id) => [
    { key: `${id}-a`, itemId: id },
    { key: `${id}-b`, itemId: id },
  ]);
  // 피셔-예이츠 섞기: 모든 순서가 같은 확률로 나온다
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return { size, deck, open: [], matched: [], moves: 0 };
}

export function isFaceUp(g      , index        )          {
  const card = g.deck[index];
  return !!card && (g.matched.includes(card.itemId) || g.open.includes(index));
}

export function isDone(g      )          {
  return g.deck.length > 0 && g.matched.length * 2 === g.deck.length;
}

// 두 장이 열려 있고 서로 다르면 true (화면이 잠깐 보여 준 뒤 hideOpen을 부른다)
export function isMismatch(g      )          {
  return g.open.length === 2;
}

// 카드 한 장 뒤집기. 뒤집을 수 없으면 받은 상태를 그대로 돌려준다.
//  - 두 번째 카드가 짝이면 바로 찾은 카드로 옮긴다 (open은 비운다).
//  - 짝이 아니면 open에 두 장을 남겨 둔다. 다시 덮는 것은 hideOpen.
export function flip(g      , index        )       {
  const card = g.deck[index];
  if (!card || g.open.length >= 2 || isFaceUp(g, index)) return g;

  const open = [...g.open, index];
  if (open.length < 2) return { ...g, open };

  const moves = g.moves + 1;
  const first = g.deck[open[0]];
  if (first.itemId === card.itemId) return { ...g, open: [], matched: [...g.matched, card.itemId], moves };
  return { ...g, open, moves };
}

// 틀린 두 장을 다시 덮는다
export function hideOpen(g      )       {
  return g.open.length === 0 ? g : { ...g, open: [] };
}
