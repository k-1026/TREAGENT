// 서버 호출 모음. 좌표는 요청 본문(body)으로만 보내고, 본문·좌표는 로그에 남기지 않는다.
// 실패하면 오류 종류·HTTP 상태·서버 오류 이름·메시지만 콘솔에 남긴다 (debug_log.ts).
import { logApiError } from './debug_log';
import { supabase } from './supabase';
import type { RoomItem } from '../room3d/protocol';

// EXPO_PUBLIC_ 값은 반드시 이렇게 점(.)으로 직접 읽어야 앱에 들어간다 (공식 문서).
const SERVER_URL = process.env.EXPO_PUBLIC_SERVER_URL;
const TIMEOUT_MS = 10000;

export type ApiError =
  | 'NO_SERVER_URL' | 'NETWORK' | 'TIMEOUT' | 'UNAVAILABLE' | 'NOT_FOUND' | 'INVALID' | 'RATE_LIMIT' | 'SERVER'
  | 'UNAUTHORIZED' | 'NICKNAME_TAKEN' | 'NICKNAME_LOCKED' | 'USERNAME_TAKEN' | 'USERNAME_LOCKED' | 'CAPTCHA_FAILED'
  | 'NOT_HOST' | 'PARTY_EXPIRED' | 'ALREADY_STARTED' | 'PARTY_FULL' | 'STALE_CANDIDATES' | 'STALE_ROUTE' | 'REFRESH_LIMIT' | 'NO_CANDIDATES';

// 서버가 409로 돌려주는 오류 이름 중 앱이 구분해서 안내하는 것들
const CONFLICT_ERRORS = [
  'NICKNAME_TAKEN', 'NICKNAME_LOCKED', 'USERNAME_TAKEN', 'USERNAME_LOCKED', 'ALREADY_STARTED', 'PARTY_FULL',
  'STALE_CANDIDATES', 'STALE_ROUTE', 'REFRESH_LIMIT', 'NO_CANDIDATES',
] as const;
  export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export type CourseCard = {
  id: string;
  title: string;
  theme: string | null;
  district: string | null;
  durationMin: number;
  types: string[];
};

export type Station = {
  order: number;
  id: string;
  name: string;
  district: string | null;
  type: string;
  open: boolean;
  hoursText: string | null;
  closedText: string | null;
  caution: string | null;
};

export type RouteResult = {
  courseId: string;
  title: string;
  durationMin: number;
  mode: string;
  routeType: string | null;
  available: boolean;
  reason: string;
  stations: Station[];
  closedPlaceIds: string[];
  modeReason: string;
  asOf: { hour: number; baseTime: string | null };
  weather:
    | { status: 'ok'; temperatureC: number; apparentTemperatureC: number | null }
    | { status: 'unavailable' };
};

// 서버는 /health 말고는 모두 로그인이 있어야 답한다. Authorization이 이미 있으면 그대로 두고,
// 없으면 지금 로그인 세션의 토큰을 붙인다. getSession()은 만료가 가까우면 토큰을 새로 받아 온다.
// 로그인하지 않았다면 헤더 없이 보내고, 서버가 401을 돌려주면 아래에서 UNAUTHORIZED로 바뀐다.
async function withLoginToken(init?: RequestInit): Promise<RequestInit> {
  const headers = new Headers(init?.headers);
  if (!headers.has('Authorization')) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) headers.set('Authorization', `Bearer ${data.session.access_token}`);
  }
  return { ...init, headers };
}

async function request<T>(path: string, init?: RequestInit, timeoutMs: number = TIMEOUT_MS): Promise<ApiResult<T>> {
  const method = init?.method ?? 'GET';
  // 실패를 돌려주기 전에 콘솔에 남긴다 (요청 본문·토큰·좌표는 남기지 않는다)
  const fail = (error: ApiError, status?: number, serverError?: string, detail?: string): ApiResult<T> => {
    logApiError({ method, path, error, status, serverError, detail });
    return { ok: false, error };
  };

  if (!SERVER_URL) return fail('NO_SERVER_URL');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${SERVER_URL}${path}`, { ...(await withLoginToken(init)), signal: controller.signal });
    if (res.ok) return { ok: true, data: (await res.json()) as T };
    // 서버가 보낸 { error: '...' } 이름만 읽는다
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    const se = typeof body?.error === 'string' ? body.error : undefined;
    if (res.status === 404) return fail('NOT_FOUND', 404, se);
    if (res.status === 400) return fail(se === 'CAPTCHA_FAILED' ? 'CAPTCHA_FAILED' : 'INVALID', 400, se);
    if (res.status === 401) return fail('UNAUTHORIZED', 401, se);
    if (res.status === 403) return fail('NOT_HOST', 403, se);
    if (res.status === 410) return fail('PARTY_EXPIRED', 410, se);
    if (res.status === 409) return fail(CONFLICT_ERRORS.find((c) => c === se) ?? 'SERVER', 409, se);
    if (res.status === 503) return fail('UNAVAILABLE', 503, se);
    if (res.status === 429) return fail('RATE_LIMIT', 429, se);
    return fail('SERVER', res.status, se);
  } catch (e) {
    // 입력값은 남기지 않고, 오류 이름과 메시지만 콘솔에 남긴다.
    // 예: TypeError: Failed to fetch → CORS나 서버 주소 문제일 때가 많다.
    const name = e instanceof Error ? e.name : 'unknown';
    const msg = e instanceof Error ? e.message : String(e);
    return fail(name === 'AbortError' ? 'TIMEOUT' : 'NETWORK', undefined, undefined, `${name}: ${msg}`);
  } finally {
    clearTimeout(timer);
  }
}

// 여행 중인 장소의 운영 상태 (GET /place-status?ids=…). 운영자가 관리자 화면에서 바꾼 값이다.
// open 운영 · paused 일시 중단 · unknown 미확인. 서버는 장소 목록을 잠깐(최대 5분) 기억하므로 바뀐 값은 다음 확인 때 반영된다.
export type PlaceStatus = 'open' | 'paused' | 'unknown';
export async function getPlaceStatus(ids: string[]): Promise<ApiResult<{ id: string; status: PlaceStatus }[]>> {
  const r = await request<{ places: { id: string; status: PlaceStatus }[] }>(`/place-status?ids=${ids.map(encodeURIComponent).join(',')}`);
  return r.ok ? { ok: true, data: r.data.places } : r;
}

export async function getCourses(): Promise<ApiResult<CourseCard[]>> {
  const r = await request<{ courses: CourseCard[] }>('/courses');
  return r.ok ? { ok: true, data: r.data.courses } : r;
}

// 지금 날씨 (홈 날씨 배지). 서버 POST /weather, 좌표는 본문으로만 보낸다.
// 서버가 기상청을 못 읽으면 status: 'unavailable'을 돌려준다 (이전 값을 쓰지 않음).
export type WeatherNow =
  | { status: 'ok'; temperatureC: number; apparentTemperatureC: number | null; hour: number; baseTime: string | null }
  | { status: 'unavailable' };

// 여행 중 날씨 재평가 (POST /weather/mode). 모드는 길 추천과 같은 규칙으로 서버가 정한다. 못 읽으면 UNKNOWN.
export type WeatherMode = { mode: string; reason: string; hour: number | null; baseTime: string | null };
export function getWeatherMode(latitude: number, longitude: number, previousMode?: string) {
  return request<WeatherMode>('/weather/mode', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ latitude, longitude, ...(previousMode ? { previousMode } : {}) }),
  });
}

export function getWeatherNow(latitude: number, longitude: number) {
  return request<WeatherNow>('/weather', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ latitude, longitude }),
  });
}

export function getRoute(courseId: string, latitude: number, longitude: number) {
  return request<RouteResult>(`/courses/${encodeURIComponent(courseId)}/route`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ latitude, longitude }),
  });
}
// ---- 오늘의 길 (AI 길 구성) ----
export type AgeGroup = '10s' | '20s' | '30s' | '40s' | '50s' | '60s';
export type Theme = 'history' | 'culture' | 'nature';
export type Companion = 'solo' | 'friends' | 'kids' | 'couple';
export type TodayPrefs = { ageGroup: AgeGroup; theme: Theme; companion: Companion };

export type TodayPlace = {
  id: string;
  name: string;
  district: string | null;
  type: string;
  zone: string | null;
  hoursText: string | null;
  caution: string | null;
  address?: string | null; // 장소 주소. 지도가 안 될 때 안내용 (서버가 아직 안 보내면 없음)
};

export type TodayRoute = {
  picker: 'ai' | 'rules';
  title: string;
  reason: string;
  places: TodayPlace[];
  durationMin: number | null;
  isNew: boolean;
  briefing?: { text: string; picker: 'ai' | 'rules' } | null;
  placeReasons?: { placeId: string; reason: string | null; sources: string[] }[]; // 장소별 이유·출처 (코스 설계 에이전트가 만든 길만)
};

export type TodayResult = {
  mode: string;
  reason: string;
  route: TodayRoute | null; // routes[0]과 같다 (예전 응답 호환)
  routes?: TodayRoute[]; // 후보 길들 (count를 보냈을 때)
  routeReason?: string;
  weather?: { status: 'ok'; temperatureC: number; apparentTemperatureC: number | null } | { status: 'unavailable' };
};

// 후보 길 3개를 한 번에 받는다. AI를 여러 번 부르므로 시간 제한을 길게 둔다.
// refreshFrom을 주면 "다른 길 새로 불러오기": 지금 보여 준 장소 id들을 빼고 새 조합을 받는다.
export function getTodayRoutes(latitude: number, longitude: number, prefs: TodayPrefs, refreshFrom?: string[]) {
  return request<TodayResult>(
    '/recommend',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        latitude,
        longitude,
        ...prefs,
        count: 3,
        briefing: true,
        ...(refreshFrom ? { refresh: true, excludePlaceIds: refreshFrom.slice(0, 12) } : {}),
      }),
    },
    45000,
  );
}
// refreshFrom을 주면 "새로고침". 지금 보고 있는 장소 id를 excludePlaceIds로 보내 다른 조합을 받는다.
export function getTodayRoute(latitude: number, longitude: number, prefs: TodayPrefs, refreshFrom?: string[]) {
  return request<TodayResult>('/recommend', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      latitude,
      longitude,
      ...prefs,
      briefing: true,
      ...(refreshFrom ? { refresh: true, excludePlaceIds: refreshFrom } : {}),
    }),
  });
}

// ---- 프로필 ----
export type ProfileData = { nickname: string | null; ageGroup: AgeGroup };

const authHeaders = (accessToken: string) => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${accessToken}`,
});

// 내 프로필. 아직 없으면 NOT_FOUND
export function getProfile(accessToken: string) {
  return request<ProfileData>('/profile', { headers: authHeaders(accessToken) });
}

// 프로필 저장. 닉네임이 겹치면 NICKNAME_TAKEN, 이미 정한 닉네임을 바꾸려 하면 NICKNAME_LOCKED
export function saveProfile(accessToken: string, p: { nickname: string | null; ageGroup: AgeGroup }) {
  return request<ProfileData>('/profile', { method: 'PUT', headers: authHeaders(accessToken), body: JSON.stringify(p) });
}

// ---- 집 3D 방 꾸미기 배치 ----
// 좌표 x, z는 방 안 좌표(-3~3)이고 사용자의 지리 좌표와 관련 없다. 로그인 세션의 토큰을 자동으로 붙인다.
// 내 방 배치. 저장한 적 없으면 items가 null (앱은 기본 배치를 쓴다)
export function getRoom() {
  return request<{ items: RoomItem[] | null }>('/room');
}

// 방 배치 저장 (통째로 바꾼다). 규칙에 맞지 않으면 INVALID
export function saveRoom(items: RoomItem[]) {
  return request<{ items: RoomItem[] }>('/room', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) });
}

// 회원 탈퇴 (POST /account/delete). 지울 계정은 서버가 로그인 토큰에서 정한다.
export function deleteAccount() {
  return request<{ deleted: boolean }>('/account/delete', { method: 'POST' });
}

// 로그인 아이디 (dev/account_recovery_design_v3.md). 비밀번호와 아이디는 본문으로만 보낸다.
const jsonPost = (body: unknown, headers: Record<string, string> = {}): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

// 로그인 전에도 쓴다.
export function checkUsernameAvailable(username: string) {
  return request<{ available: boolean }>('/account/username/check', jsonPost({ username }));
}

// 아이디 로그인. 서버가 이메일을 찾아 로그인하고 토큰만 돌려준다. 틀리면 UNAUTHORIZED.
export function loginWithUsername(username: string, password: string, captchaToken?: string) {
  return request<{ accessToken: string; refreshToken: string }>('/account/login', jsonPost({ username, password, captchaToken }));
}

// 내 아이디(아직 없으면 null)와 가입 마무리 상태. accessToken이 없으면 지금 세션의 토큰을 쓴다.
// hasPassword·emailVerified는 서버가 새 버전일 때만 온다 (옛 서버면 undefined).
export function getMyUsername(accessToken?: string) {
  return request<{ username: string | null; hasPassword?: boolean; emailVerified?: boolean }>(
    '/account/username',
    accessToken ? { headers: authHeaders(accessToken) } : undefined,
  );
}

export function saveMyUsername(accessToken: string, username: string) {
  return request<{ username: string }>('/account/username', { method: 'POST', headers: authHeaders(accessToken), body: JSON.stringify({ username }) });
}

// 닉네임이 비어 있는지 미리 확인한다. 저장할 때 서버가 한 번 더 막으므로 참고용이다.
export function checkNicknameAvailable(accessToken: string, nickname: string) {
  return request<{ available: boolean }>('/profile/check', {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify({ nickname }),
  });
}


// ---- 팀 (일행) ----
export type PartyMember = { nickname: string | null; role: 'host' | 'member'; isMe: boolean };

export type PartyInfo = {
  partyId: string;
  companion: string | null;
  theme: string | null;
  zone: string | null;
  variant: string;
  startedAt: string | null;
  expiresAt: string;
  memberCount: number;
  ageGroups: AgeGroup[];
  members: PartyMember[];
  routeChosen: boolean; // 방장이 길을 하나라도 골랐는가
  myRole: 'host' | 'member';
  inviteCode?: string; // 방장에게만 보인다
};

// 방장이 받는 후보 길 묶음. refreshed가 false면 새 묶음이 아니라 지금 묶음 그대로다.
export type PartyCandidates = {
  mode: string;
  setNo: number;
  refreshed: boolean;
  routes: TodayRoute[];
  routeReason?: string;
};

// 팀이 정한 길. 방장이 고르기 전이면 route가 null이고 routeReason이 NOT_CHOSEN이다.
export type PartyRoute = {
  mode: string;
  routeVersion?: number;
  route: TodayRoute | null;
  routeReason?: string;
};

export function createParty(accessToken: string, p: { ageGroup: AgeGroup; theme: Theme; companion: Companion }) {
  return request<{ partyId: string; inviteCode: string; expiresAt: string }>('/parties', {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify(p),
  });
}

export function joinParty(accessToken: string, inviteCode: string, ageGroup: AgeGroup) {
  return request<{ partyId: string; joined: boolean }>('/parties/join', {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify({ inviteCode, ageGroup }),
  });
}

export function getParty(accessToken: string, partyId: string) {
  return request<PartyInfo>(`/parties/${encodeURIComponent(partyId)}`, { headers: authHeaders(accessToken) });
}

// 방장만. more가 true면 "다른 길 새로 받기"(직전 묶음의 장소를 뺀 새 묶음). AI를 여러 번 부르므로 시간 제한을 길게 둔다.
export function getPartyCandidates(accessToken: string, partyId: string, latitude: number, longitude: number, more: boolean) {
  return request<PartyCandidates>(
    `/parties/${encodeURIComponent(partyId)}/candidates`,
    {
      method: 'POST',
      headers: authHeaders(accessToken),
      body: JSON.stringify({ latitude, longitude, briefing: true, ...(more ? { more: true } : {}) }),
    },
    45000,
  );
}

// 방장만. 가장 최신 후보 묶음에서 하나를 고른다. 장소 목록은 보내지 않고 번호만 보낸다.
export function choosePartyRoute(accessToken: string, partyId: string, pick: { mode: string; setNo: number; index: number }) {
  return request<{ mode: string; routeVersion: number }>(`/parties/${encodeURIComponent(partyId)}/route`, {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify(pick),
  });
}

// 팀이 정한 길을 읽는다. 좌표는 날씨와 방문 순서 계산에만 쓰이고 저장되지 않는다.
// briefing을 false로 주면 하랑이 브리핑(AI)을 부르지 않는다. 대화 화면에서 몇 초마다 다시 읽을 때 쓴다.
export function getPartyRoute(accessToken: string, partyId: string, latitude: number, longitude: number, briefing = true) {
  return request<PartyRoute>(`/parties/${encodeURIComponent(partyId)}/recommend`, {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify({ latitude, longitude, briefing }),
  });
}

// 방장만. 시작하면 새로 참여하거나 길을 바꿀 수 없다.
export function startParty(accessToken: string, partyId: string) {
  return request<{ partyId: string; startedAt: string }>(`/parties/${encodeURIComponent(partyId)}/start`, {
    method: 'POST',
    headers: authHeaders(accessToken),
  });
}

// ---- 도보 경로 (TMAP, 서버 경유) ----
export type WalkPlace = { id: string; name: string; lat: number; lng: number; coordSource: 'db' | 'tmap_poi' };
export type WalkStep = { lat: number; lng: number; pathIndex: number; text: string; turn: number | null; type: string };
export type WalkResult = {
  places: WalkPlace[];
  path: { lat: number; lng: number }[];
  distance: number; // 총 거리 (m)
  time: number; // 총 시간 (초)
  legs: { distance: number; time: number }[]; // 구간별. startIncluded면 legs[0]이 "내 위치 → 첫 장소"
  legEnds: number[]; // 각 구간이 끝나는 path 위치
  steps: WalkStep[]; // 길 안내 지점
  startIncluded: boolean;
  mode?: 'walk' | 'transit';
  fare?: number; // 대중교통 요금 합계(원). 대중교통 모드에서만 온다
  // 대중교통 모드: 구간마다 걸었는지(walk) 탔는지(transit)와 탄 노선 정보
  segments?: { type: 'walk' | 'transit'; time: number; distance: number; fare: number | null; transfers: number; legs: { mode: string; route: string | null; time: number; distance: number; from: string | null; to: string | null; stops: number | null }[] }[];
};

// 장소 순서대로 도보 경로를 받는다. start(내 위치)를 주면 내 위치부터 잡는다. 좌표는 본문으로만 보낸다.
export function getWalk(placeIds: string[], start?: { latitude: number; longitude: number }, mode: 'walk' | 'transit' = 'walk') {
  return request<WalkResult>(
    '/walk',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ placeIds, ...(start ?? {}), ...(mode === 'transit' ? { mode } : {}) }),
    },
    mode === 'transit' ? 30000 : 20000, // 좌표가 없는 장소는 TMAP 검색이 먼저 일어나고, 대중교통은 구간마다 부른다
  );
}