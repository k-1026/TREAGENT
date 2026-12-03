// 오늘의 길 (주소: /today) — 하랑이와 대화하며 길을 고른다 (설계 plan/spec/harangi_talk_today_design_v2.md 5-2, 데모 storyboard/harangi_chat_demo_v1.html)
//   하랑이가 묻고 → 칩을 누르거나 직접 적어 답한다: (시작 위치) → 테마 → 동행 → 길 3개 → 고른 길 브리핑 → [이 길로 갈래] → 여행 지도
//   시작 위치도 대화로 고른다: 위치가 없으면 먼저 묻고(현재 위치 / 중구), 있으면 테마 칩 옆의 [시작 위치 바꾸기]로 바꾼다. 좌표는 메모리(place_context)에만 둔다.
//   친구와 함께(5-2-1): 방장은 코드를 만들고 후보 길을 골라 출발한다. 팀원은 코드로 들어와 방장이 고른 길을 보고, 출발하면 여행 지도로 간다.
//   ?only=place 로 열면(내 정보·날씨·홈·코스 화면의 [지역 바꾸기]) 시작 위치만 묻고, 고른 뒤 [돌아갈래] 또는 [이 위치로 길 고르기]를 낸다 (설계 v3).
//   ?team=1 로 열면(위치 화면의 [친구와 함께]) 테마를 고른 뒤 바로 친구와 함께로 간다.
//   칩도 서버 지휘자(/agents/talk)를 거친다: 길 3개는 테마 코스 도구를 칩 명령(command, AI가 고르지 않음)으로 부른다. 적은 말은 AI가 도구를 고른다.
//   지휘자가 꺼져 있으면 길은 /recommend로 받는다. 팀은 에이전트가 아닌 팀 기능(/parties)을 그대로 쓴다.
//   지휘자가 코스 도구로 길 하나를 짜 오면 그 길을 카드로 보여 주고 고를 수 있게 한다. 지휘자가 꺼져 있으면 /agents/chat이 답한다.
//   이 화면의 대화는 들어올 때마다 새로 시작한다 (팀에 들어가 있으면 팀 대기실부터 이어서 보여 준다).
//   예전 화면(today/routes.tsx, today/route/[n].tsx, team/*)은 지우지 않았다.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, View } from 'react-native';
import { Text } from '../components/app_text';
import { CONTENT } from '../components/phone_column';
import { RouteCard } from '../components/route_card';
import { ScreenHead } from '../components/screen_head';
import { NowLine, RouteBriefCard, TalkControls, TalkLog } from '../components/talk_panel';
import { courseFromResults, missionErrorText, routesByAgent, sayToHarangi } from '../lib/agents_api';
import { findDistrict } from '../lib/districts';
import { getCurrentLocation } from '../lib/location';
import { LOCATION_HELP, locationChoices, LocationIssue, locationIssue } from '../lib/location_help';
import { COMPANION_OPTIONS, ERROR_LABEL, MODE_LABEL, REASON_LABEL, THEME_OPTIONS } from '../lib/labels';
import { PickedPlace, usePlace } from '../lib/place_context';
import { DEFAULT_NICKNAME } from '../lib/profile';
import { useProfile } from '../lib/profile_context';
import { Companion, getTodayRoutes, Theme, TodayResult, TodayRoute } from '../lib/server_api';
import {
  joinErrorText, partyChoices, PartyStep, routeInput, TalkCard, TalkChoice, TalkMessage, todayChoices, TodayStep,
} from '../lib/talk_input';
import { line } from '../lib/talk_lines';
import { COLOR, pxBox } from '../lib/theme';
import { useToday } from '../lib/today_context';
import { useKeyboardInset } from '../lib/use_keyboard_inset';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PartyEvent, useChatParty } from '../lib/use_chat_party';
import { currentTask, useThinking } from '../lib/use_thinking';
import type { OnStep } from '../lib/agents_api';

type Step = TodayStep | PartyStep;
const PARTY_STEPS: readonly string[] = ['friends', 'code', 'lobby', 'candidates', 'pbrief', 'chosen', 'waiting', 'ready', 'expired'];
const isPartyStep = (s: Step): s is PartyStep => PARTY_STEPS.includes(s);
const THEMES: readonly Theme[] = ['history', 'culture', 'nature'];
const themeLabel = (t: string) => THEME_OPTIONS.find((o) => o.value === t)?.label ?? t;
const companionLabel = (c: string) => COMPANION_OPTIONS.find((o) => o.value === c)?.label ?? c;
// 시작 위치를 말로: 현재 위치면 "지금 위치", 구·군이면 그 이름 (좌표는 말하지 않는다)
const placeLabel = (p: NonNullable<PickedPlace>) => (p.kind === 'gps' ? '지금 위치' : (findDistrict(p.code)?.name ?? '고른 동네'));

const CHIP_TITLE: Partial<Record<Step, string>> = {
  start: '어디서 시작할까요', placed: '다음은 어떻게 할까요', theme: '테마 고르기', companion: '누구와 가요?', routes: '어느 길로 갈까요', brief: '이 길로 갈까요', empty: '어떻게 할까요',
  friends: '함께 가는 방법', code: '초대 코드를 아래 칸에 적어 주세요', lobby: '팀 대기실', candidates: '팀 길 고르기',
  pbrief: '이 길을 팀 길로 할까요', chosen: '출발할까요', waiting: '방장을 기다려요', ready: '출발했어요', expired: '처음으로',
};

export default function TodayScreen() {
  const { place, setPlace } = usePlace();
  const today = useToday();
  const { profile } = useProfile();
  const ageGroup = profile?.ageGroup; // 처음 만날 때 정한 나이대를 서버에서 불러온다
  const params = useLocalSearchParams<{ team?: string; only?: string }>();
  const teamMode = params.team === '1';
  // 시작 위치만 바꾸러 왔는가. [이 위치로 길 고르기]를 누르면 보통 대화로 이어진다.
  const [placeOnly, setPlaceOnly] = useState(params.only === 'place');

  // 처음 대화: 팀에 들어가 있으면 이어서(방장은 대기실, 팀원은 기다리기), 아니면 테마부터
  // 키보드: 앱은 키보드 높이만큼 올리고, 웹은 가려진 높이만큼 아래 여백을 준다 (lib/use_keyboard_inset.ts)
  const kb = useKeyboardInset();
  const insets = useSafeAreaInsets(); // 폰의 시스템 네비게이션 바 높이 (없는 폰은 0에 가깝다)

  const [first] = useState<{ step: Step; messages: TalkMessage[] }>(() => {
    if (placeOnly) {
      const text = place ? line('placeAsk', { place: placeLabel(place) }) : line('startAsk');
      return { step: 'start', messages: [{ id: 1, who: 'hara', text }] };
    }
    const p = today.party;
    if (p?.role === 'host') return { step: 'lobby', messages: [{ id: 1, who: 'hara', text: line('lobby'), card: { type: 'party' } }] };
    if (p) return { step: 'waiting', messages: [{ id: 1, who: 'hara', text: line('joinedMe'), card: { type: 'party' } }] };
    // 시작 위치가 없으면 위치부터 묻는다
    if (!place) return { step: 'start', messages: [{ id: 1, who: 'hara', text: line('startAsk') }] };
    return { step: 'theme', messages: [{ id: 1, who: 'hara', text: `${line('startSet', { place: placeLabel(place) })} ${line('hello')}` }] };
  });
  const [messages, setMessages] = useState<TalkMessage[]>(first.messages);
  const [step, setStep] = useState<Step>(first.step);
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState<Theme>('history');
  const [companion, setCompanion] = useState<Companion>('solo');
  const [result, setResult] = useState<TodayResult | null>(null);
  const [routes, setRoutes] = useState<TodayRoute[]>([]);
  const [picked, setPicked] = useState(0);
  const [aiPicked, setAiPicked] = useState(false); // 지금 보는 길이 지휘자가 짠 길인가
  const [rounds, setRounds] = useState(0);
  const [shown, setShown] = useState<string[]>([]); // 지금까지 보여 준 장소 id ("다른 길 3개"에서 뺀다)
  const [teamPick, setTeamPick] = useState(0);
  const [locIssue, setLocIssue] = useState<LocationIssue | null>(null); // 현재 위치를 못 읽은 이유 (권한 안내 칩)
  const [loadingMore, setLoadingMore] = useState(false); // 첫 길 뒤에 나머지 길을 받는 중
  const searchTicket = useRef(0);
  const stepRef = useRef<Step>(first.step); // 비동기 처리 중 지금 단계를 읽는다
  useEffect(() => { stepRef.current = step; }, [step]);
  const nextId = useRef(2);
  const alive = useRef(true); // 화면을 떠난 뒤 늦게 온 응답은 버린다
  const lastRoutesCard = useRef(0); // 마지막 길 카드 묶음의 메시지 번호 (그 카드만 누를 수 있다)
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const push = useCallback((m: Omit<TalkMessage, 'id'>) => {
    const id = nextId.current++;
    if (m.card?.type === 'routes') lastRoutesCard.current = id;
    setMessages((list) => [...list, { ...m, id }]);
  }, []);
  const say = useCallback((text: string, extra: Partial<Omit<TalkMessage, 'id' | 'who'>> = {}) => push({ who: 'hara', text, ...extra }), [push]);
  const me = (text: string) => push({ who: 'me', text });

  // 팀 이벤트 (6초마다 다시 읽은 결과)
  const onPartyEvent = useCallback((e: PartyEvent) => {
    if (!alive.current) return;
    if (e.type === 'joined') say(line('joined', { name: e.names.join(', '), count: e.count }));
    else if (e.type === 'route') say(line('hostPicked'), { card: { type: 'route', route: e.route, text: e.route.briefing?.text ?? e.route.reason } });
    else if (e.type === 'started') {
      say(line('teamStart'));
      setStep((s) => (s === 'waiting' ? 'ready' : s));
    } else {
      say(ERROR_LABEL.PARTY_EXPIRED);
      setStep('expired');
    }
  }, [say]);
  const team = useChatParty(onPartyEvent);
  // 생각 과정: 서버가 보내 주는 단계를 기다리는 말풍선에 보이고, 끝나면 접은 요약을 남긴다 (lib/use_thinking.ts)
  const think = useThinking();
  const finishThinking = () => {
    const card = think.end();
    if (card) push({ who: 'hara', card });
  };

  const info = team.info;
  const run = async (job: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await job();
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  // ---- 시작 위치 (대화로 고르기) ----
  const askStart = () => {
    say(line('startAsk'));
    setStep('start');
  };
  const startAt = (p: NonNullable<PickedPlace>) => {
    setPlace(p);
    if (placeOnly) {
      say(line('placeDone', { place: placeLabel(p) }));
      setStep('placed');
      return;
    }
    say(line('startSet', { place: placeLabel(p) }));
    say(line('hello'));
    setStep('theme');
  };
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const startJung = () => {
    const d = findDistrict('jung');
    if (d?.center) startAt({ kind: 'district', code: d.code, ...d.center });
  };
  // 현재 위치: 한 번 읽어 앱 메모리에만 둔다. 못 읽으면 구·군으로 고르게 한다.
  const startHere = () => run(async () => {
    setStep('locating');
    const loc = await getCurrentLocation();
    if (!alive.current) return;
    const issue = locationIssue(loc, Platform.OS);
    setLocIssue(issue);
    if (loc.status === 'ok') startAt({ kind: 'gps', latitude: loc.latitude, longitude: loc.longitude });
    else {
      // 위치 권한 안내: 이유에 맞춰 [위치 권한 허용하기] 또는 [설정 열기]를 낸다 (lib/location_help.ts)
      say(line('startFail'), issue ? { note: LOCATION_HELP[issue] } : {});
      setStep('start');
    }
  });

  // ---- 길 받기: 테마 코스 도구(지휘자 칩 명령)로 길 3개. 지휘자가 꺼져 있으면 /recommend ----
  // count: 에이전트에 몇 개를 받을지. 첫 길은 1개만 먼저 받아 바로 보여 주고, 나머지 2개는 이어서 받는다 (기다리는 시간 줄이기).
  type Fetched = { ok: true; result: TodayResult; list: TodayRoute[]; via: 'agent' | 'recommend' } | { ok: false; text: string; note?: string; none: boolean };
  const fetchRoutes = async (comp: Companion, exclude?: string[], count = 3, onStep?: OnStep): Promise<Fetched> => {
    if (!place || !ageGroup) return { ok: false, text: line('startAsk'), none: false };
    const position = { latitude: place.latitude, longitude: place.longitude };
    const a = await routesByAgent({ theme, companion: comp, position, exclude, count, onStep });
    if (a !== 'off') {
      if (a.ok) return { ok: true, result: { mode: a.mode, reason: 'OK', route: a.routes[0] ?? null, routes: a.routes }, list: a.routes, via: 'agent' };
      if (REASON_LABEL[a.code]) return { ok: false, text: line('none'), note: REASON_LABEL[a.code], none: true };
      return { ok: false, text: a.code === 'DAILY_LIMIT' ? missionErrorText('DAILY_LIMIT') : (ERROR_LABEL[a.code] ?? ERROR_LABEL.SERVER), none: false };
    }
    const r = await getTodayRoutes(place.latitude, place.longitude, { ageGroup, theme, companion: comp }, exclude);
    if (!r.ok) return { ok: false, text: ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER, none: false };
    const list = r.data.routes ?? (r.data.route ? [r.data.route] : []);
    if (list.length === 0) return { ok: false, text: line('none'), note: REASON_LABEL[r.data.routeReason ?? ''] ?? `${MODE_LABEL[r.data.mode] ?? '지금은'} — 오늘은 길을 만들지 못했어요`, none: true };
    return { ok: true, result: { ...r.data, routes: list }, list, via: 'recommend' };
  };

  // 첫 길 뒤에 나머지 길을 이어 받는다. 그동안에도 첫 길을 고를 수 있다. 조건을 바꾸면(번호가 바뀌면) 늦게 온 결과는 버린다.
  const loadRest = async (comp: Companion, first: TodayRoute[], firstResult: TodayResult, ticket: number) => {
    setLoadingMore(true);
    const r = await fetchRoutes(comp, first.flatMap((x) => x.places.map((p) => p.id)), 3 - first.length);
    if (!alive.current || ticket !== searchTicket.current) return;
    setLoadingMore(false);
    if (!r.ok) return; // 나머지를 못 받으면 받은 길만 둔다
    const added = r.list.filter((x) => x.isNew);
    if (added.length === 0) return;
    const all = [...first, ...added];
    setResult({ ...firstResult, routes: all });
    setRoutes(all);
    setShown((s) => [...new Set([...s, ...added.flatMap((x) => x.places.map((p) => p.id))])]);
    if (stepRef.current === 'routes') push({ who: 'hara', note: `길 ${added.length}개를 더 찾았어요`, card: { type: 'routes', routes: all, pickable: true } });
  };

  // ---- 혼자·아이와 (그리고 친구와 "코드 없이 고르기") ----
  const search = (comp: Companion) => run(async () => {
    if (!ageGroup) return;
    setCompanion(comp);
    setStep('searching');
    say(line('search', { companion: companionLabel(comp) }));
    const ticket = ++searchTicket.current;
    think.begin('첫 번째 길을 고르는 중');
    const r = await fetchRoutes(comp, undefined, 1, think.onStep);
    if (!alive.current) return;
    finishThinking();
    if (!r.ok) {
      say(r.text, r.note ? { note: r.note } : {});
      setStep('empty');
      return;
    }
    const list = r.list;
    setResult(r.result);
    setRoutes(list);
    setRounds(0);
    setShown(list.flatMap((x) => x.places.map((p) => p.id)));
    setAiPicked(false);
    const more = r.via === 'agent' && list.length < 3;
    say(line('found'), { card: { type: 'routes', routes: list, pickable: true }, ...(more ? { note: '나머지 길을 더 찾는 중이에요' } : {}) });
    setStep('routes');
    stepRef.current = 'routes';
    if (more) void loadRest(comp, list, r.result, ticket);
  });

  const moreRoutes = () => run(async () => {
    if (!ageGroup) return;
    if (loadingMore) {
      push({ who: 'hara', note: '나머지 길을 찾는 중이에요. 다 찾은 뒤에 다른 길을 받을 수 있어요' });
      return;
    }
    searchTicket.current += 1;
    think.begin('다른 길 3개를 찾는 중');
    const r = await fetchRoutes(companion, shown, 3, think.onStep);
    if (!alive.current) return;
    finishThinking();
    if (!r.ok) {
      say(r.none ? line('noMore') : r.text); // 오류면 보던 길을 그대로 둔다
      return;
    }
    const list = r.list;
    if (list.length === 0 || list.every((x) => !x.isNew)) {
      say(line('noMore'));
      return;
    }
    setResult(r.result);
    setRoutes(list);
    setRounds((n) => n + 1);
    setShown((s) => [...new Set([...s, ...list.flatMap((x) => x.places.map((p) => p.id))])]);
    say(line('found'), { card: { type: 'routes', routes: list, pickable: true } });
    setStep('routes');
  });

  const brief = (i: number) => {
    const route = routes[i];
    if (!route) return;
    setPicked(i);
    setAiPicked(false);
    say(route.briefing?.text ?? route.reason, { card: { type: 'route', route } });
    setStep('brief');
  };

  const go = () => {
    if (!ageGroup || !result) return;
    today.set({ prefs: { ageGroup, theme, companion }, result: { ...result, routes }, rounds });
    today.choose(picked);
    router.dismissTo('/');
    router.push('/travel'); // 홈을 거치지 않고 여행 지도로 (팀 출발과 같은 흐름, 결정 필요 2 — 팀 확인 전)
  };

  const toTheme = () => {
    searchTicket.current += 1; // 이어 받는 길은 버린다
    setLoadingMore(false);
    say(line('themeAgain'));
    setStep('theme');
  };

  // ---- 친구와 함께 ----
  const toFriends = () => {
    setCompanion('friends');
    say(line('friends'));
    setStep('friends');
  };
  const askCode = () => {
    say(line('codeAsk'));
    setStep('code');
  };
  const createTeam = () => run(async () => {
    const err = await team.create(theme);
    if (!alive.current) return;
    if (err) {
      say(ERROR_LABEL[err] ?? ERROR_LABEL.SERVER);
      return;
    }
    say(line('teamMade'), { card: { type: 'party' } });
    say(line('lobby'));
    setStep('lobby');
  });
  const joinTeam = (code: string) => run(async () => {
    const err = await team.join(code);
    if (!alive.current) return;
    if (err) {
      say(joinErrorText(err, ERROR_LABEL));
      return;
    }
    say(line('joinedMe'), { card: { type: 'party' } });
    setStep('waiting');
  });
  const hostCandidates = (more: boolean) => run(async () => {
    if (!more) say(line('search', { companion: companionLabel('friends') }));
    const r = await team.loadCandidates(more);
    if (!alive.current) return;
    if (r.error) {
      say(ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER);
      return;
    }
    if (more && !r.refreshed) {
      say(line('noMore'));
      return;
    }
    const list = r.data?.routes ?? [];
    if (list.length === 0) {
      say(line('none'), { note: REASON_LABEL[r.data?.routeReason ?? ''] ?? '오늘은 길을 만들지 못했어요' });
      setStep('lobby');
      return;
    }
    say(line('found'), { card: { type: 'routes', routes: list, pickable: true } });
    setStep('candidates');
  });
  const teamBrief = (i: number) => {
    const route = team.candidates?.routes[i];
    if (!route) return;
    setTeamPick(i);
    say(route.briefing?.text ?? route.reason, { card: { type: 'route', route } });
    setStep('pbrief');
  };
  const teamChoose = () => run(async () => {
    const err = await team.choose(teamPick);
    if (!alive.current) return;
    if (err) {
      say(ERROR_LABEL[err] ?? ERROR_LABEL.SERVER);
      setStep('lobby');
      return;
    }
    say(line('teamChosen'));
    setStep('chosen');
  });
  const departTeam = () => run(async () => {
    if (!ageGroup) return;
    const d = await team.depart();
    if (!alive.current) return;
    if ('error' in d) {
      say(ERROR_LABEL[d.error] ?? ERROR_LABEL.SERVER);
      return;
    }
    const t = THEMES.find((x) => x === d.theme) ?? theme;
    today.set({ prefs: { ageGroup, theme: t, companion: 'friends' }, result: { mode: d.mode, reason: 'OK', route: d.route, routes: [d.route] }, rounds: 0 });
    today.choose(0);
    router.dismissTo('/');
    router.push('/travel'); // 팀 출발 뒤에는 여행 지도로 바로 간다 (결정 6)
  });
  const leaveTeam = () => {
    team.leave();
    say(line('themeAgain'));
    setStep('theme');
  };

  // ---- 고를 말 ----
  const choices: TalkChoice[] = isPartyStep(step)
    ? partyChoices(step, { routeCount: team.candidates?.routes.length ?? 0, routeChosen: info?.routeChosen })
    : [
      ...(step === 'start' ? locationChoices(locIssue) : []),
      ...todayChoices(step, { themes: THEME_OPTIONS, companions: COMPANION_OPTIONS, routeCount: routes.length, teamMode }),
      // 위치만 바꾸러 왔고 이미 위치가 있으면 그대로 두고 돌아갈 수 있다
      ...(step === 'start' && placeOnly && place ? [{ id: 'place:done', label: '그대로 둘래 ›', match: /그대로|됐어|돌아/ }] : []),
    ];

  const handle = (id: string) => {
    if (id.startsWith('theme:')) {
      const t = id.slice(6) as Theme;
      setTheme(t);
      if (teamMode) toFriends();
      else {
        say(line('who', { theme: themeLabel(t) }));
        setStep('companion');
      }
      return;
    }
    if (id.startsWith('route:')) {
      const i = Number(id.slice(6));
      if (step === 'candidates') teamBrief(i);
      else brief(i);
      return;
    }
    switch (id) {
      case 'start:here': case 'loc:allow': void startHere(); return;
      case 'loc:settings': void Linking.openSettings(); return;
      case 'start:jung': startJung(); return;
      case 'start:other': say(line('startOther')); return;
      case 'move': askStart(); return;
      case 'place:done': leave(); return;
      case 'place:walk':
        setPlaceOnly(false);
        say(line('hello'));
        setStep('theme');
        return;
      case 'code': askCode(); return;
      case 'companion:solo': void search('solo'); return;
      case 'companion:kids': void search('kids'); return;
      case 'companion:couple': void search('couple'); return;
      case 'companion:friends': toFriends(); return;
      case 'again': case 'redo': toTheme(); return;
      case 'more': void (step === 'candidates' ? hostCandidates(true) : moreRoutes()); return;
      case 'go': go(); return;
      case 'other':
        say(line('found'), step === 'brief' ? { card: { type: 'routes', routes, pickable: true } } : {});
        setStep(step === 'pbrief' ? 'candidates' : 'routes');
        return;
      case 'retry': void search(companion); return;
      case 'district': askStart(); return; // 구·군 바꾸기도 대화에서
      case 'host': void createTeam(); return;
      case 'nocode': void search('friends'); return;
      case 'back':
        say(line('who', { theme: themeLabel(theme) }));
        setStep('companion');
        return;
      case 'home': leaveTeam(); return;
      case 'candidates':
        if (team.candidates && step === 'chosen') {
          say(line('found'), { card: { type: 'routes', routes: team.candidates.routes, pickable: true } });
          setStep('candidates');
        } else void hostCandidates(false);
        return;
      case 'lobby':
        say(line('lobby'));
        setStep('lobby');
        return;
      case 'team_choose': void teamChoose(); return;
      case 'start': case 'map': void departTeam(); return;
      case 'pick': say(line('notHost')); return;
    }
  };

  const onChoice = (c: TalkChoice) => {
    if (busy) return;
    me(c.label);
    handle(c.id);
  };

  // 적은 말: 지금 칩과 맞으면 그 칩, 초대 코드면 참여, 그 밖에는 하랑이(지휘자)에게 묻는다
  const ask = (text: string) => run(async () => {
    const visible = step === 'brief' || step === 'pbrief'
      ? (step === 'pbrief' ? team.candidates?.routes[teamPick] : routes[picked])?.places.map((p) => p.id) ?? []
      : routes.flatMap((r) => r.places.map((p) => p.id));
    think.begin('하랑이가 답을 준비하는 중');
    const a = await sayToHarangi(text, { step: 'routes', placeIds: visible.slice(0, 7), theme }, place ? { latitude: place.latitude, longitude: place.longitude } : undefined, think.onStep);
    if (!alive.current) return;
    finishThinking();
    say(a.text, a.note ? { note: a.note } : {});
    // 지휘자가 코스 도구로 길을 짜 왔으면 고를 수 있게 보여 준다 (친구와 함께 중에는 팀 길만 쓴다)
    const course = courseFromResults(a.results);
    if (course && !isPartyStep(step)) {
      setResult({ mode: course.mode, reason: 'OK', route: course.route, routes: [course.route] });
      setRoutes([course.route]);
      setPicked(0);
      setAiPicked(true);
      setRounds(0);
      say(line('aiRoute'), { card: { type: 'route', route: course.route } });
      setStep('brief');
    }
  });

  const onSubmit = (text: string) => {
    const mode = step === 'code' ? 'code' : 'free';
    const intent = routeInput(text, mode, choices);
    if (intent.type === 'none') return;
    me(text);
    if (intent.type === 'choice') handle(intent.id);
    else if (intent.type === 'code') void joinTeam(intent.code);
    else if (intent.type === 'bad_code') say(joinErrorText('INVALID', ERROR_LABEL));
    else if (intent.type === 'question') void ask(intent.text);
  };

  // ---- 카드 ----
  const renderCard = (card: TalkCard, id: number) => {
    if (card.type === 'routes') {
      const live = card.pickable && id === lastRoutesCard.current && (step === 'routes' || step === 'candidates') && !busy;
      return (
        <View style={{ gap: 8 }}>
          {card.routes.map((r, i) => (
            <RouteCard key={i} route={r} index={i} onPress={live ? () => onChoice({ id: `route:${i}`, label: `${i + 1}번 길` }) : undefined} />
          ))}
        </View>
      );
    }
    if (card.type === 'route') return <RouteBriefCard route={card.route} />;
    if (card.type === 'party') {
      if (!info) return null;
      return (
        <View style={[pxBox(), { padding: 12, gap: 6 }]}>
          {info.myRole === 'host' && info.inviteCode ? (
            <>
              <Text style={{ fontSize: 12, color: COLOR.muted }}>친구에게 이 코드를 알려 주세요</Text>
              <Text style={{ fontSize: 26, fontWeight: '800', color: COLOR.ink, letterSpacing: 3 }} selectable>{info.inviteCode}</Text>
            </>
          ) : null}
          <Text style={{ fontSize: 13, fontWeight: '800', color: COLOR.ink }}>{`함께하는 사람 ${info.memberCount}명 (최대 6명)`}</Text>
          {info.members.map((m, i) => (
            <Text key={i} style={{ color: COLOR.ink, fontSize: 13 }}>
              {`${m.nickname ?? DEFAULT_NICKNAME}${m.role === 'host' ? ' · 방장' : ''}${m.isMe ? ' (나)' : ''}`}
            </Text>
          ))}
        </View>
      );
    }
    return null;
  };

  // ---- 지금 한 줄 ----
  const n = info?.memberCount ?? 1;
  const NOW: Record<Step, [string, string]> = {
    start: ['출발', '시작 위치를 기다리는 중'],
    locating: ['출발', '내 위치를 읽는 중'],
    placed: ['출발', place ? `${placeLabel(place)} 기준` : '시작 위치를 정했어요'],
    theme: ['테마', '테마를 기다리는 중'],
    companion: ['동행', '동행을 기다리는 중'],
    searching: ['길 고르기', '길 3개를 고르는 중'],
    routes: ['길 고르기', loadingMore ? '길을 골라 주세요 · 나머지 길 찾는 중' : '길을 골라 주세요'],
    brief: ['길 고르기', aiPicked ? '하랑이가 짠 길 살펴보는 중' : `${picked + 1}번 길 살펴보는 중`],
    empty: ['길 고르기', '맞는 길이 없어요'],
    friends: ['팀', '함께 가는 방법을 기다리는 중'],
    code: ['팀', '초대 코드를 기다리는 중'],
    lobby: ['팀', info?.routeChosen ? `팀 길 정함 · ${n}명 · 출발 전` : `팀 대기실 · ${n}명`],
    candidates: ['팀', '팀 길을 골라 주세요'],
    pbrief: ['팀', `${teamPick + 1}번 길 살펴보는 중`],
    chosen: ['팀', `팀 길 정함 · ${n}명 · 출발 전`],
    waiting: ['팀', info?.routeChosen ? '방장이 출발하기를 기다리는 중' : '방장이 길을 고르는 중'],
    ready: ['팀', '방장이 출발했어요'],
    expired: ['팀', '팀이 끝났어요'],
  };
  // 일하는 동안에는 지금 하는 일(서버 단계 또는 앱이 아는 일)을 먼저 보인다
  const [baseStage, baseText] = NOW[step];
  const doing = busy && think.thinking ? currentTask(think.thinking) : null;
  const stage = doing ? '하는 중' : baseStage;
  const nowText = doing ?? baseText;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLOR.cream, paddingBottom: kb.open ? kb.inset : insets.bottom }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHead title={placeOnly ? '시작 위치' : '오늘의 길'} sub={placeOnly ? '하랑이에게 어디서 걸을지 알려 줘요' : '하랑이와 대화하며 골라요'} backLabel="‹ 뒤로" onBack={leave} />
      <NowLine stage={stage} text={nowText} working={busy || step === 'searching' || (loadingMore && step === 'routes')} />
      <View style={[CONTENT, { flex: 1 }]}>
        <TalkLog messages={messages} renderCard={renderCard} busy={busy} thinking={think.thinking} />
        <TalkControls
          title={CHIP_TITLE[step]}
          choices={choices}
          busy={busy}
          disabled={!ageGroup}
          mode={step === 'code' ? 'code' : 'free'}
          onChoice={onChoice}
          onSubmit={onSubmit}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
