// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/shared/play_codes.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [play_codes.ts] 순위표용 "한 수 목록"의 숫자 뜻 (앱과 서버가 같이 쓴다)
 *
 *  - 앱 훅(play.ts)은 판에서 실제로 일어난 동작을 이 숫자로 적고, 서버(dev/server/src/games/replay.js)는 같은 숫자를 읽어 판을 다시 둔다.
 *  - 서버는 이 파일의 사본을 쓴다 (dev/server/scripts/copy_game_engines.mjs). 고치면 스크립트를 다시 돌린다.
 *  - 숫자를 바꾸면 예전 앱이 보낸 기록을 서버가 잘못 읽는다. 바꿀 때는 앱과 서버를 같이 배포한다.
 */

// 순위표에 있는 게임과 모드 (서버 board_rules.js와 같아야 한다)
export const BOARD_GAME_MODES = {
  tetris: ['default'],
  mole: ['default'],
  stairs: ['default'],
  card_flip: ['4x3', '4x4'],
  sacheon: ['easy', 'normal'],
  solitaire: ['klondike_1', 'klondike_3', 'spider_1', 'spider_2', 'freecell', 'pyramid', 'tripeaks'],
}         ;
                                                      

export const TETRIS = { left: 0, right: 1, rotate: 2, soft: 3, hard: 4, tick: 5, finishClear: 6 }         ;
export const MOLE = { tick: -1 }         ; // 0~8: 그 구멍 누르기
export const STAIRS = { left: -1, right: -2, maxDtMs: 50 }         ; // 1~50: 화면 한 장(ms)
export const CARD_FLIP = { mismatchMs: 400 }         ; // 0 이상: 그 칸 뒤집기
export const SACHEON = { hint: -1 }         ; // 0 이상: 그 칸 누르기

// 카드 쌓기: 동작 하나를 숫자 하나로
//   힌트 -1, 자동 채우기 -2, 되돌리기 -3
//   누르기 = 더미 × 1000 + (카드 번호 + 1)                    (0 이상. 빈 자리는 카드 번호 -1 → +0)
//   끌어 놓기 = -(1,000,000,000 + 출발 더미 × 10,000,000 + (출발 카드 번호 + 1) × 100 + 도착 더미) (-1,000,000,000 이하)
export const SOLITAIRE = { hint: -1, auto: -2, undo: -3 }         ;
const MAX_PILE = 99;
const MAX_INDEX = 998;

                             
                    
                    
                    
                                                
                                                                        

const okPile = (p        ) => Number.isInteger(p) && p >= 0 && p <= MAX_PILE;
const okIndex = (i        ) => Number.isInteger(i) && i >= -1 && i <= MAX_INDEX;

export function encodeSolitaire(a                 )                {
  if (a.type === 'hint') return SOLITAIRE.hint;
  if (a.type === 'auto') return SOLITAIRE.auto;
  if (a.type === 'undo') return SOLITAIRE.undo;
  if (a.type === 'tap') return okPile(a.pile) && okIndex(a.index) ? a.pile * 1000 + (a.index + 1) : null;
  if (!okPile(a.from.pile) || !okIndex(a.from.index) || !okPile(a.to)) return null;
  return -(1_000_000_000 + a.from.pile * 10_000_000 + (a.from.index + 1) * 100 + a.to);
}

export function decodeSolitaire(code        )                         {
  if (!Number.isInteger(code)) return null;
  if (code === SOLITAIRE.hint) return { type: 'hint' };
  if (code === SOLITAIRE.auto) return { type: 'auto' };
  if (code === SOLITAIRE.undo) return { type: 'undo' };
  if (code >= 0) {
    const pile = Math.floor(code / 1000);
    const index = (code % 1000) - 1;
    return okPile(pile) && okIndex(index) ? { type: 'tap', pile, index } : null;
  }
  const v = -code - 1_000_000_000;
  if (v < 0) return null;
  const fromPile = Math.floor(v / 10_000_000);
  const fromIndex = Math.floor((v % 10_000_000) / 100) - 1;
  const to = v % 100;
  return okPile(fromPile) && okIndex(fromIndex) && okPile(to) ? { type: 'drop', from: { pile: fromPile, index: fromIndex }, to } : null;
}

// 카드 쌓기 모드 이름 ↔ (모드, 선택값)
export function solitaireModeKey(mode        , option        )         {
  if (mode === 'klondike') return option === 3 ? 'klondike_3' : 'klondike_1';
  if (mode === 'spider') return option === 2 ? 'spider_2' : 'spider_1';
  return mode;
}
export function solitaireModeOf(key        )                                                                                               {
  switch (key) {
    case 'klondike_1': return { mode: 'klondike', option: 1 };
    case 'klondike_3': return { mode: 'klondike', option: 3 };
    case 'spider_1': return { mode: 'spider', option: 1 };
    case 'spider_2': return { mode: 'spider', option: 2 };
    case 'freecell': return { mode: 'freecell', option: 0 };
    case 'pyramid': return { mode: 'pyramid', option: 0 };
    case 'tripeaks': return { mode: 'tripeaks', option: 0 };
    default: return null;
  }
}
