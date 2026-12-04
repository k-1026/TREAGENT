// 하랑이 대화의 화면 없는 판단 (설계 plan/spec/harangi_talk_today_design_v2.md 5-4).
//  - 적은 말을 "칩을 누른 것 / 질문 / 퀴즈 답 / 초대 코드"로 가른다. 판정(정답·도장)은 하지 않는다 (서버가 한다).
//  - 단계별로 보여 줄 칩(고를 말)을 만든다.
// 이 파일은 값만 다룬다 (화면·서버 호출 없음). 대화 메시지 타입도 여기 둔다.
import type { TodayRoute } from './server_api';
import type { ThinkStep } from './think_steps';

export type TalkChoice = {
  id: string;
  label: string;
  match?: RegExp; // 자유 입력에서 이 칩으로 볼 말
  aliases?: string[]; // 퀴즈 답 모드에서 칩으로 볼 말 (공백 뺀 글자가 같을 때만)
  primary?: boolean; // 빨간 칩
  hidden?: boolean; // 그리지 않고 적은 말로만 고른다
};
export type InputMode = 'free' | 'quiz' | 'code';
export type TalkIntent =
  | { type: 'choice'; id: string }
  | { type: 'question'; text: string }
  | { type: 'progress' }
  | { type: 'answer'; text: string }
  | { type: 'code'; code: string }
  | { type: 'bad_code' }
  | { type: 'none' };

// 대화 메시지. 사진 원본·좌표는 넣지 않는다 (메모리에만 있고 앱을 다시 켜면 사라진다).
export type TalkCard =
  | { type: 'routes'; routes: TodayRoute[]; pickable: boolean }
  | { type: 'route'; route: TodayRoute; text?: string }
  | { type: 'party' }
  | { type: 'stamp' }
  | { type: 'image'; base64: string; mime: string }
  | { type: 'thought'; steps: ThinkStep[]; ms: number }; // 끝난 생각 과정 (접힌 요약)
export type TalkMessage = { id: number; who: 'me' | 'hara'; text?: string; note?: string; card?: TalkCard };

export const QUESTION_MAX = 200;
export const ANSWER_MAX = 100;

// "질문 모양": ?로 끝나거나 묻는 말이 들어 있다 (데모 기준, 임시)
export function isQuestion(text: string): boolean {
  return /[?？]\s*$|뭐|어디|어떻게|알려|이야기|왜|몇/.test(text);
}

// 초대 코드: 대문자로, 공백·하이픈은 뺀다. 0·O·1·I는 코드에 쓰지 않는다 (서버 party/invite_code.js와 같은 글자).
export function normalizeCode(text: string): string | null {
  const c = text.toUpperCase().replace(/[\s-]/g, '');
  return /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(c) ? c : null;
}

const squash = (s: string) => s.replace(/\s/g, '');
const PROGRESS = /진행|어디까지|남았|남은\s*(장소|곳)|몇\s*(번째|곳\s*남)/;

export function routeInput(text: string, mode: InputMode, choices: readonly TalkChoice[], opts: { progress?: boolean } = {}): TalkIntent {
  const t = text.trim();
  if (!t) return { type: 'none' };
  if (mode === 'quiz') {
    const s = squash(t);
    const hit = choices.find((c) => squash(c.label) === s || (c.aliases ?? []).some((a) => squash(a) === s));
    return hit ? { type: 'choice', id: hit.id } : { type: 'answer', text: t.slice(0, ANSWER_MAX) };
  }
  if (mode === 'code') {
    const code = normalizeCode(t);
    if (code) return { type: 'code', code };
    if (isQuestion(t)) return { type: 'question', text: t.slice(0, QUESTION_MAX) };
    const hit = choices.find((c) => c.match?.test(t));
    return hit ? { type: 'choice', id: hit.id } : { type: 'bad_code' };
  }
  if (opts.progress && PROGRESS.test(t)) return { type: 'progress' };
  if (!isQuestion(t)) {
    const hit = choices.find((c) => c.match?.test(t));
    if (hit) return { type: 'choice', id: hit.id };
  }
  return { type: 'question', text: t.slice(0, QUESTION_MAX) };
}

// ---- 단계별 고를 말 ----
const ORDINAL = ['첫', '(두|둘)', '(세|셋)', '(네|넷)', '다섯'];
export function routeChoices(count: number): TalkChoice[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `route:${i}`,
    label: `${i + 1}번 길`,
    match: new RegExp(`^\\s*${i + 1}\\s*(번|$)|${ORDINAL[i] ?? `${i + 1}`}\\s*번째`),
  }));
}

type Option = { readonly value: string; readonly label: string };
export const THEME_MATCH: Record<string, RegExp> = { history: /역사|옛|근대/, culture: /문화|전시|공연/, nature: /자연|숲|공원|초록/ };

export type TodayStep = 'start' | 'locating' | 'placed' | 'theme' | 'companion' | 'searching' | 'routes' | 'brief' | 'empty';
export function todayChoices(step: TodayStep, o: { themes: readonly Option[]; companions: readonly Option[]; routeCount: number; teamMode?: boolean }): TalkChoice[] {
  switch (step) {
    case 'start':
      // 시작 위치: 지금 위치 또는 구·군 기준점 (지금은 중구만 기준점이 있다, lib/districts.ts)
      return [
        { id: 'start:here', label: '현재 위치 사용', match: /여기|내\s*위치|현재|지금\s*위치|GPS/i, primary: true },
        { id: 'start:jung', label: '중구에서 시작', match: /중구/ },
        { id: 'start:other', label: '다른 구·군', match: /동구|서구|남구|북구|수성|달서|달성|군위|다른\s*(구|동네)/ },
      ];
    case 'placed':
      // 시작 위치만 바꾸러 왔을 때 (/today?only=place): 돌아가기 / 이 위치로 길 고르기 / 다시 고르기
      return [
        { id: 'place:done', label: '‹ 돌아갈래', match: /돌아|됐어|끝|뒤로/, primary: true },
        { id: 'place:walk', label: '이 위치로 길 고르기', match: /길|테마|여행/ },
        { id: 'move', label: '다시 고르기', match: /다시|바꿀|위치/ },
      ];
    case 'theme':
      return [
        ...o.themes.map((t) => ({ id: `theme:${t.value}`, label: t.label, match: THEME_MATCH[t.value] })),
        ...(o.teamMode ? [] : [{ id: 'code', label: '초대 코드 있어요', match: /초대|코드/ }]),
        { id: 'move', label: '시작 위치 바꾸기', match: /위치|출발\s*지점|어디서\s*시작/ },
      ];
    case 'companion':
      return [
        { id: 'companion:solo', label: o.companions.find((c) => c.value === 'solo')?.label ?? '혼자', match: /혼자|나만/ },
        // 연인과를 친구와보다 먼저 본다 ("남자 친구"가 /친구/에 먼저 걸리지 않게)
        { id: 'companion:couple', label: o.companions.find((c) => c.value === 'couple')?.label ?? '연인과', match: /연인|애인|커플|데이트|남자\s*친구|여자\s*친구|남친|여친/ },
        { id: 'companion:friends', label: o.companions.find((c) => c.value === 'friends')?.label ?? '친구와', match: /친구/ },
        { id: 'companion:kids', label: o.companions.find((c) => c.value === 'kids')?.label ?? '아이와 함께', match: /아이|애기|자녀/ },
        { id: 'again', label: '‹ 테마 다시', match: /테마|다시|이전|처음/ },
      ];
    case 'routes':
      return [...routeChoices(o.routeCount), { id: 'more', label: '다른 길 3개', match: /다른\s*길|새로/ }, { id: 'redo', label: '조건 다시', match: /조건|테마|처음/ }];
    case 'brief':
      return [
        { id: 'go', label: '이 길로 갈래', match: /이\s*길|갈래|좋아|출발|^응/, primary: true },
        { id: 'other', label: '다른 길 볼래', match: /다른|별로|아니/ },
      ];
    case 'empty':
      return [
        { id: 'retry', label: '다시 확인', match: /다시\s*(확인|찾)/, primary: true },
        { id: 'district', label: '구·군 바꾸기', match: /구\s*·?\s*군|위치|동네/ },
      ];
    default:
      return [];
  }
}

// 친구와 함께 (팀) 단계
export type PartyStep = 'friends' | 'code' | 'lobby' | 'candidates' | 'pbrief' | 'chosen' | 'waiting' | 'ready' | 'expired';
const HOME: TalkChoice = { id: 'home', label: '‹ 처음으로', match: /처음|뒤로/ };
export function partyChoices(step: PartyStep, o: { routeCount: number; routeChosen?: boolean }): TalkChoice[] {
  switch (step) {
    case 'friends':
      return [
        { id: 'host', label: '방장 할게요 (코드 만들기)', match: /방장|리더|만들/, primary: true },
        { id: 'nocode', label: '코드 없이 고르기', match: /없이|그냥/ },
        { id: 'code', label: '초대 코드 있어요', match: /초대|코드\s*있|들어/ },
        { id: 'back', label: '‹ 동행 다시', match: /동행|다시|뒤로/ },
      ];
    case 'code':
      return [HOME];
    case 'lobby':
      return o.routeChosen
        ? [{ id: 'start', label: '이 길로 출발', match: /출발|가자/, primary: true }, { id: 'candidates', label: '다른 길 고르기', match: /다른|후보|바꿔/ }, HOME]
        : [{ id: 'candidates', label: '후보 길 받기', match: /후보|길|받/, primary: true }, HOME];
    case 'candidates':
      return [...routeChoices(o.routeCount), { id: 'more', label: '다른 길 새로 받기', match: /다른\s*길|새로/ }, { id: 'lobby', label: '팀 대기실', match: /대기|팀|뒤로/ }];
    case 'pbrief':
      return [
        { id: 'team_choose', label: '팀 길로 정하기', match: /이\s*길|팀\s*길|정하|좋아|^응/, primary: true },
        { id: 'other', label: '다른 길 볼래', match: /다른|별로|아니/ },
      ];
    case 'chosen':
      return [{ id: 'start', label: '이 길로 출발', match: /출발|가자/, primary: true }, { id: 'candidates', label: '다른 길 고르기', match: /다른|바꿔|고를/ }];
    case 'waiting':
      return [HOME, { id: 'pick', label: '길 고르기', match: /\d\s*번|고를|골라|바꿔|다른\s*길/, hidden: true }];
    case 'ready':
      return [{ id: 'map', label: '여행 지도 보기', match: /지도|출발|가자|^응/, primary: true }, HOME];
    case 'expired':
      return [HOME];
    default:
      return [];
  }
}

// 팀원 목록이 늘었을 때 새로 온 사람 이름 (이름이 없으면 기본 이름)
export function joinedNames(prev: { nickname: string | null }[], next: { nickname: string | null }[], fallback: string): string[] {
  return next.slice(prev.length).map((m) => m.nickname ?? fallback);
}

// 같은 길인지 (사람마다 방문 순서가 달라서 장소 id를 정렬해 비교한다)
export const routeKey = (route: TodayRoute) => route.places.map((p) => p.id).sort().join('|');

// 초대 코드 참여 실패 문구 (app/team/join.tsx와 같은 문구)
export function joinErrorText(error: string, labels: Record<string, string>): string {
  if (error === 'NOT_FOUND') return '초대 코드를 찾을 수 없어요';
  if (error === 'INVALID') return '초대 코드는 8글자예요';
  if (error === 'RATE_LIMIT') return '너무 자주 시도했어요. 잠시 뒤 다시 해 주세요';
  return labels[error] ?? labels.SERVER;
}

// ---- 여행 중 ----
// 미션 종류: 포즈 촬영·퀴즈·게임 (2026-12-03 사용자 결정, 영수증은 뺐다. 이름은 팀 확정 전)
export type MissionKind = 'quiz' | 'photo' | 'game';
export const KIND_LABEL: Record<MissionKind, string> = { photo: '포즈 촬영', quiz: '퀴즈', game: '게임' };
// locIssue: 위치를 못 읽어서 멈췄을 때의 이유 (location_help.ts의 LocationIssue와 같은 값)
// played: 게임 미션에서 [게임 하기]로 게임 화면에 다녀왔는가 (다녀왔으면 [미션 완료]를 앞에 둔다)
export type MissionView = { status: 'preparing' | 'ready' | 'checking' | 'error' | 'lost'; kind?: MissionKind; submitsLeft?: number; played?: boolean; locIssue?: 'ask' | 'settings' | 'browser' | 'off' };

export function travelNow(o: { loading: boolean; reached: number; total: number; mission: MissionView | null }): { stage: string; text: string; working: boolean } {
  const m = o.mission;
  if (m) {
    if (m.status === 'preparing') return { stage: '미션', text: '미션 준비 중', working: true };
    if (m.status === 'checking') return { stage: '미션', text: m.kind === 'quiz' ? '답 확인 중' : m.kind === 'game' ? '미션 인증 중' : '사진 확인 중', working: true };
    if (m.status === 'ready' && m.kind) return { stage: '미션', text: `미션 중 · ${KIND_LABEL[m.kind]}${m.submitsLeft !== undefined ? ` · 남은 기회 ${m.submitsLeft}번` : ''}`, working: false };
    return { stage: '미션', text: '미션을 이어 갈 수 없어요', working: false };
  }
  if (o.reached >= o.total) return { stage: '완주', text: '오늘의 길 끝', working: false };
  if (o.loading) return { stage: '걷기', text: '도보 경로를 찾는 중', working: true };
  return { stage: '걷기', text: `${o.reached + 1}번 장소로 걷는 중`, working: false };
}

export function progressText(o: { names: string[]; reached: number; stamped: number; missionName?: string }): string {
  const total = o.names.length;
  if (o.missionName) return `${o.missionName} 미션 중이에요. 도장 ${o.stamped}/${total}.`;
  if (o.reached >= total) return `${total}곳을 모두 지났어요. 도장은 ${o.stamped}/${total}이에요.`;
  return `${o.reached + 1}번 ${o.names[o.reached]} 쪽으로 가는 중이에요. 지난 장소 ${o.reached}/${total}, 도장 ${o.stamped}/${total}.`;
}

// 도착했지만 도장이 없는 장소 번호 (미룬 미션)
export function pendingMissions(placeIds: string[], reached: number, stamped: ReadonlySet<string>): number[] {
  return placeIds.slice(0, reached).map((id, i) => (stamped.has(id) ? -1 : i)).filter((i) => i >= 0);
}

// 이야기를 들려줄 장소: 도착 창에서 물었으면 그 장소, 아니면 방금 도착한 곳(없으면 다음 장소)
export function storyPlaceIndex(o: { reached: number; total: number; askedAt: number | null }): number {
  return o.askedAt ?? Math.max(0, Math.min(o.reached, o.total) - (o.reached > 0 ? 1 : 0));
}

export function missionChoices(m: MissionView): TalkChoice[] {
  const later: TalkChoice = { id: 'later', label: '나중에 하기', match: /나중|그만|넘어/, aliases: ['나중에'] };
  if (m.status === 'preparing') return [later];
  if (m.status === 'checking') return [];
  // 위치 때문에 멈췄으면 [위치 권한 허용하기](= 권한을 다시 묻고 미션을 다시 시작)와, 다시 물을 수 없는 폰이면 [설정 열기]
  if (m.status === 'error' && m.locIssue) return [
    { id: 'retry', label: '위치 권한 허용하기', match: /권한|허용|다시/, primary: true },
    ...(m.locIssue === 'settings' ? [{ id: 'loc:settings', label: '설정 열기', match: /설정/ }] : []),
    later,
  ];
  if (m.status === 'error') return [{ id: 'retry', label: '다시 시도', match: /다시/, primary: true }, later];
  if (m.status === 'lost') return [{ id: 'retry', label: '미션 다시 받기', match: /다시/, primary: true }, later];
  if (m.kind === 'quiz') return [{ id: 'hint', label: '힌트 보기', match: /힌트/, aliases: ['힌트'] }, { id: 'ask', label: '질문하기', aliases: ['질문'] }, later];
  // 게임: [게임 하기]로 게임 화면을 열고, 돌아와서 [미션 완료]를 누르면 서버가 인증한다 (순위표는 보지 않는다, 2026-12-04 사용자 결정, 팀 확인 전)
  //   [미션 완료]는 게임 화면에 한 번 다녀온 뒤에만 보인다
  if (m.kind === 'game') return m.played
    ? [
        { id: 'game:check', label: '미션 완료', match: /완료|다\s*했/, primary: true },
        { id: 'game', label: '게임 다시 하기', match: /게임\s*(하|시작)|다시\s*하/ },
        later,
      ]
    : [
        { id: 'game', label: '게임 하기', match: /게임\s*(하|시작)|시작/, primary: true },
        { id: 'task', label: '과제 다시 보기', match: /과제/ },
        later,
      ];
  return [
    { id: 'camera', label: '사진 찍기', match: /사진|찍/, primary: true },
    { id: 'library', label: '갤러리에서 고르기', match: /갤러리|앨범/ },
    { id: 'task', label: '과제 다시 보기', match: /과제|다시/ },
    later,
  ];
}
