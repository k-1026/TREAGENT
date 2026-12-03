/*
 * [game_ranking.tsx] 한 게임의 순위표 (게임 설명 페이지 app/games/guide.tsx 안에 들어간다)
 *
 * 2026-12-02 사용자 요청 (팀 확인 전): 순위표는 따로 모아 보는 화면 없이, 각 게임 페이지 안에서만 그 게임 순위를 보여 준다.
 *  - 게임은 정해져 있다. 위에서 모드(있을 때)·기간(이번 주 = 한국 시간 월요일 0시부터 / 전체)을 고른다.
 *  - 장소에서 열었으면(place) "이 장소 / 모든 곳"을 고를 수 있다. 이 장소 순위는 도착이 확인된 뒤 시작한 판만 센다 (서버가 판단).
 *  - 목록은 shared/leaderboard.tsx (서버 GET /games/board).
 *  - 내 기록이 있으면 아래에 내 순위 카드와 [내 순위 공유하기]를 보여 준다 (shared/rank_share.tsx, 2026-12-02 사용자 요청).
 * 예전 순위표 화면(app/games/board.tsx)의 고르기 부분을 옮겨 왔다.
 * 순위는 보여 주기만 한다. 도장·포인트와 잇지 않는다 (dev/CLAUDE.md 절대 규칙 3). 문구는 [임시 문구] (창작, 팀 확인 전).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import type { BoardRow, Period } from '../../lib/games_api';
import { COLOR, pxBox } from '../../lib/theme';
import { byTime, modeLabel, modesOf } from './board_labels';
import { Leaderboard } from './leaderboard';
import { RankShare } from './rank_share';
import type { BoardGame } from './play_codes';

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [pxBox(on ? COLOR.red : COLOR.paper, on ? COLOR.redDark : COLOR.ink), styles.chip, pressed && { opacity: 0.85 }]}
    >
      <Text style={[styles.chipText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function GameRanking({
  game,
  place,
  placeName,
  startMode,
  startAll,
}: {
  game: BoardGame;
  place: string | null; // 검사를 마친 장소 id만 넘긴다
  placeName?: string;
  startMode?: string; // 처음 고를 모드 (게임에서 [순위 보기]로 왔을 때 방금 한 모드)
  startAll?: boolean; // 장소에서 열었어도 "모든 곳"을 먼저 보여 줄 때 (도착 확인이 안 된 판)
}) {
  const modes = modesOf(game);
  const [mode, setMode] = useState(() => (startMode && modes.includes(startMode) ? startMode : modes[0]));
  const [period, setPeriod] = useState<Period>('week');
  const [atPlace, setAtPlace] = useState(place !== null && !startAll);
  const scopePlace = atPlace ? place : null;
  // 내 줄: 지금 고른 조건(key)으로 불러온 것만 쓴다. 조건을 바꾸면 새로 불러올 때까지 공유 카드를 숨긴다
  const key = `${mode}|${scopePlace ?? ''}|${period}`;
  const [mine, setMine] = useState<{ key: string; me: BoardRow | null } | null>(null);
  const me = mine?.key === key ? mine.me : null;

  return (
    <View style={styles.wrap}>
      {place ? (
        <View style={styles.row}>
          <Chip label={placeName ?? '이 장소'} on={atPlace} onPress={() => setAtPlace(true)} />
          <Chip label="모든 곳" on={!atPlace} onPress={() => setAtPlace(false)} />
        </View>
      ) : null}

      {modes.length > 1 ? (
        <View style={[styles.row, styles.wrapRow]}>
          {modes.map((m) => (
            <Chip key={m} label={modeLabel(game, m)} on={m === mode} onPress={() => setMode(m)} />
          ))}
        </View>
      ) : null}

      <View style={styles.row}>
        <Chip label="이번 주" on={period === 'week'} onPress={() => setPeriod('week')} />
        <Chip label="전체" on={period === 'all'} onPress={() => setPeriod('all')} />
      </View>

      <Text style={styles.rule}>
        {byTime(game) ? '끝까지 깬 판만, 걸린 시간이 짧은 순이에요.' : '점수가 높은 순이에요.'}
        {scopePlace ? ' 이 장소에 도착한 뒤 시작한 판만 세요.' : ''}
        {period === 'week' ? ' 이번 주는 월요일 0시부터예요.' : ''}
      </Text>

      <Leaderboard game={game} mode={mode} place={scopePlace} period={period} onMe={(row) => setMine({ key, me: row })} />
      {me ? <RankShare game={game} mode={mode} period={period} placeName={scopePlace ? (placeName ?? '이 장소') : null} me={me} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  wrapRow: { flexWrap: 'wrap' },
  chip: { paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { fontSize: 14, fontWeight: '700', color: COLOR.ink },
  rule: { fontSize: 13, lineHeight: 19, color: COLOR.muted },
});
