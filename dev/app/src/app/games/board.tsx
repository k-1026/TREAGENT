/*
 * [games/board.tsx] 예전 순위표 주소 (/games/board?game=&mode=&place=&name=) → 게임 페이지로 넘긴다
 *
 * 2026-12-02 사용자 요청 (팀 확인 전): 순위표는 따로 모아 보는 화면 없이, 각 게임 페이지(/games/guide) 안에서만 보여 준다.
 *  - 여러 게임을 한 화면에서 고르던 순위표 화면은 없앴다. 고르기 부분은 shared/game_ranking.tsx로 옮겼다.
 *  - 이 파일은 예전 주소로 들어와도 길을 잃지 않게 남겨 둔다. game이 있으면 그 게임 페이지로, 없으면 게임 주머니로 간다.
 *  - 파일을 지울지는 팀 확인 후 정한다 [결정 필요].
 */
import { Href, Redirect, useLocalSearchParams } from 'expo-router';
import { isBoardGame } from '../../games/shared/board_labels';

export default function OldBoardRedirect() {
  const params = useLocalSearchParams<{ game?: string; mode?: string; place?: string; name?: string }>();
  if (!isBoardGame(params.game)) return <Redirect href="/games" />;
  const q = new URLSearchParams({ game: params.game });
  for (const k of ['mode', 'place', 'name'] as const) {
    const v = params[k];
    if (typeof v === 'string' && v) q.set(k, v);
  }
  return <Redirect href={`/games/guide?${q.toString()}` as Href} />;
}
