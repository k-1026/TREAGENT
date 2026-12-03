// 전체 흐름 점검(E2E) 실행기: 회원가입부터 탈퇴까지 앱이 부르는 순서대로 서버와 Supabase를 불러 보고,
// 단계마다 통과/막힘/건너뜀, 오류 코드, 시간, 키 전환을 jsonl로 남긴다. 관리자 화면 "E2E 점검"이 이 파일을 읽는다.
//
// 사용 (dev/server에서):
//   node --env-file=.env scripts/e2e_full_flow.mjs --base http://localhost:3000 --sets 10
//   선택: --label lite  --out e2e_results  --photo 사진.jpg  --timeout 90000
//   --upload: 끝난 뒤 세트 결과를 공유 DB(check_results)에 올린다. 배포된 관리자 화면에서 보인다. CHECK_RESULTS_DATABASE_URL이 필요하다.
//   사진이 없으면 포즈 촬영 미션은 시뮬레이션 사진(sim)으로 낸다. 서버를 MISSION_SIM_ALLOWED=1로 켜야 AI 판정 없이 통과한다.
//
// 지키는 것
//   - 로컬 Supabase(localhost·127.0.0.1)에서만 돈다. 배포된 DB에 테스트 계정을 만들지 않는다.
//   - 이메일 인증 코드는 Supabase 관리자 API(generate_link)로 받는다 (메일함·캡차가 필요 없다. 로컬 설정은 캡차가 꺼져 있다).
//   - 기록에 키 값, 이메일, 비밀번호, 토큰, 좌표를 남기지 않는다. 키는 관리자 화면처럼 "키 #번호"로만 남긴다.
//   - 진짜 Gemini를 부르므로 호출 비용이 들 수 있다 [확인 필요: 무료 한도].
import { mkdir, appendFile, readFile, writeFile, rename } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { E2E_STEPS } from '../src/admin/e2e_stats.js';
import { e2eRow, uploadCheckResults } from '../src/admin/check_results.js';

const { values: args } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://localhost:3000' },
    sets: { type: 'string', default: '10' },
    label: { type: 'string', default: '' },
    upload: { type: 'boolean', default: false },
    out: { type: 'string', default: process.env.E2E_RESULTS_DIR || 'e2e_results' },
    photo: { type: 'string', default: process.env.E2E_PHOTO_PATH || '' },
    timeout: { type: 'string', default: '90000' },
  },
});

const SB = String(process.env.SUPABASE_URL ?? '').replace(/\/$/, '');
const ANON = process.env.SUPABASE_ANON_KEY ?? '';
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
if (!LOCAL.test(SB)) {
  console.error('SUPABASE_URL이 로컬 주소가 아닙니다. 이 점검은 로컬 Supabase(supabase start)에서만 돕니다.');
  process.exit(2);
}
if (!ANON || !SERVICE) {
  console.error('SUPABASE_ANON_KEY와 SUPABASE_SERVICE_ROLE_KEY가 필요합니다 (supabase status로 확인).');
  process.exit(2);
}
if (!LOCAL.test(new URL(args.base).origin)) {
  console.error('--base는 이 컴퓨터의 서버 주소여야 합니다 (관리자 상태를 ADMIN_DEV_OPEN으로 읽기 때문).');
  process.exit(2);
}

const TIMEOUT_MS = Number(args.timeout);
const SETS = Math.max(1, Math.min(50, Number(args.sets) || 10));
const START = { latitude: 35.8694, longitude: 128.5939 }; // 대구 중구 공공 기준점 (테스트용 출발점, 기록하지 않는다)
const THEMES = ['history', 'culture', 'nature'];
const COMPANIONS = ['solo', 'friends', 'kids'];
const AGES = ['20s', '30s', '40s'];
const kstDate = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

// ---------- HTTP 도우미 (응답 원문과 요청 본문은 기록하지 않는다) ----------
async function http(url, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}
const errOf = (r) => (r.json && typeof r.json === 'object' ? (r.json.error ?? r.json.error_code ?? r.json.code ?? r.json.msg ?? null) : null);
const errName = (e) => (e?.name === 'TimeoutError' ? 'TIMEOUT' : e?.code ?? e?.cause?.code ?? e?.name ?? 'ERROR');

const gotrue = (path, opts = {}, token = SERVICE) =>
  http(`${SB}/auth/v1/${path}`, { ...opts, headers: { apikey: token === SERVICE ? SERVICE : ANON, Authorization: `Bearer ${token}` } });
// 관리자 API로 이메일 인증 코드를 받는다. GoTrue 응답은 email_otp를 맨 위나 properties 안에 둔다 [확인 필요: 로컬 버전]
const otpOf = (r) => r.json?.email_otp ?? r.json?.properties?.email_otp ?? null;

// ---------- 키 상태 (관리자 API, ADMIN_DEV_OPEN=true일 때만 읽힌다) ----------
let keyStatusNote = null;
async function keySnapshot() {
  try {
    const r = await http(`${args.base}/admin/api/ai/status`);
    if (r.status !== 200) {
      keyStatusNote ??= `키 상태를 읽지 못했습니다 (HTTP ${r.status}). 서버 .env에 ADMIN_DEV_OPEN=true가 필요합니다.`;
      return null;
    }
    return (r.json?.entries ?? []).map((e) => ({ label: e.label, keyNo: e.keyNo, model: e.model, state: e.state, failures: e.failures, successes: e.successes, lastCode: e.lastCode, inUse: e.inUse }));
  } catch {
    return null;
  }
}

// ---------- 진행 상황 (관리자 화면 실시간 표시용) ----------
// 단계가 시작·끝날 때마다 <out>/_live.json을 새로 쓴다. 다 쓴 뒤 이름을 바꿔서 화면이 반쯤 쓴 파일을 읽지 않게 한다.
const live = { file: null, info: null, steps: [], current: null, done: false };
async function writeLive() {
  if (!live.file) return;
  const body = JSON.stringify({ ...live.info, steps: live.steps.map(({ keys, ...s }) => s), current: live.current, done: live.done, updatedAt: new Date().toISOString() });
  try {
    await writeFile(`${live.file}.tmp`, body);
    await rename(`${live.file}.tmp`, live.file);
  } catch { /* 진행 표시는 실패해도 점검은 계속한다 */ }
}

// ---------- 단계 하나 기록 ----------
// fn({ timed })는 { ok, reason?, detail? }를 돌려준다. timed(label, promise)는 요청 하나의 시간·상태·오류 코드를 남긴다.
async function step(rec, id, fn) {
  const startedAt = new Date().toISOString();
  const t0 = performance.now();
  const calls = [];
  live.steps = rec;
  live.current = { step: id, startedAt };
  await writeLive();
  const before = await keySnapshot();
  const timed = async (label, p) => {
    const t = performance.now();
    try {
      const r = await p;
      calls.push({ label, ms: Math.round(performance.now() - t), status: r.status, error: r.status >= 400 ? errOf(r) : null });
      return r;
    } catch (e) {
      calls.push({ label, ms: Math.round(performance.now() - t), status: null, error: errName(e) });
      throw e;
    }
  };
  let out;
  try {
    out = await fn({ timed });
  } catch (e) {
    out = { ok: false, reason: errName(e) };
  }
  const ms = Math.round(performance.now() - t0);
  const endedAt = new Date().toISOString();
  const after = await keySnapshot();
  const row = { step: id, result: out.ok ? 'pass' : 'blocked', reason: out.ok ? null : (out.reason ?? 'UNKNOWN'), detail: out.detail ?? null, startedAt, endedAt, ms, calls, keys: { before, after } };
  rec.push(row);
  live.current = null;
  await writeLive();
  const mark = out.ok ? '통과' : `막힘 ${row.reason}`;
  console.log(`  ${id.padEnd(16)} ${String(ms).padStart(6)}ms  ${mark}`);
  return out;
}
const skip = (rec, id, because) => {
  rec.push({ step: id, result: 'skipped', reason: `NEEDS_${because}`, detail: null, startedAt: null, endedAt: null, ms: null, calls: [], keys: null });
  writeLive();
  console.log(`  ${id.padEnd(16)}      -   건너뜀 (${because} 실패)`);
};
// 응답 상태가 200인지 보고, 아니면 그 오류 코드를 막힌 이유로 쓴다
// 퀴즈를 낼 수 있는 장소 (운영 중이고 좌표와 여는·닫는 시각이 있는 곳). 로컬 Supabase에서 한 번만 읽어 둔다.
//   퀴즈 후보는 mission/rules.js quizCandidates가 정한다: 여는·닫는 시각(1~23시) 또는 휴무 요일 하나.
//   여기서는 좌표가 있고 여는·닫는 시각 중 하나라도 있는 곳을 최대 5곳 시도한다. 좌표는 미션 시작 요청에만 쓰고 기록하지 않는다.
let quizPlaceCache = null;
async function quizPlaces() {
  if (quizPlaceCache) return quizPlaceCache;
  const r = await http(`${SB}/rest/v1/places?select=id,lat,lng&status=eq.open&lat=not.is.null&lng=not.is.null&or=(open_hour.not.is.null,close_hour.not.is.null)&order=id&limit=5`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } });
  quizPlaceCache = r.status === 200 && Array.isArray(r.json)
    ? r.json.map((p) => ({ id: p.id, position: { latitude: Number(p.lat), longitude: Number(p.lng) } })).filter((p) => Number.isFinite(p.position.latitude) && Number.isFinite(p.position.longitude))
    : [];
  return quizPlaceCache;
}

// 1×1 회색 JPEG (위치 정보 없음). 사진 파일이 없을 때 시뮬레이션 제출에만 쓴다.
const SIM_JPEG = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
const need200 = (r, extra = {}) => (r.status === 200 ? { ok: true, ...extra } : { ok: false, reason: errOf(r) ? `${errOf(r)}` : `HTTP_${r.status}`, detail: { status: r.status } });

async function readFixture(path) {
  if (!path) return null;
  try {
    return (await readFile(path)).toString('base64');
  } catch {
    return null;
  }
}

// ---------- 세트 하나: 회원가입 → … → 탈퇴 ----------
async function runSet(setNo, fixtures) {
  const rec = [];
  const tag = randomUUID().replace(/-/g, '').slice(0, 10);
  const email = `e2e${tag}@example.test`; // 기록에는 남기지 않는다
  const username = `e2e${tag}`;
  let password = `E2e-pw-${tag}!`;
  const theme = THEMES[(setNo - 1) % THEMES.length];
  const companion = COMPANIONS[(setNo - 1) % COMPANIONS.length];
  const ageGroup = AGES[(setNo - 1) % AGES.length];
  let token = null;
  const api = (path, body, method = 'POST') => http(`${args.base}${path}`, { method, body, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const login = (pw) => gotrue('token?grant_type=password', { method: 'POST', body: { email, password: pw } }, ANON);

  // 1 회원가입: 인증 코드 받기 → 코드 확인 → 아이디 저장
  const signup = await step(rec, 'signup', async ({ timed }) => {
    const link = await timed('generate_link(signup)', gotrue('admin/generate_link', { method: 'POST', body: { type: 'signup', email, password } }));
    if (link.status !== 200 || !otpOf(link)) return { ok: false, reason: errOf(link) ?? `OTP_NOT_ISSUED_${link.status}` };
    const v = await timed('verify(signup)', gotrue('verify', { method: 'POST', body: { type: 'signup', email, token: otpOf(link) } }, ANON));
    if (v.status !== 200 || !v.json?.access_token) return { ok: false, reason: errOf(v) ?? `VERIFY_${v.status}` };
    token = v.json.access_token;
    const u = await timed('POST /account/username', api('/account/username', { username }));
    return need200(u);
  });
  if (!signup.ok) {
    for (const s of E2E_STEPS.slice(1)) skip(rec, s.id, 'signup');
    return rec;
  }

  // 2 첫만남: 닉네임 확인 / 3 첫설정: 프로필 저장
  const nickname = `하랑${tag.slice(0, 4)}`;
  await step(rec, 'first_meet', async ({ timed }) => {
    const r = await timed('POST /profile/check', api('/profile/check', { nickname }));
    return need200(r, { detail: { available: r.json?.available ?? null } });
  });
  await step(rec, 'first_setup', async ({ timed }) => need200(await timed('PUT /profile', api('/profile', { nickname, ageGroup }, 'PUT'))));

  // 4 길찾기: 게시된 코스의 오늘 길 확인
  await step(rec, 'walk_course', async ({ timed }) => {
    const list = await timed('GET /courses', api('/courses', undefined, 'GET'));
    if (list.status !== 200) return need200(list);
    const course = list.json?.courses?.[(setNo - 1) % Math.max(1, list.json.courses.length)];
    if (!course) return { ok: false, reason: 'NO_COURSE' };
    const r = await timed('POST /courses/:id/route', api(`/courses/${course.id}/route`, { ...START }));
    return need200(r, { detail: { courseId: course.id, mode: r.json?.mode ?? null } });
  });

  // 5 어떤 말이든 하기
  await step(rec, 'chat', async ({ timed }) => {
    const r = await timed('POST /agents/chat', api('/agents/chat', { question: '오늘 날씨에 걷기 좋은 곳 있을까?' }));
    if (r.status !== 200) return need200(r);
    return r.json?.reply ? { ok: true, detail: { kind: r.json.kind ?? null, replyChars: r.json.reply.length } } : { ok: false, reason: 'EMPTY_REPLY' };
  });

  // 6 테마·동행자 코스 설정 (AI 길 구성)
  let placeIds = [];
  const course = await step(rec, 'course_ai', async ({ timed }) => {
    const r = await timed('POST /recommend', api('/recommend', { ...START, theme, companion, ageGroup }));
    if (r.status !== 200) return need200(r);
    const route = r.json?.route ?? r.json?.routes?.[0] ?? null;
    placeIds = (route?.places ?? []).map((p) => p.id ?? p).filter((x) => typeof x === 'string');
    if (placeIds.length === 0) return { ok: false, reason: r.json?.routeReason ?? 'NO_ROUTE', detail: { theme, companion, mode: r.json?.mode ?? null } };
    return { ok: true, detail: { theme, companion, mode: r.json?.mode ?? null, places: placeIds.length, picker: route?.picker ?? null } };
  });

  // 7 길찾기: 코스 경로 (장소 좌표도 여기서 받아 미션 위치로 쓴다. 좌표는 기록하지 않는다)
  let coords = new Map();
  const walk = course.ok
    ? await step(rec, 'walk_route', async ({ timed }) => {
        const r = await timed('POST /walk', api('/walk', { placeIds: placeIds.slice(0, 5), ...START }));
        if (r.status !== 200) return need200(r);
        coords = new Map((r.json?.places ?? []).map((p) => [p.id, { latitude: p.lat, longitude: p.lng }]));
        return { ok: true, detail: { places: coords.size, distanceM: r.json?.distance ?? null, timeSec: r.json?.time ?? null } };
      })
    : (skip(rec, 'walk_route', 'course_ai'), { ok: false });

  // 8 미션 3종 (퀴즈·포즈 촬영·게임): 장소에 도착했다고 보고 시작 → 제출
  //   퀴즈는 운영 시간·휴무일 값이 있는 장소에서만 나온다 (mission/rules.js kindsFor). 그래서 코스 장소를 차례로 시도해
  //   그 종류를 받을 수 있는 곳을 고른다. 코스 장소가 모두 NO_KIND면 퀴즈만 코스 밖의 운영 시각이 있는 장소(quizPlaces)로
  //   한 번 더 시도한다 (detail.outsideCourse=true). 그래도 없으면 막힘으로 남긴다.
  //   포즈 촬영: --photo 사진이 있으면 그 사진을 내고, 없으면 시뮬레이션 사진(sim)으로 낸다.
  //     sim은 서버가 MISSION_SIM_ALLOWED=1일 때만 AI 판정 없이 통과된다 (로컬 점검용. 배포 서버에는 넣지 않는다).
  //   게임: 실제로 게임을 깨지는 않으므로 판정은 "아직 안 깸"이 정상이다. 시작 → 제출 흐름이 끝까지 도는지만 본다.
  const stamped = [];
  const visitOrder = (i) => placeIds.map((_, k) => placeIds[(i + k) % placeIds.length]);
  for (const [i, kind] of ['quiz', 'photo', 'game'].entries()) {
    const id = `mission_${kind}`;
    if (!walk.ok) { skip(rec, id, course.ok ? 'walk_route' : 'course_ai'); continue; }
    await step(rec, id, async ({ timed }) => {
      let st = null;
      let placeId = null;
      const noKind = [];
      // 코스 장소 먼저, 퀴즈는 코스 밖 퀴즈 가능 장소를 뒤에 붙인다
      const extra = kind === 'quiz' ? (await quizPlaces()).filter((p) => !placeIds.includes(p.id)) : [];
      for (const p of extra) coords.set(p.id, p.position);
      const outside = new Set(extra.map((p) => p.id));
      for (const candidate of [...visitOrder(i), ...outside]) {
        const position = coords.get(candidate);
        if (!position) continue;
        st = await timed('POST /agents/mission/start', api('/agents/mission/start', { placeId: candidate, position, allowedKinds: [kind] }));
        if (st.status === 503 && st.json?.error === 'NO_KIND') { noKind.push(candidate); continue; }
        placeId = candidate;
        break;
      }
      if (!st) return { ok: false, reason: 'NO_COORD' };
      if (!placeId) return { ok: false, reason: 'NO_KIND', detail: { tried: noKind.length, outsideTried: extra.length } };
      if (st.status !== 200) return need200(st, { detail: { placeId, outsideCourse: outside.has(placeId) } });
      const position = coords.get(placeId);
      const outsideCourse = outside.has(placeId);
      const ticketId = st.json?.mission?.ticketId ?? st.json?.mission?.id;
      const gotKind = st.json?.mission?.kind ?? null;
      if (!ticketId) return { ok: false, reason: 'NO_TICKET_ID', detail: { status: st.json?.status ?? null } };
      const sim = kind === 'photo' && !fixtures.photo;
      const submission = kind === 'quiz' ? { answer: '잘 모르겠어요' }
        : kind === 'photo' ? { imageBase64: fixtures.photo ?? SIM_JPEG, ...(sim ? { sim: true } : {}) }
        : {};
      const sb = await timed('POST /agents/mission/submit', api('/agents/mission/submit', { ticketId, position, ...submission }));
      if (sb.status !== 200) return need200(sb, { detail: { gotKind, fallback: st.json?.fallback === true, sim } });
      if (sb.json?.stamp) stamped.push(placeId);
      // 흐름이 끝까지 돌았으면 통과. 판정 결과(도장 여부)는 detail로 따로 남긴다 (퀴즈는 정답을 모르는 상태로 낸다)
      return { ok: true, detail: { gotKind, game: st.json?.mission?.game?.id ?? null, skippedNoKind: noKind.length, outsideCourse, sim, fallback: st.json?.fallback === true, judge: sb.json?.status ?? null, code: sb.json?.code ?? null, stamp: Boolean(sb.json?.stamp) } };
    });
  }

  // 9 완주 카드 생성: 여행 하나(tripRef)에 코스 장소 목록(최대 7곳)을 보낸다
  if (!course.ok) skip(rec, 'card', 'course_ai');
  else {
    await step(rec, 'card', async ({ timed }) => {
      const tripRef = `e2e-${setNo}-${Date.now()}`;
      const body = { tripRef, courseTitle: `점검 코스 ${setNo}`, courseTheme: String(theme ?? '').slice(0, 20), date: kstDate(), placeIds: placeIds.slice(0, 7) };
      const r = await timed('POST /agents/card', api('/agents/card', body));
      if (r.status !== 200) return need200(r);
      return { ok: true, detail: { source: r.json?.card?.source ?? null, hasImage: Boolean(r.json?.card?.image), places: body.placeIds.length, stamped: stamped.length } };
    });
  }

  // 10 비밀번호 변경 → 새 비밀번호로 로그인되는지 확인
  await step(rec, 'password_change', async ({ timed }) => {
    const next = `${password}x`;
    const r = await timed('PUT auth/user', gotrue('user', { method: 'PUT', body: { password: next } }, token));
    if (r.status !== 200) return { ok: false, reason: errOf(r) ?? `HTTP_${r.status}` };
    password = next;
    const l = await timed('login(new password)', login(password));
    if (l.status !== 200) return { ok: false, reason: `RELOGIN_${errOf(l) ?? l.status}` };
    token = l.json.access_token;
    return { ok: true };
  });

  // 11 아이디 찾기: 이메일 코드 → 로그인 → 내 아이디 읽기
  await step(rec, 'find_id', async ({ timed }) => {
    const link = await timed('generate_link(magiclink)', gotrue('admin/generate_link', { method: 'POST', body: { type: 'magiclink', email } }));
    if (link.status !== 200 || !otpOf(link)) return { ok: false, reason: errOf(link) ?? `OTP_NOT_ISSUED_${link.status}` };
    const v = await timed('verify(email)', gotrue('verify', { method: 'POST', body: { type: 'email', email, token: otpOf(link) } }, ANON));
    if (v.status !== 200 || !v.json?.access_token) return { ok: false, reason: errOf(v) ?? `VERIFY_${v.status}` };
    token = v.json.access_token;
    const u = await timed('GET /account/username', api('/account/username', undefined, 'GET'));
    if (u.status !== 200) return need200(u);
    return u.json?.username === username ? { ok: true } : { ok: false, reason: 'USERNAME_MISMATCH' };
  });

  // 12 비밀번호 찾기: 복구 코드 → 확인 → 새 비밀번호 저장 → 로그인
  await step(rec, 'find_password', async ({ timed }) => {
    const link = await timed('generate_link(recovery)', gotrue('admin/generate_link', { method: 'POST', body: { type: 'recovery', email } }));
    if (link.status !== 200 || !otpOf(link)) return { ok: false, reason: errOf(link) ?? `OTP_NOT_ISSUED_${link.status}` };
    const v = await timed('verify(recovery)', gotrue('verify', { method: 'POST', body: { type: 'recovery', email, token: otpOf(link) } }, ANON));
    if (v.status !== 200 || !v.json?.access_token) return { ok: false, reason: errOf(v) ?? `VERIFY_${v.status}` };
    const next = `${password}r`;
    const r = await timed('PUT auth/user', gotrue('user', { method: 'PUT', body: { password: next } }, v.json.access_token));
    if (r.status !== 200) return { ok: false, reason: errOf(r) ?? `HTTP_${r.status}` };
    password = next;
    const l = await timed('login(recovered)', login(password));
    if (l.status !== 200) return { ok: false, reason: `RELOGIN_${errOf(l) ?? l.status}` };
    token = l.json.access_token;
    return { ok: true };
  });

  // 13 탈퇴 → 다시 로그인이 안 되는지 확인
  await step(rec, 'delete', async ({ timed }) => {
    const r = await timed('POST /account/delete', api('/account/delete', {}));
    if (r.status !== 200) return need200(r);
    const l = await timed('login(after delete)', login(password));
    return l.status === 200 ? { ok: false, reason: 'STILL_CAN_LOGIN' } : { ok: true };
  });

  // 탈퇴가 막혔으면 테스트 계정이 남는다. 로컬 DB에서 관리자 API로 지운다 (단계 기록에는 넣지 않는다)
  if (rec.at(-1).result !== 'pass') {
    const list = await gotrue('admin/users?per_page=1000').catch(() => null);
    const u = list?.json?.users?.find((x) => x.email === email);
    if (u) await gotrue(`admin/users/${u.id}`, { method: 'DELETE' }).catch(() => null);
  }
  return rec;
}

// ---------- 실행 ----------
async function main() {
  const fixtures = { photo: await readFixture(args.photo) };
  const health = await http(`${args.base}/health`).catch(() => null);
  if (!health || health.status !== 200) {
    console.error(`서버(${args.base})가 응답하지 않습니다. npm start로 먼저 켜 주세요.`);
    process.exit(2);
  }
  const keys = await keySnapshot();
  const model = keys?.[0]?.model ?? process.env.GEMINI_MODELS?.split(',')[0]?.trim() ?? process.env.GEMINI_MODEL ?? '(모름)';
  const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}_${(args.label || model).replace(/[^\w.-]/g, '_')}`;
  await mkdir(args.out, { recursive: true });
  const file = join(args.out, `${runId}.jsonl`);
  live.file = join(args.out, '_live.json');
  console.log(`모델 ${model} · ${SETS}세트 · 키 ${keys?.length ?? '?'}짝 → ${file}`);
  if (!fixtures.photo) console.log('사진 파일이 없어서 포즈 촬영 미션은 시뮬레이션 사진(sim)으로 냅니다 (서버 MISSION_SIM_ALLOWED=1 필요).');

  const done = []; // --upload 때 공유 DB에 올릴 세트들
  for (let setNo = 1; setNo <= SETS; setNo += 1) {
    console.log(`세트 ${setNo}/${SETS}`);
    const startedAt = new Date().toISOString();
    const t0 = performance.now();
    live.info = { runId, label: args.label || null, model, setNo, totalSets: SETS, setStartedAt: startedAt };
    live.steps = [];
    const steps = await runSet(setNo, fixtures);
    const row = { runId, label: args.label || null, model, base: args.base, setNo, startedAt, endedAt: new Date().toISOString(), ms: Math.round(performance.now() - t0), fullPass: steps.every((s) => s.result === 'pass'), note: keyStatusNote, steps };
    await appendFile(file, `${JSON.stringify(row)}\n`);
    done.push(row);
  }
  live.done = true;
  live.current = null;
  await writeLive();
  if (keyStatusNote) console.log(keyStatusNote);
  if (args.upload) {
    try {
      const { added, skipped } = await uploadCheckResults(process.env.CHECK_RESULTS_DATABASE_URL, done.map(e2eRow));
      console.log(`공유 DB에 세트 결과를 올렸습니다 (추가 ${added}${skipped ? `, 이미 있음 ${skipped}` : ''}).`);
    } catch (e) {
      console.log(`세트 결과 업로드 실패: ${e?.message ?? e?.code ?? 'ERROR'} (로컬 기록은 남아 있습니다)`);
    }
  }
  console.log(`끝. 관리자 화면 ${args.base}/admin/#/e2e 에서 확인합니다.`);
}

main().catch((e) => {
  console.error('실행기 오류:', errName(e));
  process.exit(1);
});
