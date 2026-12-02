/*
 * [games/board.tsx] 게임 순위표 (주소: /games/board?game=&mode=&place=&name=)
 *
 * 두 가지 대시보드를 한 화면에서 보여 준다 (2026-12-02 사용자 결정, 팀 확인 전)
 *  - 게임 주머니 순위표: place 없이. 모든 판이 들어간다.
 *  - 장소 순위표: place=장소id. 그 장소에 도착이 확인된 뒤 시작한 판만 들어간다 (서버가 판단).
 *  - 위에서 게임·모드·기간(이번 주 = 한국 시간 월요일 0시부터 / 전체)을 고른다.
 *
 * 들어오는 곳: 게임 주머니(/games)의 [순위표], 각 게임의 [순위 보기] (도착이 확인된 판이면 장소 순위로 열린다).
 * 순위는 보여 주기만 한다. 도장·포인트와 잇지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 * 문구는 [임시 문구] (창작, 팀 확인 전).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CONTENT } from '../../components/phone_column';
import { ScreenHead } from '../../components/screen_head';
import { stations } from '../../data/courseA';
import { BOARD_GAMES, byTime, gameName, isBoardGame, modeLabel, modesOf } from '../../games/shared/board_labels';
import { Leaderboard } from '../../games/shared/leaderboard';
import type { BoardGame } from '../../games/shared/play_codes';
import type { Period } from '../../lib/games_api';
import { COLOR, pxBox } from '../../lib/theme';

const PLACE_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/games'));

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

export default function GameBoardScreen() {
  const params = useLocalSearchParams<{ game?: string; mode?: string; place?: string; name?: string }>();
  const startGame: BoardGame = isBoardGame(params.game) ? params.game : 'tetris';
  const place = typeof params.place === 'string' && PLACE_PATTERN.test(params.place) ? params.place : null;
  const placeName = params.name ?? (place ? stations[place]?.name : undefined) ?? place ?? undefined;

  const [game, setGame] = useState<BoardGame>(startGame);
  const [modeByGame, setModeByGame] = useState<Partial<Record<BoardGame, string>>>(() =>
    typeof params.mode === 'string' && modesOf(startGame).includes(params.mode) ? { [startGame]: params.mode } : {},
  );
  const [period, setPeriod] = useState<Period>('week');
  const [atPlace, setAtPlace] = useState(place !== null);

  const modes = modesOf(game);
  const mode = modeByGame[game] ?? modes[0];
  const scopePlace = atPlace ? place : null;

  return (
    <View style={styles.safe}>
      <ScreenHead title="순위표" sub={scopePlace ? `${placeName} 순위` : '게임 주머니 순위'} backLabel="‹ 뒤로" onBack={goBack} />
      <ScrollView contentContainerStyle={[CONTENT, styles.scroll]}>
        {place ? (
          <View style={styles.row}>
            <Chip label="이 장소" on={atPlace} onPress={() => setAtPlace(true)} />
            <Chip label="모든 곳" on={!atPlace} onPress={() => setAtPlace(false)} />
          </View>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {BOARD_GAMES.map((g) => (
            <Chip key={g} label={gameName(g)} on={g === game} onPress={() => setGame(g)} />
          ))}
        </ScrollView>

        {modes.length > 1 ? (
          <View style={[styles.row, styles.wrap]}>
            {modes.map((m) => (
              <Chip key={m} label={modeLabel(game, m)} on={m === mode} onPress={() => setModeByGame((v) => ({ ...v, [game]: m }))} />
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

        <Leaderboard game={game} mode={mode} place={scopePlace} period={period} />
        <Text style={styles.foot}>점수는 서버가 한 판을 다시 계산해서 매겨요. 순위는 보여 주기만 하고 도장·포인트와는 상관없어요.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },
  scroll: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', gap: 8 },
  wrap: { flexWrap: 'wrap' },
  chip: { paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { fontSize: 14, fontWeight: '700', color: COLOR.ink },
  rule: { fontSize: 13, lineHeight: 19, color: COLOR.muted },
  foot: { fontSize: 12, lineHeight: 18, color: COLOR.muted },
});
