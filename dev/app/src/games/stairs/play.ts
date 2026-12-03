/*
 * [play.ts] 계단 오르기 상태 바꾸기(reducer)와 한 수 기록 (React 없음)
 *
 *  - use_stairs.ts가 useReducer로 쓴다. 서버 시험도 이 파일의 사본으로 앱 기록과 서버 계산이 같은지 확인한다.
 *  - 화면 한 장(frame)의 시간은 정수 ms(1~50)로만 받는다. 서버가 같은 값으로 다시 계산해야 해서 소수를 쓰지 않는다.
 *  - 시작 전(ready)에 왼쪽·오른쪽을 눌러도 판이 시작되지 않는다. 화면이 서버 씨앗을 받은 뒤 start를 부른다.
 */
import { STAIRS } from '../shared/play_codes';
import { newRec, push, Rec, withRand } from '../shared/play_record';
import { Dir, frame, Game, newGame, step } from './engine';

export type Status = 'ready' | 'playing' | 'paused' | 'over';
export type StairsState = { game: Game; status: Status; best: number; rec: Rec };
export type StairsAction =
  | { type: 'start'; seed: number }
  | { type: 'step'; d: Dir }
  | { type: 'frame'; ms: number }
  | { type: 'togglePause' }
  | { type: 'pause' }
  | { type: 'best'; value: number };

export function initStairs(seed: number, best = 0): StairsState {
  const { value, rs } = withRand(newRec(seed), (r) => newGame(r));
  return { game: value, status: 'ready', best, rec: { rs, log: null } };
}

export function stairsReducer(s: StairsState, a: StairsAction): StairsState {
  switch (a.type) {
    case 'start':
      return { ...initStairs(a.seed, s.best), status: 'playing' };
    case 'best':
      return { ...s, best: Math.max(s.best, a.value) };
    case 'togglePause':
      if (s.status === 'playing') return { ...s, status: 'paused' };
      if (s.status === 'paused') return { ...s, status: 'playing' };
      return s;
    case 'pause':
      return s.status === 'playing' ? { ...s, status: 'paused' } : s;
    case 'step': {
      if (s.status !== 'playing') return s; // 시작 전·멈춤·끝에서는 무시한다
      const { value: game, rs } = withRand(s.rec, (r) => step(s.game, a.d, r));
      if (game === s.game) return s;
      return { ...s, game, rec: push(s.rec, a.d === -1 ? STAIRS.left : STAIRS.right, rs) };
    }
    case 'frame': {
      if (s.status !== 'playing') return s;
      const ms = Math.round(a.ms);
      if (ms < 1 || ms > STAIRS.maxDtMs) return s;
      const game = frame(s.game, ms / 1000);
      const rec = push(s.rec, ms);
      if (!game.over) return { ...s, game, rec };
      // 끝날 때 응원 배너를 지운다 (게임 오버 화면에 남지 않게)
      return { game: { ...game, cheer: null }, status: 'over', best: Math.max(s.best, game.score), rec };
    }
  }
}
