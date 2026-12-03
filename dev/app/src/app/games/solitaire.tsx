/*
 * [games/solitaire.tsx] 하랑이 카드 쌓기 (솔리테어) (주소: /games/solitaire, 장소 배경은 ?place=장소id, 장소 이름은 ?name=이름)
 *
 * 들어오는 곳: 게임 모음(/games)의 카드 쌓기 칸. 뒤로 가면 게임 모음으로 돌아간다.
 *
 * 흐름
 *  1) 모드를 고른다: 클론다이크(1장/3장 뽑기) · 스파이더(1무늬/2무늬) · 프리셀 · 피라미드 · 트라이픽스.
 *  2) 카드를 끌어다 놓거나, 누른 뒤 놓을 곳을 누른다. 고른 카드를 한 번 더 누르면 놓을 수 있는 곳으로 자동으로 간다.
 *     이 조작법은 판이 열리고 첫 이동 전까지 판 위 안내 줄에 보여 준다 (모드 고르기 화면에는 두지 않는다).
 *     기초 더미에 올리거나 줄·짝을 지우면 하랑이가 웃는다. 되돌리기·힌트 버튼이 있다.
 *  3) 다 모으면 걸린 시간과 이동 수를 보여 준다(GameCover, 손 흔드는 하랑이). 피라미드·트라이픽스는 더 할 수 없으면 알려 준다.
 *  - 다른 화면으로 가면 멈춘다 (useFocusEffect). 웹에서는 Z 되돌리기, H 힌트, P 멈춤.
 *
 * 코드 위치: 규칙·그리기·조작·시간 흐름은 src/games/solitaire/, 게임 공통 부품은 src/games/shared/
 * 판 크기는 판 자리의 실제 크기(onLayout)로 계산한다. 배경은 ?place= 사진, 없으면 단색.
 * 시간·이동 수·힌트 수는 앱이 저장하지 않는다. 순위표 기록은 서버가 한 수 목록으로 다시 계산하고, 보상과는 잇지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 * [창작] 이름 후보 ① 하랑이 카드 쌓기 ② 하랑이 솔리테어 — 2026-12-02 사용자가 ①을 골랐다 (팀 확인 전). 문구는 모두 [임시 문구].
 */
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ImageBackground, LayoutChangeEvent, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { CONTENT } from '../../components/phone_column';
import { ScreenHead } from '../../components/screen_head';
import { stations } from '../../data/courseA';
import { GameCover } from '../../games/shared/game_cover';
import { HaraFace } from '../../games/shared/hara_face';
import { placeBackground } from '../../games/shared/place_backgrounds';
import { ScoreBox } from '../../games/shared/score_bar';
import { useGameKeys } from '../../games/shared/use_game_keys';
import { SolitaireBoard, layoutBoard } from '../../games/solitaire/board';
import { nearWinGame } from '../../games/solitaire/demo_win';
import { AutoFly, type Flight } from '../../games/solitaire/auto_fly';
import { SolitaireButtons, solitaireKeys } from '../../games/solitaire/controls';
import { WIN_EFFECT_MS, WinEffect, type WinCard } from '../../games/solitaire/win_effect';
import { MODES, autoFinishPlan, modeName } from '../../games/solitaire/modes';
import { spiderDealBlocked } from '../../games/solitaire/spider';
import { useSolitaire } from '../../games/solitaire/use_solitaire';
import { useBoardPlay } from '../../games/shared/use_board_play';
import { SoundButton, useGameBgm } from '../../games/shared/game_sound';
import { solitaireModeKey } from '../../games/shared/play_codes';
import type { Mode } from '../../games/solitaire/engine';
import { COLOR, pxBox } from '../../lib/theme';
import { useNavSpace } from '../../games/shared/nav_space';
import { GAME_TEXT } from '../../games/shared/game_text';

const SOLITAIRE_TITLE = '혼자 카드놀이'; // [창작] 팀 결정 전
const PAD = 6; // 카드를 조금이라도 크게 하려고 여백을 줄였다 (2026-12-02 사용자 요청)
const WAVE = require('../../../assets/harangi_sticker_01_wave.png');

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/games'));

function timeText(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}분 ${s}초` : `${s}초`;
}

export default function SolitaireScreen() {
  const nav = useNavSpace(); // 아래 네비게이션 바 자리 (games/shared/nav_space.ts)
  const { place, name, demo } = useLocalSearchParams<{ place?: string; name?: string; demo?: string }>();
  const placeName = name ?? (place ? stations[place]?.name : undefined);
  const bg = placeBackground(place);

  const { game, status, seconds, laughing, start, tap, drop, hint, autoFinish, canAuto, undo, togglePause, pause, chooseAgain, record, loadDemo } = useSolitaire();
  // 개발 중(__DEV__)에만 ?demo=win 으로 거의 다 모은 판에서 시작한다 (날아가기·완성 연출 확인용)
  useEffect(() => {
    if (__DEV__ && demo === 'win') loadDemo(nearWinGame());
  }, [demo, loadDemo]);
  // 순위표: 시작할 때 서버 씨앗을 받고, 다 모으면 한 수 목록과 시간을 보낸다 (서버가 다시 계산, 모드마다 시간이 짧은 순).
  // 막혀도 되돌리기로 이어 할 수 있어서, 다 모았을 때만 보낸다
  const board = useBoardPlay('solitaire', place, status === 'won', record);
  useGameBgm('solitaire', status === 'playing'); // 노는 동안만 배경음악 (shared/game_sound.tsx)
  const { begin: beginBoard, busy } = board;
  const begin = useCallback(
    async (mode: Mode, option: number) => {
      if (busy) return;
      start(mode, option, await beginBoard(solitaireModeKey(mode, option)));
    },
    [busy, beginBoard, start],
  );
  // 판 자리의 실제 크기 (화면 폭 · 남은 높이)
  const [area, setArea] = useState({ w: 0, h: 0 });
  const onArea = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setArea((a) => (a.w === Math.floor(width) && a.h === Math.floor(height) ? a : { w: Math.floor(width), h: Math.floor(height) }));
  }, []);

  // 자동 채우기: 카드가 기초 더미로 날아가는 모습을 먼저 보여 주고(AutoFly), 끝나면 판을 실제로 바꾼다.
  // 그동안은 조작을 막는다. 판 상태는 한 번의 'auto' 동작으로만 바뀌므로 순위표 기록은 그대로다.
  const [flights, setFlights] = useState<Flight[] | null>(null);
  const flying = flights !== null;
  const startAuto = useCallback(() => {
    if (!game || flying) return;
    const steps = autoFinishPlan(game);
    const items = layoutBoard(game, area.w, area.h).items;
    const flown: Flight[] = [];
    let ok = steps.length > 0;
    for (const s of steps) {
      const from = items.find((it) => it.pile === s.from && it.index === s.fromIndex);
      const to = items.find((it) => it.pile === s.to);
      if (!from || !to) {
        ok = false;
        break;
      }
      flown.push({ card: s.card, pile: s.from, index: s.fromIndex, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y } });
    }
    if (ok) setFlights(flown);
    else autoFinish(); // 그릴 자리를 못 찾으면 연출 없이 바로 채운다
  }, [game, flying, area.w, area.h, autoFinish]);
  const finishAuto = useCallback(() => {
    setFlights(null);
    autoFinish();
  }, [autoFinish]);

  const controls = useMemo(
    () => ({ hint: flying ? () => {} : hint, autoFinish: startAuto, undo: flying ? () => {} : undo, togglePause, chooseAgain }),
    [flying, hint, startAuto, undo, togglePause, chooseAgain],
  );
  const keys = useMemo(() => solitaireKeys(controls), [controls]);
  useGameKeys(keys, status !== 'choose', false);
  // 다른 화면으로 가면 멈춘다
  useFocusEffect(useCallback(() => pause, [pause]));

  // 연출이 그려질 판 자리 (board.tsx와 같은 계산)
  const layout = useMemo(() => (game && area.w > 0 && area.h > 0 ? layoutBoard(game, area.w, area.h) : null), [game, area.w, area.h]);
  const hidden = useMemo(() => (flights ? new Set(flights.map((f) => `${f.pile}:${f.index}`)) : undefined), [flights]);
  // 완성 연출: 기초 더미의 카드가 모두 날아간다 (기초 더미 자리에서 출발)
  // 판은 판 자리 가운데에 놓이므로, 판 좌표를 판 자리 좌표로 바꿀 때 이만큼 옆으로 민다
  const boardLeft = layout ? Math.floor((area.w - layout.width) / 2) : 0;
  const winCards = useMemo<WinCard[]>(() => {
    if (!game || !layout || status !== 'won') return [];
    const at = new Map(layout.items.map((it) => [it.pile, it] as const));
    const out: WinCard[] = [];
    game.piles.forEach((p, pi) => {
      const it = at.get(pi);
      if (p.kind !== 'foundation' || !it) return;
      p.cards.forEach((c, ci) => out.push({ card: c, pile: pi, index: ci, x: it.x + boardLeft, y: it.y }));
    });
    return out;
  }, [game, layout, status, boardLeft]);
  // 결과창은 완성 연출을 다 보여 준 뒤에 띄운다
  const [resultOn, setResultOn] = useState(false);
  useEffect(() => {
    if (status !== 'won') return;
    const t = setTimeout(() => setResultOn(true), WIN_EFFECT_MS);
    return () => {
      clearTimeout(t);
      setResultOn(false);
    };
  }, [status]);
  const overlay = flights && layout ? <AutoFly flights={flights} w={layout.w} h={layout.h} onDone={finishAuto} /> : undefined;

  const over = status === 'won' || status === 'stuck';
  let message = '';
  if (game?.hintMiss) message = '옮길 카드를 못 찾았어요. 되돌려 봐도 좋아요.';
  else if (game && game.mode === 'spider' && spiderDealBlocked(game)) message = '빈 열을 채워야 카드를 나눠 받아요.';
  // 조작법: 판을 고르는 화면이 아니라, 판이 열리고 아직 한 번도 옮기지 않았을 때 보여 준다 (2026-12-02 사용자 요청, 팀 확인 전)
  // [창작] 후보 ① 카드를 끌거나 눌러 옮겨요. 한 번 누르면 갈 곳으로 바로 가요. ② 끌어서 놓거나, 눌러서 바로 보내요. — 팀 결정 전이라 ①로 둔다 (2026-12-03 한 번 눌러 옮기기로 바뀌어 문구 수정)
  else if (game && game.moves === 0 && status === 'playing') message = '카드를 끌거나 눌러 옮겨요. 한 번 누르면 갈 곳으로 바로 가요.';

  const body = (
    <View style={[styles.body, CONTENT]}>
      {!game ? (
        // 1) 모드 고르기
        <ScrollView style={{ alignSelf: 'stretch' }} contentContainerStyle={styles.chooseList}>
          <View style={[pxBox(), styles.panel]}>
            <View style={{ alignSelf: 'center' }}>
              <HaraFace size={56} mood="normal" />
            </View>
            <Text style={styles.panelTitle}>어떤 판으로 할까요?</Text>
            {busy ? <Text style={styles.modeRule}>{board.line}</Text> : null}
            <Pressable accessibilityRole="button" onPress={board.openBoard} style={({ pressed }) => [pxBox(), styles.btn, pressed && { opacity: 0.85 }]}>
              <Text style={[styles.btnText, { color: COLOR.ink }]}>순위 보기</Text>
            </Pressable>
          </View>
          {/* 판 카드 2열: 두 개씩 한 줄. 같은 줄 상자는 높이를 맞추고, 작은 쪽은 내용을 상자 세로 가운데에 둔다
              (위아래로 살짝씩 늘어나 틈이 한쪽에 몰리지 않음). 홀수 개면 마지막 상자는 가운데 (2026-12-03 사용자 요청) */}
          <View style={styles.modeGrid}>
            {[0, 2, 4].map((r) => (
              <View key={r} style={styles.modeRow}>
                {MODES.slice(r, r + 2).map((m, _i, row) => (
                  <View key={m.mode} style={[pxBox(), styles.mode, row.length === 1 && styles.modeSingle]}>
                    <Text style={styles.modeName}>{m.name}</Text>
                    <Text style={styles.modeRule} lineBreakStrategyIOS="hangul-word">
                      {m.rule}
                    </Text>
                    <View style={styles.optionCol}>
                      {m.options.map((o) => (
                        <Pressable
                          key={o.value}
                          accessibilityRole="button"
                          accessibilityLabel={`${m.name} ${o.label}`}
                          onPress={() => void begin(m.mode, o.value)}
                          disabled={busy}
                          style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), styles.btn, pressed && { opacity: 0.85 }]}
                        >
                          <Text style={styles.btnText}>{o.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      ) : (
        <>
          {/* 2) 이동 · 시간 · 힌트 · 하랑이 얼굴 */}
          <View style={styles.bar}>
            <ScoreBox label="이동" value={game.moves} />
            <ScoreBox label="시간(초)" value={seconds} />
            <ScoreBox label="힌트" value={game.hints} />
            <View style={styles.right}>
              {/* 자동 채우기: 하랑이 바로 옆 (남은 카드가 있을 때만 보인다). 아랫줄 버튼 자리는 그대로 둔다 */}
              {canAuto && !flying && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="남은 카드를 자동으로 모으기"
                  onPress={startAuto}
                  disabled={status === 'paused'}
                  style={({ pressed }) => [pxBox(), styles.autoBtn, status === 'paused' && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.autoText} numberOfLines={1}>
                    자동 채우기
                  </Text>
                </Pressable>
              )}
              {/* 배경 없이 얼굴만 크게 (2026-12-03 사용자 요청) */}
              <HaraFace size={52} mood={laughing ? 'laugh' : status === 'stuck' ? 'surprise' : 'normal'} />
            </View>
          </View>
          <Text style={styles.message} numberOfLines={1}>
            {message}
          </Text>

          <View style={styles.area} onLayout={onArea}>
            {area.w > 0 && area.h > 0 && (
              <SolitaireBoard
                game={game}
                availW={area.w}
                availH={area.h}
                onTap={flying ? () => {} : tap}
                onDrop={flying ? () => {} : drop}
                hidden={hidden}
                overlay={overlay}
                hideSlots={status === 'won'}
              />
            )}
            {status === 'paused' && <GameCover title="잠깐 쉬어요" button="계속하기" onPress={togglePause} />}
            {/* 3) 다 모았을 때 · 막혔을 때 */}
            {status === 'won' && resultOn && (
              <GameCover
                image={WAVE}
                title="다 모았어요!"
                sub={`${timeText(seconds)} 걸렸어요. ${game.moves}번 옮겼어요.`}
                button="다시 하기"
                onPress={() => void begin(game.mode, game.option)}
                note={board.line}
                button2="순위 보기"
                onPress2={board.openBoard}
              />
            )}
            {status === 'stuck' && (
              <GameCover title="더 놓을 카드가 없어요" sub="되돌리기로 돌아가거나 새 판을 열어요." button="새 판" onPress={() => void begin(game.mode, game.option)} />
            )}
            {/* 완성 연출은 결과창 위에 둔다: 카드가 멈춘 자리와 궤적이 결과창 뒤에 가려지지 않고 그대로 남는다 (2026-12-03 사용자 요청) */}
            {status === 'won' && layout && winCards.length > 0 && (
              <WinEffect cards={winCards} w={layout.w} h={layout.h} areaW={area.w} areaH={area.h} />
            )}
          </View>

          <View style={styles.controls}>
            <SolitaireButtons c={controls} paused={status === 'paused'} canUndo={game.history.length > 0 && status !== 'won'} over={over} />
          </View>
        </>
      )}
    </View>
  );

  return (
    <View style={[styles.safe, { paddingBottom: nav }]}>
      <ScreenHead right={<SoundButton />} title={SOLITAIRE_TITLE} sub={game ? modeName(game.mode) : placeName} backLabel="‹ 뒤로" onBack={goBack} />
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
  // 판 고르기 화면 전체를 세로 가운데에 (화면보다 길면 위부터 채우고 스크롤, 2026-12-03 사용자 요청)
  chooseList: { gap: 10, paddingBottom: 16, flexGrow: 1, justifyContent: 'center' },
  panel: { padding: 16, gap: 8 },
  panelTitle: { ...GAME_TEXT.title, textAlign: 'center' },
  modeGrid: { gap: 10 },
  modeRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'stretch', gap: 8 },
  // 상자는 내용만큼만 높이를 갖는다 (최소 높이 없음, 2026-12-03 사용자 요청)
  mode: { flex: 1, padding: 10, gap: 6, justifyContent: 'center' },
  modeSingle: { flexGrow: 0, flexBasis: '49%' }, // 혼자 남은 상자는 반 폭으로 가운데
  modeName: { ...GAME_TEXT.heading, textAlign: 'center' },
  // 규칙 설명 (2026-12-03 사용자 요청): 11px 옅은 갈색은 작고 흐려서 14px·굵기 500으로, 판 이름보다는 연한 색.
  // 가운데 정렬, 줄은 낱말 사이에서만 바꾼다 (웹 wordBreak, iOS lineBreakStrategyIOS)
  modeRule: { ...GAME_TEXT.body, textAlign: 'center' },
  optionCol: { gap: 6 },
  btn: { paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center' },
  btnText: { ...GAME_TEXT.button, color: COLOR.paper },
  bar: { height: 52, flexDirection: 'row', gap: 6, alignItems: 'stretch', alignSelf: 'stretch' },
  right: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6 },
  autoBtn: { width: 80, height: 52, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center' },
  autoText: { ...GAME_TEXT.small, fontWeight: '700', color: COLOR.ink, textAlign: 'center' },
  message: { ...GAME_TEXT.small, color: COLOR.ink, height: 20, marginTop: 6, alignSelf: 'stretch', textAlign: 'center' },
  area: { flex: 1, alignSelf: 'stretch', alignItems: 'center', marginTop: 4 },
  controls: { alignSelf: 'stretch', marginTop: 10 },
});
