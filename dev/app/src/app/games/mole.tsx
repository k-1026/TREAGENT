/*
 * [games/mole.tsx] 하랑이 두더지잡기 (주소: /games/mole, 장소 배경은 /games/mole?place=장소id)
 *
 * 구성 (위에서 아래로)
 *  - 머리글: 제목, 장소 이름, 뒤로
 *  - 점수 줄: 점수 · 남은 시간 · 하랑이 한마디 · 멈춤
 *  - 판: 구멍 3×3. 하랑이가 1~3개씩 올라오고 누르면 10점, 가끔 나오는 놀란 하랑이는 20점. 30초
 *    장소 사진이 없으면 하늘·울타리·풀밭 언덕 그림(구멍이 그려진 그림)을 화면에 꽉 차게 깔고, 점수 줄은 그림 속 하늘에 둔다
 *    (2026-12-02 사용자 시안, board.tsx MoleScene). 장소 사진이 있으면 전처럼 사진 위에 빨강 판을 쓴다.
 *  - 시작 / 멈춤 / 끝 안내는 판 위에 겹친다 (shared/game_cover.tsx)
 *
 * 코드 위치: 규칙·그리기·조작은 src/games/mole/, 게임 공통 부품은 src/games/shared/
 * 판 크기는 앱 폭(최대 430px)과 남은 높이로 계산한다.
 * 순위표: 시작할 때 서버 씨앗을 받고, 끝나면 한 수 목록을 보낸다. 점수는 서버가 다시 계산한다 (shared/use_board_play.ts).
 *   점수로 도장·포인트를 주지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 * [창작] 이름 후보 ① 쏙쏙 하랑이 ② 하랑이 두더지잡기, 팀 결정 전.
 */
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ImageBackground, LayoutChangeEvent, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '../../components/app_text';
import { APP_MAX_WIDTH, CONTENT } from '../../components/phone_column';
import { PixelIcon } from '../../components/pixel_icons';
import { ScreenHead } from '../../components/screen_head';
import { stations } from '../../data/courseA';
import { MoleBoard, MoleScene, SCENE_STATS, sceneLayout } from '../../games/mole/board';
import { moleKeys } from '../../games/mole/controls';
import { BOARD, BONUS_SCORE, NORMAL_SCORE, secondsLeft } from '../../games/mole/engine';
import { useMole } from '../../games/mole/use_mole';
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

const TITLE = '하랑이 숨바꼭질'; // [창작] 팀 결정 전
const HEAD_H = 100; // ScreenHead 높이
const STATS_H = 64;

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/games'));

export default function MoleScreen() {
  const { place } = useLocalSearchParams<{ place?: string }>();
  const placeName = place ? stations[place]?.name : undefined;
  const bg = placeBackground(place);

  const { game, status, whackAt, start, togglePause, pause, record } = useMole();
  // 순위표: 시작할 때 서버 씨앗을 받고, 끝나면 한 수 목록을 보낸다 (점수는 서버가 다시 계산)
  const board = useBoardPlay('mole', place, status === 'over', record);
  useGameBgm('mole', status === 'playing'); // 노는 동안만 배경음악 (shared/game_sound.tsx)
  const { begin: beginBoard, busy } = board;
  const begin = useCallback(async () => {
    if (busy) return;
    start(await beginBoard('default'));
  }, [busy, beginBoard, start]);
  const keys = useMemo(() => moleKeys(whackAt, togglePause), [whackAt, togglePause]);
  useGameKeys(keys, status === 'playing' || status === 'paused');
  // 다른 화면으로 가면 멈춘다
  useFocusEffect(useCallback(() => pause, [pause]));

  // 판 폭: 앱 폭과 남은 높이 안에 판 전체가 들어가는 가장 큰 값
  const { width, height } = useWindowDimensions();
  const nav = useNavSpace();
  const boardW = Math.floor(
    Math.min(Math.min(width, APP_MAX_WIDTH) - 24, ((height - nav - HEAD_H - STATS_H - 40) * BOARD.w) / BOARD.h),
  );

  // 기본 화면(장소 사진 없음): 하늘·풀밭 그림을 꽉 차게 깔고 그림 속 구멍에서 하랑이가 나온다 (board.tsx MoleScene)
  const [area, setArea] = useState({ w: 0, h: 0 });
  const onArea = (e: LayoutChangeEvent) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const scene = sceneLayout(area.w, area.h);
  // 점수 줄은 그림 속 하늘 자리(SCENE_STATS)에 둔다. 화면이 낮아 그림 위쪽이 잘리면 위에서 8px 아래로 내린다
  const statsTop = Math.max(8, scene.oy + SCENE_STATS.top * scene.k + ((SCENE_STATS.bottom - SCENE_STATS.top) * scene.k - (STATS_H - 12)) / 2);
  const cover =
    status !== 'playing' ? (
      <GameCover
        title={status === 'ready' ? TITLE : status === 'paused' ? '잠깐 쉬어요' : '끝!'}
        sub={
          status === 'over'
            ? `점수 ${game.score}`
            : status === 'ready'
              ? `쏙 나온 하랑이를 눌러요. ${NORMAL_SCORE}점, 놀란 하랑이는 ${BONUS_SCORE}점이에요.`
              : undefined
        }
        button={status === 'paused' ? '계속하기' : status === 'over' ? '다시 하기' : '시작하기'}
        onPress={status === 'paused' ? togglePause : begin}
        note={status === 'over' ? board.line : busy ? board.line : null}
        button2={status === 'paused' ? undefined : '순위 보기'}
        onPress2={board.openBoard}
      />
    ) : null;

  const stats = (
    <View style={styles.stats}>
        <ScoreBox label="점수" value={game.score} />
        <ScoreBox label="남은 시간" value={secondsLeft(game)} />
        <View style={[pxBox(), styles.talk]}>
          <View style={styles.face}>
            <HaraFace size={30} mood={game.talk.laugh ? 'laugh' : 'normal'} />
          </View>
          <Text style={styles.line} numberOfLines={1} maxFontSizeMultiplier={1.15}>
            {game.talk.line}
          </Text>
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
  );

  return (
    <View style={[styles.safe, { paddingBottom: nav }]}>
      <ScreenHead right={<SoundButton />} title={TITLE} sub={placeName} backLabel="‹ 뒤로" onBack={goBack} />
      {bg ? (
        // 장소 사진이 있으면 전처럼: 사진 위에 점수 줄 + 빨강 판
        <ImageBackground source={bg} style={styles.bg} resizeMode="cover">
          <View style={styles.body}>
            {stats}
            <View style={styles.boardWrap}>
              <MoleBoard holes={game.holes} width={boardW} onWhack={whackAt} />
              {cover}
            </View>
          </View>
        </ImageBackground>
      ) : (
        <View style={[styles.bg, styles.sceneBg, CONTENT]} onLayout={onArea}>
          {area.w > 0 && <MoleScene holes={game.holes} width={area.w} height={area.h} onWhack={whackAt} />}
          <View style={[styles.sceneStats, { top: statsTop }]}>{stats}</View>
          {cover}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },
  bg: { flex: 1 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly', paddingVertical: 8 },
  stats: { flexDirection: 'row', gap: 6, alignItems: 'stretch', height: STATS_H - 12, paddingHorizontal: 12, alignSelf: 'stretch' },
  talk: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6 },
  face: { width: 34, height: 34, borderRadius: 6, backgroundColor: COLOR.red, alignItems: 'center', justifyContent: 'center' },
  line: { ...GAME_TEXT.small, fontWeight: '700', color: COLOR.ink, flex: 1 },
  pause: { width: 44, alignItems: 'center', justifyContent: 'center' },
  boardWrap: { borderRadius: 6 },
  sceneBg: { overflow: 'hidden', backgroundColor: COLOR.cream }, // 반투명한 그림 뒤로 비치는 앱 크림색
  sceneStats: { position: 'absolute', left: 0, right: 0 },
});
