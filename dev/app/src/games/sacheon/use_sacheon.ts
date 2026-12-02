/*
 * [use_sacheon.ts] 사천성 규칙(engine.ts)과 시간 흐름을 화면에 연결하는 훅
 *
 * 역할
 *  - 게임 상태를 들고 있고, 화면이 부를 동작(단계 고르기, 타일 누르기, 힌트, 멈춤, 판 바꾸기)을 준다.
 *  - 타이머 3개. 모두 조건이 맞는 동안에만 걸리고, 상태가 바뀌거나 화면이 사라지면 useEffect 정리 함수가 지운다.
 *    1) 걸린 시간: 하는 중일 때만 1초마다 1씩 센다 (멈춤·끝이면 멈춘다).
 *    2) 연결선: 짝을 지우면 LINK_MS 동안 이은 길을 보여 준 뒤 지운다.
 *    3) 웃기: 짝을 지우면 LAUGH_MS 동안 하랑이가 활짝 웃는다 (다 지운 뒤에는 계속 웃는다).
 *  - 다른 화면으로 가면 화면(app/games/sacheon.tsx)이 useFocusEffect로 pause를 부른다.
 *
 * 상태는 useReducer 하나로 다룬다. 타일을 아주 빠르게 눌러도 reducer는 늘 최신 상태를 받는다.
 * 쓰는 곳: src/app/games/sacheon.tsx
 */
import { useCallback, useEffect, useReducer } from 'react';
import { Game, isDone, Level, newGame, Rand, showHint, tap } from './engine';
import { ITEM_IDS } from './items';

const LINK_MS = 320; // 이은 선을 보여 주는 시간
const LAUGH_MS = 900; // 짝을 지우면 하랑이가 웃는 시간

export type Status = 'choose' | 'playing' | 'paused' | 'done';

type State = { game: Game | null; paused: boolean; seconds: number; laugh: boolean; showLink: boolean };
type Action =
  | { type: 'start'; level: Level; rand: Rand }
  | { type: 'tap'; index: number; rand: Rand }
  | { type: 'hint' }
  | { type: 'tick' }
  | { type: 'hideLink' }
  | { type: 'endLaugh' }
  | { type: 'togglePause' }
  | { type: 'pause' }
  | { type: 'choose' };

const EMPTY: State = { game: null, paused: false, seconds: 0, laugh: false, showLink: false };

function reducer(s: State, a: Action): State {
  if (a.type === 'start') return { ...EMPTY, game: newGame(a.level, ITEM_IDS, a.rand) };
  if (a.type === 'choose') return EMPTY;
  if (a.type === 'hideLink') return s.showLink ? { ...s, showLink: false } : s;
  if (a.type === 'endLaugh') return s.laugh ? { ...s, laugh: false } : s;
  if (!s.game || isDone(s.game)) return s;
  if (a.type === 'togglePause') return { ...s, paused: !s.paused };
  if (a.type === 'pause') return s.paused ? s : { ...s, paused: true };
  if (s.paused) return s; // 멈춤 중에는 누르기·시간을 무시한다
  if (a.type === 'tick') return { ...s, seconds: s.seconds + 1 };
  if (a.type === 'hint') {
    const game = showHint(s.game);
    return game === s.game ? s : { ...s, game };
  }
  const game = tap(s.game, a.index, a.rand);
  if (game === s.game) return s;
  const cleared = game.link !== s.game.link;
  return { ...s, game, laugh: cleared || s.laugh, showLink: cleared || s.showLink };
}

// rand: 시험할 때 고정 난수를 넣을 수 있게 밖에서 받는다
export function useSacheon(rand: Rand = Math.random) {
  const [{ game, paused, seconds, laugh, showLink }, dispatch] = useReducer(reducer, EMPTY);
  const status: Status = !game ? 'choose' : isDone(game) ? 'done' : paused ? 'paused' : 'playing';

  // 1) 걸린 시간
  useEffect(() => {
    if (status !== 'playing') return;
    const id = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(id);
  }, [status]);

  // 2) 연결선 (짝을 새로 지울 때마다 link.id가 바뀌어 시간을 다시 센다)
  const linkId = game?.link?.id ?? 0;
  useEffect(() => {
    if (!showLink) return;
    const t = setTimeout(() => dispatch({ type: 'hideLink' }), LINK_MS);
    return () => clearTimeout(t);
  }, [showLink, linkId]);

  // 3) 웃기
  useEffect(() => {
    if (!laugh) return;
    const t = setTimeout(() => dispatch({ type: 'endLaugh' }), LAUGH_MS);
    return () => clearTimeout(t);
  }, [laugh, linkId]);

  const start = useCallback((level: Level) => dispatch({ type: 'start', level, rand }), [rand]);
  const tapTile = useCallback((index: number) => dispatch({ type: 'tap', index, rand }), [rand]);
  const hint = useCallback(() => dispatch({ type: 'hint' }), []);
  const togglePause = useCallback(() => dispatch({ type: 'togglePause' }), []);
  const pause = useCallback(() => dispatch({ type: 'pause' }), []);
  const chooseAgain = useCallback(() => dispatch({ type: 'choose' }), []);

  return {
    game,
    status,
    seconds,
    link: showLink ? (game?.link ?? null) : null,
    laughing: laugh || status === 'done',
    start,
    tap: tapTile,
    hint,
    togglePause,
    pause,
    chooseAgain,
  };
}

export type SacheonControls = Pick<ReturnType<typeof useSacheon>, 'hint' | 'togglePause' | 'chooseAgain'>;
