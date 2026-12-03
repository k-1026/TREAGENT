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
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, ImageBackground, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '../../components/app_text';
import { APP_MAX_WIDTH } from '../../components/phone_column';
import { PixelIcon } from '../../components/pixel_icons';
import { ScreenHead } from '../../components/screen_head';
import { stations } from '../../data/courseA';
import { GameCover } from '../../games/shared/game_cover';
import { HaraFace } from '../../games/shared/hara_face';
import { placeBackground } from '../../games/shared/place_backgrounds';
import { ScoreBox } from '../../games/shared/score_bar';
import { useGameKeys } from '../../games/shared/use_game_keys';
import { NextPiece, TetrisBoard } from '../../games/tetris/board';
import { SwipeArea, TetrisButtons, tetrisKeys } from '../../games/tetris/controls';
import { COLS, ROWS, viewGrid } from '../../games/tetris/engine';
import { useTetris } from '../../games/tetris/use_tetris';
import { useBoardPlay } from '../../games/shared/use_board_play';
import { SoundButton, useGameBgm } from '../../games/shared/game_sound';
import { localSeed } from '../../games/shared/seeded_rand';
import { COLOR, pxBox } from '../../lib/theme';
import { useNavSpace } from '../../games/shared/nav_space';
import { GAME_TEXT } from '../../games/shared/game_text';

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
  useGameBgm('tetris', status === 'playing'); // 노는 동안만 배경음악 (shared/game_sound.tsx)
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
  const nav = useNavSpace();
  const cell = Math.max(
    14,
    Math.floor(Math.min((Math.min(width, APP_MAX_WIDTH) - 20) / COLS, (height - nav - HEAD_H - STATS_H - BUTTONS_H - 40) / ROWS)),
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
          <PixelIcon name={status === 'paused' ? 'play' : 'pause'} color={COLOR.ink} cell={2} />
        </Pressable>
      </View>

      <SwipeArea c={controls} cellSize={cell} enabled={playing}>
        <View>
          <TetrisBoard cells={cells} cellSize={cell} laughing={laughing} clearing={game.clearing} light={lightBoard} />
          {game.laugh && <LinePop key={game.laugh.seq} lines={game.laugh.lines} face={cell * 4} />}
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
    <View style={[styles.safe, { paddingBottom: nav }]}>
      <ScreenHead right={<SoundButton />} title="하랑이 테트리스" sub={placeName} backLabel="‹ 뒤로" onBack={goBack} />
      <ImageBackground source={bg} style={[styles.bg, { backgroundColor: placeBg ? COLOR.ink : COLOR.cream2 }]} resizeMode="cover">
        {body}
      </ImageBackground>
    </View>
  );
}

// 줄을 지우면 하랑이 웃는 얼굴이 톡 튀어나오며 말풍선으로 "한 줄!"을 외친다 (2026-12-03 사용자 요청).
// 지울 때마다 key(seq)가 바뀌어 새로 마운트되므로, 연달아 지워도 매번 처음부터 튀어나온다.
function LinePop({ lines, face }: { lines: number; face: number }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 140, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [pop]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const shout = pop.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] });
  return (
    <View style={styles.pop} pointerEvents="none">
      <Animated.View style={{ alignItems: 'center', opacity: pop, transform: [{ scale }] }}>
        <Animated.View style={[styles.bubble, { transform: [{ translateY: shout }] }]}>
          <Text style={styles.bubbleText}>{LABEL[lines]}</Text>
        </Animated.View>
        <View style={styles.bubbleTail} />
        <HaraFace size={face} mood="laugh" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },
  bg: { flex: 1 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly', paddingVertical: 8 },
  stats: { flexDirection: 'row', gap: 6, alignItems: 'stretch', height: STATS_H - 12 },
  next: { width: 70, alignItems: 'center', justifyContent: 'center', gap: 2 },
  nextLabel: { ...GAME_TEXT.small },
  pause: { width: 44, alignItems: 'center', justifyContent: 'center' },
  pop: { position: 'absolute', left: 0, right: 0, top: '26%', alignItems: 'center' },
  // 말풍선: 앱 공통 도트 상자처럼 진한 테두리 + 크림색 바탕
  bubble: {
    backgroundColor: COLOR.cream,
    borderWidth: 3,
    borderColor: COLOR.ink,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  bubbleText: { fontSize: 26, fontWeight: '800', color: COLOR.red },
  // 말풍선 꼬리 (아래를 향한 작은 삼각형)
  bubbleTail: {
    width: 0,
    height: 0,
    marginBottom: 2,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: COLOR.ink,
  },
});
