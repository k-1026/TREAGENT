/*
 * [games/card_flip.tsx] 카드 뒤집기 (주소: /games/card_flip, 장소 배경은 ?place=장소id, 장소 이름은 ?name=이름)
 *
 * 들어오는 곳
 *  - 게임 모음(/games)의 "카드 뒤집기"
 *  - 여행 지도(travel.tsx) 도착 창의 [짝맞추기 하기]. 뒤로 가면 도착 창으로 돌아간다.
 *
 * 흐름
 *  1) 판 크기를 고른다: 4×3(6쌍) 또는 4×4(8쌍)
 *  2) 판이 시작되면 모든 카드를 3초 동안 보여 준 뒤 덮고, 그때부터 카드를 두 장씩 뒤집는다.
 *     같은 그림이면 그대로 열어 두고(하랑이가 웃는다), 다르면 잠깐 보여 준 뒤 다시 덮는다.
 *  3) 다 찾으면 몇 번 만에 찾았는지 보여 주고(GameCover), 다시 하기를 누르면 같은 크기로 새 판을 연다.
 *
 * 코드 위치: 규칙·그리기·시간 흐름은 src/games/card_flip/, 게임 공통 부품은 src/games/shared/
 * 장소마다 다른 것은 배경뿐이다 (shared/place_backgrounds.ts). 사진이 없으면 단색 바탕.
 * [확인 필요] 도착 창은 서버 장소 id(예: J05)를 넘기고, 배경 표는 코스 장소 id(예: yangnyeongsi)를 쓴다. 어느 쪽으로 맞출지 팀 결정 전.
 * 순위표: 다 찾은 시간이 짧은 순 (서버가 한 수 목록으로 다시 계산, shared/use_board_play.ts). 도장·포인트와는 잇지 않는다 (절대 규칙 3).
 * 문구는 모두 [임시 문구](창작, 팀 결정 전)다.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { ImageBackground, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '../../components/app_text';
import { CONTENT, CONTENT_MAX_WIDTH } from '../../components/phone_column';
import { ScreenHead } from '../../components/screen_head';
import { stations } from '../../data/courseA';
import { CARD_GAP, CARD_RATIO, CardBoard } from '../../games/card_flip/board';
import { BOARD_SIZES, BoardSize } from '../../games/card_flip/engine';
import { useCardFlip } from '../../games/card_flip/use_card_flip';
import { useBoardPlay } from '../../games/shared/use_board_play';
import { SoundButton, useGameBgm } from '../../games/shared/game_sound';
import { GameCover } from '../../games/shared/game_cover';
import { HaraFace } from '../../games/shared/hara_face';
import { placeBackground } from '../../games/shared/place_backgrounds';
import { ScoreBox } from '../../games/shared/score_bar';
import { COLOR, pxBox } from '../../lib/theme';
import { useNavSpace } from '../../games/shared/nav_space';
import { GAME_TEXT } from '../../games/shared/game_text';
import { requestGameMissionDone } from '../../lib/game_mission_request';

const HEAD_H = 100; // ScreenHead 높이
const BAR_H = 64; // 시도·쌍·하랑이 줄
const PAD = 16;

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/games'));

export default function CardFlipScreen() {
  const { place, name, mission } = useLocalSearchParams<{ place?: string; name?: string; mission?: string }>();
  // 미션으로 연 게임: [미션 완료]를 누르면 여행 화면으로 돌아가 바로 미션 완료를 낸다 (도장 판정은 서버, 도착 위치만 확인)
  const fromMission = mission === '1';
  const missionDone = () => {
    requestGameMissionDone();
    goBack();
  };
  const placeName = name ?? (place ? stations[place]?.name : undefined);
  const bg = placeBackground(place);

  const { game, status, peeking, laughing, start, flip, chooseAgain, record } = useCardFlip();
  // 순위표: 시작할 때 서버 씨앗을 받고, 다 찾으면 한 수 목록과 시간을 보낸다 (서버가 다시 계산, 시간이 짧은 순)
  const board = useBoardPlay('card_flip', place, status === 'done', record);
  useGameBgm('card_flip', status === 'playing'); // 노는 동안만 배경음악 (shared/game_sound.tsx)
  const { begin: beginBoard, busy } = board;
  const begin = useCallback(
    async (size: BoardSize) => {
      if (busy) return;
      start(size, await beginBoard(size));
    },
    [busy, beginBoard, start],
  );

  // 카드 크기: 앱 폭을 꽉 채우되, 세로 4줄이 남은 높이를 넘으면 세로 기준으로 줄인다
  const { width, height } = useWindowDimensions();
  const nav = useNavSpace();
  let cardW = 0;
  let cardH = 0;
  if (game) {
    const { rows, cols } = BOARD_SIZES[game.size];
    const availW = Math.min(width, CONTENT_MAX_WIDTH) - PAD * 2;
    const availH = height - nav - HEAD_H - BAR_H - PAD * 2;
    cardW = (availW - CARD_GAP * (cols - 1)) / cols;
    cardH = cardW * CARD_RATIO;
    const maxH = (availH - CARD_GAP * (rows - 1)) / rows;
    if (cardH > maxH) {
      cardH = maxH;
      cardW = cardH / CARD_RATIO;
    }
    cardW = Math.floor(cardW);
    cardH = Math.floor(cardH);
  }

  const body = (
    <View style={[styles.body, CONTENT, !game && styles.bodyCenter]}>
      {!game ? (
        // 1) 판 크기 고르기 (버튼이 두 개라 GameCover 대신 같은 모양의 상자를 쓴다)
        <View style={[pxBox(), styles.panel]}>
          <View style={{ alignSelf: 'center' }}>
            <HaraFace size={84} mood="normal" />
          </View>
          <Text style={styles.panelTitle}>판 크기를 골라요</Text>
          <Text style={styles.panelSub}>하랑이 카드를 뒤집어 같은 그림 두 장을 찾아요.</Text>
          <Pressable accessibilityRole="button" onPress={board.openBoard} style={({ pressed }) => [pxBox(), styles.btn, pressed && { opacity: 0.85 }]}>
            <Text style={[styles.btnText, { color: COLOR.ink }]}>순위 보기</Text>
          </Pressable>
          {/* 판 크기: 정사각형 상자 두 개 */}
          <View style={styles.sizeRow}>
            {(Object.keys(BOARD_SIZES) as BoardSize[]).map((key) => {
              const [grid, pairs] = BOARD_SIZES[key].label.split(' '); // '4×3 (6쌍)' → '4×3', '(6쌍)'
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={BOARD_SIZES[key].label}
                  onPress={() => void begin(key)}
                  disabled={busy}
                  style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), styles.sizeBox, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.sizeGrid}>{grid}</Text>
                  <Text style={styles.sizePairs}>{pairs.replace(/[()]/g, '')}</Text>
                </Pressable>
              );
            })}
          </View>
          {busy ? <Text style={styles.panelSub}>{board.line}</Text> : null}
        </View>
      ) : (
        <>
          {/* 2) 시도 횟수 · 찾은 쌍 · 하랑이 얼굴 · 판 바꾸기 */}
          <View style={styles.bar}>
            <ScoreBox label="시도" value={game.moves} />
            <ScoreBox label="찾은 쌍" value={game.matched.length} />
            <View style={styles.face}>
              <HaraFace size={52} mood={laughing ? 'laugh' : 'normal'} />
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={chooseAgain}
              style={({ pressed }) => [pxBox(), styles.change, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.changeText}>판 바꾸기</Text>
            </Pressable>
          </View>

          <View>
            <CardBoard game={game} cardW={cardW} cardH={cardH} revealAll={peeking} onFlip={flip} />
            {/* 3) 다 찾았을 때 */}
            {status === 'done' && (
              <GameCover
                title="다 찾았어요!"
                sub={`${game.moves}번 만에 짝을 다 맞췄어요.`}
                button={fromMission ? '미션 완료' : '다시 하기'}
                onPress={fromMission ? missionDone : () => void begin(game.size)}
                note={board.line}
                button2="순위 보기"
                onPress2={board.openBoard}
                {...(fromMission ? { button3: '다시 하기', onPress3: () => void begin(game.size) } : {})}
              />
            )}
          </View>
        </>
      )}
    </View>
  );

  return (
    <View style={[styles.safe, { paddingBottom: nav }]}>
      <ScreenHead right={<SoundButton />} title="대프리카 창고 정리" sub={placeName} backLabel="‹ 뒤로" onBack={goBack} />
      {bg ? (
        <ImageBackground source={bg} resizeMode="cover" style={styles.bg}>
          {body}
        </ImageBackground>
      ) : (
        <View style={[styles.bg, { backgroundColor: COLOR.cream2 }]}>{body}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },
  bg: { flex: 1 },
  body: { flex: 1, padding: PAD, alignItems: 'center' },
  bodyCenter: { justifyContent: 'center' }, // 판 크기 고르기 상자를 화면 세로 가운데에
  panel: { width: '100%', maxWidth: 360, padding: 22, gap: 14, alignItems: 'stretch' },
  panelTitle: { ...GAME_TEXT.title, textAlign: 'center' },
  panelSub: { ...GAME_TEXT.body, textAlign: 'center' },
  btn: { paddingVertical: 12, alignItems: 'center' },
  btnText: { ...GAME_TEXT.button, color: COLOR.paper },
  sizeRow: { flexDirection: 'row', gap: 12 },
  sizeBox: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  sizeGrid: { fontSize: 32, fontWeight: '800', color: COLOR.paper },
  sizePairs: { fontSize: 16, fontWeight: '700', color: COLOR.paper },
  bar: { height: BAR_H - 12, marginBottom: 12, flexDirection: 'row', gap: 6, alignItems: 'stretch', justifyContent: 'center', alignSelf: 'stretch' },
  face: { width: 52, alignItems: 'center', justifyContent: 'center' },
  change: { paddingHorizontal: 12, justifyContent: 'center' },
  changeText: { ...GAME_TEXT.button, color: COLOR.ink },
});
