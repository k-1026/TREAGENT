/*
 * [games/tetris.tsx] 하랑이 테트리스 (주소: /games/tetris, 장소 배경은 /games/tetris?place=장소id)
 *
 * 구성 (위에서 아래로)
 *  - 머리글: 제목, 장소 이름, 뒤로
 *  - 점수 줄: 점수 · 줄 · 레벨 · 다음 조각 · 멈춤 버튼
 *  - 판: 칸마다 하랑이 얼굴. 줄을 지우면 1.5초 동안 모든 하랑이가 활짝 웃고 "한 줄!" 글자가 뜬다
 *  - 조작 버튼 5개 (휴대폰). 판 위 밀기·톡 누르기도 된다. 웹은 키보드도 된다
 *  - 시작 / 멈춤 / 끝 안내는 판 위에 겹쳐 보인다 (shared/game_cover.tsx)
 *
 * 코드 위치: 규칙·그리기·조작은 src/games/tetris/, 게임 공통 부품은 src/games/shared/
 * 판 크기는 화면 크기에 맞춰 칸 크기를 계산한다 (앱 폭 최대 430px, phone_column.tsx).
 * 점수는 앱이 저장하지 않는다. 순위표 점수는 서버가 한 수 목록으로 다시 계산하고, 보상(스탬프·포인트)과는 잇지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 */
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { ImageBackground, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '../../components/app_text';
import { APP_MAX_WIDTH } from '../../components/phone_column';
import { ScreenHead } from '../../components/screen_head';
import { stations } from '../../data/courseA';
import { GameCover } from '../../games/shared/game_cover';
import { placeBackground } from '../../games/shared/place_backgrounds';
import { ScoreBox } from '../../games/shared/score_bar';
import { useGameKeys } from '../../games/shared/use_game_keys';
import { NextPiece, TetrisBoard } from '../../games/tetris/board';
import { SwipeArea, TetrisButtons, tetrisKeys } from '../../games/tetris/controls';
import { COLS, ROWS, viewGrid } from '../../games/tetris/engine';
import { useTetris } from '../../games/tetris/use_tetris';
import { useBoardPlay } from '../../games/shared/use_board_play';
import { localSeed } from '../../games/shared/seeded_rand';
import { COLOR, pxBox } from '../../lib/theme';

const HEAD_H = 100; // ScreenHead 높이
const STATS_H = 64;
const BUTTONS_H = 84;
const LABEL = ['', '한 줄!', '두 줄!', '세 줄!', '네 줄!!'];

// 장소 사진이 없을 때 배경: 바랜 연노랑 그러데이션 (scripts/make_tetris_backdrops.py로 만듦).
// 2026-12-02 사용자가 한옥 창살 · 밤하늘 · 노랑 후보 중 노랑으로 정했다 (팀 확인 전 [확인 필요])
const DEFAULT_BG = require('../../../assets/games/tetris_bg_sunny_v1.webp');

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/games'));

export default function TetrisScreen() {
  const { place, demo } = useLocalSearchParams<{ place?: string; demo?: string }>();
  const placeName = place ? stations[place]?.name : undefined;
  const placeBg = placeBackground(place);
  const bg = placeBg ?? DEFAULT_BG;
  const lightBoard = !placeBg; // 기본 노랑 배경이면 판도 밝게, 장소 사진 위에서는 어둡게

  // 개발 중(__DEV__)에만 ?demo=clear 로 "Space 한 번이면 한 줄이 지워지는 판"에서 시작한다 (mission.tsx의 ?scr= 와 같은 방식)
  const demoOn = __DEV__ && demo === 'clear';
  const { game, status, laughing, controls, start, togglePause, pause, record } = useTetris(demoOn);
  // 순위표: 시작할 때 서버 씨앗을 받고, 끝나면 한 수 목록을 보낸다 (점수는 서버가 다시 계산). 미리보기 판은 기록하지 않는다
  const board = useBoardPlay('tetris', place, status === 'over', record);
  const { begin: beginBoard, busy } = board;
  const begin = useCallback(async () => {
    if (busy) return;
    start(demoOn ? localSeed() : await beginBoard('default'));
  }, [busy, beginBoard, start, demoOn]);
  const playing = status === 'playing';
  const keys = useMemo(() => tetrisKeys(controls, togglePause), [controls, togglePause]);
  useGameKeys(keys, status === 'playing' || status === 'paused');

  // 다른 화면으로 가면 멈춘다 (돌아왔을 때 이미 쌓여 끝나 있지 않게)
  useFocusEffect(useCallback(() => pause, [pause]));

  // 칸 크기: 앱 폭과 남은 높이 안에 판 전체가 들어가는 가장 큰 정수
  const { width, height } = useWindowDimensions();
  const cell = Math.max(
    14,
    Math.floor(Math.min((Math.min(width, APP_MAX_WIDTH) - 36) / COLS, (height - HEAD_H - STATS_H - BUTTONS_H - 40) / ROWS)),
  );

  const cells = useMemo(() => viewGrid(game), [game]);

  const body = (
    <View style={styles.body}>
      <View style={styles.stats}>
        <ScoreBox label="점수" value={game.score} />
        <ScoreBox label="줄" value={game.lines} />
        <ScoreBox label="레벨" value={game.level} />
        <View style={[pxBox(), styles.next]}>
          <Text style={styles.nextLabel} maxFontSizeMultiplier={1.15}>다음</Text>
          <NextPiece type={game.next} cellSize={12} laughing={laughing} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={status === 'paused' ? '계속하기' : '멈추기'}
          onPress={togglePause}
          disabled={!(status === 'playing' || status === 'paused')}
          style={({ pressed }) => [pxBox(), styles.pause, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.pauseText}>{status === 'paused' ? '▶' : 'Ⅱ'}</Text>
        </Pressable>
      </View>

      <SwipeArea c={controls} cellSize={cell} enabled={playing}>
        <View>
          <TetrisBoard cells={cells} cellSize={cell} laughing={laughing} clearing={game.clearing} light={lightBoard} />
          {game.laugh && (
            <View style={styles.pop} pointerEvents="none">
              <Text style={styles.popText}>{LABEL[game.laugh.lines]}</Text>
            </View>
          )}
          {status !== 'playing' && (
            <GameCover
              title={status === 'ready' ? '하랑이 테트리스' : status === 'paused' ? '잠깐 쉬어요' : '끝!'}
              sub={
                status === 'over'
                  ? `점수 ${game.score} · ${game.lines}줄`
                  : status === 'ready'
                    ? '버튼이나 판을 밀어서 움직여요. 톡 누르면 돌아가요.'
                    : undefined
              }
              button={status === 'paused' ? '계속하기' : status === 'over' ? '다시 하기' : '시작하기'}
              onPress={status === 'paused' ? togglePause : begin}
              note={status === 'over' || busy ? board.line : null}
              button2={status === 'paused' ? undefined : '순위 보기'}
              onPress2={board.openBoard}
            />
          )}
        </View>
      </SwipeArea>

      <TetrisButtons c={controls} />
    </View>
  );

  return (
    <View style={styles.safe}>
      <ScreenHead title="하랑이 테트리스" sub={placeName} backLabel="‹ 뒤로" onBack={goBack} />
      <ImageBackground source={bg} style={[styles.bg, { backgroundColor: placeBg ? COLOR.ink : COLOR.cream2 }]} resizeMode="cover">
        {body}
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },
  bg: { flex: 1 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly', paddingVertical: 8 },
  stats: { flexDirection: 'row', gap: 6, alignItems: 'stretch', height: STATS_H - 12 },
  next: { width: 70, alignItems: 'center', justifyContent: 'center', gap: 2 },
  nextLabel: { fontSize: 11, color: COLOR.muted },
  pause: { width: 44, alignItems: 'center', justifyContent: 'center' },
  pauseText: { fontSize: 18, fontWeight: '700', color: COLOR.ink },
  pop: { position: 'absolute', left: 0, right: 0, top: '38%', alignItems: 'center' },
  popText: {
    fontSize: 30,
    fontWeight: '800',
    color: COLOR.yellow,
    textShadowColor: COLOR.ink,
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 0,
  },
});
