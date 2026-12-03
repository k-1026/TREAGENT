// 하네스(전체 점검): 서버 단위 테스트, 앱 타입 검사, DB 구조, API 경로, E2E 전체 흐름, 그 밖의 기능을 한 번에 돌리고
// 결과를 harness_results/<runId>.json에 남긴다. 관리자 화면 "하네스" 탭이 이 폴더와 ralph-loop 상태를 읽는다.
//
// 사용 (dev/server에서, 서버를 먼저 켠다: node --env-file=.env.e2e src/index.js):
//   node --env-file=.env.e2e scripts/harness.mjs --base http://127.0.0.1:3010
//   선택: --sets 1 (E2E 세트 수)  --only unit,db_tables  --skip e2e  --out harness_results  --label 이름
//   --lane <레인>: 그 레인의 단위 테스트 파일과 features 호출만 돈다 (기본 점검 unit,features). 레인은 scripts/harness_lanes.mjs.
//     레인 8개를 동시에 돌려도 결과 파일·테스트 계정이 겹치지 않게 runId와 계정 이름에 레인을 붙인다.
//   --upload: 끝난 뒤 결과 요약을 공유 DB(check_results)에 올린다. 배포된 관리자 화면에서 보인다. CHECK_RESULTS_DATABASE_URL이 필요하다.
//   ralph-loop로 반복할 때 (Claude Code에서, 저장소 맨 위 폴더 기준):
//     /ralph-loop:ralph-loop "dev/server에서 하네스를 돌리고, 실패한 점검이 있으면 원인을 고친 뒤 다시 돌린다. 모두 통과하면 <promise>HARNESS GREEN</promise>을 출력한다." --completion-promise "HARNESS GREEN" --max-iterations 5
//     관리자 화면은 반복 상태를 .claude/ralph-loop.local.md에서 읽는다 (RALPH_STATE_FILE로 바꿀 수 있다).
//
// 지키는 것
//   - 로컬에서만 돈다: SUPABASE_URL·DATABASE_URL·--base가 모두 이 컴퓨터(localhost·127.0.0.1)여야 한다. 배포 DB에 계정을 만들지 않는다.
//   - 임시 계정은 끝나면 탈퇴시키고, 탈퇴가 막히면 로컬 관리자 API로 지운다.
//   - 기록에 키 값, 이메일, 비밀번호, 토큰, 좌표, 응답 원문을 남기지 않는다. 좌표는 대구 중구 공공 기준점만 요청 본문으로 쓴다.
//   - E2E와 대화 점검은 진짜 Gemini를 부르므로 호출 비용이 들 수 있다 [확인 필요: 무료 한도].
// 끝나면 모두 통과일 때 종료 코드 0, 하나라도 실패면 1, 설정 문제면 2.
import { spawn } from 'node:child_process';
import { mkdir, readdir, readFile, writeFile, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { HARNESS_CHECKS } from '../src/admin/harness_stats.js';
import { harnessRow, uploadCheckResults } from '../src/admin/check_results.js';
import { LANE_IDS, LANE_CHECKS, classifyTestFiles, featureCallsFor, getLane } from './harness_lanes.mjs';

const { values: args } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://127.0.0.1:3010' },
    sets: { type: 'string', default: '1' },
    only: { type: 'string', default: '' },
    skip: { type: 'string', default: '' },
    out: { type: 'string', default: process.env.HARNESS_RESULTS_DIR || 'harness_results' },
    label: { type: 'string', default: '' },
    upload: { type: 'boolean', default: false },
    lane: { type: 'string', default: '' },
  },
});

const SERVER_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APP_DIR = resolve(SERVER_DIR, '../app');
const MIGRATIONS_DIR = resolve(SERVER_DIR, '../supabase/migrations');
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const SB = String(process.env.SUPABASE_URL ?? '').replace(/\/$/, '');
const ANON = process.env.SUPABASE_ANON_KEY ?? '';
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const P = { latitude: 35.8694, longitude: 128.5939 }; // 대구 중구 공공 기준점 (테스트용, 기록하지 않는다)

function isLocalUrl(u) {
  try {
    return LOCAL_HOST.test(new URL(u).hostname);
  } catch {
    return false;
  }
}
function fail(msg) {
  console.error(msg);
  process.exit(2);
}
if (!isLocalUrl(SB)) fail('SUPABASE_URL이 로컬 주소가 아닙니다. 하네스는 로컬 Supabase(supabase start)에서만 돕니다.');
if (!ANON || !SERVICE) fail('SUPABASE_ANON_KEY와 SUPABASE_SERVICE_ROLE_KEY가 필요합니다 (supabase status로 확인).');
if (process.env.DATABASE_URL && !isLocalUrl(process.env.DATABASE_URL)) fail('DATABASE_URL이 로컬 DB가 아닙니다. .env.e2e로 실행해 주세요.');
if (!isLocalUrl(args.base)) fail('--base는 이 컴퓨터의 서버 주소여야 합니다.');

const LANE = args.lane.trim();
if (LANE && !getLane(LANE)) fail(`--lane은 다음 중 하나여야 합니다: ${LANE_IDS.join(', ')}`);

const listOf = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
// --lane이 있고 --only를 안 주면 레인 점검(unit, features)만 돈다.
const only = args.only ? listOf(args.only) : LANE ? [...LANE_CHECKS] : [];
const skip = listOf(args.skip);
const wanted = (id) => (only.length === 0 || only.includes(id)) && !skip.includes(id);

// ---------- 공통 도우미 ----------
async function http(url, { method = 'GET', headers = {}, body, timeout = 90_000 } = {}) {
  const t0 = Date.now();
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, json, ms: Date.now() - t0 };
  } catch (e) {
    return { status: 0, json: null, ms: Date.now() - t0, err: e?.name === 'TimeoutError' ? 'TIMEOUT' : e?.cause?.code ?? e?.name ?? 'ERROR' };
  }
}
const errOf = (r) => r.err ?? (r.json && typeof r.json === 'object' ? (r.json.error ?? r.json.code ?? null) : null);
const gotrue = (path, opts = {}, key = SERVICE) => http(`${SB}/auth/v1/${path}`, { ...opts, headers: { apikey: key, Authorization: `Bearer ${key}` } });

// 다른 프로그램을 돌리고 끝을 기다린다. 출력은 마지막 몇 줄만 보관한다 (키가 찍히지 않는 도구들만 부른다).
function run(cmd, argv, { cwd, env = process.env, timeoutMs }) {
  return new Promise((done) => {
    const child = spawn(cmd, argv, { cwd, env, windowsHide: true });
    let out = '';
    const keep = (d) => {
      out = (out + d.toString()).slice(-4_000_000); // 실패 줄을 찾을 만큼 넉넉히 (저장하지 않는다)
    };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.on('error', (e) => {
      clearTimeout(timer);
      done({ code: -1, out: String(e?.code ?? e) });
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      done({ code: signal ? -1 : code, out, killed: Boolean(signal) });
    });
  });
}
const lastLines = (s, n = 8) => s.split(/\r?\n/).map((l) => l.trimEnd()).filter(Boolean).slice(-n);

// 단위 테스트·타입 검사에는 비밀 값과 DB 주소를 넘기지 않는다 (테스트는 가짜 저장소로 돌아야 한다).
function cleanEnv() {
  const env = { ...process.env };
  for (const k of Object.keys(env)) {
    if (/^(DATABASE_URL|SUPABASE_|GOOGLE_API_KEY|GEMINI_|TAVILY_|TMAP_|ANTHROPIC_|HF_MCP_|KMA_|ADMIN_|RUN_KEY_|MISSION_SIM_|AGENT_|E2E_|HARNESS_)/.test(k)) delete env[k];
  }
  return env;
}

// ---------- 임시 계정 (API 경로 점검과 기능 점검이 같이 쓴다) ----------
let account = null; // { token, email }
async function ensureAccount() {
  if (account) return account;
  const tag = Math.random().toString(36).slice(2, 8);
  const email = `harness_${LANE ? `${LANE}_` : ''}${tag}@example.test`;
  const password = `Harness-${tag}-pw-123`;
  const link = await gotrue('admin/generate_link', { method: 'POST', body: { type: 'signup', email, password } });
  const otp = link.json?.email_otp ?? link.json?.properties?.email_otp;
  if (!otp) throw new Error(`SIGNUP_${errOf(link) ?? link.status}`);
  const v = await gotrue('verify', { method: 'POST', body: { type: 'signup', email, token: otp } }, ANON);
  if (!v.json?.access_token) throw new Error(`VERIFY_${errOf(v) ?? v.status}`);
  account = { token: v.json.access_token, email, tag };
  return account;
}
const api = (path, body, method = 'POST', timeout) =>
  http(`${args.base}${path}`, { method, body, timeout, headers: account ? { Authorization: `Bearer ${account.token}` } : {} });

// 탈퇴 API가 막혔거나 기능 점검을 건너뛰었으면 로컬 관리자 API로 계정을 지운다.
async function dropAccount() {
  if (!account) return;
  const list = await gotrue('admin/users?per_page=1000');
  const u = list.json?.users?.find((x) => x.email === account.email);
  if (u) await gotrue(`admin/users/${u.id}`, { method: 'DELETE' });
  account = null;
}

// ---------- 점검 ----------
// 각 점검은 { result: 'pass'|'fail'|'skipped', reason, detail }을 돌려준다.

async function checkUnit() {
  let files = [];
  if (LANE) {
    const groups = classifyTestFiles(await readdir(join(SERVER_DIR, 'test')));
    files = groups[LANE].map((n) => join('test', n));
    if (files.length === 0) return { result: 'skipped', reason: `레인 ${LANE}의 테스트 파일이 없습니다` };
  }
  const r = await run(process.execPath, ['--test', '--test-reporter=tap', ...files], { cwd: SERVER_DIR, env: cleanEnv(), timeoutMs: 10 * 60_000 });
  const num = (name) => Number(r.out.match(new RegExp(`^# ${name} (\\d+)`, 'm'))?.[1] ?? NaN);
  const detail = { tests: num('tests'), pass: num('pass'), fail: num('fail'), skipped: num('skipped'), ...(LANE ? { files: files.length } : {}) };
  if (r.killed) return { result: 'fail', reason: 'TIMEOUT', detail };
  if (r.code === 0) return { result: 'pass', detail };
  // 파일 안의 하위 테스트는 들여쓰기된 "not ok"로 나온다. 같은 이름은 한 번만 적는다.
  const failed = [...new Set([...r.out.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map((m) => m[1].trim()))].slice(0, 10);
  return { result: 'fail', reason: Number.isFinite(detail.fail) ? `실패 ${detail.fail}개` : `EXIT_${r.code}`, detail: { ...detail, failed, tail: failed.length ? undefined : lastLines(r.out) } };
}

async function checkAppTypes() {
  const tsc = join(APP_DIR, 'node_modules/typescript/bin/tsc');
  if (!existsSync(tsc)) return { result: 'skipped', reason: 'dev/app에 node_modules가 없습니다 (npm install 먼저)' };
  const r = await run(process.execPath, [tsc, '--noEmit'], { cwd: APP_DIR, env: cleanEnv(), timeoutMs: 5 * 60_000 });
  if (r.killed) return { result: 'fail', reason: 'TIMEOUT' };
  if (r.code === 0) return { result: 'pass' };
  const errors = r.out.split(/\r?\n/).filter((l) => /error TS\d+/.test(l));
  return { result: 'fail', reason: `타입 오류 ${errors.length}개`, detail: { errors: errors.slice(0, 15) } };
}

// 마이그레이션(dev/supabase/migrations)에서 만든 표 목록이 로컬 DB에 모두 있는지 본다.
async function expectedTables() {
  const made = new Set();
  for (const name of (await readdir(MIGRATIONS_DIR)).filter((n) => n.endsWith('.sql')).sort()) {
    const sql = (await readFile(join(MIGRATIONS_DIR, name), 'utf8')).toLowerCase();
    for (const m of sql.matchAll(/create table (?:if not exists )?(?:public\.)?([a-z_][a-z0-9_]*)/g)) made.add(m[1]);
    for (const m of sql.matchAll(/drop table (?:if exists )?(?:public\.)?([a-z_][a-z0-9_]*)/g)) made.delete(m[1]);
  }
  return [...made].sort();
}
async function checkDbTables() {
  if (!process.env.DATABASE_URL) return { result: 'skipped', reason: 'DATABASE_URL이 없습니다 (.env.e2e)' };
  const expected = await expectedTables();
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10_000 });
  try {
    await client.connect();
    const { rows } = await client.query("select table_name from information_schema.tables where table_schema = 'public'");
    const have = new Set(rows.map((r) => r.table_name));
    const missing = expected.filter((t) => !have.has(t));
    const detail = { expected: expected.length, present: expected.length - missing.length, missing };
    return missing.length ? { result: 'fail', reason: `없는 표 ${missing.length}개: ${missing.slice(0, 5).join(', ')}`, detail } : { result: 'pass', detail };
  } catch (e) {
    return { result: 'fail', reason: `DB 연결 실패 (${e?.code ?? e?.name ?? 'ERROR'})` };
  } finally {
    await client.end().catch(() => {});
  }
}

// 앱이 부르는 경로와 관리자 API가 서버에 있는지 본다. 빈 본문으로 부르므로 대부분 400이 정상이다.
//   실패: 404(경로 없음), 5xx(빈 본문에 서버가 넘어짐), 응답 없음. 회원 탈퇴는 여기서 부르지 않는다 (기능 점검에서 마지막에 부른다).
//   :id가 들어간 경로는 없는 id라 404가 나올 수 있어서 5xx·응답 없음만 실패로 본다.
const APP_ROUTES = [
  'GET /health', 'GET /account/username', 'POST /account/username', 'POST /account/username/check', 'POST /account/login',
  'GET /profile', 'PUT /profile', 'POST /profile/check',
  'POST /weather', 'POST /weather/mode', 'POST /recommend', 'POST /walk', 'GET /place-status',
  'GET /room', 'GET /courses', 'POST /courses/:id/route',
  'POST /parties/join', 'GET /parties/:id', 'POST /parties/:id/candidates', 'POST /parties/:id/recommend', 'POST /parties/:id/route', 'POST /parties/:id/start', 'POST /parties/:id/refresh',
  'POST /agents/chat', 'POST /agents/talk', 'POST /agents/diary', 'GET /agents/stamps', 'POST /agents/card',
  'POST /agents/mission/start', 'POST /agents/mission/submit', 'POST /agents/mission/hint', 'POST /agents/mission/replay',
  'POST /games/start', 'POST /games/finish', 'GET /games/board',
];
const ADMIN_ROUTES = [
  'health', 'session', 'stats', 'runs', 'presence', 'ai/status', 'approvals', 'golden', 'graphs', 'place-db/candidates',
  'place-status', 'place-status/history', 'rule-status', 'scenarios', 'toolcall-eval', 'agent-eval/live', 'e2e', 'harness',
].map((p) => `GET /admin/api/${p}`);
const FAKE_ID = '00000000-0000-4000-8000-000000000000';

async function checkApiRoutes() {
  await ensureAccount();
  const rows = [];
  for (const line of [...APP_ROUTES, ...ADMIN_ROUTES]) {
    const [method, path] = line.split(' ');
    const hasParam = path.includes(':id');
    const r = await api(path.replace(':id', FAKE_ID), method === 'GET' ? undefined : {}, method, 30_000);
    let bad = null;
    if (r.status === 0) bad = errOf(r);
    else if (r.status >= 500) bad = `${r.status} ${errOf(r) ?? ''}`.trim();
    // 라우터가 일부러 내는 404(PROFILE_NOT_FOUND, TICKET_NOT_FOUND 등)는 경로가 있다는 뜻이다. 맨 끝 처리기의 NOT_FOUND만 "경로 없음"이다.
    else if (r.status === 404 && !hasParam && errOf(r) === 'NOT_FOUND') bad = '404 경로 없음';
    else if (path.startsWith('/admin') && (r.status === 401 || r.status === 503)) bad = `${r.status} 관리자 API 닫힘 (ADMIN_DEV_OPEN=true 필요)`;
    rows.push({ route: line, status: r.status, ok: !bad, why: bad });
  }
  const bad = rows.filter((x) => !x.ok);
  const detail = { total: rows.length, ok: rows.length - bad.length, bad };
  return bad.length ? { result: 'fail', reason: `문제 ${bad.length}개: ${bad.slice(0, 3).map((x) => x.route).join(', ')}`, detail } : { result: 'pass', detail };
}

// scripts/e2e_full_flow.mjs를 그대로 돌리고, 새로 생긴 jsonl에서 세트별 결과를 읽는다.
async function checkE2e() {
  const dir = resolve(SERVER_DIR, process.env.E2E_RESULTS_DIR || 'e2e_results');
  await mkdir(dir, { recursive: true });
  const before = new Set(await readdir(dir));
  const r = await run(process.execPath, ['scripts/e2e_full_flow.mjs', '--base', args.base, '--sets', String(Math.max(1, Number(args.sets) || 1)), '--label', 'harness', '--out', dir, ...(args.upload ? ['--upload'] : [])], {
    cwd: SERVER_DIR,
    timeoutMs: 30 * 60_000,
  });
  const fresh = (await readdir(dir)).filter((n) => n.endsWith('.jsonl') && !before.has(n));
  if (fresh.length === 0) return { result: 'fail', reason: r.killed ? 'TIMEOUT' : `E2E 실행 실패 (EXIT_${r.code})`, detail: { tail: lastLines(r.out, 4) } };
  const sets = (await readFile(join(dir, fresh[0]), 'utf8')).split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const failedSteps = sets.flatMap((s) => s.steps.filter((x) => x.result === 'blocked').map((x) => `세트${s.setNo} ${x.step}: ${x.reason ?? ''}`));
  // 미션 퀴즈가 AI 대신 준비된 문제로 나갔으면 통과여도 따로 적는다 (모델 과부하 신호)
  const fallbacks = sets.flatMap((s) => s.steps.filter((x) => x.detail?.fallback).map((x) => `세트${s.setNo} ${x.step}`));
  const detail = { file: fresh[0], sets: sets.length, fullPass: sets.filter((s) => s.fullPass).length, failedSteps: failedSteps.slice(0, 10), fallbacks };
  const allPass = sets.length > 0 && sets.every((s) => s.fullPass);
  return allPass ? { result: 'pass', detail } : { result: 'fail', reason: failedSteps[0] ?? '세트가 끝나지 않았습니다', detail };
}

// E2E가 다루지 않는 기능을 로그인한 상태로 한 번씩 부른다. 200·201이면 통과.
// 호출 목록과 레인은 harness_lanes.mjs FEATURE_CALLS. --lane이면 그 레인 호출만 부른다.
// 다른 레인 호출이 필요한 준비(예: 코스 레인의 일행 만들기)는 표에 넣지 않고 조용히 하며, 실패하면 준비 실패로 적는다.
async function checkFeatures() {
  const ids = featureCallsFor(LANE);
  if (ids.length === 0) return { result: 'skipped', reason: `레인 ${LANE}에는 features 호출이 없습니다` };
  const acc = await ensureAccount();
  const rows = [];
  const record = (name, r, note) => {
    const ok = r.status === 200 || r.status === 201;
    rows.push({ name, status: r.status, ms: r.ms, ok, note: ok ? note(r) : errOf(r) });
    return r;
  };
  const ctx = { room: null, pid: null, partyTried: false };
  const partyBody = { theme: 'history', companion: 'friends', ageGroup: '20s' };
  // 일행 id가 필요한 호출 앞에서 부른다. POST /parties가 이번 목록에 없으면 표에 넣지 않고 만든다.
  const needParty = async () => {
    if (ctx.pid || ctx.partyTried) return ctx.pid;
    ctx.partyTried = true;
    const r = await api('/parties', partyBody);
    ctx.pid = r.json?.partyId ?? null;
    if (!ctx.pid) rows.push({ name: '준비: POST /parties', status: r.status, ms: r.ms, ok: false, note: errOf(r) });
    return ctx.pid;
  };
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const game = (g, mode) => async (name) => record(name, await api('/games/start', { game: g, mode }), (r) => (r.json?.ticketId ? '티켓 받음' : ''));
  const STEPS = {
    'POST /account/username': async (n) => record(n, await api('/account/username', { username: `harness${acc.tag}` }), () => ''),
    'PUT /profile': async (n) => record(n, await api('/profile', { nickname: `점검${acc.tag.slice(0, 3)}`, ageGroup: '20s' }, 'PUT'), () => ''),
    'GET /profile': async (n) => record(n, await api('/profile', undefined, 'GET'), () => ''),
    'POST /weather': async (n) => record(n, await api('/weather', P), (r) => r.json?.status ?? ''),
    'POST /weather/mode': async (n) => record(n, await api('/weather/mode', P), (r) => r.json?.mode ?? ''),
    'GET /place-status': async (n) => record(n, await api('/place-status?ids=J05,J11', undefined, 'GET'), () => ''),
    'GET /room': async (n) => {
      const r = record(n, await api('/room', undefined, 'GET'), (x) => `물건 ${x.json?.items?.length ?? '-'}개`);
      ctx.room = Array.isArray(r.json?.items) ? r.json.items : null;
    },
    'PUT /room': async (n) => {
      if (ctx.room) record(n, await api('/room', { items: ctx.room }, 'PUT'), () => '');
    },
    'POST /parties': async (n) => {
      ctx.partyTried = true;
      const r = record(n, await api('/parties', partyBody), () => '');
      ctx.pid = r.json?.partyId ?? null;
    },
    'GET /parties/:id': async (n) => {
      if (await needParty()) record(n, await api(`/parties/${ctx.pid}`, undefined, 'GET'), () => '');
    },
    'POST /parties/:id/recommend': async (n) => {
      if (await needParty()) record(n, await api(`/parties/${ctx.pid}/recommend`, { ...P, theme: 'history', companion: 'friends' }), (r) => `mode ${r.json?.mode ?? '-'}`);
    },
    'POST /parties/:id/candidates': async (n) => {
      if (await needParty()) record(n, await api(`/parties/${ctx.pid}/candidates`, { ...P, theme: 'history', companion: 'friends' }), () => '');
    },
    'POST /games/start (tetris)': game('tetris', 'default'),
    'POST /games/start (card_flip)': game('card_flip', '4x3'),
    'POST /games/start (solitaire)': game('solitaire', 'klondike_1'),
    'GET /games/board': async (n) => record(n, await api('/games/board?game=tetris&mode=default&period=week', undefined, 'GET'), () => ''),
    'POST /agents/talk': async (n) =>
      record(n, await api('/agents/talk', { text: '안녕 하랑아, 오늘 어디 가면 좋을까?', context: { step: 'free' } }), (r) => `답 ${String(r.json?.reply ?? r.json?.text ?? '').length}자`),
    'GET /agents/stamps': async (n) => record(n, await api('/agents/stamps', undefined, 'GET'), () => ''),
    'POST /agents/diary': async (n) =>
      record(n, await api('/agents/diary', { courseTitle: '점검 코스', date: today(), placeIds: ['J01', 'J02'], tripRef: `harness-${acc.tag}` }), (r) => r.json?.diary?.source ?? ''),
    'POST /account/delete': async (n) => {
      const r = record(n, await api('/account/delete', {}), () => '');
      if (r.status === 200) account = null; // 탈퇴됨: 나중에 지울 계정이 없다
    },
  };
  for (const id of ids) {
    if (!STEPS[id]) throw new Error(`FEATURE_STEP_MISSING_${id}`);
    await STEPS[id](id);
  }
  const bad = rows.filter((x) => !x.ok);
  const detail = { total: rows.length, ok: rows.length - bad.length, rows };
  return bad.length ? { result: 'fail', reason: `실패 ${bad.length}개: ${bad.slice(0, 3).map((x) => `${x.name} ${x.status}`).join(', ')}`, detail } : { result: 'pass', detail };
}

const RUNNERS = { unit: checkUnit, app_types: checkAppTypes, db_tables: checkDbTables, api_routes: checkApiRoutes, e2e: checkE2e, features: checkFeatures };

// ---------- 실행 ----------
const outDir = resolve(SERVER_DIR, args.out);
// 레인 실행은 _live_<레인>.json에 쓴다 (동시에 돌 때 서로 덮지 않게). 관리자 화면은 _live.json(전체 실행)만 읽는다.
const LIVE_NAME = LANE ? `_live_${LANE}.json` : '_live.json';
const live = { runId: null, lane: LANE || null, label: null, startedAt: null, updatedAt: null, current: null, done: false, checks: [] };
async function writeLive() {
  live.updatedAt = new Date().toISOString();
  const tmp = join(outDir, `${LIVE_NAME}.tmp`);
  await writeFile(tmp, JSON.stringify(live));
  await rename(tmp, join(outDir, LIVE_NAME));
}

async function main() {
  const health = await http(`${args.base}/health`, { timeout: 10_000 });
  if (health.status !== 200) fail(`서버(${args.base})가 응답하지 않습니다. node --env-file=.env.e2e src/index.js로 먼저 켜 주세요.`);
  await mkdir(outDir, { recursive: true });
  const startedAt = new Date();
  const runId = `${startedAt.toISOString().replace(/[:.]/g, '-')}${LANE ? `_lane-${LANE}` : ''}${args.label ? `_${args.label.replace(/[^\w.-]/g, '_')}` : ''}`;
  Object.assign(live, { runId, label: args.label || null, startedAt: startedAt.toISOString() });
  await writeLive();
  console.log(`하네스 ${runId} → ${outDir}`);
  if (LANE) console.log(`레인 ${LANE} (${getLane(LANE).name}): 점검 ${only.join(', ')}`);
  else {
    const common = classifyTestFiles(await readdir(join(SERVER_DIR, 'test'))).common;
    if (common.length) console.log(`참고: 어느 레인에도 안 들어간 공통 테스트 ${common.length}개는 전체 실행(unit)에서만 돈다.`);
  }

  const checks = [];
  for (const c of HARNESS_CHECKS) {
    if (!wanted(c.id)) {
      checks.push({ id: c.id, result: 'skipped', ms: 0, reason: '이번 실행에서 뺌' });
      continue;
    }
    live.current = c.id;
    live.checks = checks;
    await writeLive();
    process.stdout.write(`- ${c.label} … `);
    const t0 = Date.now();
    let out;
    try {
      out = await RUNNERS[c.id]();
    } catch (e) {
      out = { result: 'fail', reason: String(e?.message ?? e?.name ?? 'ERROR').slice(0, 200) };
    }
    const row = { id: c.id, result: out.result, ms: Date.now() - t0, reason: out.reason ?? null, detail: out.detail ?? null };
    checks.push(row);
    console.log(`${row.result === 'pass' ? '통과' : row.result === 'fail' ? '실패' : '건너뜀'} (${Math.round(row.ms / 1000)}초)${row.reason ? ` ${row.reason}` : ''}`);
  }
  await dropAccount().catch(() => {});

  const tried = checks.filter((c) => c.result !== 'skipped');
  const allPass = tried.length > 0 && tried.every((c) => c.result === 'pass');
  const endedAt = new Date();
  const record = { runId, lane: LANE || null, label: args.label || null, base: args.base, startedAt: startedAt.toISOString(), endedAt: endedAt.toISOString(), ms: endedAt - startedAt, allPass, checks };
  await writeFile(join(outDir, `${runId}.json`), JSON.stringify(record, null, 2));
  Object.assign(live, { current: null, done: true, checks });
  await writeLive();
  console.log(`\n결과: ${tried.filter((c) => c.result === 'pass').length}/${tried.length} 통과${checks.length > tried.length ? ` (건너뜀 ${checks.length - tried.length})` : ''}`);
  console.log(allPass ? '전체 통과' : '실패한 점검이 있습니다. 관리자 화면 하네스 탭에서 이유를 확인합니다.');
  console.log(`관리자 화면: ${args.base}/admin/#/harness`);
  if (args.upload) {
    try {
      const { added, skipped } = await uploadCheckResults(process.env.CHECK_RESULTS_DATABASE_URL, [harnessRow(record)]);
      console.log(`공유 DB에 결과 요약을 올렸습니다 (추가 ${added}${skipped ? `, 이미 있음 ${skipped}` : ''}).`);
    } catch (e) {
      console.log(`결과 요약 업로드 실패: ${e?.message ?? e?.code ?? 'ERROR'} (로컬 기록은 남아 있습니다)`);
    }
  }
  process.exit(allPass ? 0 : 1);
}

main().catch(async (e) => {
  await dropAccount().catch(() => {});
  console.error('하네스 오류:', e?.message ?? e?.name ?? 'ERROR');
  process.exit(1);
});
