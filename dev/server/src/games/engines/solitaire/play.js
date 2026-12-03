// 자동 생성 파일입니다. 직접 고치지 마세요.
// 원본: dev/app/src/games/solitaire/play.ts
// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs
/*
 * [play.ts] 카드 쌓기 상태 바꾸기(reducer)와 한 수 기록 (React 없음)
 *
 *  - use_solitaire.ts가 useReducer로 쓴다. 서버 시험도 이 파일의 사본으로 앱 기록과 서버 계산이 같은지 확인한다.
 *  - 판을 바꾼 동작(누르기·끌어 놓기·힌트·자동 채우기·되돌리기)만 시간(t, ms, 멈춘 시간 뺌)과 함께 적는다.
 *  - 난수는 판을 나눌 때만 쓴다. 순위는 다 모은 시간이 짧은 순이다 (모드마다 따로).
 */
import { encodeSolitaire } from '../shared/play_codes.js';
import { newRec, push, withRand } from '../shared/play_record.js';
import { undo } from './engine.js';
import { autoFinishGame, dropGame, hintGame, isStuck, isWon, newGame, tapGame } from './modes.js';

                                                                                                               
                                 
                                                               
                                                                  
                                                           
                                                      
                               
                               
                               
                    
                        
                           
                     
                       

export const SOLITAIRE_EMPTY                 = { game: null, paused: false, seconds: 0, laugh: false, rec: newRec(0) };

export function solitaireOver(g      ) {
  return isWon(g) || isStuck(g);
}

// 판을 바꾸는 동작 하나 (서버 replay도 같은 순서로 부른다)
export function applySolitaire(g      , a                 )       {
  if (a.type === 'undo') return undo(g);
  if (a.type === 'hint') return hintGame(g);
  if (a.type === 'auto') return autoFinishGame(g);
  if (a.type === 'tap') return tapGame(g, a.pile, a.index);
  return dropGame(g, a.from, a.to);
}

export function solitaireReducer(s                , a                     )                 {
  if (a.type === 'start') {
    const { value, rs } = withRand(newRec(a.seed), (r) => newGame(a.mode, a.option, r));
    return { ...SOLITAIRE_EMPTY, game: value, rec: { rs, log: null } };
  }
  if (a.type === 'choose') return SOLITAIRE_EMPTY;
  if (a.type === 'load') return { ...SOLITAIRE_EMPTY, game: a.game, rec: newRec(0) };
  if (a.type === 'endLaugh') return s.laugh ? { ...s, laugh: false } : s;
  if (!s.game) return s;
  // 막혔을 때도 되돌리기는 된다
  if (a.type === 'undo') {
    if (isWon(s.game) || s.paused) return s;
    const code = encodeSolitaire(a);
    const game = undo(s.game);
    return game === s.game || code === null ? s : { ...s, game, rec: push(s.rec, code, s.rec.rs, a.t) };
  }
  if (solitaireOver(s.game)) return s;
  if (a.type === 'togglePause') return { ...s, paused: !s.paused };
  if (a.type === 'pause') return s.paused ? s : { ...s, paused: true };
  if (s.paused) return s; // 멈춤 중에는 누르기·시간을 무시한다
  if (a.type === 'tick') return { ...s, seconds: s.seconds + 1 };
  const code = encodeSolitaire(a);
  if (code === null) return s; // 기록할 수 없는 동작은 하지 않는다 (앱과 서버 판이 어긋나지 않게)
  const game = applySolitaire(s.game, a);
  if (game === s.game) return s;
  return { ...s, game, laugh: s.laugh || game.good > s.game.good, rec: push(s.rec, code, s.rec.rs, a.t) };
}
