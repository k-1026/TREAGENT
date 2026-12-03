/*
 * [games/index.tsx] 게임 모음 (주소: /games, 장소 배경을 넘기려면 /games?place=장소id)
 *
 * 하랑이 미니 게임 6개를 한 곳에 모아 보여 준다. 만든 게임만 누를 수 있고, 나머지는 "준비 중"으로 흐리게 보인다.
 * 게임 코드는 src/games/<게임>/, 화면은 src/app/games/<게임>.tsx 에 둔다 (게임마다 같은 짜임).
 *
 * 게임 칸을 누르면 먼저 게임 페이지(/games/guide?game=, 설명과 그 게임 순위표)로 가고, 거기서 [시작하기]로 게임을 연다.
 * 순위표는 각 게임 페이지 안에서만 보여 준다. 이 목록 머리글의 [순위표] 버튼은 뺐다 (2026-12-02 사용자 요청, 팀 확인 전).
 * 들어오는 곳: 주머니(/pouch)의 "놀거리 → 게임 주머니" 칸. 뒤로 가면 주머니로 돌아간다.
 * 화면 이름 "게임 주머니"는 팀 확인 전 [확인 필요]
 * GAMES는 주머니 칸의 개수 안내(pouch.tsx)도 함께 쓴다. 게임을 열면 ready만 바꾸면 된다.
 * [창작] 계단 게임 이름 후보 2개: ① 하랑이 계단 오르기 ② 한 칸 더 하랑이 — 팀 결정 전이라 지금은 "계단 오르기"로 둔다.
 * [창작] 두더지잡기 이름 후보 2개: ① 쏙쏙 하랑이 ② 하랑이 두더지잡기 — 팀 결정 전이라 지금은 "쏙쏙 하랑이"로 둔다.
 * 사천성: 2026-12-02 사용자 요청으로 "사천왕" 자리를 짝 잇기 타일 게임(사천성)으로 만들었다.
 * 아이콘: 게임마다 그 게임 판 모습을 줄인 그림을 쓴다 (assets/games/game_icon_<id>_v1.png,
 *   dev/app/scripts/make_game_icons.py로 기존 그림을 합성해 만듦). 2026-12-02 사용자 요청, 팀 확인 전 [확인 필요].
 *   아이콘이 없는 게임은 전처럼 하랑이 얼굴(HaraFace)을 보여 준다.
 */
import { Href, router, useLocalSearchParams } from 'expo-router';
import { Image, ImageSourcePropType, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { CONTENT } from '../../components/phone_column';
import { ScreenHead } from '../../components/screen_head';
import { HaraFace } from '../../games/shared/hara_face';
import { COLOR, pxBox } from '../../lib/theme';
import { useNavSpace } from '../../games/shared/nav_space';
import { GAME_TEXT } from '../../games/shared/game_text';

// desc의 \n은 목록 카드에서 줄을 바꿀 자리 (화면 폭과 상관없이 같은 곳에서 끊기게, 2026-12-03 사용자 요청)
type GameItem = { id: string; name: string; desc: string; ready: boolean; icon?: ImageSourcePropType };

// 순서 = 목록에 보이는 순서. 2026-12-02 사용자 요청으로 계단 오르기를 맨 앞에 둔다 (팀 확인 전)
export const GAMES: GameItem[] = [
  { id: 'stairs', name: '대프리카 오르기', desc: '다음 계단 쪽을 눌러 하랑이와 올라요', ready: true, icon: require('../../../assets/games/game_icon_stairs_v1.png') },
  { id: 'tetris', name: '하랑이 테트리스', desc: '줄을 채우면 하랑이가\n활짝 웃어요', ready: true, icon: require('../../../assets/games/game_icon_tetris_v1.png') },
  { id: 'mole', name: '하랑이 숨바꼭질', desc: '구멍에서 나온\n하랑이를 눌러요', ready: true, icon: require('../../../assets/games/game_icon_mole_v1.png') },
  // [창작] 이름 후보 ① 하랑이 사천성 ② 길 잇는 하랑이, 설명 후보 ① 같은 그림을 두 번까지 꺾어 이어요 ② 길이 닿는 같은 그림을 찾아 지워요 — 팀 결정 전이라 ①로 둔다
  { id: 'sacheon', name: '대프리카 사천성', desc: '같은 그림을 두 번까지\n꺾어 이어요', ready: true, icon: require('../../../assets/games/game_icon_sacheon_v1.png') },
  // [창작] 이름 후보 ① 카드 뒤집기 ② 하랑이 짝맞추기, 설명 후보 ① 같은 그림 두 장을 찾아요 ② 하랑이 카드를 뒤집어 짝을 맞춰요 — 팀 결정 전이라 ①로 둔다
  { id: 'card_flip', name: '대프리카 창고 정리', desc: '같은 그림 두 장을 찾아요', ready: true, icon: require('../../../assets/games/game_icon_card_flip_v1.png') },
  // [창작] 이름 후보 ① 하랑이 카드 쌓기 ② 하랑이 솔리테어, 설명 후보 ① 카드를 차례대로 모아요 ② 하랑이와 카드를 한 줄씩 정리해요
  //   — 2026-12-02 사용자가 ①을 골랐다 (팀 확인 전).
  { id: 'solitaire', name: '혼자 카드놀이', desc: '카드를 차례대로 모아요', ready: true, icon: require('../../../assets/games/game_icon_solitaire_v1.png') },
];

// 주머니에서 들어오므로, 기록이 없으면(주소로 바로 연 경우) 주머니로 보낸다
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/pouch'));

export default function GamesScreen() {
  const nav = useNavSpace(); // 아래 네비게이션 바 자리 (games/shared/nav_space.ts)
  const { place } = useLocalSearchParams<{ place?: string }>();

  const open = (g: GameItem) => {
    // 게임을 바로 열지 않고 설명 페이지(guide.tsx)를 먼저 보여 준다 (2026-12-02 사용자 요청, 팀 확인 전)
    const path = `/games/guide?game=${g.id}${place ? `&place=${encodeURIComponent(place)}` : ''}`;
    router.push(path as Href);
  };

  return (
    <View style={[styles.safe, { paddingBottom: nav }]}>
      <ScreenHead title="게임 주머니" sub="하랑이와 잠깐 쉬어 가요" backLabel="‹ 뒤로" onBack={goBack} />
      <ScrollView contentContainerStyle={[CONTENT, styles.list]}>
        {GAMES.map((g) => (
          <Pressable
            key={g.id}
            accessibilityRole="button"
            accessibilityState={{ disabled: !g.ready }}
            disabled={!g.ready}
            onPress={() => open(g)}
            style={({ pressed }) => [pxBox(), styles.item, !g.ready && styles.off, pressed && { opacity: 0.85 }]}
          >
            {g.icon ? (
              <Image source={g.icon} style={styles.icon} accessibilityIgnoresInvertColors />
            ) : (
              <View style={styles.face}>
                <HaraFace size={40} mood={g.ready ? 'laugh' : 'normal'} />
              </View>
            )}
            <View style={styles.texts}>
              <Text style={styles.name}>{g.name}</Text>
              <Text style={styles.desc} lineBreakStrategyIOS="hangul-word">
                {g.desc}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },
  // 정사각형 카드 2열. 목록이 화면보다 짧으면 세로 가운데에 놓고, 홀수 개면 마지막 카드는 가운데에 온다
  // 위 여백(paddingTop)을 늘려 카드 묶음을 살짝 아래로 (2026-12-03 사용자 요청. 가운데 놓기라 늘린 만큼의 반이 내려간다)
  list: { padding: 16, paddingTop: 56, gap: 12, flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center' },
  // 카드: 아이콘 위, 이름·설명 아래 가운데 정렬 (2026-12-02 사용자 요청, 팀 확인 전 [확인 필요])
  // 높이는 글자 크기에 따라 늘어난다 (정사각형 고정이면 큰 글자가 아이콘을 덮는다). 같은 줄 카드는 높이를 맞춘다
  item: { width: '47%', minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 6 },
  off: { opacity: 0.5 },
  face: { width: 64, height: 64, borderRadius: 8, backgroundColor: COLOR.red, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 64, height: 64, borderRadius: 8, borderWidth: 1.5, borderColor: COLOR.ink },
  texts: { alignItems: 'center' },
  name: { ...GAME_TEXT.heading, textAlign: 'center' },
  // 설명은 다른 게임 화면 본문과 같은 크기·색으로 (12px는 작고 줄바꿈이 들쭉날쭉했다, 2026-12-03 사용자 요청)
  desc: { ...GAME_TEXT.body, marginTop: 4, textAlign: 'center' },
});
