/*
 * [games/stairs.tsx] 하랑이 계단 오르기 (주소: /games/stairs, 장소 배경은 /games/stairs?place=장소id)
 *
 * 구성 (위에서 아래로)
 *  - 머리글: 제목, 장소 이름, 뒤로
 *  - 점수 줄: 점수 · 최고 · 소리 · 멈춤 버튼, 그 아래 시간 막대
 *  - 판: 계단과 하랑이. 100점마다 하랑이가 웃으며 응원 말풍선이 뜬다 (주의: 문구 팀 확인 전)
 *  - 조작 버튼 2개 (◀ ▶). 웹은 키보드도 된다
 *  - 시작 / 멈춤 / 끝 안내는 판 위에 겹쳐 보인다 (shared/game_cover.tsx)
 *
 * 코드 위치: 규칙·그리기·조작은 src/games/stairs/, 게임 공통 부품은 src/games/shared/
 * 배경: ?place= 장소 사진(shared/place_backgrounds.ts)이 있으면 그것(어두운 막을 깖), 없으면 나무 그늘 한옥 골목 기본 배경(board.tsx STAIRS_BG)
 * [창작] 게임 이름 후보 2개: ① 하랑이 계단 오르기 ② 한 칸 더 하랑이 — 팀 결정 전이라 "계단 오르기"로 둔다
 */
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { APP_MAX_WIDTH } from '../../components/phone_column';
import { PixelIcon } from '../../components/pixel_icons';
import { ScreenHead } from '../../components/screen_head';
import { stations } from '../../data/courseA';
import { GameCover } from '../../games/shared/game_cover';
import { placeBackground } from '../../games/shared/place_backgrounds';
import { ScoreBox } from '../../games/shared/score_bar';
import { useGameKeys } from '../../games/shared/use_game_keys';
import { StairsBoard, STAIRS_BG, STAIRS_BG_RATIO } from '../../games/stairs/board';
import { StairButtons, stairKeys } from '../../games/stairs/controls';
import { useStairs } from '../../games/stairs/use_stairs';
import { useBoardPlay } from '../../games/shared/use_board_play';
import { COLOR, pxBox } from '../../lib/theme';
import { useNavSpace } from '../../games/shared/nav_space';
import { GAME_TEXT } from '../../games/shared/game_text';

const BOARD_RATIO = 3 / 5; // 판 가로/세로

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/games'));

export default function StairsScreen() {
  const nav = useNavSpace(); // 아래 네비게이션 바 자리 (games/shared/nav_space.ts)
  const { place } = useLocalSearchParams<{ place?: string }>();
  const placeName = place ? stations[place]?.name : undefined;
  const placeBg = placeBackground(place);
  const bg = placeBg ?? STAIRS_BG;

  const { game, status, best, sound, controls: playControls, start, togglePause, pause, toggleSound, record } = useStairs();
  // 순위표: 시작할 때 서버 씨앗을 받고, 끝나면 한 수 목록을 보낸다 (점수는 서버가 다시 계산)
  const board = useBoardPlay('stairs', place, status === 'over', record);
  const { begin: beginBoard, busy } = board;
  const begin = useCallback(async () => {
    if (busy) return;
    start(await beginBoard('default'));
  }, [busy, beginBoard, start]);
  // 시작 전에 왼쪽·오른쪽을 누르면 예전처럼 바로 시작한다 (서버 씨앗을 받은 뒤)
  const controls = useMemo(
    () => (status === 'ready' ? { left: () => void begin(), right: () => void begin() } : playControls),
    [status, begin, playControls],
  );
  const keys = useMemo(() => stairKeys(controls, togglePause, toggleSound), [controls, togglePause, toggleSound]);
  useGameKeys(keys, status !== 'over', false); // 키를 꾹 눌러도 한 칸만

  // 다른 화면으로 가면 멈춘다
  useFocusEffect(useCallback(() => pause, [pause]));

  // 판 크기: 남은 자리를 재서, 앱 폭(최대 430px) 안에서 가로:세로 3:5로 맞춘다
  const [area, setArea] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const boardW = Math.max(0, Math.floor(Math.min(area.w - 24, APP_MAX_WIDTH - 24, area.h * BOARD_RATIO)));
  const boardH = Math.floor(boardW / BOARD_RATIO);

  const canPause = status === 'playing' || status === 'paused';

  return (
    <View style={[styles.safe, { paddingBottom: nav }]}>
      <ScreenHead title="대프리카 오르기" sub={placeName} backLabel="‹ 뒤로" onBack={goBack} />
      <View style={styles.body}>
        <View style={styles.stats}>
          <ScoreBox label="점수" value={game.score} />
          <ScoreBox label="최고" value={best} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={sound ? '소리 끄기' : '소리 켜기'}
            onPress={toggleSound}
            style={({ pressed }) => [pxBox(), styles.icon, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.iconText}>{sound ? '소리' : '무음'}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={status === 'paused' ? '계속하기' : '멈추기'}
            onPress={togglePause}
            disabled={!canPause}
            style={({ pressed }) => [pxBox(), styles.icon, pressed && { opacity: 0.85 }]}
          >
            <PixelIcon name={status === 'paused' ? 'play' : 'pause'} color={COLOR.ink} cell={2} />
          </Pressable>
        </View>

        <View style={styles.timeBack} accessibilityLabel="남은 시간">
          <View style={[styles.time, { width: `${game.timeLeft * 100}%`, backgroundColor: game.timeLeft > 0.3 ? '#ffb03a' : COLOR.red }]} />
        </View>

        <View style={styles.area} onLayout={onLayout}>
          {boardW > 0 && (
            <View>
              <StairsBoard game={game} width={boardW} height={boardH} bg={bg} dim={!!placeBg} bgRatio={placeBg ? undefined : STAIRS_BG_RATIO} />
              {status !== 'playing' && (
                <GameCover
                  title={status === 'ready' ? '대프리카 오르기' : status === 'paused' ? '잠깐 쉬어요' : '미끄러졌어요'}
                  sub={
                    status === 'over'
                      ? `점수 ${game.score} · 최고 ${best}`
                      : status === 'ready'
                        ? '다음 계단이 있는 쪽을 눌러 한 칸씩 올라요. 시간 막대가 다 줄기 전에 계속 올라요.'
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
          )}
        </View>

        <StairButtons c={controls} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },
  body: { flex: 1, alignItems: 'center', gap: 8, paddingTop: 8, paddingBottom: 12 },
  stats: { flexDirection: 'row', gap: 6, alignItems: 'stretch', height: 52 },
  icon: { width: 52, alignItems: 'center', justifyContent: 'center' },
  iconText: { ...GAME_TEXT.small, fontWeight: '700', color: COLOR.ink },
  timeBack: { width: 260, height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: COLOR.shade },
  time: { height: '100%' },
  area: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});
