/*
 * [index.tsx] 홈 화면 S-03 (주소: /) — 로그인하면 가장 먼저 보이는 화면
 *
 * 2026-12-02 개편 (사용자 요청, 팀 확인 전): 3D 방 데모(dev/room_demo/room_iso_demo_v1.html)를 홈 전체 화면으로 쓴다.
 *  - 화면 전체가 떠 있는 섬 방이다. 하단 탭·큰 버튼·빠른 버튼·'오늘 챙길 것' 카드는 홈에서 뺐다.
 *  - 방 안에서 하는 일
 *    · 문: 출발 준비 중이면 하랑이가 문까지 걸어가 사라진 뒤 [여행 지도 보기]가 나온다.
 *          출발할 길이 없으면 길찾기(지금 상태의 큰 버튼이 가던 곳)로 간다. 길을 권하지 않는 상태(폭염·폭풍 등)면 말풍선으로 이유를 알린다.
 *    · 탁자 위 장부: 장부(/ledger)
 *    · 게임 상자: 게임 모음(/games)
 *  - 위에 겹치는 것: 왼쪽 위 날씨·지역 배지(/weather), 오른쪽 위 ★ 메뉴, 하랑이 말풍선, 장부·게임 라벨, 아래 알림 띠
 *  - ★ 메뉴: 마이페이지 · 길찾기 · 장부 · 게임주머니 · 하랑이와 대화 · 오늘 페이지, 그 아래 '오늘 챙길 것'
 *  - [결정 필요] 길찾기가 갈 곳, 게임주머니 대상(/games로 둠), 하단 탭을 다른 화면에서도 뺄지
 *
 * 3D 방을 그리는 방식 (components/room_3d*.tsx, 장면은 room3d/scene_core.ts 하나)
 *  - 웹: 브라우저에서 바로 그림
 *  - 앱: WebView 또는 expo-gl (lib/room_engine.ts). 둘 다 안 되면 2D 방 그림으로 넘어간다.
 *
 * 날씨 배지
 *  - 서버 POST /weather로 지금 기온과 기준 시(hour)를 받아 보여 준다. 좌표는 본문으로만 보낸다.
 *  - 체감온도는 서버 계산식이 정해지지 않아 [○]로 둔다 [결정 필요: 체감온도 계산식]
 *  - 날씨를 못 읽으면 "날씨 확인 불가" 상태가 된다 (이전 값으로 추측하지 않음)
 *  - 방 날씨 연출: 폭염 상태 → 더위, 폭풍 상태 → 폭풍, 그 밖에는 기준 시가 19시~5시면 밤, 아니면 낮
 *
 * 개발 중 미리보기: 주소 뒤에 ?state=heat 처럼 붙이면 그 상태로 보인다 (__DEV__일 때만, 배포 앱에서는 무시)
 *  - 이름: none, active, notice, heat, storm, unknown, outside, empty
 *
 * 하랑이 대사: 승인 대사 대기. 목업 자리 표시를 그대로 둔다 [창작, 승인 필요]
 */
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { FontScaleCap, Text } from '../components/app_text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DevStatePanel } from '../components/dev_state_panel';
import { APP_MAX_WIDTH } from '../components/phone_column';
import { PixelSprite } from '../components/pixel_book';
import { Room3D, ROOM_3D_SUPPORTED } from '../components/room_3d';
import { RoomEditBar } from '../components/room_edit_bar';
import { StarMenu, type StarMenuItem } from '../components/star_menu';
import { findDistrict } from '../lib/districts';
import { pickTouchLine, touchLinesFor } from '../lib/talk_lines';
import { BADGE_TONE, HOME_STATES, HomeGo, pickBubble, ROOM_IMAGE, TIP_ICON } from '../lib/home_state';
import { usePlace } from '../lib/place_context';
import { displayName } from '../lib/profile';
import { useProfile } from '../lib/profile_context';
import { ROOM_ENGINE_LABEL, setRoomEngine, useRoomEngine, type RoomEngine } from '../lib/room_engine';
import { COLOR, pxBox } from '../lib/theme';
import { getRoom, saveRoom } from '../lib/server_api';
import { useHomeSound } from '../lib/home_sound';
import { useHomeWeather } from '../lib/use_home_weather';
import { useRoomSkyPref, type RoomSkyPref } from '../lib/room_sky_pref';
import { useToday } from '../lib/today_context';
import { ROOM_LOCKED, ROOM_MAX_ITEMS, type RoomAnchors, type RoomEditAction, type RoomEvent, type RoomItem, type RoomItemKind, type RoomWeather } from '../room3d/protocol';

// 날씨 배지 아이콘: 배지 바탕 색(tone)에 맞춘 상태 아이콘 (dev/app/assets/weather/)
const BADGE_IMAGE: Record<string, number> = {
  normal: require('../../assets/weather/sun.png'),
  warn: require('../../assets/weather/heat.png'),
  storm: require('../../assets/weather/storm.png'),
  grey: require('../../assets/weather/unknown.png'),
};

// 말풍선 꼬리 7x7 (K 잉크 테두리, F 종이색 속)
const BUBBLE_TAIL = ['KFFFFFK', 'KFFFFK.', 'KFFFK..', 'KFFK...', 'KFK....', 'KK.....', 'K......'];
const BUBBLE_SHOW_MS = 4000; // 말풍선이 떠 있는 시간 (4초 뒤 사라짐)
const BADGE_H = 44;

// 출발 대사의 길 이름: "근대골목길"처럼 이름이 '길'로 끝나면 '길'을 또 붙이지 않는다
const routeTitle = (title?: string) => (!title ? '오늘의 길' : title.endsWith('길') ? title : `${title} 길`);

const soon = (what: string) => router.push({ pathname: '/soon', params: { what } });

// 길찾기·알림 띠가 갈 곳. 화면이 아직 없는 곳은 준비 중으로 보낸다.
function go(target: HomeGo | undefined) {
  if (!target) return;
  if (target === 'today') router.push('/today');
  else if (target === 'courses') router.push('/courses');
  else if (target === 'region') router.push({ pathname: '/today', params: { only: 'place' } });
  else if (target === 'reroute') router.push('/reroute');
  else soon('이어하기'); // travel: 진행 중인 여행이 저장되지 않아 아직 이어 갈 수 없다
}

// 꾸미기: 넣기·빼기를 못 할 때 알림 [창작, 팀 확인 필요]
// 꾸미기 배치를 계정에 저장하지 못했을 때 [창작, 팀 확인 필요]
const SAVE_FAIL_NOTE = '배치를 저장하지 못했어요. 이 화면에서만 바뀌었어요';

const EDIT_NOTE = {
  full: `방이 꽉 찼어요 (${ROOM_MAX_ITEMS}개까지)`,
  noSpace: '놓을 자리가 없어요',
  locked: '탁자와 게임 상자는 뺄 수 없어요',
} as const;

// 방 날씨 연출: 홈 상태의 방(낮·더위·폭풍)과 기준 시로 정한다
function roomWeather(room: 'day' | 'heat' | 'storm', hour: number | null): RoomWeather {
  if (room !== 'day') return room;
  return hour !== null && (hour >= 19 || hour < 6) ? 'night' : 'day';
}

export default function HomeScreen() {
  const { place } = usePlace();
  const { profile } = useProfile();
  const name = displayName(profile);
  const insets = useSafeAreaInsets();
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const sceneW = Math.min(winWidth, APP_MAX_WIDTH);
  // 실제로 차지한 높이 (안드로이드는 창 높이에 네비게이션 바 자리가 빠져 있어서, 재지 않으면 아래에 바탕색 띠가 보인다)
  const [rootH, setRootH] = useState(0);
  const sceneH = Math.max(rootH, winHeight);
  const k = sceneW / 390; // 목업 좌표 → 화면 좌표 배율
  const top = insets.top + 10;

  // 출발: 문을 누르거나 하랑이가 문 앞에 닿으면 하랑이가 문까지 걸어가 사라지고, 그다음 [여행 지도 보기]
  const today = useToday();
  const route = today.chosen !== null ? today.result?.routes?.[today.chosen] : undefined;
  const [depart, setDepart] = useState<'idle' | 'going'>('idle');
  const [bubbleGone, setBubbleGone] = useState(false);
  const [nextShown, setNextShown] = useState(false);
  const [readyOff, setReadyOff] = useState(false); // '나가지 않기'를 누르면 출발 준비를 접는다
  const [leaveAsk, setLeaveAsk] = useState(false);
  // 꾸미기: 물건을 골라 옮기고 돌린다. 저장은 아직 없다 (새로고침하면 기본 배치, 계정 저장은 다음 단계)
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<RoomItemKind | null>(null);
  const [editAction, setEditAction] = useState<{ n: number; action: RoomEditAction } | null>(null);
  const [editNote, setEditNote] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState<Partial<Record<RoomItemKind, string>>>({}); // 꾸미기 목록 그림 (장면이 찍어 보낸다)
  // 계정에 저장한 방 배치 (GET /room). 없거나 못 읽으면 null → 기본 배치
  const [savedLayout, setSavedLayout] = useState<RoomItem[] | null>(null);
  useEffect(() => {
    let alive = true;
    getRoom().then((r) => {
      if (alive && r.ok && r.data.items) setSavedLayout(r.data.items);
    });
    return () => {
      alive = false;
    };
  }, []);
  // 방 바깥 연출: 자동(날씨·시간) 또는 꾸미기에서 직접 고른 값 (이 기기에만 저장)
  const [skyPref, setSkyPref] = useRoomSkyPref();
  const skyBefore = useRef<RoomSkyPref>('auto'); // 꾸미기를 시작할 때 값 (되돌리기용)
  const edit = (action: RoomEditAction) => {
    setEditAction((p) => ({ n: (p?.n ?? 0) + 1, action }));
    setEditNote(null);
    if (action === 'cancel') setSkyPref(skyBefore.current); // 바깥 연출도 꾸미기 전으로
    if (action === 'cancel' || action === 'done') {
      setEditing(false);
      setPicked(null);
    }
  };
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const [use3D, setUse3D] = useState(ROOM_3D_SUPPORTED); // 3D를 못 그리면 2D 방 그림으로
  const [anchors, setAnchors] = useState<RoomAnchors>({ head: null, book: null, game: null, door: null, pick: null });
  const [note, setNote] = useState<string | null>(null); // 문을 눌렀지만 길을 권하지 않을 때 말풍선에 잠깐 보이는 이유

  const confirmLeave = () => {
    today.choose(null);
    setReadyOff(false);
    setLeaveAsk(false);
  };
  const ready = depart === 'idle' && !!route && !readyOff; // 출발 준비: 문 위 화살표와 출발 대사

  // 날씨와 상태 (좌표는 요청 본문으로만 보낸다, 개발 중 ?state= 미리보기 포함)
  const hw = useHomeWeather();
  const s = HOME_STATES[hw.stateKey];
  // 홈 소리: 낮/밤 배경음악과 비·더위 효과음 (방 날씨와 같은 값을 따른다)
  useHomeSound(skyPref === 'auto' ? roomWeather(s.room, hw.hour) : skyPref);
  const tone = BADGE_TONE[s.tone];
  const bubbleText = useMemo(() => pickBubble(s.bubbles), [hw.stateKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const areaName = !place ? '중구' : place.kind === 'district' ? (findDistrict(place.code)?.name ?? '선택한 동네') : '현재 위치';
  const live = s.live && hw.temp !== null && hw.hour !== null;
  const temp = live ? String(Math.round(hw.temp!)) : '-';
  // 기준 시각: 받은 날씨의 시각. 폭염·호우 안내도 기준 시각을 함께 적는다 (CLAUDE.md 민감한 소재). 없으면 확인 중/확인 불가
  const base = hw.hour !== null ? `${hw.hour}시` : hw.loading && !hw.preview ? '확인 중' : '확인 불가';
  const badgeMain = s.badgeMain.replace('{temp}', temp);
  const badgeSub = s.badgeSub.replace('{area}', areaName).replace('{base}', base);

  const startDepart = () => {
    if (depart !== 'idle') return;
    setDepart('going');
    if (!use3D) {
      // 2D 방: 걷는 연출 없이 바로 지도 버튼
      setBubbleGone(true);
      setNextShown(true);
    }
  };
  const resetDepart = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setDepart('idle');
    setBubbleGone(false);
    setNextShown(false);
    setReadyOff(false);
  };
  // 브리핑에서 길을 새로 고르고 돌아오면 출발 준비 상태부터 다시 보여 준다
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (today.chosen !== null) resetDepart(); }, [today.chosen]);

  // 길찾기: 출발 준비 중이면 출발, 아니면 지금 상태의 큰 버튼이 가던 곳. 길을 권하지 않는 상태면 이유를 말풍선으로.
  const findWay = () => {
    if (ready) return startDepart();
    if (s.cta.go) return go(s.cta.go);
    setNote(s.cta.title);
  };

  // 하랑이를 누르면 무작위 대사를 말풍선에 잠깐 보인다. 출발 걸음 중에는 무시한다
  const touchLast = useRef<string | null>(null);
  const touchHarangi = () => {
    if (depart !== 'idle') return;
    const text = pickTouchLine(touchLinesFor(hw.stateKey, new Date().getHours()), touchLast.current);
    touchLast.current = text;
    setNote(text.replace('{name}', name));
  };

  const onRoomEvent = (e: RoomEvent) => {
    if (e.type === 'door') findWay();
    else if (e.type === 'harangi') touchHarangi();
    else if (e.type === 'book') router.push('/ledger');
    else if (e.type === 'game') router.push('/games');
    else if (e.type === 'departed') {
      setBubbleGone(true);
      timers.current.push(setTimeout(() => setNextShown(true), 300));
    } else if (e.type === 'anchors') setAnchors(e.anchors);
    else if (e.type === 'select') setPicked(e.kind);
    else if (e.type === 'editNote') setEditNote(EDIT_NOTE[e.note]);
    else if (e.type === 'thumbs') setThumbs(e.thumbs);
    else if (e.type === 'layout') {
      // [다 했어요] → 계정에 저장한다. 못 하면 하랑이 말풍선으로 잠깐 알린다 (방은 이 화면에서만 바뀐 채로 둔다)
      saveRoom(e.items).then((r) => {
        if (!r.ok) setNote(SAVE_FAIL_NOTE);
      });
    }
    else if (e.type === 'error') {
      if (e.fatal) setUse3D(false);
      if (__DEV__) console.warn('[홈 3D 방]', e.message);
    }
  };

  // 말풍선: 출발 전에는 출발 대사, 걷는 동안 걸으러 가는 대사, 그다음 숨김. 문 이유(note)가 있으면 그것을 먼저.
  const bubbleMode: 'main' | 'depart' | 'none' = depart === 'idle' ? (ready ? 'depart' : 'main') : bubbleGone ? 'none' : 'depart';
  const departText = depart === 'idle' ? `오늘은 ${routeTitle(route?.title)}로 가 볼까요?` : '자, 이제 오늘의 길을 걸으러 가요!';
  const shownText = note ?? (bubbleMode === 'depart' ? departText : bubbleText.replace('{name}', name));
  const bubbleKey = `${bubbleMode}|${shownText}`;
  const [hiddenKey, setHiddenKey] = useState<string | null>(null);
  // 기본 말풍선(날씨 안내 문구)은 이 화면에서 한 번만 보인다. 하랑이를 눌러 뜬 대사는 그때마다 보인다.
  const [introDone, setIntroDone] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => {
      setHiddenKey(bubbleKey);
      setNote(null);
      if (bubbleMode === 'main') setIntroDone(true);
    }, BUBBLE_SHOW_MS);
    return () => clearTimeout(id);
  }, [bubbleKey]);
  const bubbleShown = (note !== null || (bubbleMode !== 'none' && !(bubbleMode === 'main' && introDone))) && hiddenKey !== bubbleKey;
  const bubbleW = 172 * k;
  const head = use3D ? anchors.head : null;
  // 말풍선 자리: 3D 방이면 하랑이 머리 위, 아니면 목업 자리. 배지와 겹치지 않게 배지 아래로는 내리지 않는다.
  const bubbleBox = head
    ? {
        left: Math.min(Math.max(4, head.x - 60 * k), sceneW - bubbleW - 4),
        bottom: sceneH - head.y + (BUBBLE_TAIL.length * 3 + 8) * k,
        tailLeft: Math.min(Math.max(8, head.x - Math.min(Math.max(4, head.x - 60 * k), sceneW - bubbleW - 4) - 10), bubbleW - 30),
      }
    : { left: 40 * k, bottom: sceneH * 0.5, tailLeft: 120 * k - 3 };

  const banner = s.banner;
  const bottomGap = insets.bottom + (banner ? 44 : 12);

  // ★ 메뉴
  const engine = useRoomEngine();
  const menu: StarMenuItem[] = [
    { key: 'me', label: '마이페이지', icon: require('../../assets/icon_settings_v1.png'), onPress: () => router.push('/me') },
    {
      key: 'way',
      label: '길찾기',
      sub: ready ? `${routeTitle(route?.title)}로 출발해요` : s.cta.go ? s.cta.sub ?? s.cta.title : s.cta.title,
      icon: require('../../assets/depart_arrow.png'),
      disabled: !ready && !s.cta.go,
      onPress: findWay,
    },
    { key: 'ledger', label: '장부', sub: '방 안 탁자 위 책을 눌러도 열려요', icon: require('../../assets/ledger_closed_sprite_v1.png'), onPress: () => router.push('/ledger') },
    { key: 'games', label: '게임', sub: '방 안 게임 상자를 눌러도 열려요', icon: require('../../assets/icon_game_box_v1.png'), onPress: () => router.push('/games') },
    { key: 'chat', label: '하랑이와 대화', icon: require('../../assets/harangi_face_v2.webp'), onPress: () => router.push('/chat') },
    // 2026-12-03 사용자 요청: '주머니' 칸은 메뉴에서 뺐다 (게임주머니와 아이콘이 같았음). /pouch 화면 자체는 그대로 있다
    // 오늘 페이지 아이콘은 펼친 장부 그림 (첫 만남 안내에서 쓰는 그림을 다시 씀)
    { key: 'today', label: '오늘 페이지', icon: require('../../assets/tutorial/item_ledger_open.webp'), onPress: () => router.push('/today_page') },
  ];

  return (
    <View style={styles.safe} onLayout={(e) => setRootH(e.nativeEvent.layout.height)}>
      {/* 방 그림 위 글자(배지·말풍선·라벨)는 그림 좌표에 맞춰 놓여 있어 글자 크기 설정을 따르지 않는다 */}
      <FontScaleCap max={1}>
      <View style={[styles.scene, { width: sceneW, height: sceneH }]}>
        {use3D ? (
          <Room3D
            width={sceneW}
            height={sceneH}
            weather={skyPref === 'auto' ? roomWeather(s.room, hw.hour) : skyPref}
            doorReady={ready}
            departing={depart === 'going'}
            controlsHidden={depart !== 'idle' || editing}
            editing={editing}
            editAction={editAction}
            savedLayout={savedLayout}
            padBottom={bottomGap}
            onEvent={onRoomEvent}
          />
        ) : (
          // 2D 방: 3D를 그릴 수 없을 때. 문 자리(왼쪽)와 탁자 위 책 자리를 누를 수 있다
          <>
            <Image source={ROOM_IMAGE[s.room]} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <Image
              source={require('../../assets/harangi_pixel_idle_transparent.png')}
              style={{ position: 'absolute', left: sceneW * 0.18, top: sceneH * 0.55, width: 92 * k, height: 95 * k }}
              resizeMode="contain"
            />
            <Pressable onPress={findWay} accessibilityLabel="현관문" style={{ position: 'absolute', left: 0, top: sceneH * 0.3, width: sceneW * 0.2, height: sceneH * 0.35 }} />
          </>
        )}

        {/* 날씨·지역 배지 (누르면 날씨 상세) */}
        <Pressable
          onPress={() => router.push('/weather')}
          style={[styles.badge, { ...pxBox(tone.bg, tone.shade), borderWidth: 2.5, left: 12, top, maxWidth: sceneW - 12 - 72 }]}
        >
          <View style={styles.badgeIconSlot}>
            <Image source={BADGE_IMAGE[s.tone]} style={styles.badgeIcon} resizeMode="contain" />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.badgeMain}>{badgeMain}</Text>
            <Text style={styles.badgeSub}>{badgeSub}</Text>
          </View>
        </Pressable>

        <StarMenu top={top} items={menu}>
          {/* 오늘 챙길 것 (홈 본문 카드였던 것) */}
          <View style={styles.tips}>
            <Text style={styles.tipsTitle}>오늘 챙길 것</Text>
            {s.tips.map((label) => (
              <View key={label} style={styles.tipRow}>
                {TIP_ICON[label] ? <Image source={TIP_ICON[label]} style={{ width: 28, height: 28 }} /> : null}
                <Text style={styles.tipText}>{label}</Text>
              </View>
            ))}
          </View>
          {/* 개발용: 앱에서 3D 방 그리는 방식 바꾸기 (배포 빌드에는 나오지 않음) */}
          {__DEV__ && Platform.OS !== 'web' ? (
            <View style={styles.tips}>
              <Text style={styles.tipsTitle}>[개발] 3D 방 방식</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(Object.keys(ROOM_ENGINE_LABEL) as RoomEngine[]).map((e) => (
                  <Pressable
                    key={e}
                    onPress={() => {
                      setRoomEngine(e);
                      setUse3D(true);
                    }}
                    style={[styles.devChip, engine === e && { backgroundColor: COLOR.yellow }]}
                  >
                    <Text style={styles.devChipText}>{ROOM_ENGINE_LABEL[e]}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
        </StarMenu>

        {/* 방 안 물건 라벨: 장부(탁자 위 책), 게임 상자. 3D 장면이 알려 준 자리에 겹쳐 그린다 */}
        {use3D && anchors.book && depart === 'idle' && !editing ? (
          <Pressable onPress={() => router.push('/ledger')} accessibilityLabel="장부 열기" style={[styles.mark, { left: anchors.book.x - 34, top: anchors.book.y - 14 }]}>
            <Text style={styles.markText}>장부 ▾</Text>
          </Pressable>
        ) : null}
        {use3D && anchors.game && depart === 'idle' && !editing ? (
          <Pressable onPress={() => router.push('/games')} accessibilityLabel="게임 모음 열기" style={[styles.mark, { left: anchors.game.x - 34, top: anchors.game.y - 14 }]}>
            <Text style={styles.markText}>게임 ▾</Text>
          </Pressable>
        ) : null}
        {use3D && anchors.door && depart === 'idle' && !ready && !editing ? (
          <Pressable onPress={findWay} accessibilityLabel="길찾기 열기" style={[styles.mark, { left: Math.max(6, anchors.door.x - 38), top: anchors.door.y - 14 }]}>
            <Text style={styles.markText}>길찾기 ▾</Text>
          </Pressable>
        ) : null}
        {/* 출발 준비: 문 위 노란 화살표 (누르면 출발) */}
        {use3D && ready && anchors.door ? (
          <Pressable onPress={startDepart} accessibilityLabel="현관문으로 나가기" style={{ position: 'absolute', left: anchors.door.x - 28, top: anchors.door.y - 60, zIndex: 6 }}>
            <Image source={require('../../assets/depart_arrow.png')} style={{ width: 56, height: 56, transform: [{ rotate: '180deg' }] }} resizeMode="contain" />
          </Pressable>
        ) : null}

        {/* 말풍선 */}
        {bubbleShown ? (
          <View style={[styles.bubble, { left: bubbleBox.left, bottom: Math.min(bubbleBox.bottom, sceneH - (top + BADGE_H + 6) - 40), width: bubbleW }]} pointerEvents="none">
            <Text style={styles.bubbleText}>{shownText}</Text>
            <View style={[styles.tail, { left: bubbleBox.tailLeft }]}>
              <PixelSprite grid={BUBBLE_TAIL} cell={3} />
            </View>
          </View>
        ) : null}

        {/* 꾸미기 (왼쪽 아래). 나가지 않기·여행 지도 보기가 있을 때는 숨긴다 */}
        {use3D && !editing && !ready && !nextShown && depart === 'idle' ? (
          <Pressable
            onPress={() => {
              skyBefore.current = skyPref;
              setEditing(true);
            }}
            accessibilityLabel="방 꾸미기" style={[styles.mark, styles.bottomBtn, { bottom: bottomGap }]}>
            <Text style={[styles.markText, { fontSize: 15 }]}>꾸미기</Text>
          </Pressable>
        ) : null}
        {/* 꾸미기: 고른 물건 바로 위에 [돌리기]·[빼기] (탁자·게임 상자는 빼기 없음, 벽 물건은 돌리기 없음) */}
        {editing && picked && anchors.pick ? (
          <View style={[styles.pickPop, { left: Math.min(Math.max(6, anchors.pick.x - 70), sceneW - 146), top: Math.max(top + BADGE_H + 8, anchors.pick.y - 46) }]}>
            {picked !== 'wallkite' ? (
              <Pressable onPress={() => edit('rotate')} accessibilityLabel="고른 물건 돌리기" style={styles.pickBtn}>
                <Text style={styles.markText}>돌리기</Text>
              </Pressable>
            ) : null}
            {!ROOM_LOCKED.includes(picked) ? (
              <Pressable onPress={() => edit('remove')} accessibilityLabel="고른 물건 빼기" style={styles.pickBtn}>
                <Text style={styles.markText}>빼기</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {editing ? (
          <RoomEditBar
            picked={picked}
            note={editNote}
            thumbs={thumbs}
            bottom={bottomGap}
            onAdd={(kind) => edit(`add:${kind}`)}
            onCancel={() => edit('cancel')}
            onDone={() => edit('done')}
            sky={skyPref}
            onSky={setSkyPref}
          />
        ) : null}

        {/* 나가지 않기 / 여행 지도 보기 (왼쪽 아래, 방향 패드 반대편) */}
        {ready ? (
          <Pressable onPress={() => setLeaveAsk(true)} style={[styles.mark, styles.bottomBtn, { bottom: bottomGap, backgroundColor: BADGE_TONE.normal.bg }]}>
            <Text style={[styles.markText, { fontSize: 15 }]}>나가지 않기</Text>
          </Pressable>
        ) : null}
        {nextShown ? (
          <Pressable
            onPress={() => router.push('/travel')}
            style={[pxBox(COLOR.red, COLOR.redDark), styles.bottomBtn, { borderWidth: 2.5, boxShadow: 'none', bottom: bottomGap }]}
          >
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>여행 지도 보기 ›</Text>
          </Pressable>
        ) : null}

        {/* 개발용: 출발 모션 보기 / 다시 보기 (배포 빌드에는 나오지 않음) */}
        {__DEV__ ? (
          <Pressable onPress={depart === 'idle' ? startDepart : resetDepart} style={[styles.devBtn, { top: top + BADGE_H + 14 }]}>
            <Text style={styles.devChipText}>{depart === 'idle' ? '[개발] 출발 모션 보기' : '[개발] 다시 보기'}</Text>
          </Pressable>
        ) : null}

        {/* 알림 띠 (화면 맨 아래, 경고는 분홍, 알림은 노랑) */}
        {banner ? (
          <Pressable
            onPress={() => go(banner.go)}
            style={[styles.banner, { paddingBottom: 6 + insets.bottom, backgroundColor: banner.kind === 'warn' ? '#ffe1d6' : COLOR.yellow }]}
          >
            <Text style={[styles.bannerText, banner.kind === 'warn' && { color: COLOR.redDark }]}>{banner.text.replace('{base}', base)}</Text>
          </Pressable>
        ) : null}
      </View>
      </FontScaleCap>

      {leaveAsk ? (
        <View style={styles.askDim}>
          <View style={[pxBox(COLOR.paper), styles.askBox]}>
            <Text style={styles.askTitle}>길 선택이 취소돼요</Text>
            <Text style={styles.askText}>나가면 고른 길이 사라져요. 다시 길을 골라야 해요.</Text>
            <View style={styles.askBtns}>
              <Pressable onPress={() => setLeaveAsk(false)} style={[pxBox(), styles.askBtn]}>
                <Text style={styles.askBtnText}>취소</Text>
              </Pressable>
              <Pressable onPress={confirmLeave} style={[pxBox(COLOR.red, COLOR.redDark), styles.askBtn]}>
                <Text style={[styles.askBtnText, { color: '#fff' }]}>확인</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}
      <DevStatePanel />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#7cc8f0', alignItems: 'center' },
  scene: { overflow: 'hidden' },
  askDim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 20, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  askBox: { padding: 18, gap: 10 },
  askTitle: { fontSize: 17, fontWeight: '800', color: COLOR.ink },
  askText: { fontSize: 14, lineHeight: 20, color: COLOR.ink },
  askBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  askBtn: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  askBtnText: { fontSize: 15, fontWeight: '800', color: COLOR.ink },

  badge: { position: 'absolute', zIndex: 7, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: 8, minHeight: BADGE_H },
  badgeIconSlot: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  badgeIcon: { width: 24, height: 24 },
  badgeMain: { fontSize: 12, fontWeight: '700', color: COLOR.ink },
  badgeSub: { fontSize: 12, color: COLOR.muted },

  mark: { position: 'absolute', zIndex: 5, paddingVertical: 2, paddingHorizontal: 8, ...pxBox(COLOR.cream), borderWidth: 2.5, boxShadow: 'none' },
  markText: { fontSize: 13, fontWeight: '800', color: COLOR.ink },
  pickPop: { position: 'absolute', zIndex: 9, flexDirection: 'row', gap: 6 },
  pickBtn: { paddingVertical: 6, paddingHorizontal: 12, ...pxBox(COLOR.cream), borderWidth: 2.5, boxShadow: 'none' },
  bottomBtn: { position: 'absolute', left: 12, zIndex: 7, paddingVertical: 10, paddingHorizontal: 14 },

  bubble: { ...pxBox(COLOR.paper), borderWidth: 2.5, boxShadow: 'none', position: 'absolute', zIndex: 8, paddingVertical: 6, paddingHorizontal: 8 }, // 메뉴 글자(zIndex 5)보다 위에 떠야 가리지 않는다
  bubbleText: { fontSize: 13, lineHeight: 18, color: COLOR.ink },
  tail: { position: 'absolute', top: '100%' },

  banner: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 6, paddingTop: 8, paddingHorizontal: 12, borderTopWidth: 3, borderTopColor: COLOR.ink },
  bannerText: { fontSize: 13, lineHeight: 17, fontWeight: '700', color: COLOR.ink },

  tips: { ...pxBox(COLOR.paper), padding: 12, gap: 8 },
  tipsTitle: { fontSize: 15, fontWeight: '800', color: COLOR.ink },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tipText: { fontSize: 15, color: COLOR.ink, flexShrink: 1 },
  devBtn: { position: 'absolute', right: 12, zIndex: 7, backgroundColor: '#fff3e0', borderWidth: 1.5, borderColor: COLOR.ink, paddingVertical: 4, paddingHorizontal: 8 },
  devChip: { borderWidth: 1.5, borderColor: COLOR.ink, paddingVertical: 6, paddingHorizontal: 10, backgroundColor: '#fff3e0' },
  devChipText: { fontSize: 11, fontWeight: '800', color: COLOR.ink },
});
