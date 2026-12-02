/*
 * [games/guide.tsx] 게임 페이지: 설명과 순위표 (주소: /games/guide?game=게임id, 장소는 &place=장소id&name=이름, 모드는 &mode=, 모든 곳 순위 먼저는 &at=all)
 *
 * 게임을 시작하기 전에 보는 화면이다 (2026-12-02 사용자 요청, 팀 확인 전 [확인 필요]).
 *  - 위: 게임 아이콘·이름·한 줄 설명 (게임 주머니 목록 GAMES와 같다)
 *  - 가운데: 목표, 하는 법, 고를 수 있는 모드, 조작, 점수 매기는 법 (shared/game_guides.ts)
 *  - 아래: 이 게임 순위표 (모드·이번 주/전체·장소를 고른다, shared/game_ranking.tsx)
 *    2026-12-02 사용자 요청 (팀 확인 전): 순위표는 따로 모아 보는 화면 없이 각 게임 페이지 안에서만 보여 준다.
 *  - 버튼: [시작하기] → 게임 화면
 *
 * 들어오는 곳: 게임 주머니(/games)의 게임 칸, 각 게임의 [순위 보기] (게임 화면을 이 화면으로 바꾼다, shared/use_board_play.ts).
 * 예전 순위표 주소(/games/board?game=)는 이 화면으로 넘어온다 (app/games/board.tsx).
 * [시작하기]는 이 화면을 게임 화면으로 바꾼다(replace). 그래서 게임에서 뒤로 가면 설명 화면이 아니라 들어온 곳으로 돌아간다.
 * 순위는 보여 주기만 한다. 도장·포인트와 잇지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 * 문구는 [임시 문구] (창작, 팀 확인 전).
 */
import { Href, router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { CONTENT } from '../../components/phone_column';
import { ScreenHead } from '../../components/screen_head';
import { byTime, gameName, isBoardGame } from '../../games/shared/board_labels';
import { GAME_GUIDES } from '../../games/shared/game_guides';
import { HaraFace } from '../../games/shared/hara_face';
import { GameRanking } from '../../games/shared/game_ranking';
import { stations } from '../../data/courseA';
import { COLOR, pxBox } from '../../lib/theme';
import { GAMES } from './index';
import { useNavSpace } from '../../games/shared/nav_space';

const PLACE_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/games'));

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={[pxBox(), styles.section]}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Lines({ items, numbered }: { items: string[]; numbered?: boolean }) {
  return (
    <View style={styles.lines}>
      {items.map((t, i) => (
        <View key={t} style={styles.line}>
          <Text style={styles.mark}>{numbered ? `${i + 1}.` : '·'}</Text>
          <Text style={[styles.text, styles.grow]}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

export default function GameGuideScreen() {
  const nav = useNavSpace(); // 아래 네비게이션 바 자리 (games/shared/nav_space.ts)
  const params = useLocalSearchParams<{ game?: string; place?: string; name?: string; mode?: string; at?: string }>();
  const game = isBoardGame(params.game) ? params.game : null;
  const place = typeof params.place === 'string' && PLACE_PATTERN.test(params.place) ? params.place : null;
  const name = typeof params.name === 'string' ? params.name : null;

  if (!game) {
    return (
      <View style={[styles.safe, { paddingBottom: nav }]}>
        <ScreenHead title="게임 설명" backLabel="‹ 뒤로" onBack={goBack} />
        <View style={[CONTENT, styles.empty]}>
          <Text style={styles.text}>어떤 게임인지 찾지 못했어요.</Text>
          <Pressable accessibilityRole="button" onPress={() => router.replace('/games')} style={[pxBox(), styles.btn2]}>
            <Text style={styles.btn2Text}>게임 주머니로 가기</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const item = GAMES.find((g) => g.id === game);
  const guide = GAME_GUIDES[game];

  const query = () => {
    const q = new URLSearchParams();
    if (place) q.set('place', place);
    if (name) q.set('name', name);
    const s = q.toString();
    return s ? `?${s}` : '';
  };
  const start = () => router.replace(`/games/${game}${query()}` as Href);

  return (
    <View style={[styles.safe, { paddingBottom: nav }]}>
      <ScreenHead title={gameName(game)} sub="시작하기 전에 읽어 보세요" backLabel="‹ 뒤로" onBack={goBack} />
      <ScrollView contentContainerStyle={[CONTENT, styles.scroll]}>
        <View style={styles.top}>
          {item?.icon ? (
            <Image source={item.icon} style={styles.icon} accessibilityIgnoresInvertColors />
          ) : (
            <View style={styles.face}>
              <HaraFace size={56} mood="laugh" />
            </View>
          )}
          <Text style={styles.goal}>{guide.goal}</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={start}
          style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), styles.btn, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.btnText}>시작하기</Text>
        </Pressable>

        <Section title="이렇게 해요">
          <Lines items={guide.steps} numbered />
        </Section>

        {guide.modes ? (
          <Section title="고를 수 있어요 (게임 안에서 골라요)">
            {guide.modes.map((m) => (
              <View key={m.name} style={styles.mode}>
                <Text style={styles.modeName}>{m.name}</Text>
                <Text style={styles.text}>{m.text}</Text>
              </View>
            ))}
          </Section>
        ) : null}

        <Section title="조작">
          <Lines items={guide.controls} />
        </Section>

        <Section title="점수와 순위">
          <Text style={styles.text}>{guide.score}</Text>
          <Text style={styles.small}>
            {byTime(game) ? '순위표에는 끝까지 깬 판만 올라가요.' : '순위표는 점수가 높은 순이에요.'} 점수는 서버가 한 판을 다시 계산해서 매기고,
            도장·포인트와는 상관없어요.
          </Text>
        </Section>

        <Section title="순위표">
          <GameRanking
            key={game}
            game={game}
            place={place}
            placeName={name ?? (place ? stations[place]?.name : undefined)}
            startMode={typeof params.mode === 'string' ? params.mode : undefined}
            startAll={params.at === 'all'}
          />
        </Section>

        <Pressable
          accessibilityRole="button"
          onPress={start}
          style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), styles.btn, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.btnText}>시작하기</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },
  scroll: { padding: 16, gap: 12 },
  empty: { padding: 16, gap: 12, alignItems: 'center' },
  top: { alignItems: 'center', gap: 10, paddingVertical: 4 },
  icon: { width: 88, height: 88, borderRadius: 10, borderWidth: 1.5, borderColor: COLOR.ink },
  face: { width: 88, height: 88, borderRadius: 10, backgroundColor: COLOR.red, alignItems: 'center', justifyContent: 'center' },
  goal: { fontSize: 16, fontWeight: '700', color: COLOR.ink, textAlign: 'center', lineHeight: 23 },
  section: { padding: 14, gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLOR.ink },
  lines: { gap: 6 },
  line: { flexDirection: 'row', gap: 6 },
  mark: { width: 18, fontSize: 14, lineHeight: 20, fontWeight: '700', color: COLOR.red },
  grow: { flex: 1 },
  text: { fontSize: 14, lineHeight: 20, color: COLOR.ink },
  small: { fontSize: 12, lineHeight: 18, color: COLOR.muted },
  mode: { gap: 2 },
  modeName: { fontSize: 14, fontWeight: '700', color: COLOR.ink },
  btn: { alignItems: 'center', paddingVertical: 12 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  btn2: { alignItems: 'center', paddingVertical: 9, paddingHorizontal: 16 },
  btn2Text: { color: COLOR.ink, fontSize: 14, fontWeight: '700' },
});
