// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/card_flip/play.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [play.ts] 카드 뒤집기 상태 바꾸기(reducer)와 한 수 기록 (React 없음)
 *
 *  - use_card_flip.ts가 useReducer로 쓴다. 서버 시험도 이 파일의 사본으로 앱 기록과 서버 계산이 같은지 확인한다.
 *  - 뒤집기마다 판 시작 후 흐른 시간(t, ms)을 함께 적는다. 순위는 다 찾은 시간이 짧은 순이다.
 *  - 그림 목록(itemIds)은 화면 쪽(items.ts)이 넘긴다. 이 파일은 그림 파일을 모른다 (서버도 쓰므로).
 *  - 틀린 두 장 덮기(hide)는 기록하지 않는다. 서버는 0.4초가 지났는지만 보고 스스로 덮는다.
 */
import { newRec, push, withRand } from '../shared/play_record.js';
import { flip, hideOpen, newGame } from './engine.js';

                                                                             // game null = 판 크기를 고르는 중
                            
                                                                                
                                              
                    
                        
                       

export const CARD_FLIP_EMPTY                = { game: null, laugh: false, rec: newRec(0) };

export function cardFlipReducer(s               , a                )                {
  if (a.type === 'start') {
    const { value, rs } = withRand(newRec(a.seed), (r) => newGame(a.size, a.itemIds, r));
    return { game: value, laugh: false, rec: { rs, log: null } };
  }
  if (a.type === 'choose') return CARD_FLIP_EMPTY;
  if (a.type === 'endLaugh') return s.laugh ? { ...s, laugh: false } : s;
  if (!s.game) return s;
  if (a.type === 'hide') {
    const game = hideOpen(s.game);
    return game === s.game ? s : { ...s, game };
  }
  const game = flip(s.game, a.index);
  if (game === s.game) return s;
  const found = game.matched.length > s.game.matched.length;
  return { game, laugh: found || s.laugh, rec: push(s.rec, a.index, s.rec.rs, a.t) };
}
