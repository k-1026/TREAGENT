/*
 * [games/sacheon.tsx] 하랑이 사천성 (주소: /games/sacheon, 장소 배경은 ?place=장소id, 장소 이름은 ?name=이름)
 *
 * 들어오는 곳: 게임 모음(/games)의 사천성 칸. 뒤로 가면 게임 모음으로 돌아간다.
 *
 * 흐름
 *  1) 단계를 고른다: 쉬움 6×6(9종) 또는 보통 6×8(12종). 그림마다 4장씩.
 *  2) 같은 그림 두 개를 누른다. 꺾임 2번 이하로 이어지면 선을 잠깐 보여 주고 지운다(하랑이가 웃는다).
 *     지울 짝이 없으면 남은 타일을 자동으로 다시 섞는다. 힌트 버튼은 지울 수 있는 짝 하나를 파랗게 보여 준다.
 *  3) 다 지우면 걸린 시간과 힌트 수를 보여 주고(GameCover), 다시 하기를 누르면 같은 단계로 새 판을 연다.
 *  - 다른 화면으로 가면 멈춘다 (useFocusEffect). 웹에서는 H 힌트, P 멈춤.
 *
 * 코드 위치: 규칙·그리기·조작·시간 흐름은 src/games/sacheon/, 게임 공통 부품은 src/games/shared/
 * 장소마다 다른 것은 배경뿐이다 (shared/place_backgrounds.ts). 사진이 없으면 단색 바탕.
 * 시간·힌트 수는 앱이 저장하지 않는다. 순위표 기록은 서버가 한 수 목록으로 다시 계산하고, 보상과는 잇지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 * [창작] 이름 후보 ① 하랑이 사천성 ② 길 잇는 하랑이 — 팀 결정 전이라 ①로 둔다. 문구는 모두 [임시 문구].
 */
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { ImageBackground, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '../../components/app_text';
import { CONTENT, CONTENT_MAX_WIDTH } from '../../components/phone_column';
import { ScreenHead } from '../../components/screen_head';
import { stations } from '../../data/courseA';
import { SacheonBoard } from '../../games/sacheon/board';
import { SacheonButtons, sacheonKeys } from '../../games/sacheon/controls';
import { Level, LEVELS, tilesLeft } from '../../games/sacheon/engine';
import { useSacheon } from '../../games/sacheon/use_sacheon';
import { useBoardPlay } from '../../games/shared/use_board_play';
import { SoundButton, useGameBgm } from '../../games/shared/game_sound';
import { GameCover } from '../../games/shared/game_cover';
import { HaraFace } from '../../games/shared/hara_face';
import { placeBackground } from '../../games/shared/place_backgrounds';
import { ScoreBox } from '../../games/shared/score_bar';
import { useGameKeys } from '../../games/shared/use_game_keys';
import { COLOR, pxBox } from '../../lib/theme';
import { useNavSpace } from '../../games/shared/nav_space';
import { GAME_TEXT } from '../../games/shared/game_text';

const SACHEON_TITLE = '대프리카 사천성'; // [창작] 팀 결정 전
const HEAD_H = 100; // ScreenHead 높이
const BAR_H = 64; // 남은 타일·시간·힌트·하랑이 줄
const CONTROLS_H = 60; // 아래 버튼 줄
const PAD = 12;

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/games'));

function timeText(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}분 ${s}초` : `${s}초`;
}

export default function SacheonScreen() {
  const { place, name } = useLocalSearchParams<{ place?: string; name?: string }>();
  const placeName = name ?? (place ? stations[place]?.name : undefined);
  const bg = placeBackground(place);

  const { game, status, seconds, link, laughing, reshuffled, start, tap, hint, togglePause, pause, chooseAgain, record } = useSacheon();
  // 순위표: 시작할 때 서버 씨앗을 받고, 다 지우면 한 수 목록과 시간을 보낸다 (서버가 다시 계산, 시간이 짧은 순)
  const board = useBoardPlay('sacheon', place, status === 'done', record);
  useGameBgm('sacheon', status === 'playing'); // 노는 동안만 배경음악 (shared/game_sound.tsx)
  const { begin: beginBoard, busy } = board;
  const begin = useCallback(
    async (level: Level) => {
      if (busy) return;
      start(level, await beginBoard(level));
    },
    [busy, beginBoard, start],
  );
  const controls = useMemo(() => ({ hint, togglePause, chooseAgain }), [hint, togglePause, chooseAgain]);
  const keys = useMemo(() => sacheonKeys(controls), [controls]);
  useGameKeys(keys, status === 'playing' || status === 'paused', false);
  // 다른 화면으로 가면 멈춘다
  useFocusEffect(useCallback(() => pause, [pause]));

  // 타일 크기: 판(여백 반 칸씩 포함)이 앱 폭과 남은 높이 안에 들어가는 가장 큰 값
  const { width, height } = useWindowDimensions();
  const nav = useNavSpace();
  let tile = 0;
  if (game) {
    const availW = Math.min(width, CONTENT_MAX_WIDTH) - PAD * 2;
    const availH = height - nav - HEAD_H - BAR_H - CONTROLS_H - PAD * 2;
    tile = Math.floor(Math.min(availW / (game.cols + 1), availH / (game.rows + 1)));
  }

  const body = (
    <View style={[styles.body, CONTENT, !game && styles.bodyCenter]}>
      {!game ? (
        // 1) 단계 고르기 (버튼이 두 개라 GameCover 대신 같은 모양의 상자를 쓴다. 카드 뒤집기 판 고르기와 같은 모양)
        <View style={[pxBox(), styles.panel]}>
          <View style={{ alignSelf: 'center' }}>
            <HaraFace size={84} mood="normal" />
          </View>
          <Text style={styles.panelTitle}>단계를 골라요</Text>
          <Text style={styles.panelSub}>같은 그림 두 개를 이어서 지워요. 길은 두 번까지 꺾을 수 있어요.</Text>
          <Pressable accessibilityRole="button" onPress={board.openBoard} style={({ pressed }) => [pxBox(), styles.btn, pressed && { opacity: 0.85 }]}>
            <Text style={[styles.btnText, { color: COLOR.ink }]}>순위 보기</Text>
          </Pressable>
          {/* 단계: 정사각형 상자 두 개 */}
          <View style={styles.sizeRow}>
            {(Object.keys(LEVELS) as Level[]).map((key) => {
              const [name, rest] = LEVELS[key].label.split(' · '); // '쉬움 · 6×6 (9종)' → '쉬움', '6×6 (9종)'
              const [grid, kinds] = rest.split(' '); // '6×6', '(9종)'
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={LEVELS[key].label}
                  onPress={() => void begin(key)}
                  disabled={busy}
                  style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), styles.sizeBox, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.sizeGrid}>{name}</Text>
                  <Text style={styles.sizePairs}>{grid}</Text>
                  <Text style={styles.sizePairs}>{kinds.replace(/[()]/g, '')}</Text>
                </Pressable>
              );
            })}
          </View>
          {busy ? <Text style={styles.panelSub}>{board.line}</Text> : null}
        </View>
      ) : (
        <>
          {/* 2) 남은 타일 · 시간 · 힌트 · 하랑이 얼굴 */}
          <View style={styles.bar}>
            <ScoreBox label="남은 타일" value={tilesLeft(game)} />
            <ScoreBox label="시간(초)" value={seconds} />
            <ScoreBox label="힌트" value={game.hints} />
            <View style={styles.face}>
              <HaraFace size={52} mood={laughing ? 'laugh' : 'normal'} />
            </View>
          </View>

          {/* 다시 섞였을 때 판 위쪽 안내 (자리는 항상 두어 판이 밀리지 않게 한다) */}
          <Text style={[styles.notice, !reshuffled && styles.noticeHidden]} numberOfLines={1}>
            남은 그림을 다시 섞었어요
          </Text>
          <View style={styles.boardWrap}>
            <SacheonBoard game={game} tile={tile} link={link} onTap={tap} />
            {status === 'paused' && <GameCover title="잠깐 쉬어요" button="계속하기" onPress={togglePause} />}
            {/* 3) 다 지웠을 때 */}
            {status === 'done' && (
              <GameCover
                title="다 지웠어요!"
                sub={`${timeText(seconds)} 걸렸어요. 힌트는 ${game.hints}번 썼어요.`}
                button="다시 하기"
                onPress={() => void begin(game.level)}
                note={board.line}
                button2="순위 보기"
                onPress2={board.openBoard}
              />
            )}
          </View>

          <View style={styles.controls}>
            <SacheonButtons c={controls} paused={status === 'paused'} disabled={status === 'done'} />
          </View>
        </>
      )}
    </View>
  );

  return (
    <View style={[styles.safe, { paddingBottom: nav }]}>
      <ScreenHead right={<SoundButton />} title={SACHEON_TITLE} sub={placeName} backLabel="‹ 뒤로" onBack={goBack} />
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
  bodyCenter: { justifyContent: 'center' }, // 단계 고르기 상자를 화면 세로 가운데에
  panel: { width: '100%', maxWidth: 360, padding: 22, gap: 14, alignItems: 'stretch' },
  panelTitle: { ...GAME_TEXT.title, textAlign: 'center' },
  panelSub: { ...GAME_TEXT.body, textAlign: 'center' },
  btn: { paddingVertical: 12, alignItems: 'center' },
  btnText: { ...GAME_TEXT.button, color: COLOR.paper },
  sizeRow: { flexDirection: 'row', gap: 12 },
  sizeBox: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  sizeGrid: { fontSize: 32, fontWeight: '800', color: COLOR.paper },
  sizePairs: { fontSize: 16, fontWeight: '700', color: COLOR.paper },
  bar: { height: BAR_H - 12, marginBottom: 12, flexDirection: 'row', gap: 6, alignItems: 'stretch', alignSelf: 'stretch' },
  // 다시 섞였다는 안내 (임시 문구). 높이를 고정해 판 위치가 바뀌지 않게 한다
  notice: { height: 20, marginBottom: 4, fontSize: 13, fontWeight: '700', color: COLOR.red, textAlign: 'center', alignSelf: 'stretch' },
  noticeHidden: { opacity: 0 },
  face: { width: 52, marginLeft: 'auto', alignItems: 'center', justifyContent: 'center' },
  boardWrap: { borderRadius: 6 },
  controls: { alignSelf: 'stretch', marginTop: 12 },
});
