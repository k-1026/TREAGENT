/*
 * [leaderboard.tsx] 순위표 목록 (각 게임 페이지의 순위표 shared/game_ranking.tsx가 쓴다)
 *
 *  - 서버 GET /games/board로 상위 10명과 내 순위를 받아 보여 준다. 다른 사람은 닉네임(없으면 "길동무")만 보인다.
 *  - 내가 10위 밖이면 목록 아래에 내 줄을 따로 보여 준다.
 *  - 점수 게임(테트리스·두더지·계단)은 점수, 시간 게임(짝 맞추기·사천성·카드 쌓기)은 다 깬 시간과 수를 보여 준다.
 * 문구는 [임시 문구] (창작, 팀 확인 전).
 */
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { Board, BoardRow, fetchBoard, Period } from '../../lib/games_api';
import { COLOR, pxBox } from '../../lib/theme';
import { recordText } from './board_labels';
import type { BoardGame } from './play_codes';
import { GAME_TEXT } from './game_text';

type Loaded = { key: string; board: Board | null; error: string | null };

const ERROR_TEXT: Record<string, string> = {
  UNAUTHORIZED: '로그인하면 순위를 볼 수 있어요.',
  AUTH_NOT_CONFIGURED: '지금은 순위를 볼 수 없어요.',
  NO_SERVER_URL: '서버 주소가 없어 순위를 볼 수 없어요.',
};

function Row({ game, row }: { game: BoardGame; row: BoardRow }) {
  return (
    <View style={[styles.row, row.me && styles.rowMe]} accessibilityLabel={`${row.rank}위 ${row.name} ${recordText(game, row)}`}>
      <Text style={[styles.rank, row.rank <= 3 && styles.rankTop]}>{row.rank}</Text>
      <Text style={styles.name} numberOfLines={1}>
        {row.name}
        {row.me ? ' (나)' : ''}
      </Text>
      <Text style={styles.value}>{recordText(game, row)}</Text>
    </View>
  );
}

// onMe: 불러온 뒤 내 줄(없으면 null)을 알려 준다. 순위 공유 카드(rank_share.tsx)가 쓴다
export function Leaderboard({
  game,
  mode,
  place,
  period,
  onMe,
}: {
  game: BoardGame;
  mode: string;
  place: string | null;
  period: Period;
  onMe?: (me: BoardRow | null) => void;
}) {
  const key = `${game}|${mode}|${place ?? ''}|${period}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // 부모가 매번 새 함수를 넘겨도 다시 불러오지 않게 ref에 담아 둔다
  const onMeRef = useRef(onMe);
  useEffect(() => {
    onMeRef.current = onMe;
  }, [onMe]);

  useEffect(() => {
    let alive = true;
    void fetchBoard(game, mode, place, period).then((r) => {
      if (!alive) return;
      setLoaded(r.ok ? { key, board: r.data, error: null } : { key, board: null, error: ERROR_TEXT[r.code] ?? '순위를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.' });
      onMeRef.current?.(r.ok ? r.data.me : null);
    });
    return () => {
      alive = false;
    };
  }, [key, game, mode, place, period]);

  if (!loaded || loaded.key !== key) {
    return (
      <View style={[pxBox(), styles.box, styles.center]}>
        <ActivityIndicator color={COLOR.red} />
      </View>
    );
  }
  if (loaded.error || !loaded.board) {
    return (
      <View style={[pxBox(), styles.box, styles.center]}>
        <Text style={styles.empty}>{loaded.error}</Text>
      </View>
    );
  }
  const { top, me } = loaded.board;
  const meOutside = me && !top.some((r) => r.me);
  return (
    <View style={[pxBox(), styles.box]}>
      {top.length === 0 ? (
        <Text style={styles.empty}>{place ? '아직 이 장소에서 남긴 기록이 없어요. 첫 기록을 남겨 보세요.' : '아직 기록이 없어요. 첫 기록을 남겨 보세요.'}</Text>
      ) : (
        top.map((r) => <Row key={r.rank} game={game} row={r} />)
      )}
      {meOutside ? (
        <>
          <Text style={styles.gap}>···</Text>
          <Row game={game} row={me} />
        </>
      ) : null}
      {!me && top.length > 0 ? <Text style={styles.hint}>{place ? '이 장소에 도착해서 한 판 하면 여기에 올라가요.' : '한 판 하면 내 순위가 보여요.'}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: 10, gap: 4, backgroundColor: COLOR.paper },
  center: { minHeight: 120, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 6 },
  rowMe: { backgroundColor: '#ffe1d6' },
  rank: { width: 28, fontSize: 16, fontWeight: '800', color: COLOR.muted, textAlign: 'center' },
  rankTop: { color: COLOR.red },
  name: { flex: 1, fontSize: 15, fontWeight: '700', color: COLOR.ink },
  value: { fontSize: 15, fontWeight: '800', color: COLOR.ink },
  empty: { ...GAME_TEXT.body, textAlign: 'center', padding: 12 },
  gap: { textAlign: 'center', color: COLOR.muted },
  hint: { ...GAME_TEXT.small, textAlign: 'center', paddingTop: 6 },
});
