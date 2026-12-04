// 에이전트 서버 호출 (미션·이야기하기·일기·카드·도장). 서버 /agents/* (plan/spec/agent_architecture_v2.md).
// 좌표(position)는 요청 본문으로만 보내고 저장하지 않는다. 서버는 도착·판정 계산에만 쓰고 기록하지 않는다. 오류 내용은 로그에 남기지 않는다.
// 서버는 로그인이 필요하다. 토큰은 supabase 세션에서 붙인다.
import { fetch as expoFetch } from 'expo/fetch';
import type { TodayPlace, TodayRoute } from './server_api';
import { supabase } from './supabase';
import type { ProgressEvent } from './think_steps';

const SERVER_URL = process.env.EXPO_PUBLIC_SERVER_URL;

export type AgentResult<T> = { ok: true; data: T } | { ok: false; status: number; code: string };

async function call<T>(path: string, body?: unknown, method: 'POST' | 'GET' = 'POST', timeoutMs = 30000): Promise<AgentResult<T>> {
  if (!SERVER_URL) return { ok: false, status: 0, code: 'NO_SERVER_URL' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`;
    const res = await fetch(`${SERVER_URL}/agents${path}`, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (res.ok) return { ok: true, data: json as T };
    return { ok: false, status: res.status, code: typeof json?.error === 'string' ? json.error : 'SERVER' };
  } catch (e) {
    return { ok: false, status: 0, code: e instanceof Error && e.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK' };
  } finally {
    clearTimeout(timer);
  }
}

export type Position = { latitude: number; longitude: number };

// ---- 생각 과정 받기 (stream) ----
// onStep을 주면 /agents/talk에 stream: true로 보내고, 서버가 한 줄씩 보내는 단계(NDJSON)를 onStep으로 넘긴다.
// 응답을 조금씩 읽는 것은 expo/fetch로 한다 (Expo SDK 58 문서: resp.body.getReader(), 웹·iOS·Android 같은 동작).
// 서버가 예전처럼 JSON 한 번으로 답하면 그대로 읽는다. 중단 신호는 문서에 없어 시간 제한은 따로 건다.
export type OnStep = (e: ProgressEvent) => void;
const NL = String.fromCharCode(10); // 줄바꿈 (한 줄 = 단계 하나)
async function callTalk<T>(body: Record<string, unknown>, timeoutMs: number, onStep?: OnStep): Promise<AgentResult<T>> {
  if (!onStep) return call<T>('/talk', body, 'POST', timeoutMs);
  if (!SERVER_URL) return { ok: false, status: 0, code: 'NO_SERVER_URL' };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'timeout'>((resolve) => { timer = setTimeout(() => resolve('timeout'), timeoutMs); });
  const work = (async (): Promise<AgentResult<T>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' };
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`;
    const res = await expoFetch(`${SERVER_URL}/agents/talk`, { method: 'POST', headers, body: JSON.stringify({ ...body, stream: true }) });
    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      return { ok: false, status: res.status, code: typeof json?.error === 'string' ? json.error : 'SERVER' };
    }
    if (!(res.headers.get('content-type') ?? '').includes('ndjson')) return { ok: true, data: (await res.json()) as T };
    let final: AgentResult<T> = { ok: false, status: 0, code: 'SERVER' };
    const handle = (raw: string) => {
      const text = raw.trim();
      if (!text) return;
      let msg: { type?: string; body?: unknown; error?: string } & Partial<ProgressEvent>;
      try {
        msg = JSON.parse(text);
      } catch {
        return;
      }
      if (msg.type === 'step') onStep(msg as ProgressEvent);
      else if (msg.type === 'done') final = { ok: true, data: msg.body as T };
      else if (msg.type === 'error') final = { ok: false, status: 500, code: msg.error ?? 'SERVER' };
    };
    const reader = res.body?.getReader();
    if (!reader) {
      (await res.text()).split(NL).forEach(handle);
      return final;
    }
    const decoder = new TextDecoder();
    let buf = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let i = buf.indexOf(NL);
      while (i >= 0) {
        handle(buf.slice(0, i));
        buf = buf.slice(i + 1);
        i = buf.indexOf(NL);
      }
    }
    handle(buf + decoder.decode());
    return final;
  })();
  try {
    const r = await Promise.race([work, timeout]);
    return r === 'timeout' ? { ok: false, status: 0, code: 'TIMEOUT' } : r;
  } catch {
    return { ok: false, status: 0, code: 'NETWORK' };
  } finally {
    clearTimeout(timer);
  }
}

// ---- 하랑이와 이야기하기 ----
export type ChatReply = { reply: string; kind: 'answer' | 'chat' | 'safety' | 'unknown' | 'fixed' | 'empty' };
export const askHarangi = (question: string, placeIds?: string[]) => call<ChatReply>('/chat', { question, ...(placeIds?.length ? { placeIds } : {}) });

// ---- 지휘자 (tool calling): POST /agents/talk ----
// 적은 말 하나를 보내면 서버의 하랑이(AI)가 도구(코스·미션·이야기·일기·카드)를 골라 부른다. AGENT_TALK=on일 때만 켜져 있다.
// 퀴즈 답·사진 제출(submission)은 서버가 AI를 거치지 않고 코드로 바로 판정한다.
// 지휘자가 꺼져 있으면(503 AGENT_OFF) 이 실행 동안 기억하고, 적은 말은 /agents/chat으로, 제출은 /agents/mission/submit으로 보낸다.
export type TalkStep = 'free' | 'routes' | 'travel' | 'mission' | 'done';
export type TalkContext = { step: TalkStep; placeIds?: string[]; ticketId?: string; courseTitle?: string; theme?: string };
export type TalkToolResult = { tool: string; ok: boolean; data: unknown; error: string | null };
export type TalkReply = { reply: string; kind: string; toolsCalled?: string[]; results?: TalkToolResult[] };

let talkOff = false; // 서버 지휘자가 꺼져 있다고 확인했는가 (앱을 켜 둔 동안만)

const talkBody = (context: TalkContext) => ({
  step: context.step,
  placeIds: (context.placeIds ?? []).slice(0, 7),
  ...(context.ticketId ? { ticketId: context.ticketId } : {}),
  ...(context.courseTitle ? { courseTitle: context.courseTitle.slice(0, 40) } : {}),
  ...(context.theme ? { theme: context.theme } : {}),
});

export const talkHarangi = (text: string, context: TalkContext, position?: Position, onStep?: OnStep) =>
  callTalk<TalkReply>({ text, context: talkBody(context), ...(position ? { position } : {}) }, 130000, onStep); // 서버 지휘자 전체 제한(120초)보다 조금 길게

const UNKNOWN_NOTE = '근거: 근거 없음 · 추측 안 함';
const OFFLINE = '앗, 지금은 대답하기 어려워요. 잠시 뒤에 다시 물어봐 주세요!';

export type HarangiAnswer = { text: string; note?: string; results: TalkToolResult[]; via: 'talk' | 'chat' | 'none' };

// 웹 검색 결과로 답했으면 출처 사이트를 답 아래 작은 글로 붙인다 (일반 웹 글은 틀릴 수 있어서 어디서 찾았는지 보여 준다).
export function webSourceNote(results: TalkToolResult[] | undefined): string | undefined {
  const r = (results ?? []).find((x) => x.tool === 'web_search' && x.ok);
  const list = (r?.data as { results?: { url?: string }[] } | null)?.results ?? [];
  const hosts = [...new Set(list.map((w) => { try { return new URL(String(w.url)).hostname; } catch { return ''; } }).filter(Boolean))];
  return hosts.length > 0 ? `출처: ${hosts.slice(0, 3).join(', ')} (웹 검색)` : undefined;
}

// 적은 말 → 하랑이 답. 지휘자를 먼저 쓰고, 꺼져 있으면 /agents/chat (질문 1개에 답 1개)으로 내려간다.
export async function sayToHarangi(text: string, context: TalkContext, position?: Position, onStep?: OnStep): Promise<HarangiAnswer> {
  if (!talkOff) {
    const r = await talkHarangi(text, context, position, onStep);
    if (r.ok) {
      const note = r.data.kind === 'unknown' ? UNKNOWN_NOTE : webSourceNote(r.data.results);
      return { text: r.data.reply, ...(note ? { note } : {}), results: r.data.results ?? [], via: 'talk' };
    }
    if (r.code === 'AGENT_OFF') talkOff = true;
    else return { text: r.code === 'DAILY_LIMIT' ? missionErrorText('DAILY_LIMIT') : OFFLINE, results: [], via: 'none' };
  }
  const placeIds = (context.placeIds ?? []).slice(0, 5);
  const r = await askHarangi(text, placeIds);
  if (!r.ok) return { text: r.code === 'DAILY_LIMIT' ? missionErrorText('DAILY_LIMIT') : OFFLINE, results: [], via: 'none' };
  return { text: r.data.reply, ...(r.data.kind === 'unknown' ? { note: UNKNOWN_NOTE } : {}), results: [], via: 'chat' };
}

// 미션 제출: 지휘자의 submission(코드 판정)으로 보내고, 꺼져 있으면 미션 API로 보낸다. 결과 모양은 미션 API와 같다.
export async function submitMissionAnswer(
  ticketId: string,
  // 게임은 낼 것이 없어서 빈 값({}). sim: 개발용 걷기 시뮬레이션·개발 모드 시연 제출 (서버가 허락할 때만 의미가 있다)
  payload: { answer: string; sim?: boolean } | { imageBase64: string; sim?: boolean } | { sim?: boolean },
  context: TalkContext,
  position?: Position,
  onStep?: OnStep,
): Promise<AgentResult<MissionSubmit>> {
  if (!talkOff) {
    const r = await callTalk<TalkReply>({ submission: { ticketId, ...payload }, context: talkBody({ ...context, ticketId }), ...(position ? { position } : {}) }, 60000, onStep);
    if (r.ok) {
      const res = r.data.results?.[0];
      if (res?.ok) return { ok: true, data: res.data as MissionSubmit };
      return { ok: false, status: 409, code: res?.error ?? 'SERVER' };
    }
    if (r.code !== 'AGENT_OFF') return r;
    talkOff = true;
  }
  if ('answer' in payload) return submitQuizAnswer(ticketId, payload.answer, position);
  if ('imageBase64' in payload) return submitPhoto(ticketId, payload.imageBase64, position, payload.sim);
  return submitGameDone(ticketId, position);
}

// ---- 칩 명령 (command): 칩이 고른 지휘자 도구 하나를 AI 없이 실행한다 ----
// 지휘자가 꺼져 있으면 'off'를 돌려준다 (부르는 쪽이 예전 API로 내려간다).
async function runCommand(tool: string, args: Record<string, unknown>, context: TalkContext, position?: Position, timeoutMs = 45000, onStep?: OnStep): Promise<AgentResult<TalkToolResult> | 'off'> {
  if (talkOff) return 'off';
  const r = await callTalk<TalkReply>({ command: { tool, args }, context: talkBody(context), ...(position ? { position } : {}) }, timeoutMs, onStep);
  if (!r.ok) {
    if (r.code === 'AGENT_OFF') {
      talkOff = true;
      return 'off';
    }
    return r;
  }
  const row = r.data.results?.[0];
  return row ? { ok: true, data: row } : { ok: false, status: 400, code: 'INVALID_COMMAND' };
}

type RouteRun = { ok: true; mode: string; routes: TodayRoute[] } | { ok: false; code: string } | 'off';
// 테마 코스 도구로 후보 길(최대 3개)을 받는다. exclude: 이미 보여 준 장소 ("다른 길 3개", 첫 길 뒤에 나머지 받기)
export async function routesByAgent(o: { theme: string; companion: string; position: Position; exclude?: string[]; count?: number; onStep?: OnStep }): Promise<RouteRun> {
  const count = Math.min(3, Math.max(1, o.count ?? 3));
  const r = await runCommand(`${o.theme}_course`, { companion: o.companion, count, briefing: true, ...(o.exclude?.length ? { exclude: o.exclude.slice(0, 15) } : {}) }, { step: 'routes', theme: o.theme }, o.position, 90000, o.onStep);
  if (r === 'off') return 'off';
  if (!r.ok) return { ok: false, code: r.code };
  if (!r.data.ok) return { ok: false, code: r.data.error ?? 'COURSE_FAILED' };
  const c = courseFromResults([r.data]);
  return c ? { ok: true, mode: c.mode, routes: c.routes } : { ok: false, code: 'COURSE_FAILED' };
}

// 미션 도구 (start·hint·replay). 결과 모양은 미션 API와 같게 맞춘다. 지휘자가 꺼져 있으면 미션 API로.
// kind: 개발 모드에서 원하는 미션 종류 (시연 촬영용). 서버가 MISSION_SIM_ALLOWED=1일 때만 따른다.
export async function missionStartByAgent(placeId: string, position: Position, routePlaceIds: string[], onStep?: OnStep, kind?: 'quiz' | 'photo' | 'game'): Promise<AgentResult<MissionStart>> {
  const r = await runCommand('mission', { action: 'start', placeId, ...(kind ? { kind } : {}) }, { step: 'mission', placeIds: routePlaceIds.includes(placeId) ? routePlaceIds : [placeId, ...routePlaceIds] }, position, 45000, onStep);
  if (r === 'off') return startMission(placeId, position);
  if (!r.ok) return r;
  const d = r.data.data as { mission?: Mission; place?: { id: string; name: string } } | null;
  if (!r.data.ok || !d?.mission || !d.place) return { ok: false, status: 409, code: r.data.error ?? 'SERVER' };
  return { ok: true, data: { status: 'waiting', fallback: false, mission: d.mission, place: d.place } };
}
export async function missionHintByAgent(ticketId: string): Promise<AgentResult<{ hint: string }>> {
  const r = await runCommand('mission', { action: 'hint' }, { step: 'mission', ticketId });
  if (r === 'off') return askHint(ticketId);
  if (!r.ok) return r;
  const d = r.data.data as { hint?: string } | null;
  return r.data.ok && d?.hint ? { ok: true, data: { hint: d.hint } } : { ok: false, status: 409, code: r.data.error ?? 'SERVER' };
}
export async function missionTaskByAgent(ticketId: string): Promise<AgentResult<{ task: string }>> {
  const r = await runCommand('mission', { action: 'replay' }, { step: 'mission', ticketId });
  if (r === 'off') return replayTask(ticketId);
  if (!r.ok) return r;
  const d = r.data.data as { task?: string } | null;
  return r.data.ok && d?.task ? { ok: true, data: { task: d.task } } : { ok: false, status: 409, code: r.data.error ?? 'SERVER' };
}

// 코스 도구 결과(runners.js course) → 앱의 길 카드 값. 모양이 다르면 null.
type CourseRouteData = {
  picker?: 'ai' | 'rules'; title: string; reason: string; durationMin: number | null; isNew?: boolean;
  places: (TodayPlace & { reason?: string | null })[];
  placeReasons?: { placeId: string; reason: string | null; sources: string[] }[];
  briefing?: { text: string; picker: 'ai' | 'rules' } | null;
};
export type CourseToolData = CourseRouteData & { mode: string; routes?: CourseRouteData[] };
function toRoute(d: CourseRouteData): TodayRoute | null {
  if (!d || !Array.isArray(d.places) || d.places.length === 0 || typeof d.title !== 'string') return null;
  return {
    picker: d.picker ?? 'ai',
    title: d.title,
    reason: d.reason ?? '',
    durationMin: d.durationMin ?? null,
    isNew: d.isNew !== false,
    places: d.places.map((p) => ({
      id: p.id, name: p.name, district: p.district ?? null, type: p.type ?? 'outdoor', zone: p.zone ?? null,
      hoursText: p.hoursText ?? null, caution: p.caution ?? null, address: p.address ?? null,
    })),
    ...(d.placeReasons ? { placeReasons: d.placeReasons } : {}),
    ...(d.briefing ? { briefing: d.briefing } : {}),
  };
}
export function courseFromResults(results: TalkToolResult[]): { mode: string; route: TodayRoute; routes: TodayRoute[] } | null {
  const hit = results.findLast((r) => r.ok && r.tool.endsWith('_course'));
  const d = hit?.data as CourseToolData | undefined;
  if (!d) return null;
  const routes = (Array.isArray(d.routes) && d.routes.length > 0 ? d.routes : [d]).map(toRoute).filter((x): x is TodayRoute => x !== null);
  return routes.length > 0 ? { mode: d.mode, route: routes[0], routes } : null;
}

// 미션 도구 결과 → 시작한 미션 (start) 또는 힌트·과제 글
export function missionFromResults(results: TalkToolResult[]): { start?: MissionStart['mission'] & { placeId: string; placeName: string } } {
  const hit = results.findLast((r) => r.ok && r.tool === 'mission');
  const d = hit?.data as { action?: string; mission?: Mission; place?: { id: string; name: string } } | undefined;
  if (d?.action === 'start' && d.mission?.ticketId && d.place) return { start: { ...d.mission, placeId: d.place.id, placeName: d.place.name } };
  return {};
}

// 카드 도구 결과의 그림 (있으면)
export function cardImageFromResults(results: TalkToolResult[]): { base64: string; mime: string } | null {
  const hit = results.findLast((r) => r.ok && r.tool === 'make_card');
  const img = (hit?.data as { card?: { image?: { base64: string; mime: string } | null } } | undefined)?.card?.image;
  return img?.base64 ? img : null;
}

// ---- 미션 ----
// 2026-12-03: 영수증 미션을 없애고 게임 미션을 넣었다 (사용자 결정, 팀 확인 전). 게임은 서버가 고른 게임을 깨면 도장을 받는다.
export type MissionKind = 'quiz' | 'photo' | 'game';
export type MissionGame = { id: string; mode: string; name: string };
export type Mission = { ticketId: string; kind: MissionKind; game?: MissionGame | null; explanation: string; task: string; submitsLeft: number };
export type MissionStart = { status: 'waiting'; fallback: boolean; mission: Mission; place: { id: string; name: string } };
export type MissionSubmit = { status: 'stamped' | 'retry' | 'held'; code: string | null; stamp: { id: number } | null; submitsLeft: number | null };

export const startMission = (placeId: string, position: Position) => call<MissionStart>('/mission/start', { placeId, position }, 'POST', 45000);
export const submitQuizAnswer = (ticketId: string, answer: string, position?: Position) =>
  call<MissionSubmit>('/mission/submit', { ticketId, answer, ...(position ? { position } : {}) }, 'POST', 45000);
export const submitPhoto = (ticketId: string, imageBase64: string, position?: Position, sim?: boolean) =>
  call<MissionSubmit>('/mission/submit', { ticketId, imageBase64, ...(position ? { position } : {}), ...(sim ? { sim: true } : {}) }, 'POST', 60000);
// 게임 미션: 낼 것 없이 [미션 완료]만 보낸다. 서버는 순위표를 보지 않고 도착 위치만 확인한다 (2026-12-04 사용자 결정, 팀 확인 전).
export const submitGameDone = (ticketId: string, position?: Position) =>
  call<MissionSubmit>('/mission/submit', { ticketId, ...(position ? { position } : {}) }, 'POST', 45000);
export const askHint = (ticketId: string) => call<{ hint: string }>('/mission/hint', { ticketId });
export const replayTask = (ticketId: string) => call<{ task: string }>('/mission/replay', { ticketId });

// ---- 도장·일기·카드 ----
export const getStamps = () => call<{ stamps: { placeId: string; kind: MissionKind }[] }>('/stamps', undefined, 'GET');
export const makeDiary = (courseTitle: string, date: string, placeIds: string[]) => call<{ text: string; source: 'llm' | 'template' }>('/diary', { courseTitle, date, placeIds }, 'POST', 45000);
// 여행 카드 그림: 여행(tripRef) 하나에 한 장. 같은 tripRef면 서버가 저장된 카드를 돌려준다 (새로 그리지 않는다).
// 완주할 때 여행 지도가 한 번 부르고, 카드 화면이 같은 요청으로 결과를 받는다. 그리는 데 시간이 걸려 3분까지 기다린다.
export type TripCardResult = { card: { caption: string; source: 'generated' | 'fixed'; image: { base64: string; mime: string } | null } };
export const makeTripCard = (b: { tripRef: string; courseTitle: string; courseTheme: string; date: string; placeIds: string[] }) =>
  call<TripCardResult>('/card', b, 'POST', 180000);

// 서버 오류 코드를 이용자에게 보여 줄 문장으로 바꾼다 (원인은 밝히지 않는 것은 그대로 둔다).
export function missionErrorText(code: string): string {
  switch (code) {
    case 'GPS_OUT': return '아직 장소에 도착하지 않았어요. 장소 가까이에서 다시 눌러 주세요.';
    case 'NO_POSITION': return '내 위치를 읽지 못했어요. 위치 권한을 확인해 주세요.';
    case 'AGENT_OFF': return '지금은 미션을 준비하지 못했어요. 잠시 뒤에 다시 해 주세요.';
    case 'ALREADY_STAMPED': return '이미 도장을 받은 장소예요.';
    case 'IMAGE_FORMAT': return '사진 형식을 읽지 못했어요. JPEG나 PNG 사진으로 다시 해 주세요.';
    case 'DAILY_LIMIT': return '오늘 쓸 수 있는 횟수를 모두 썼어요.';
    case 'UNAUTHORIZED': return '로그인이 필요해요.';
    default: return '문제가 생겼어요. 잠시 뒤에 다시 해 주세요.';
  }
}
