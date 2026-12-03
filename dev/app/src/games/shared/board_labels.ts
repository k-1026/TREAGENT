/*
 * [board_labels.ts] 순위표 화면에 보이는 게임·모드 이름과 기록 글자
 *
 *  - 게임 이름은 게임 주머니 목록(app/games/index.tsx GAMES)을 그대로 쓴다.
 *  - 모드 이름은 각 게임의 규칙 파일(판 크기·단계·카드 쌓기 모드)에서 가져온다.
 *  - 줄 세우는 기준: 테트리스·계단·두더지는 점수, 나머지는 다 깬 시간 (서버 board_rules.js와 같다).
 */
import { GAMES } from '../../app/games';
import { BOARD_SIZES, BoardSize } from '../card_flip/engine';
import { Level, LEVELS } from '../sacheon/engine';
import { MODES } from '../solitaire/modes';
import { BOARD_GAME_MODES, BoardGame, solitaireModeOf } from './play_codes';

export const BOARD_GAMES = Object.keys(BOARD_GAME_MODES) as BoardGame[];

export const isBoardGame = (v: unknown): v is BoardGame => typeof v === 'string' && Object.hasOwn(BOARD_GAME_MODES, v);
export const modesOf = (g: BoardGame): readonly string[] => BOARD_GAME_MODES[g];
export const byTime = (g: BoardGame) => g === 'card_flip' || g === 'sacheon' || g === 'solitaire';

export function gameName(g: BoardGame): string {
  return GAMES.find((x) => x.id === g)?.name ?? g;
}

export function modeLabel(g: BoardGame, mode: string): string {
  if (g === 'card_flip') return BOARD_SIZES[mode as BoardSize]?.label ?? mode;
  if (g === 'sacheon') return LEVELS[mode as Level]?.label.split(' · ')[0] ?? mode;
  if (g === 'solitaire') {
    const m = solitaireModeOf(mode);
    const info = m ? MODES.find((x) => x.mode === m.mode) : undefined;
    if (!m || !info) return mode;
    return info.options.length > 1 ? `${info.name} ${info.options.find((o) => o.value === m.option)?.label ?? ''}`.trim() : info.name;
  }
  return '';
}

// 63500 → "1:03.5"
export function formatMs(ms: number): string {
  const tenths = Math.floor(ms / 100);
  const m = Math.floor(tenths / 600);
  const s = Math.floor((tenths % 600) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenths % 10}`;
}

export function recordText(g: BoardGame, row: { score: number; durationMs: number; moves: number }): string {
  return byTime(g) ? `${formatMs(row.durationMs)} · ${row.moves}수` : `${row.score}점`;
}
