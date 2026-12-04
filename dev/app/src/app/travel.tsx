// 여행 지도 (주소: /travel) — 목업 "여행 지도 (S-05)" + 길 안내.
// 내 위치는 처음 경로를 받을 때와 "새 경로 보기"를 누를 때만 서버로 보낸다. 걷는 동안의 위치는 기기 안에서만 쓴다.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, KeyboardAvoidingView, Linking, Platform, Pressable, Vibration, View } from 'react-native';
import { Text } from '../components/app_text';
import { CoursePlacesCard } from '../components/course_places_card';
import { CONTENT } from '../components/phone_column';
import { ScreenHead } from '../components/screen_head';
import { StampSlam } from '../components/stamp_slam';
import { NowLine, RouteBriefCard, TalkBar, TalkControls, TalkLog } from '../components/talk_panel';
import { TmapView } from '../components/tmap_view';
import { ArrivedSheet, ArriveFailKind, ArriveFailSheet, DoneCardSheet } from '../components/travel_sheets';
import { cardImageFromResults, courseFromResults, getStamps, missionFromResults, sayToHarangi } from '../lib/agents_api';
import {
  missionChoices, pendingMissions, progressText, routeInput, storyPlaceIndex, TalkCard, TalkChoice, travelNow,
} from '../lib/talk_input';
import { line } from '../lib/talk_lines';
import { useTripTalk } from '../lib/trip_talk_context';
import { LOCATION_HELP, locationChoices } from '../lib/location_help';
import { useChatMission } from '../lib/use_chat_mission';
import { useThinking } from '../lib/use_thinking';
import type { TodayRoute } from '../lib/server_api';
import { getCurrentLocation, setSimLocation } from '../lib/location';
import { takeReplanRequest } from '../lib/replan_request';
import { takeGameMissionDone } from '../lib/game_mission_request';
import { addDevStamp, devStamps } from '../lib/dev_stamps';
import { MODE_LABEL } from '../lib/labels';
import { usePlace } from '../lib/place_context';
import { getPlaceStatus, getWalk, getWeatherMode, PlaceStatus, WalkPlace, WalkResult } from '../lib/server_api';
import { BTN_RED, COLOR, pxBox } from '../lib/theme';
import type { MapState } from '../lib/tmap_html';
import { useToday } from '../lib/today_context';
import { useAuth } from '../lib/auth_context';
import { listTrips, saveTrip, tripCardParams } from '../lib/trip_store';
import { doneTrip } from '../lib/trip_card_data';
import { pickTripCardPic } from '../lib/trip_card_pics';
import { useProfile } from '../lib/profile_context';
import { displayName } from '../lib/profile';
import { useKeyboardInset } from '../lib/use_keyboard_inset';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLiveLocation } from '../lib/use_live_location';
import { buildTrack, distM, LatLng, nextStep, passedPath, pointAt, project, remainingPath, turnMark } from '../lib/walk_nav';

const APP_KEY = process.env.EXPO_PUBLIC_TMAP_APP_KEY ?? '';

// 아래 기준값은 팀이 정하기 전의 임시 값이다 (dev/CLAUDE.md "결정 필요": 이탈 기준 N미터·M초, 도착 판정).
const OFF_ROUTE_M = 40; // 경로에서 이만큼 벗어나면 이탈 후보
const OFF_ROUTE_SEC = 10; // 이 시간 동안 계속 벗어나 있으면 새 경로를 제안한다
const SNOOZE_SEC = 60; // "그대로 가기"를 누르면 이 시간 동안 다시 묻지 않는다
const ARRIVE_M = 50; // 장소에서 이 거리 안이면 도착으로 본다 (서버 미션 반경 100m보다 좁게)
const SIM_STEP_M = 15; // 시뮬레이션에서 1초마다 걷는 거리
// 날씨 변경 띠·알림창 (목업 travel_map_mockup_v1.html "날씨 변경 · 경로 변경 알림 띠", "코스 변경 알림창")
// 길을 받을 때의 모드보다 지금 모드가 더 조심해야 하는 쪽이면 알린다. UNKNOWN(날씨 확인 불가)은 추측하지 않고 알리지 않는다.
// [결정 필요] 다시 확인하는 간격과 "더 조심해야 하는 쪽"의 순서는 팀이 정하기 전의 임시 값이다.
const WEATHER_CHECK_MS = 5 * 60_000;
const MODE_RANK: Record<string, number> = { EXPLORE: 0, SHADE: 1, INDOOR: 2, SAFETY: 3, HOLD: 4 };
const worseMode = (from: string | undefined, to: string) =>
  from !== undefined && MODE_RANK[from] !== undefined && MODE_RANK[to] !== undefined && MODE_RANK[to] > MODE_RANK[from];
const STATUS_CHECK_MS = 60_000; // 여행 중 장소 운영 상태를 다시 묻는 간격 (서버도 장소 목록을 최대 5분 기억한다)
// 다음 장소 이름 옆 표시 (목업 travel_map_mockup_v1.html .tag.run '운영 중', .tag.stop '일시 중단'). 상태를 아직 모르면 표시하지 않는다
const NEXT_TAG: Record<string, { label: string; tone: 'sage' | 'red' | 'yellow' } | undefined> = {
  open: { label: '다음 · 운영 중', tone: 'sage' },
  paused: { label: '다음 · 일시 중단', tone: 'red' },
  unknown: { label: '다음 · 운영 미확인', tone: 'yellow' },
};

type Phase =
  | { name: 'loading' }
  | { name: 'error' }
  // all: 처음 받은 장소 전체(핀용), walk: 지금 따라가는 경로, offset: walk가 시작하는 장소 번호(새 경로를 받으면 커진다)
  | { name: 'ready'; all: WalkPlace[]; walk: WalkResult; offset: number };

type Focus = { n: number; index: number | null }; // n은 누를 때마다 늘어난다. null이면 경로 전체


const nowMs = () => Date.now(); // 이벤트 처리 안에서만 부른다
const distText = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m)}m`);
const minText = (sec: number) => `${Math.max(1, Math.round(sec / 60))}분`;

// 여행 중 생긴 일과 그때 내는 칩 (설계 v3). 첫 칩이 하랑이가 권하는 쪽이다.
type Notice = 'off' | 'wx' | 'closed';
const NOTICE_CHOICES: Record<Notice, TalkChoice[]> = {
  off: [
    { id: 'off:replan', label: '여기서 다시 길 찾기', match: /다시|새\s*길|찾아/, primary: true },
    { id: 'off:keep', label: '원래 길로 갈게', match: /원래|그대로/ },
  ],
  wx: [
    { id: 'wx:alt', label: '다른 길 짜 줘', match: /다른\s*길|실내|바꿔/, primary: true },
    { id: 'wx:keep', label: '그대로 갈게', match: /그대로|괜찮/ },
  ],
  closed: [
    { id: 'closed:alt', label: '빼고 다시 짜 줘', match: /빼고|다른|바꿔/, primary: true },
    { id: 'closed:keep', label: '그대로 둘게', match: /그대로|괜찮/ },
  ],
};

export default function TravelScreen() {
  const today = useToday();
  const route = today.chosen !== null ? today.result?.routes?.[today.chosen] : undefined;
  // 개발 중 미리보기: ?paused=1 이면 다음 장소를 일시 중단으로 본다 (운영자 웹에서 바꾸지 않고 화면만 확인)
  const params = useLocalSearchParams<{ paused?: string; wx?: string }>();
  const devPaused = __DEV__ && params.paused === '1';
  // 개발 중 미리보기: ?wx=SAFETY 처럼 지금 날씨 모드를 정해 날씨 변경 띠·알림창을 본다 (서버를 부르지 않음)
  const devWx = __DEV__ && typeof params.wx === 'string' && MODE_RANK[params.wx] !== undefined ? params.wx : null;
  const { place } = usePlace();
  const [phase, setPhase] = useState<Phase>({ name: 'loading' });
  const [attempt, setAttempt] = useState(0); // "다시 시도"를 누르면 늘어난다
  const [full, setFull] = useState(false); // 확대(전체 화면) 모드
  const [mode, setMode] = useState<'walk' | 'transit'>('walk'); // 이동 방법: 도보 | 대중교통(버스·지하철, 가까운 구간은 걷기)
  const [focus, setFocus] = useState<Focus | null>(null);
  const [follow, setFollow] = useState(true); // 걸을 때 지도가 내 위치를 따라간다
  const [stamped, setStamped] = useState<ReadonlySet<string>>(new Set()); // 서버 도장 장부에서 읽은 장소 id
  const [arrivedAt, setArrivedAt] = useState<number | null>(null); // 방금 도착한 장소 번호 (도착 창)
  const [onScreen, setOnScreen] = useState(true); // 지금 이 화면을 보고 있는가
  const [offRoute, setOffRoute] = useState(false); // 새 경로를 제안 중인가
  const [rerouting, setRerouting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [arriveFail, setArriveFail] = useState<{ kind: ArriveFailKind; meters?: number } | null>(null); // 도착 확인 실패 카드 (S-06)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 개발용 시뮬레이션 (컴퓨터에서 걸어 볼 수 없어서)
  const [sim, setSim] = useState(false);
  const [simAlong, setSimAlong] = useState(0);
  const [simOff, setSimOff] = useState(false);
  const [simHold, setSimHold] = useState<string | null>(null); // 시뮬레이션: 이 장소의 미션(도장)을 마칠 때까지 멈춘다
  // 그 장소 도장이 장부에 들어오면(미션 완료) 멈춤이 풀린다. 시뮬레이션 버튼을 누르면 멈춤도 지운다.
  const simHolding = sim && !!simHold && !stamped.has(simHold);

  const showToast = (text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1800);
  };
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  // 도착과 도장은 따로 센다. 도착하면 다음 장소로 넘어가고, 도장은 미션을 마쳐야 받는다 (TODO(PR F): 도착도 서버 방문 기록으로 바꾼다).
  const routeIds = route?.places.map((p) => p.id).join('|') ?? '';
  const { markReached } = today;
  const reached = today.visit?.key === routeIds ? today.visit.count : 0; // 도착한 장소 수
  const tripRef = today.visit?.key === routeIds ? today.visit.tripRef : null; // 이 여행의 임시 번호 (여행 카드를 한 번만 그리는 데 쓴다)

  // 다음 장소 일시 중단 (목업 travel_map_mockup_v1.html "다음 장소 일시 중단"): 운영자가 장소를 paused로 바꾸면
  // 안내 띠와 [대체 길 보기]를 띄우고, 그 장소의 도착 확인을 막는다. 화면을 보는 동안 STATUS_CHECK_MS마다 다시 묻는다.
  // 서버를 못 읽으면 직전 값을 그대로 둔다 (추측해서 막지 않는다).
  const nextId = route && reached < route.places.length ? route.places[reached].id : null;
  // 다음 장소 운영 상태 (목업 "다음 장소 · N번 [운영 중]"): 받은 값만 보여 주고, 아직 모르면 표시하지 않는다
  const [statusById, setStatusById] = useState<Readonly<Record<string, PlaceStatus>>>({});
  useFocusEffect(
    useCallback(() => {
      if (!nextId) return;
      let alive = true;
      const check = () => getPlaceStatus([nextId]).then((r) => {
        if (!alive || !r.ok) return;
        setStatusById((prev) => ({ ...prev, ...Object.fromEntries(r.data.map((p) => [p.id, p.status])) }));
      });
      check();
      const timer = setInterval(check, STATUS_CHECK_MS);
      return () => { alive = false; clearInterval(timer); };
    }, [nextId]),
  );
  const nextStatus: PlaceStatus | null = !nextId ? null : devPaused ? 'paused' : (statusById[nextId] ?? null);
  const nextPaused = nextStatus === 'paused';

  // 날씨 재평가: 화면을 보는 동안 WEATHER_CHECK_MS마다 서버에 지금 모드를 묻는다. 서버를 못 읽으면 직전 값을 둔다.
  // [나중에 하기]를 누르면 알림창만 닫고 띠는 남긴다. 다음 재평가 때 여전히 나쁘면 알림창을 다시 띄운다 (목업 "다음 재평가 때 다시 알려 드려요").
  const routeMode = today.result?.mode;
  const [wxNow, setWxNow] = useState<{ mode: string; hour: number | null } | null>(null);
  const [wxPopup, setWxPopup] = useState(false);
  const lat = place?.latitude;
  const lng = place?.longitude;
  useFocusEffect(
    useCallback(() => {
      if (!routeMode || lat === undefined || lng === undefined) return;
      let alive = true;
      const check = () => {
        if (devWx) {
          setWxNow({ mode: devWx, hour: null });
          if (worseMode(routeMode, devWx)) setWxPopup(true);
          return;
        }
        getWeatherMode(lat, lng, routeMode).then((r) => {
          if (!alive || !r.ok) return;
          setWxNow({ mode: r.data.mode, hour: r.data.hour });
          if (worseMode(routeMode, r.data.mode)) setWxPopup(true);
        });
      };
      check();
      const timer = setInterval(check, WEATHER_CHECK_MS);
      return () => { alive = false; clearInterval(timer); };
    }, [routeMode, lat, lng, devWx]),
  );
  const wxWorse = !!wxNow && worseMode(routeMode, wxNow.mode);
  // 완주 카드에 적을 날씨 한 줄 (예: "걷기 좋은 날씨 · 14시 기준"). 아직 못 받았으면 빈 값
  const wxCard = wxNow ? [MODE_LABEL[wxNow.mode] ?? wxNow.mode, wxNow.hour !== null ? `${wxNow.hour}시 기준` : ''].filter(Boolean).join(' · ') : '';
  const wxBasis = wxNow ? `${wxNow.hour !== null ? `${wxNow.hour}시 기준 ` : ''}${MODE_LABEL[wxNow.mode] ?? wxNow.mode}` : '';
  // 하랑이 대화 (설계 plan/spec/harangi_talk_today_design_v2.md 5-3, v3: 이탈·날씨·휴관도 대화 칸에서 묻는다): 길마다 메모리에 둔다. 다른 길이면 새로 시작한다.
  const talk = useTripTalk();
  // 키보드: 앱은 키보드 높이만큼 올리고, 웹은 가려진 높이만큼 아래 여백을 준다 (lib/use_keyboard_inset.ts)
  const kb = useKeyboardInset();
  const insets = useSafeAreaInsets(); // 폰의 시스템 네비게이션 바 높이 (없는 폰은 0에 가깝다)
  const [moreChips, setMoreChips] = useState(false); // [＋ 더보기]를 펼쳤는가
  const { ensure: ensureTalk, push: pushTalk, once: talkOnce, setOpen: setTalkOpen, takeOpenRequest } = talk;
  const mission = talk.mission;
  const inMission = !!mission;
  const [talkBusy, setTalkBusy] = useState(false);
  const [askingFlag, setAsking] = useState(false); // 퀴즈 중 [질문하기]: 다음 한 마디는 답이 아니라 질문
  const asking = askingFlag && inMission;
  // 도착 창에서 [하랑이에게 물어보기]를 누른 장소. 다음 장소에 도착하면(reached가 바뀌면) 버린다
  const [asked, setAsked] = useState<{ at: number; reached: number } | null>(null);
  const askedAt = asked && asked.reached === reached ? asked.at : null;
  const [aiRoute, setAiRoute] = useState<{ mode: string; route: TodayRoute } | null>(null); // 지휘자가 짜 온 새 길
  useEffect(() => { if (routeIds) ensureTalk(routeIds); }, [routeIds, ensureTalk]);
  // 여행 중 생긴 일 (설계 v3): 지도 위 팝업 대신 대화 칸에 하랑이 말과 칩으로 묻는다. 길은 사용자가 고를 때만 바꾼다.
  const [notice, setNotice] = useState<Notice | null>(null);
  const announce = useCallback((kind: Notice, text: string, note?: string) => {
    pushTalk({ who: 'hara', text, ...(note ? { note } : {}) });
    setNotice(kind);
    setMoreChips(false); // 방금 물은 칩이 눈에 띄게 접는다
    setFull(false);
    setTalkOpen(true);
  }, [pushTalk, setTalkOpen]);

  // 서버 도장 장부를 읽는다. 앞에서부터 도장이 이어진 만큼은 도착한 것으로도 센다. 서버를 못 읽으면 그대로 둔다.
  const [stampsRead, setStampsRead] = useState(false); // 한 번이라도 읽어 보았는가 (완주 대사는 그 뒤에 말한다)
  const refreshStamps = useCallback(async () => {
    if (!routeIds) return;
    // 개발 모드: DB 도장은 보지 않고 이 여행(tripRef)에서 받은 도장만 쓴다 (시연용, lib/dev_stamps.ts)
    let have: ReadonlySet<string>;
    if (__DEV__) {
      setStampsRead(true);
      have = new Set(devStamps(tripRef));
    } else {
      const r = await getStamps();
      setStampsRead(true);
      if (!r.ok) return;
      have = new Set(r.data.stamps.map((s) => s.placeId));
    }
    setStamped(have);
    let n = 0;
    for (const id of routeIds.split('|')) {
      if (!have.has(id)) break;
      n += 1;
    }
    if (n > 0) markReached(routeIds, n);
  }, [routeIds, markReached, tripRef]);
  // 화면에 돌아올 때마다 다시 읽는다. 완주 카드에서 [하랑이와 계속 이야기]로 왔으면 대화를 연다.
  useFocusEffect(
    useCallback(() => {
      setOnScreen(true);
      void refreshStamps();
      if (routeIds && takeOpenRequest(routeIds)) {
        setTalkOpen(true);
        pushTalk({ who: 'hara', text: line('cardBack') });
      }
      return () => {
        setOnScreen(false);
      };
    }, [routeIds, refreshStamps, takeOpenRequest, setTalkOpen, pushTalk]),
  );
  // 대화 미션: 끝나면(도장·보류·나중에) 도장 장부를 다시 읽고 대화를 닫는다
  // (게임 미션은 게임 화면에서 돌아와 [미션 완료]를 누르면 인증한다. 저절로 내지 않는다, 2026-12-04 사용자 결정)
  // 도장을 받았으면 화면 가운데에 쾅쾅 연출(components/stamp_slam.tsx)을 보인 뒤 대화창을 닫는다. 못 받았으면 바로 닫는다.
  const [slam, setSlam] = useState(false);
  const endMission = useCallback((got: boolean, placeId?: string) => {
    if (got && placeId) addDevStamp(tripRef, placeId); // 개발 모드에서만 남는다 (lib/dev_stamps.ts)
    void refreshStamps();
    if (got) setSlam(true);
    else setTalkOpen(false);
  }, [refreshStamps, setTalkOpen, tripRef]);
  const slamDone = useCallback(() => {
    setSlam(false);
    setTalkOpen(false);
  }, [setTalkOpen]);
  // 생각 과정: 서버가 보내 주는 단계를 기다리는 말풍선에 보인다 (lib/use_thinking.ts)
  const think = useThinking();
  const chatMission = useChatMission({ placeIds: route?.places.map((p) => p.id) ?? [], courseTitle: route?.title ?? '', theme: today.prefs?.theme, onEnd: endMission, think });
  // 게임 끝 화면에서 [미션 완료]를 눌렀으면, 여행 화면으로 돌아왔을 때 바로 게임 미션 완료를 낸다 (lib/game_mission_request.ts)
  const { gameCheck } = chatMission;
  useFocusEffect(useCallback(() => { if (takeGameMissionDone()) void gameCheck(); }, [gameCheck]));

  // 처음 경로 받기: 내 위치를 한 번 읽어 서버에 보낸다. 위치를 못 읽으면 첫 장소부터 경로를 잡는다.
  useEffect(() => {
    if (!route) return;
    let alive = true; // 화면을 떠난 뒤 늦게 온 응답은 버린다
    setPhase({ name: 'loading' });
    setFocus(null); setArrivedAt(null); setOffRoute(false); setSim(false); setFollow(true);
    (async () => {
      const loc = await getCurrentLocation();
      const r = await getWalk(
        route.places.map((p) => p.id),
        loc.status === 'ok' ? { latitude: loc.latitude, longitude: loc.longitude } : undefined,
        'walk',
      );
      if (!alive) return;
      setMode('walk');
      setPhase(r.ok ? { name: 'ready', all: r.data.places, walk: r.data, offset: 0 } : { name: 'error' });
      if (r.ok) setFocus({ n: 1, index: null }); // 경로 전체가 보이게 한 번 맞춘다
    })();
    return () => { alive = false; };
  }, [route, attempt]);

  const ready = phase.name === 'ready' ? phase : null;
  const walk = ready?.walk ?? null;
  const all = ready?.all ?? null;
  const offset = ready?.offset ?? 0;
  const track = useMemo(() => (walk ? buildTrack(walk.path) : null), [walk]);

  // 내 위치: 시뮬레이션 중이면 경로 위를 걷는 가짜 위치, 아니면 실제 위치
  const { pos: gps, denied, retry: retryLocation } = useLiveLocation(phase.name === 'ready');
  // 위치 권한이 없으면 대화에 한 번 안내하고 [위치 권한 허용하기]·[설정 열기] 칩을 낸다 (lib/location_help.ts)
  useEffect(() => {
    if (!denied || !talkOnce('loc-denied')) return;
    pushTalk({ who: 'hara', note: LOCATION_HELP[Platform.OS === 'web' ? 'browser' : 'ask'] });
  }, [denied, talkOnce, pushTalk]);
  const me = useMemo<LatLng | null>(() => {
    if (sim && track) {
      const p = pointAt(track, simAlong);
      return simOff ? { lat: p.lat + 0.0007, lng: p.lng + 0.0007 } : p; // 벗어나기: 약 100m 옆
    }
    return gps ? { lat: gps.lat, lng: gps.lng } : null;
  }, [sim, simAlong, simOff, track, gps]);
  // 시뮬레이션 위치를 위치 읽기(lib/location.ts)에 넣는다: 미션 시작·제출과 게임 시작이 "그 장소에 도착한 것"으로 진행된다.
  // 미션 중이면 경로 위의 점 대신 그 장소 좌표를 그대로 넣어 "거기 도착한 것"으로 본다 (2026-12-04 사용자 결정, 팀 확인 전).
  //   도보 경로는 길 위에서 끝나서 장소 좌표와 100m 넘게 떨어질 수 있다 (서버 도착 반경 mission/rules.js arriveRadiusM).
  // 화면을 떠나도 걷기 시뮬레이션은 그대로 두어서, 게임 화면에서도 같은 위치를 쓴다. 시뮬레이션을 끄거나 이 화면이 닫히면 지운다.
  const missionSpot = sim && talk.mission ? all?.find((p) => p.id === talk.mission?.placeId) : undefined;
  useEffect(() => {
    if (missionSpot) setSimLocation({ latitude: missionSpot.lat, longitude: missionSpot.lng });
    else setSimLocation(sim && me ? { latitude: me.lat, longitude: me.lng } : null);
  }, [sim, me, missionSpot]);
  useEffect(() => () => setSimLocation(null), []);
  useEffect(() => {
    if (!sim || !track || simHolding) return;
    const id = setInterval(() => setSimAlong((a) => Math.min(track.total, a + SIM_STEP_M)), 1000);
    return () => clearInterval(id);
  }, [sim, track, simHolding]);

  // 경로 위 진행: 남은 거리, 다음 안내, 이탈
  const lastAlong = useRef(0);
  const prog = useMemo(() => (track && me ? project(track, me, Math.max(0, lastAlong.current - 60)) : null), [track, me]);
  useEffect(() => { if (prog) lastAlong.current = prog.along; }, [prog]);
  useEffect(() => { lastAlong.current = 0; }, [walk]); // 새 경로면 처음부터 다시 잰다

  const k = reached - offset; // 지금 경로 안에서 다음 장소까지의 구간 번호
  const endAlong = walk && track && k >= 0 && k < walk.legEnds.length ? track.cum[Math.min(walk.legEnds[k], track.cum.length - 1)] : null;
  const toNext = prog && endAlong !== null ? Math.max(0, endAlong - prog.along) : null; // 다음 장소까지(m)
  const remain = prog && track ? Math.max(0, track.total - prog.along) : null; // 마지막 장소까지(m)
  const remainSec = remain !== null && track && walk && track.total > 0 ? walk.time * (remain / track.total) : null;
  const step = walk && track && prog ? nextStep(walk.steps, track, prog.along) : null;

  // 이탈 감지: OFF_ROUTE_M보다 멀리 OFF_ROUTE_SEC 동안 벗어나 있으면 새 경로를 제안한다. 자동으로 바꾸지 않는다.
  const offSince = useRef<number | null>(null);
  const snoozeUntil = useRef(0);
  useEffect(() => {
    if (!prog) return;
    if (prog.off <= OFF_ROUTE_M) {
      offSince.current = null;
      setOffRoute(false);
      return;
    }
    const now = Date.now();
    offSince.current ??= now;
    // 위치가 더 바뀌지 않아도(서 있어도) 정한 시간이 지나면 팝업을 띄운다
    const wait = Math.max(offSince.current + OFF_ROUTE_SEC * 1000, snoozeUntil.current) - now;
    if (wait <= 0) { setOffRoute(true); return; }
    const t = setTimeout(() => setOffRoute(true), wait);
    return () => clearTimeout(t);
  }, [prog]);

  const keepRoute = () => {
    setOffRoute(false);
    offSince.current = null;
    snoozeUntil.current = nowMs() + SNOOZE_SEC * 1000;
  };
  // 지금 위치에서 남은 장소까지 새 경로를 받는다. 바꿨으면 true
  const acceptReroute = async (): Promise<boolean> => {
    if (!all) return false;
    if (!me) { showToast('지금 위치를 못 읽어서 길을 다시 짤 수 없어요'); return false; }
    setOffRoute(false);
    setRerouting(true);
    // 아직 도착하지 않은 장소들로, 지금 내 위치에서 새 경로를 받는다
    const r = await getWalk(all.slice(reached).map((p) => p.id), { latitude: me.lat, longitude: me.lng }, mode);
    setRerouting(false);
    if (!r.ok) {
      showToast('새 경로를 못 찾았어요. 지금 경로를 유지해요');
      keepRoute();
      return false;
    }
    setPhase({ name: 'ready', all, walk: r.data, offset: reached });
    setFocus((f) => ({ n: (f?.n ?? 0) + 1, index: null })); // 새 경로가 다 보이게 맞춘다
    setSimOff(false);
    setSimAlong(0);
    offSince.current = null;
    return true;
  };

  // 경로 변경 화면에서 [여기서 길 다시 짜기]를 누르고 돌아오면, 경로가 준비된 뒤 한 번 다시 길을 받는다
  // 화면에 돌아오면 onScreen이 true로 바뀌므로 그때 요청을 확인한다. 처음 여는 화면이면 경로가 준비된(ready) 뒤에 실행한다.
  const replanAsked = useRef(false);
  useFocusEffect(useCallback(() => { if (takeReplanRequest()) replanAsked.current = true; }, []));
  useEffect(() => {
    if (!replanAsked.current || !ready || !onScreen) return;
    replanAsked.current = false;
    void acceptReroute();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 요청이 들어온 그 렌더의 최신 위치로 한 번만 실행한다
  }, [ready, onScreen]);

  // 이탈·날씨·휴관을 알아채면 대화 칸에 한 번 묻는다. 상황이 풀리면 칩도 거둔다(liveNotice). 미션 중에는 미션이 끝난 뒤에 묻는다.
  useEffect(() => {
    if (offRoute && !inMission) announce('off', line('offAsk'));
  }, [offRoute, inMission, announce]);
  useEffect(() => {
    if (!wxPopup || !wxWorse || inMission) return;
    setWxPopup(false); // 다음 재평가 때 여전히 나쁘면 다시 묻는다
    announce('wx', line('wxAsk', { content: `날씨가 바뀌었어요 (${wxBasis}).` }), '길은 바꾸기 전까지 그대로예요');
  }, [wxPopup, wxWorse, inMission, wxBasis, announce]);
  const pausedName = nextPaused ? route?.places[reached]?.name : undefined;
  useEffect(() => {
    if (!nextPaused || inMission || !nextId || !talkOnce(`closed-${nextId}`)) return;
    announce('closed', line('closedAsk', { place: pausedName ?? '다음 장소' }));
  }, [nextPaused, nextId, inMission, pausedName, talkOnce, announce]);

  // 도착 처리: 진동을 울리고 "도착했어요" 창을 띄운 뒤 다음 장소로 넘어간다. 위치가 다시 흔들려도 되돌리지 않는다.
  const arrive = useCallback((i: number) => {
    Vibration.vibrate(400);
    setArrivedAt(i);
    setArriveFail(null);
    markReached(routeIds, i + 1);
    const id = route?.places[i]?.id;
    if (sim && id && !stamped.has(id)) setSimHold(id); // 시뮬레이션은 미션을 마칠 때까지 이 장소에 멈춘다
  }, [routeIds, markReached, sim, route, stamped]);

  // 도착 자동 감지: 이 화면을 보는 중에 다음 장소에서 ARRIVE_M 안으로 들어오면 도착으로 본다. 창이 떠 있으면 닫힌 뒤에 본다.
  const nearNext = !!me && !!all && reached < all.length && all[reached].id === route?.places[reached]?.id && distM(me, all[reached]) <= ARRIVE_M;
  useEffect(() => {
    // 대화 미션 중에는 멈춘다 (지금도 /mission 화면에 있는 동안은 보이지 않음). 미션이 끝나면 다시 본다.
    if (nearNext && !nextPaused && onScreen && arrivedAt === null && !inMission) arrive(reached);
  }, [nearNext, nextPaused, onScreen, arrivedAt, reached, arrive, inMission]);

  // 다음 장소로 걷기 시작할 때 하랑이가 한마디 한다 (그 길에서 장소마다 한 번). 주의 문구가 있는 장소는 함께 보여 준다.
  const total0 = route?.places.length ?? 0;
  useEffect(() => {
    if (!route || phase.name !== 'ready' || reached >= route.places.length) return;
    if (!talkOnce(`heading:${reached}`)) return;
    const p = route.places[reached];
    pushTalk({ who: 'hara', text: line('heading', { place: p.name }), ...(p.caution ? { note: `주의 ${p.caution}` } : {}) });
  }, [route, phase.name, reached, talkOnce, pushTalk]);
  // 다 도착했을 때의 "다 돌았어요" 대사는 뺐다 (2026-12-03 사용자 결정, 팀 확인 전). 미션을 다 마치면 카드 저장 대사만 한다
  const stampCount = route ? route.places.filter((p) => stamped.has(p.id)).length : 0;

  // 완주 카드 그림은 미리 만든 그림 중 1장을 카드 화면이 고른다 (lib/trip_card_pics.ts, 2026-12-03 사용자 결정).
  // 그래서 완주 때 서버에 그림 생성(POST /agents/card)을 맡기지 않는다.
  const theme = today.prefs?.theme ?? '';

  // 여행 카드 저장 (장부 > 내 여행, lib/trip_store.ts). 2026-12-03 사용자 결정 (팀 확인 전).
  //  - 미션이 모두 끝나면(모든 장소 도착 + 모든 장소 도장 + 하는 중인 미션 없음) 저절로 저장한다. 걷기 시뮬레이션도 같다.
  //  - 완주 카드 화면·컷씬 ②·[완주 한 장 보기]는 여행 지도에서 열지 않는다 (2026-12-03 사용자 결정). 카드는 장부 > 내 여행에서 본다.
  //  - 나중에 미룬 미션의 도장을 받으면 같은 카드의 도장 칸만 고친다.
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;
  const saveCard = useCallback(async () => {
    if (!route || !tripRef) return false;
    return saveTrip(userId, {
      tripRef,
      title: route.title,
      names: route.places.map((p) => p.name),
      ids: route.places.map((p) => p.id),
      got: route.places.map((p) => (stamped.has(p.id) ? '1' : '0')).join(''),
      theme,
      savedAt: new Date().toISOString(),
      wx: wxCard || undefined,
    });
  }, [route, tripRef, userId, stamped, theme, wxCard]);
  const [doneCard, setDoneCard] = useState(false); // 완주 팝업 (travel_sheets.tsx DoneCardSheet)
  const { profile } = useProfile();
  const missionsDone = !!route && total0 > 0 && reached >= total0 && stampsRead && !inMission && stampCount >= total0;
  useEffect(() => {
    if (!missionsDone) return;
    void saveCard().then((isNew) => {
      if (!isNew) return;
      pushTalk({ who: 'hara', text: line('cardSaved') });
      setDoneCard(true); // 도장을 다 받은 뒤 완주 카드를 팝업으로 띄운다 (2026-12-03 사용자 결정, 팀 확인 전)
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionsDone, saveCard]);

  // 길 안내를 시작할 때 내 위치를 아직 못 읽었다면(첫 장소부터 잡힌 경로), 위치가 잡힌 뒤 한 번 내 위치에서 다시 잡는다.
  const lateTried = useRef(false);
  useEffect(() => { lateTried.current = false; }, [route, attempt]);
  useEffect(() => {
    if (!ready || !all || !me || walk?.startIncluded || lateTried.current) return;
    lateTried.current = true;
    (async () => {
      const r = await getWalk(all.slice(reached).map((p) => p.id), { latitude: me.lat, longitude: me.lng }, mode);
      if (r.ok) setPhase({ name: 'ready', all, walk: r.data, offset: reached });
    })();
  }, [ready, all, me, walk, reached, mode]);

  // 이동 방법 바꾸기: 지금 내 위치(없으면 지금 경로의 시작)에서 남은 장소들까지 새로 받는다. 진행 상황(도착한 장소 수)은 그대로 둔다.
  const switchMode = async (next: 'walk' | 'transit') => {
    if (next === mode || !all || rerouting) return;
    setRerouting(true);
    const r = await getWalk(all.slice(reached).map((p) => p.id), me ? { latitude: me.lat, longitude: me.lng } : undefined, next);
    setRerouting(false);
    if (!r.ok) {
      showToast(next === 'transit' ? '대중교통 경로를 못 찾았어요. 도보로 유지해요' : '도보 경로를 못 찾았어요');
      return;
    }
    setMode(next);
    setPhase({ name: 'ready', all, walk: r.data, offset: reached });
    setFocus((f) => ({ n: (f?.n ?? 0) + 1, index: null }));
    setSimOff(false);
    setSimAlong(0);
    offSince.current = null;
  };

  // [도착 확인하기]: 자동으로 안 잡힐 때 직접 누른다. 기기에서 내 위치와 장소의 거리를 잰다.
  const onArrive = () => {
    if (!all || reached >= all.length || nextPaused) return; // 일시 중단된 장소는 도착 확인을 하지 않는다
    if (!me) {
      setArriveFail({ kind: denied ? 'denied' : 'fail' });
      return;
    }
    const d = distM(me, all[reached]);
    if (d <= ARRIVE_M) arrive(reached);
    else setArriveFail({ kind: 'far', meters: d });
  };

  // 지도에 그릴 경로선: 걸으면서 지나온 부분은 뺀다. 경로에서 많이 벗어났으면 마지막 위치 기준으로 둔다.
  const shownPath = useMemo(
    () => (track ? remainingPath(track, prog && prog.off <= OFF_ROUTE_M ? prog.along : lastAlong.current) : []),
    [track, prog],
  );
  // 지나온 경로는 점선(점점점)으로 남긴다. 경로에서 벗어났으면 경로에서 가장 가까운 지점까지만 지나온 것으로 본다.
  const alongNow = prog ? prog.along : 0;
  const passedLine = useMemo(() => (track ? passedPath(track, alongNow) : []), [track, alongNow]);
  // 걸을 때 지도가 내 위치를 따라간다. 위치 정확도가 낮으면(컴퓨터 브라우저 등) 따라가지 않는다.
  const followOn = follow && !!me && (sim || (gps?.accuracy ?? Infinity) <= 100);

  // state를 useMemo로 고정해야 렌더마다 지도를 다시 그리지 않는다. 핀 색은 도착한 수로 정한다 (완료·다음·예정).
  const state = useMemo<MapState | null>(() => {
    if (!all || !walk) return null;
    const target = focus && focus.index !== null ? all[focus.index] : null;
    return {
      places: all.map(({ id, name, lat, lng }, i) => ({
        id, name, lat, lng,
        status: i < reached ? ('done' as const) : i === reached ? ('next' as const) : ('todo' as const),
      })),
      path: shownPath,
      passed: passedLine,
      full: walk.path,
      along: alongNow,
      steps: walk.steps.map((st) => ({ lat: st.lat, lng: st.lng, turn: st.turn })),
      me,
      follow: followOn,
      focus: focus ? { n: focus.n, target: target ? { lat: target.lat, lng: target.lng } : null, points: walk.path } : undefined,
    };
  }, [all, walk, me, focus, reached, shownPath, passedLine, alongNow, followOn]);

  if (!route) {
    return (
      // 고른 길이 없을 때: 다른 화면과 같은 머리글 + 안내 + 큰 버튼 (홈 목업 갱신본의 머리글·칸 모양)
      <View style={{ flex: 1, backgroundColor: COLOR.cream }}>
        <ScreenHead
          title="여행 지도"
          sub="고른 길이 있어야 지도를 볼 수 있어요"
          backLabel="‹ 뒤로"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        <View style={[CONTENT, { padding: 18, gap: 14 }]}>
          <View style={[pxBox(), { padding: 16 }]}>
            <Text style={{ color: COLOR.ink, fontSize: 17, fontWeight: '800' }}>고른 길이 없어요</Text>
            <Text style={{ color: COLOR.muted, fontSize: 14, lineHeight: 21, marginTop: 6 }}>
              오늘의 길을 먼저 고르면 지도에서 걸을 길을 볼 수 있어요.
            </Text>
          </View>
          <Pressable
            onPress={() => router.replace('/today')}
            style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), { height: 56, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.85 }]}
          >
            <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>오늘의 길 받으러 가기</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const total = route.places.length;
  const pressPlace = (i: number) => {
    setFollow(false); // 장소를 크게 볼 때는 내 위치를 따라가지 않는다
    setFocus((f) => ({ n: (f?.n ?? 0) + 1, index: i }));
  };
  const toggleFollow = () => {
    if (!follow && !(sim || (gps?.accuracy ?? Infinity) <= 100)) {
      showToast('위치 정확도가 낮아서 따라가기를 쓸 수 없어요');
      return;
    }
    setFollow((v) => !v);
  };

  // 장소별 도보 시간 한 줄. 지금 경로(walk)는 offset번 장소부터라서 번호를 맞춘다.
  const notes =
    walk
      ? route.places.map((_, i) => {
          if (i < reached) return '도착했어요';
          if (i === reached && nextPaused) return '대체 길을 먼저 봐 주세요';
          const j = i - offset;
          const leg = walk.startIncluded ? walk.legs[j] : walk.legs[j - 1];
          if (j < 0 || !leg) return undefined;
          const seg = walk.segments?.[walk.startIncluded ? j : j - 1];
          return `${j === 0 && walk.startIncluded ? '내 위치에서' : '앞 장소에서'} ${seg ? (seg.type === 'transit' ? '대중교통' : '도보') : '도보'} 약 ${minText(leg.time)}`;
        })
      : [];

  const goBack = () => {
    if (inMission) { chatMission.later(); return; } // 미션 중이면 [나중에 하기]와 같다
    if (full) { setFull(false); return; } // 확대 중이면 먼저 줄이기
    if (router.canGoBack()) router.back(); // 이전 화면이 있으면 그곳으로
    else router.replace('/today'); // 없으면 오늘의 길로
  };
  // 작은 버튼: 목업의 칸 모양 (모서리 6, 잉크 1.5px)
  const smallBtn = { backgroundColor: COLOR.paper, borderWidth: 1.5, borderColor: COLOR.ink, borderRadius: 6, paddingVertical: 6, paddingHorizontal: 10 };
  const placeNames = route.places.map((p) => p.name);
  const nextPlace = route.places[Math.min(reached, route.places.length - 1)]; // 지도 실패 안내에 쓸 다음 장소
  // [미션 하기]: /mission 화면으로 가지 않고 이 화면의 대화에서 한다 (설계 4-1 A). 확대 중이면 줄이고 지도를 접는다.
  const openMission = (i: number) => {
    const p = route.places[i];
    if (!p || inMission) return;
    // 시뮬레이션 중이면 미션 시작 전에 위치를 그 장소 좌표로 바로 넣는다 (시작은 화면이 다시 그려지기 전에 위치를 읽는다)
    const spot = sim ? all?.find((x) => x.id === p.id) : undefined;
    if (spot) setSimLocation({ latitude: spot.lat, longitude: spot.lng });
    setArrivedAt(null);
    setFull(false);
    setTalkOpen(true);
    void chatMission.start(i, p.id, p.name);
  };

  // ---- 하랑이 대화 ----
  const talkOpen = (talk.open || inMission) && !full;
  // 대화 칸에 적는 중(키보드가 올라옴)이면 지도·띠·도착 버튼을 잠깐 접어 대화가 보이게 한다
  const typing = kb.open && talkOpen;
  const routeIdList = route.places.map((p) => p.id);
  const pending = pendingMissions(routeIdList, reached, stamped);
  // 경로로 돌아왔거나 장소가 다시 열리면 그 칩은 거둔다
  const liveNotice = (notice === 'off' && !offRoute) || (notice === 'closed' && !nextPaused) ? null : notice;
  // 칩 정리 (설계 v3): 지금 답할 칩(하랑이가 방금 물은 것·완주·새 길)만 보이고, 나머지는 [＋ 더보기]에 접는다.
  // 적은 말은 접힌 칩까지 모두와 맞춰 본다 (talkChoices).
  const nowChoices: TalkChoice[] = [
    ...(liveNotice ? NOTICE_CHOICES[liveNotice] : []),
    ...(reached >= total ? [{ id: 'card', label: '완주 카드', match: /카드|완주/, primary: true }] : []),
    ...(aiRoute ? [{ id: 'newroute', label: '이 길로 바꾸기', match: /바꾸|바꿀/ }] : []),
  ];
  const extraChoices: TalkChoice[] = [
    ...(denied ? locationChoices(Platform.OS === 'web' ? 'browser' : 'settings') : []),
    ...pending.map((i) => ({ id: `mission:${i}`, label: `${i + 1}번 미션 하기`, match: new RegExp(`${i + 1}\\s*번.*미션`) })),
  ];
  const travelChoices: TalkChoice[] = [...nowChoices, ...extraChoices, { id: 'arrive', label: '도착', match: /도착|다\s*왔/, hidden: true }];
  const travelQuestions: TalkChoice[] = [{ id: 'progress', label: '내 진행 어디까지?' }, { id: 'story', label: '이 장소 이야기 들려줘' }];
  const talkChoices = mission ? missionChoices(mission) : travelChoices;
  // 화면에 보이는 칩: 미션 중에는 미션 칩 그대로. 아니면 지금 답할 칩(하랑이가 방금 물은 것 등)만. 없으면 칩 줄 자체가 없다.
  //   예시 질문과 나머지 칩은 입력칸 왼쪽 [⋯](더보기)을 눌렀을 때만 펼친다 (펼치면 모두 + [‹ 접기]).
  //   글자를 적으려고 하면(입력칸을 누르거나 글자가 있으면) TalkControls가 칩 줄을 숨긴다.
  const shownChoices: TalkChoice[] = mission
    ? talkChoices
    : moreChips
      ? [...travelChoices, { id: 'more:close', label: '‹ 접기' }]
      : nowChoices;
  const shownQuestions = !mission && moreChips ? travelQuestions : [];
  const quizMode = !!mission && mission.status === 'ready' && mission.kind === 'quiz' && !asking;
  const now = travelNow({ loading: phase.name === 'loading', reached, total, mission });
  const lastHara = [...talk.messages].reverse().find((m) => m.who === 'hara' && m.text)?.text;

  const answerProgress = () => {
    const content = progressText({ names: placeNames, reached, stamped: stampCount, missionName: mission ? `${mission.placeIndex + 1}번 ${mission.placeName}` : undefined });
    pushTalk({ who: 'hara', text: line('progress', { content }) });
  };

  // 적은 말·이야기 칩 → 지휘자(/agents/talk). 퀴즈 중인 장소는 placeIds에서 뺀다 (대화 답으로 정답이 새지 않게).
  const ask = async (text: string, placeIds?: string[]) => {
    if (talkBusy) return;
    setTalkBusy(true);
    setAsking(false);
    think.begin();
    const quizPlace = mission?.kind === 'quiz' ? mission.placeId : null;
    const ids = (placeIds ?? routeIdList).filter((id) => id !== quizPlace);
    const a = await sayToHarangi(
      text,
      { step: mission ? 'mission' : reached >= total ? 'done' : 'travel', placeIds: ids, ticketId: mission?.ticketId ?? undefined, courseTitle: route.title, theme: today.prefs?.theme },
      me ? { latitude: me.lat, longitude: me.lng } : undefined, // 위치는 요청 본문으로만 (미션 시작·코스 도구에만 쓰고 저장하지 않음)
      think.onStep,
    );
    setTalkBusy(false);
    const thought = think.end();
    if (thought) pushTalk({ who: 'hara', card: thought });
    pushTalk({ who: 'hara', text: a.text, ...(a.note ? { note: a.note } : {}) });
    // 지휘자가 부른 도구 결과를 화면에 잇는다: 미션 시작 → 대화 미션, 새 길 → 길 카드, 하랑이 카드 → 그림
    const started = missionFromResults(a.results).start;
    if (started && !talk.currentMission()) {
      const idx = routeIdList.indexOf(started.placeId);
      setFull(false);
      chatMission.adopt(started, { placeIndex: idx >= 0 ? idx : 0, placeId: started.placeId, placeName: started.placeName });
    }
    const course = courseFromResults(a.results);
    if (course) {
      setAiRoute(course);
      pushTalk({ who: 'hara', text: line('aiRoute'), card: { type: 'route', route: course.route } });
    }
    const img = cardImageFromResults(a.results);
    if (img) pushTalk({ who: 'hara', card: { type: 'image', base64: img.base64, mime: img.mime } });
  };

  const askStory = (label: string) => {
    const i = storyPlaceIndex({ reached, total, askedAt });
    void ask(label, routeIdList[i] ? [routeIdList[i]] : undefined);
  };

  // 칩 id 처리 (누르거나 적은 말이 칩과 맞을 때)
  const handleTalk = (id: string) => {
    if (id.startsWith('mission:')) { openMission(Number(id.slice(8))); return; }
    switch (id) {
      case 'hint': void chatMission.hint(); return;
      case 'ask': setAsking(true); return;
      case 'later': chatMission.later(); return;
      case 'camera': void chatMission.photo('camera'); return;
      case 'library': void chatMission.photo('library'); return;
      case 'task': void chatMission.task(); return;
      case 'game': chatMission.game(); return;
      case 'game:check': void chatMission.gameCheck(); return;
      case 'retry': if (mission?.locIssue) retryLocation(); chatMission.retry(); return;
      case 'arrive': onArrive(); return;
      case 'off:replan':
        setNotice(null);
        void acceptReroute().then((ok) => pushTalk({ who: 'hara', text: line(ok ? 'replanOk' : 'replanFail') }));
        return;
      case 'off:keep': setNotice(null); keepRoute(); pushTalk({ who: 'hara', text: line('offKeep') }); return;
      case 'wx:alt':
        setNotice(null);
        void ask(`날씨가 바뀌었어요 (${wxBasis}). 남은 장소 중심으로 실내 위주 길을 짜 줘`);
        return;
      case 'wx:keep': setNotice(null); pushTalk({ who: 'hara', text: line('wxKeep'), note: '다음 날씨 확인 때 다시 알려 드려요' }); return;
      case 'closed:alt': {
        setNotice(null);
        const name = route.places[reached]?.name ?? '다음 장소';
        void ask(`${name} 장소가 지금 일시 중단이에요. 이 장소를 빼고 남은 길을 다시 짜 줘`, routeIdList.filter((_, i) => i > reached));
        return;
      }
      case 'closed:keep': setNotice(null); pushTalk({ who: 'hara', text: line('offKeep') }); return;
      case 'loc:allow': retryLocation(); return;
      case 'loc:settings': void Linking.openSettings(); return;
      case 'newroute':
        if (aiRoute && today.prefs) {
          today.set({ prefs: today.prefs, result: { mode: aiRoute.mode, reason: 'OK', route: aiRoute.route, routes: [aiRoute.route] }, rounds: 0 });
          today.choose(0);
          setAiRoute(null);
        }
        return;
    }
  };
  const onTalkChoice = (c: TalkChoice) => {
    if (c.id === 'more:open' || c.id === 'more:close') { setMoreChips(c.id === 'more:open'); return; } // 펼치기·접기는 말로 남기지 않는다
    if (talkBusy) return;
    pushTalk({ who: 'me', text: c.label });
    setMoreChips(false);
    handleTalk(c.id);
  };
  const onTalkQuestion = (c: TalkChoice) => {
    if (talkBusy) return;
    pushTalk({ who: 'me', text: c.label });
    setMoreChips(false);
    if (c.id === 'progress') answerProgress(); // 앱이 아는 값으로 답한다 (서버를 부르지 않음)
    else askStory(c.label);
  };
  const onTalkSubmit = (text: string) => {
    if (quizMode) {
      const intent = routeInput(text, 'quiz', talkChoices);
      if (intent.type === 'choice') { pushTalk({ who: 'me', text }); handleTalk(intent.id); }
      else if (intent.type === 'answer') void chatMission.answer(intent.text); // 내 말풍선은 제출할 때 남긴다
      return;
    }
    const intent = routeInput(text, 'free', talkChoices, { progress: true });
    if (intent.type === 'none') return;
    pushTalk({ who: 'me', text });
    if (intent.type === 'choice') handleTalk(intent.id);
    else if (intent.type === 'progress') answerProgress();
    else if (intent.type === 'question') void ask(intent.text);
  };
  const renderTalkCard = (card: TalkCard) => {
    if (card.type === 'stamp') return <StampCard />;
    if (card.type === 'route') return <RouteBriefCard route={card.route} />;
    if (card.type === 'image') return <Image source={{ uri: `data:${card.mime};base64,${card.base64}` }} style={{ width: 200, height: 200, borderWidth: 1.5, borderColor: COLOR.ink }} resizeMode="cover" accessibilityLabel="하랑이 카드" />;
    return null;
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLOR.cream, paddingBottom: kb.open ? kb.inset : insets.bottom }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* 머리글: 다른 화면과 같은 모양 (목업: 뒤로 · 제목+설명 · 홈). 확대 중이면 [‹ 줄이기] */}
      <ScreenHead
        title="여행 지도"
        backLabel={full ? '‹ 줄이기' : '‹ 뒤로'}
        onBack={goBack}
        rightIcon={require('../../assets/tab_home.png')}
        onRight={() => router.dismissTo('/')}
      />
      {/* 지금 단계 한 줄: 앱이 실제로 아는 상태만 (확대 중에는 숨김) */}
      {!full ? <NowLine stage={now.stage} text={now.text} working={now.working} /> : null}

      {/* 다음 장소 일시 중단 띠 (목업 travel_map_mockup_v1.html 288행 문구). 어떻게 할지는 아래 하랑이 대화에서 고른다 (설계 v3) */}
      {nextPaused && !full && !inMission && !typing ? (
        <View style={{ marginHorizontal: 16, marginTop: 10, ...pxBox('#ffe1d6', COLOR.redDark), paddingVertical: 8, paddingHorizontal: 12, gap: 10, flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ flex: 1, color: COLOR.redDark, fontWeight: '800', fontSize: 13, lineHeight: 18 }}>
            {`${reached + 1}번 장소는 일시 중단 중이에요. 어떻게 할지 하랑이와 정해요.`}
          </Text>
        </View>
      ) : null}

      {/* 날씨 변경 띠 (목업 "날씨 변경 · 경로 변경 알림 띠"): 지금 모드가 길을 받을 때보다 나쁘면 계속 보인다. 기준 시각을 함께 적는다.
          길을 바꿀지는 하랑이 대화에서 고른다 (설계 v3) */}
      {wxWorse && !full && !inMission && !typing ? (
        <View style={{ marginHorizontal: 16, marginTop: 10, ...pxBox('#ffe1d6', COLOR.redDark), paddingVertical: 8, paddingHorizontal: 12, gap: 10, flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ flex: 1, color: COLOR.redDark, fontWeight: '800', fontSize: 13, lineHeight: 18 }}>
            {`날씨가 바뀌었어요. 길은 바꾸기 전까지 그대로예요. (${wxBasis})`}
          </Text>
        </View>
      ) : null}

      {/* 대화 중에는 지도를 접고 이 막대만 둔다. 누르면 대화를 닫고 지도·장소 목록으로 돌아간다 (미션 중에는 미션을 끝내야 닫힌다) */}
      {talkOpen && !inMission ? (
        <Pressable
          onPress={() => setTalkOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="지도 보기"
          style={({ pressed }) => [{ marginHorizontal: 16, marginTop: 8, ...pxBox(COLOR.paper), paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' }, pressed && { opacity: 0.85 }]}
        >
          <Text style={{ flex: 1, color: COLOR.ink, fontWeight: '800', fontSize: 13 }}>지도 보기</Text>
          <Text style={{ color: COLOR.muted, fontWeight: '800', fontSize: 13 }}>▾</Text>
        </Pressable>
      ) : null}

      {/* 지도 영역 (확대하면 남는 공간을 모두 쓴다). 화면이 낮거나 대화가 열리면 줄어든다(최소 150). 미션 중에는 접는다 (지도를 다시 만들지 않게 숨기기만) */}
      <View
        style={[
          { overflow: 'hidden', backgroundColor: COLOR.cream2 },
          full
            ? { flex: 1 }
            // 대화가 열리면 지도를 낮춰 대화 목록이 보이게 한다 (하랑이가 이탈·날씨·휴관을 물을 때 말이 가려지지 않게)
            : { flexBasis: talkOpen ? 150 : 270, flexShrink: 1, minHeight: 150, marginHorizontal: 16, marginTop: 10, ...pxBox(COLOR.cream2) },
          // 대화가 열리면(미션 중 포함) 지도를 접고, 위의 [지도 보기] 막대로 다시 연다
          (inMission || typing || talkOpen) && { display: 'none' },
        ]}
      >
        {phase.name === 'loading' ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <ActivityIndicator color={COLOR.red} />
            <Text style={{ color: COLOR.muted }}>도보 경로를 찾고 있어요</Text>
          </View>
        ) : null}
        {phase.name === 'error' ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 }}>
            <Text style={{ color: COLOR.ink }}>경로를 불러오지 못했어요.</Text>
            {/* 지도 실패 안내 (목업 travel_map_mockup_v1 #fallback, 명세 F-07 수용 기준): 지도 없이도 다음 장소를 찾아가게 주소와 인증 지점을 보여 준다.
                인증 지점 설명은 저장할 곳이 아직 없어 줄을 뺐다 (2026-12-03, 개발 문구 정리) [확인 필요: 명세 9장 verification_points] */}
            {nextPlace ? (
              <View style={{ alignSelf: 'stretch', backgroundColor: '#fff0b8', borderWidth: 1.5, borderColor: COLOR.ink, padding: 10, gap: 4 }}>
                <Text style={{ color: COLOR.ink, fontSize: 13, lineHeight: 19 }}>지도를 열 수 없어요. 대신 아래 정보로 찾아가 주세요.</Text>
                <Text style={{ color: COLOR.ink, fontSize: 13, lineHeight: 19 }}>
                  <Text style={{ fontWeight: '800' }}>{`${reached + 1}번 장소`}</Text>
                  {`: ${nextPlace.name}`}
                </Text>
                <Text style={{ color: COLOR.ink, fontSize: 13, lineHeight: 19 }}>
                  <Text style={{ fontWeight: '800' }}>주소</Text>
                  {`: ${nextPlace.address ?? '주소 정보가 아직 없어요'}`}
                </Text>
              </View>
            ) : null}
            <Pressable
              onPress={() => setAttempt((n) => n + 1)}
              style={[pxBox(BTN_RED, COLOR.redDark), { paddingVertical: 10, paddingHorizontal: 20 }]}
            >
              <Text style={{ color: '#fff', fontWeight: '800' }}>다시 시도</Text>
            </Pressable>
          </View>
        ) : null}
        {ready && state && all ? (
          <>
            <TmapView appKey={APP_KEY} center={all[0]} state={state} />
            {/* 경로 이탈: 지도 위에서 바로 보이게 한다. 자동으로 바꾸지 않고 [다시 길 찾기]를 누르면 지금 위치에서 새 경로를 받는다 */}
            {/* 지도 위쪽: 길 안내 한 줄(다음 안내 지점까지 남은 거리와 문장) → (개발용) 시뮬레이션 버튼.
                한 칸에 위아래로 쌓아서, 안내 문장이 두 줄이 되어도 버튼과 겹치지 않게 한다 */}
            <View pointerEvents="box-none" style={{ position: 'absolute', top: 8, left: 8, right: 8, zIndex: 6, gap: 6 }}>
              {step && !offRoute ? (
                <View pointerEvents="none" style={{ backgroundColor: COLOR.paper, paddingVertical: 6, paddingHorizontal: 10 }}>
                  <Text numberOfLines={2} style={{ color: COLOR.ink, fontWeight: '800', fontSize: 13 }}>
                    {turnMark(step.step.turn)} {step.distance >= 5 ? `${Math.round(step.distance)}m 앞 · ` : ''}
                    {step.step.text}
                  </Text>
                </View>
              ) : null}
              {__DEV__ ? (
                <View pointerEvents="box-none" style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  <Pressable onPress={() => { setSimAlong(prog?.along ?? 0); setSimOff(false); setSimHold(null); setFollow(true); setSim((v) => !v); }} style={smallBtn}>
                    <Text style={{ color: COLOR.ink, fontSize: 12, fontWeight: '800' }}>{sim ? '■ 시뮬레이션 끄기' : '▶ 걷기 시뮬레이션 (개발용)'}</Text>
                  </Pressable>
                  {sim ? (
                    <Pressable onPress={() => setSimOff((v) => !v)} style={smallBtn}>
                      <Text style={{ color: COLOR.ink, fontSize: 12, fontWeight: '800' }}>{simOff ? '경로로 돌아가기' : '경로 벗어나기'}</Text>
                    </Pressable>
                  ) : null}
                  {simHolding ? (
                    <View style={smallBtn}>
                      <Text style={{ color: COLOR.ink, fontSize: 12, fontWeight: '800' }}>⏸ 미션 끝날 때까지 멈춤</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
            {/* 지도 왼쪽 아래 버튼 두 개는 한 칸에 위아래로 쌓는다. 글자를 키워도 버튼끼리 겹치지 않는다 */}
            <View pointerEvents="box-none" style={{ position: 'absolute', left: 10, bottom: 10, zIndex: 5, gap: 8, alignItems: 'flex-start' }}>
              <Pressable
                onPress={() => void acceptReroute()}
                accessibilityLabel="지금 위치에서 다시 길 찾기"
                style={{ ...pxBox(COLOR.paper), paddingVertical: 5, paddingHorizontal: 8 }}
              >
                <Text style={{ color: COLOR.ink, fontWeight: '800', fontSize: 12 }}>{rerouting ? '찾는 중…' : '다시 길 찾기'}</Text>
              </Pressable>
              <Pressable
                onPress={toggleFollow}
                style={{ ...pxBox(followOn ? COLOR.red : COLOR.paper), paddingVertical: 5, paddingHorizontal: 8 }}
              >
                <Text style={{ color: followOn ? '#fff' : COLOR.ink, fontWeight: '800', fontSize: 12 }}>
                  {followOn ? '내 위치 따라가는 중' : '내 위치 따라가기'}
                </Text>
              </Pressable>
            </View>
            {/* [확대] 버튼. 확대 중에는 위 헤더의 [‹ 줄이기]와 겹쳐서 숨긴다 (2026-12-04 사용자 결정).
                아래 TMAP 로고·축척 막대를 덮지 않게 조금 올린다 */}
            {!full ? (
              <Pressable
                onPress={() => setFull(true)}
                accessibilityRole="button"
                accessibilityLabel="지도 확대"
                style={{ position: 'absolute', right: 10, bottom: 34, zIndex: 5, backgroundColor: COLOR.ink, paddingVertical: 6, paddingHorizontal: 9 }}
              >
                <Text style={{ color: '#fff3e0', fontWeight: '800', fontSize: 13 }}>⤢ 확대</Text>
              </Pressable>
            ) : null}
          </>
        ) : null}
      </View>

      {/* 안내 영역 (기본 화면만) */}
      {!full ? (
        <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 0, gap: 8, overflow: 'hidden' }}>
          {rerouting ? <ActivityIndicator color={COLOR.red} /> : null}

          {ready && !inMission && !typing ? (
            <View style={{ gap: 6 }}>
              {/* 글자를 키워 한 줄에 안 들어가면 도착 버튼이 다음 줄로 내려간다 (flexWrap) */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: COLOR.ink }}>이동 방법</Text>
                {(['walk', 'transit'] as const).map((m) => (
                  <Pressable key={m} onPress={() => switchMode(m)} accessibilityRole="button" accessibilityState={{ selected: mode === m }}
                    style={[smallBtn, mode === m && { backgroundColor: COLOR.red, borderColor: COLOR.redDark }]}>
                    <Text style={{ color: mode === m ? '#fff' : COLOR.ink, fontWeight: '800', fontSize: 13 }}>{m === 'walk' ? '도보' : '대중교통'}</Text>
                  </Pressable>
                ))}
                {/* 도착 확인: 아래 큰 버튼 대신 이 줄 오른쪽 끝에 작게 둔다. 도착은 보통 자동으로 잡히고, 이 버튼은 보조다 */}
                {/* 모두 도착하면 버튼을 숨긴다 ([완주 한 장 보기]는 뺐다, 2026-12-03 사용자 결정) */}
                {reached < total ? (
                <Pressable
                  onPress={onArrive}
                  disabled={nextPaused}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: nextPaused }}
                  style={[smallBtn, { marginLeft: 'auto', backgroundColor: BTN_RED, borderColor: COLOR.redDark }, nextPaused && { opacity: 0.45 }]}
                >
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>
                    {`도착 확인 · ${reached + 1}번`}
                  </Text>
                </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* 대화가 열리면 장소 카드 자리에 대화 목록을 둔다. 닫으면 장소 카드(지금과 같음) */}
          {talkOpen ? (
            <TalkLog messages={talk.messages} renderCard={renderTalkCard} busy={talkBusy || mission?.status === 'preparing' || mission?.status === 'checking'} thinking={think.thinking} style={{ minHeight: 110, marginHorizontal: -16 }} />
          ) : (
          <CoursePlacesCard
            fill={!!ready}
            tags={route.places.map((_, i) => (i === reached ? NEXT_TAG[nextStatus ?? ''] : undefined))}
            reached={reached}
            stamped={stamped}
            onMission={openMission}
            summary={ready && walk ? (
              <Text style={{ fontSize: 12, color: COLOR.muted, fontWeight: '700' }}>
                {`${distText(walk.distance)} · ${mode === 'transit' ? `대중교통 ${minText(walk.time)}${walk.fare ? ` · ${walk.fare.toLocaleString('ko-KR')}원` : ''}` : `도보 ${minText(walk.time)}`}`}
              </Text>
            ) : undefined}
            route={route}
            selected={focus && typeof focus.index === 'number' ? focus.index : null}
            notes={notes}
            onPlacePress={ready ? pressPlace : undefined}
          />
          )}
        </View>
      ) : null}

      {/* 대화 막대: 닫혀 있을 때만 하랑이 마지막 말 · 대화 열기 (열려 있으면 위의 [지도 보기] 막대가 닫기를 맡는다. 미션 중·확대 중에는 없음) */}
      {!full && !inMission && !talkOpen ? <TalkBar lastText={lastHara} onOpen={() => setTalkOpen(true)} /> : null}

      {/* 하단 도크: 대화 칩·입력칸 또는 남은 거리 안내. 큰 도착 버튼은 지도를 확대했을 때만 둔다
          (기본 화면에서는 이동 방법 줄 오른쪽의 작은 버튼을 쓴다. 확대하면 그 줄이 숨는다) */}
      {ready || talkOpen ? (
        <View style={{ backgroundColor: COLOR.cream, paddingHorizontal: talkOpen ? 0 : 14, paddingTop: 8, paddingBottom: talkOpen ? 0 : 10 }}>
          {ready && !inMission && !typing && full && reached < total ? (
          <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: talkOpen ? 14 : 0, marginBottom: talkOpen ? 6 : 0 }}>
            {/* 큰 버튼: 도착 확인 (모두 도착하면 숨긴다) */}
            <Pressable
              onPress={onArrive}
              disabled={nextPaused}
              accessibilityState={{ disabled: nextPaused }}
              style={[pxBox(BTN_RED, COLOR.redDark), { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center' }, nextPaused && { opacity: 0.45 }]}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>
                {`도착 확인하기 · ${reached + 1}번 장소`}
              </Text>
            </Pressable>
          </View>
          ) : null}
          {talkOpen ? (
            <TalkControls
              choices={shownChoices}
              questions={shownQuestions}
              busy={talkBusy || mission?.status === 'checking'}
              mode={quizMode ? 'quiz' : 'free'}
              onChoice={onTalkChoice}
              onQuestion={onTalkQuestion}
              onSubmit={onTalkSubmit}
              onMore={mission ? undefined : () => setMoreChips((v) => !v)}
            />
          ) : (
          <Text style={{ fontSize: 12, color: COLOR.muted, marginTop: 6, minHeight: 16 }}>
            {nextPaused
              ? '일시 중단된 장소는 도착 확인을 할 수 없어요. 대체 길을 먼저 봐 주세요.'
              : denied
              ? '위치 권한이 없어서 길 안내를 쓸 수 없어요.'
              : reached >= total
                ? ''
                : toNext !== null
                    ? `${reached + 1}번 장소까지 ${distText(toNext)}`
                    : me
                      ? ''
                      : '내 위치를 찾는 중이에요'}
          </Text>
          )}
        </View>
      ) : null}

      {/* 겹쳐 뜨는 창: 도착 · 도착 확인 실패. 완주 카드는 장부 > 내 여행에서 본다 */}
      {arrivedAt !== null ? (
        // 도착 창은 [미션 하기] 하나만 둔다 (2026-12-03 사용자 결정, 팀 확인 전). 미션 종류(포즈 촬영·퀴즈·게임)는 서버가 고른다
        <ArrivedSheet
          placeNo={arrivedAt + 1}
          placeName={placeNames[arrivedAt] ?? ''}
          onStart={() => openMission(arrivedAt)}
        />
      ) : null}
      {doneCard ? (
        <DoneCardSheet
          trip={{ ...doneTrip(route.title, placeNames, route.places.map((p) => stamped.has(p.id)), undefined, wxCard), pic: pickTripCardPic(tripRef ?? undefined) }}
          name={displayName(profile)}
          onClose={() => setDoneCard(false)}
          onOpen={() => {
            setDoneCard(false);
            void listTrips(userId).then((all) => {
              const t = all.find((x) => x.tripRef === tripRef);
              if (t) router.push({ pathname: '/trip_card', params: tripCardParams(t) });
            });
          }}
        />
      ) : null}
      {arriveFail ? (
        <ArriveFailSheet
          kind={arriveFail.kind}
          meters={arriveFail.meters}
          onRetry={() => { setArriveFail(null); onArrive(); }}
          onSettings={() => { Linking.openSettings(); }}
          onClose={() => setArriveFail(null)}
        />
      ) : null}

      {/* 토스트 */}
      {toast ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 140, alignItems: 'center' }} pointerEvents="none">
          <Text style={{ backgroundColor: COLOR.ink, color: '#fff3e0', paddingVertical: 8, paddingHorizontal: 12, fontSize: 13, fontWeight: '700' }}>
            {toast}
          </Text>
        </View>
      ) : null}
      {/* 도장 받기 연출: 다른 화면 위에 덮인다 */}
      {slam ? <StampSlam onDone={slamDone} /> : null}
    </KeyboardAvoidingView>
  );
}

// 도장 카드: 1.6배 크기에서 제자리로 내려오며 진해진다 (components/live_mission.tsx와 같은 연출)
function StampCard() {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 450, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start();
  }, [v]);
  return (
    <Animated.View style={{ opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1.6, 1] }) }] }}>
      <Image source={require('../../assets/stamp_nungeum.webp')} style={{ width: 120, height: 120 }} resizeMode="contain" accessibilityLabel="도장" />
    </Animated.View>
  );
}
