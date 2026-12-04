import express from 'express';
import { fileURLToPath } from 'node:url';
import { GRAPHS } from './agent_graphs.js';
import { describeRun } from './run_view.js';
import { SCENARIOS, runScenario, DEMO_DELAY_MS } from './scenarios.js';
import { checkConsistency } from './run_reader.js';
import { computeStats, parseRange, sinceOf } from './stats.js';
import { computeE2eStats, readE2eLive, readE2eSets } from './e2e_stats.js';
import { laneOf, readHarnessLive, readHarnessRuns, readRalphState, summarizeHarness } from './harness_stats.js';
import { MISSION_LIMITS } from '../agents/mission/rules.js';
import { mergeByKey } from './check_results.js';
import { describeUsers, restoreUsersFromRuns, DEMO_PREFIX } from './user_status.js';
import { sameOriginOnly } from './admin_guard.js';
import { sessionCookie, clearedCookie, readCookie, COOKIE_NAME } from './admin_session.js';
import { isPlaceId, isPlaceStatus, OPERATOR } from './place_status.js';
import { readRounds, MAX_ROUNDS } from '../agents/orchestrator/eval/store.js';
import { readLive, readSummary } from '../agents/eval/agent_eval.js';

// 관리자 화면(/admin)의 정적 페이지와 JSON API. 읽기 전용이다 (시나리오 실행만 기록을 만든다).
//   화면 파일(html·js·css)은 로그인 없이 내려 준다 (안에 비밀 값이 없다). /api/* 는 guard를 통과해야 한다.
//   로그인(/api/login)과 로그아웃(/api/logout)만 guard 앞에 있다.
//   guard: createAdminGuard의 결과    auth: createAdminAuth의 결과 (아이디·비밀번호 확인과 세션 쿠키)
//   reader: listRuns / getRun        recorder: createRecorder의 결과        loggedStore: createLoggedStore의 결과
//   storeKind: 'memory' | 'db' (화면에 "DB 확인이 아님"을 알리기 위해)    limits: AGENT_LIMITS
//   presence: createPresence의 결과 (접속 현황)    presenceConfig: PRESENCE (접속 중·최근 사용으로 보는 시간)
//   placeStatus: createPgPlaceStatusStore / createMemoryPlaceStatusStore (장소 운영 상태 S-12·이력 S-13). 없으면 그 API는 501
// 응답에는 계정 식별자(actorKey 포함)와 토큰을 넣지 않는다.
const PUBLIC_DIR = fileURLToPath(new URL('./public/', import.meta.url));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ACTIVE = 5; // 동시에 돌릴 수 있는 시나리오 수
const STALE_MARGIN_MS = 10_000; // 호출 예산의 전체 시간 상한 + 이만큼 지나도 끝 줄이 없으면 "중단됨"으로 본다
const E2E_RUNS_LIMIT = 5000; // /api/e2e가 세트 단계에 이어 붙일 실행 기록 상한

const DEMO_USERS = ['A', 'B', 'C']; // 시나리오를 돌릴 때 번갈아 쓰는 시연 유저 (가짜)

export function createAdminRouter({ guard, auth, reader, recorder, loggedStore, storeKind, limits, presence, presenceConfig, ai = {}, placeStatus = null, ruleStatus = null, e2eDir = null, harnessDir = null, ralphStateFile = null, checkReader = null, delayMs = DEMO_DELAY_MS, now = Date.now, toolcallEval = readRounds, agentEval = readLive, agentEvalSummary = readSummary }) {
  const router = express.Router();
  const active = new Map(); // runId → run (아직 안 끝난 시나리오)
  let demoSeq = 0;
  const staleAfterMs = limits.deadlineMs + STALE_MARGIN_MS;

  // 미션 실행은 출제(start)에 열리고 이용자가 제출할 때 닫히므로, 티켓이 살아 있는 동안은 진행 중으로 본다.
  const staleFor = (agent) => (String(agent ?? '').startsWith('mission_') ? MISSION_LIMITS.ticketTtlMs + STALE_MARGIN_MS : staleAfterMs);
  const viewOf = (run) => (GRAPHS[run.agent] ? describeRun(run, GRAPHS[run.agent], { now: now(), staleAfterMs: staleFor(run.agent) }) : null);
  // actorKey(해시 키)는 응답에 넣지 않는다. 시연 실행인지만 알려 준다.
  const present = ({ actorKey, ...run }) => ({ ...run, demo: Boolean(actorKey?.startsWith(DEMO_PREFIX)), view: viewOf(run) });
  // 실행 목록용 요약: 단계 내용은 빼고, 단계 수와 LLM 호출 수·토큰 합만 계산해서 보낸다 (토큰을 모르면 null)
  const brief = (run) => {
    const { steps, ...rest } = present(run);
    const sum = (field) => steps.reduce((acc, s) => acc + (s[field] ?? 0), 0);
    const hasTokens = steps.some((s) => s.totalTokens != null);
    return { ...rest, stepCount: steps.length, totals: { llmCalls: sum('llmCalls'), totalTokens: hasTokens ? sum('totalTokens') : null } };
  };

  // 보안 헤더: 같은 곳의 스크립트·스타일만 허용한다 (LLM 출력 같은 글이 스크립트로 실행되지 않게 하는 두 번째 방어선).
  router.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store',
    });
    next();
  });

  // 화면 파일은 공개한다. 로그인 화면도 이 파일이 그린다.
  router.use(express.static(PUBLIC_DIR, { index: 'index.html' }));
  router.use(sameOriginOnly);

  // 로그인: 맞으면 세션 쿠키를 주고, 틀린 이유(아이디/비밀번호)는 알려 주지 않는다. 너무 많이 틀리면 잠시 막는다.
  // 접속 위치는 앞단 프록시가 붙인 X-Forwarded-For의 마지막 값을 우선 쓴다 (없으면 연결 주소). [확인 필요] Railway에서 실제 값을 확인한다.
  const clientOf = (req) => String(req.headers['x-forwarded-for'] ?? '').split(',').pop().trim() || req.socket?.remoteAddress || 'unknown';
  router.post('/api/login', express.json({ limit: '1kb' }), async (req, res) => {
    if (!auth?.configured) {
      res.status(503).json({ error: 'ADMIN_NOT_CONFIGURED' });
      return;
    }
    const { username, password } = req.body ?? {};
    const result = await auth.login({ username, password, client: clientOf(req), priorToken: readCookie(req.headers.cookie, COOKIE_NAME) });
    if (result.ok) {
      res.set('Set-Cookie', sessionCookie(result.token, { maxAgeS: auth.maxAgeS, secure: auth.secure }));
      res.json({ ok: true });
    } else if (result.reason === 'LOCKED') {
      res.set('Retry-After', String(result.retryAfterS));
      res.status(429).json({ error: 'TOO_MANY_ATTEMPTS', retryAfterS: result.retryAfterS });
    } else {
      res.status(401).json({ error: 'INVALID_CREDENTIALS' });
    }
  });
  router.post('/api/logout', (req, res) => {
    res.set('Set-Cookie', clearedCookie({ secure: Boolean(auth?.secure) }));
    res.json({ ok: true });
  });

  // 여기부터는 관리자만
  router.use('/api', guard);
  router.get('/api/session', (req, res) => {
    res.json({ ok: true });
  });

  router.get('/api/graphs', (req, res) => {
    res.json({ graphs: GRAPHS, limits: { maxLoopAttempts: limits.maxLoopAttempts, maxLlmCalls: limits.maxLlmCalls } });
  });

  router.get('/api/scenarios', (req, res) => {
    res.json({ scenarios: Object.entries(SCENARIOS).map(([name, s]) => ({ name, ...s })) });
  });

  router.get('/api/health', (req, res) => {
    res.json({ store: storeKind, recorderFailures: recorder.failures, activeRuns: active.size });
  });

  // ---- AI 키·모델 상태, 장소 후보 승인, 골든셋 ----
  const json = express.json({ limit: '4kb' });
  const bad = (res) => res.status(400).json({ error: 'INVALID_INPUT' });
  let lastGolden = null;

  // 키·모델 전환 풀의 상태. 키 값은 내보내지 않는다 ("키 #번호"만).
  router.get('/api/ai/status', (req, res) => {
    res.json({ configured: Boolean(ai.pool), entries: ai.pool?.status() ?? [], agentsOn: ai.agentsOn ?? {}, storeKind: ai.storeKind ?? null });
  });
  router.post('/api/ai/reset', (req, res) => {
    ai.pool?.reset();
    res.json({ ok: true });
  });

  // 에이전트 시험 실행: 샘플 입력으로 실제 에이전트를 한 번 돌린다 (진짜 LLM을 부르므로 호출 비용이 든다). 실행 기록은 'demo:admin' 시연 유저로 남는다.
  router.post('/api/try/:agent', json, async (req, res) => {
    if (!ai.tryAgent) return res.status(503).json({ error: 'NOT_AVAILABLE' });
    const q = req.body?.question;
    if (q !== undefined && (typeof q !== 'string' || q.length > 200)) return bad(res);
    const out = await ai.tryAgent(req.params.agent, { question: q });
    res.status(out.error === 'UNKNOWN_AGENT' ? 404 : 200).json(out);
  });

  router.get('/api/place-db/candidates', async (req, res) => {
    res.json({ candidates: ai.candidates ? await ai.candidates.list() : [], updates: ai.updates ? await ai.updates.list() : [], pending: ai.placeDb?.pendingList() ?? [] });
  });
  // 수동 등록: 운영자가 출처를 붙여 올린 후보. LLM 없이 확인자(코드)와 보관, 사람 승인을 거친다.
  router.post('/api/place-db/manual', json, async (req, res) => {
    const c = req.body ?? {};
    const str = (v, n) => typeof v === 'string' && v.trim().length > 0 && v.length <= n;
    const hour = (v) => v === null || v === undefined || Number.isInteger(v);
    if (!ai.placeDb || !str(c.name, 60) || !str(c.type, 20) || !str(c.sourceUrl, 300) || !Number.isFinite(c.lat) || !Number.isFinite(c.lng) || !hour(c.openHour) || !hour(c.closeHour)) return bad(res);
    const out = await ai.placeDb.discover({ area: 'manual', manual: { name: c.name.trim(), type: c.type.trim(), district: str(c.district, 20) ? c.district.trim() : '중구', sourceUrl: c.sourceUrl.trim(), lat: c.lat, lng: c.lng, openHour: c.openHour ?? null, closeHour: c.closeHour ?? null, caution: str(c.caution, 100) ? c.caution.trim() : null } });
    res.json(out);
  });
  router.post('/api/place-db/discover', json, async (req, res) => {
    const area = req.body?.area;
    if (!ai.placeDb || typeof area !== 'string' || area.length === 0 || area.length > 40) return bad(res);
    res.json(await ai.placeDb.discover({ area }));
  });
  // 기존 정보 갱신: 고른 장소(최대 5곳)를 웹 검색으로 확인해 바뀐 값을 변경 후보로 올린다. 반영은 사람 승인 뒤.
  router.post('/api/place-db/refresh', json, async (req, res) => {
    const ids = req.body?.placeIds;
    if (!ai.placeDb?.refresh || !ai.loadPlaces || !Array.isArray(ids) || ids.length === 0 || ids.length > 5 || !ids.every((x) => typeof x === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(x))) return bad(res);
    const loaded = await ai.loadPlaces();
    if (!loaded.ok) return res.status(503).json({ error: 'PLACES_UNAVAILABLE' });
    const places = ids.map((id) => loaded.places.find((p) => p.id === id)).filter(Boolean);
    if (places.length === 0) return res.status(404).json({ error: 'NO_PLACE' });
    res.json(await ai.placeDb.refresh({ places }));
  });
  router.post('/api/place-db/decide', json, async (req, res) => {
    const { approvalId, decision, reason } = req.body ?? {};
    if (!ai.placeDb || typeof approvalId !== 'string' || !UUID.test(approvalId) || !['approve', 'reject'].includes(decision) || (reason !== undefined && (typeof reason !== 'string' || reason.length > 100))) return bad(res);
    const out = await ai.placeDb.decide({ approvalId, decision, reason });
    res.status(out.ok ? 200 : 404).json(out);
  });

  // 장소 운영 상태 (운영자 웹 S-12) 와 변경 이력 (S-13). 바꾼 값은 참여자 앱의 다음 재평가 때 반영된다 (실시간 아님).
  // 503은 화면이 '관리자 설정 없음'으로 읽으므로 501로 구분한다
  const noPlaceStatus = (res) => res.status(501).json({ error: 'PLACE_STATUS_UNAVAILABLE' });
  router.get('/api/place-status', async (req, res) => {
    if (!placeStatus) return noPlaceStatus(res);
    res.json({ storeKind: placeStatus.kind, places: await placeStatus.list() });
  });
  // 규칙 상태 (읽기 전용, F-19): 지금 날씨 모드. 관리자 화면에서는 바꾸지 않는다.
  router.get('/api/rule-status', async (req, res) => {
    if (!ruleStatus) return res.status(501).json({ error: 'RULE_STATUS_UNAVAILABLE' });
    res.json(await ruleStatus());
  });
  router.get('/api/place-status/history', async (req, res) => {
    if (!placeStatus) return noPlaceStatus(res);
    res.json({ history: await placeStatus.history({ limit: 50 }) });
  });
  router.post('/api/place-status/:id', json, async (req, res) => {
    if (!placeStatus) return noPlaceStatus(res);
    const status = req.body?.status;
    if (!isPlaceId(req.params.id) || !isPlaceStatus(status)) return bad(res);
    try {
      const out = await placeStatus.setStatus({ placeId: req.params.id, status, operator: OPERATOR });
      res.status(out.ok ? 200 : 404).json(out);
    } catch {
      // 저장에 실패하면 DB는 그대로다 (한 SQL 문). 화면은 직전 값을 유지한다고 안내한다.
      res.status(500).json({ ok: false, reason: 'SAVE_FAILED' });
    }
  });

  // tool calling 정확도: scripts/eval_toolcall.mjs가 남긴 회차 목록 (읽기만 한다).
  router.get('/api/toolcall-eval', async (req, res) => {
    res.json({ rounds: await toolcallEval(), maxRounds: MAX_ROUNDS });
  });

  // 에이전트 반복 시험 (scripts/eval_agents.mjs): 터미널마다 남기는 진행 기록을 읽어 모델 × 에이전트 표로 낸다 (읽기만 한다).
  //   진행 기록(eval_runs/)이 없으면(배포 서버) 저장소에 올린 요약(admin/data/agent_eval.json)을 낸다.
  router.get('/api/agent-eval/live', async (req, res) => {
    const live = await agentEval().catch(() => ({ cells: [] }));
    if (live.cells.length > 0) return res.json({ source: 'live', ...live });
    res.json({ source: 'summary', ...(await agentEvalSummary()) });
  });

  // 골든셋: mock은 가짜 LLM(비용 0원), live는 진짜 LLM(호출 비용이 든다. 키가 있어야 한다).
  router.get('/api/golden', (req, res) => {
    res.json({ last: lastGolden, canLive: Boolean(ai.pool) });
  });
  router.post('/api/golden/run', json, async (req, res) => {
    const mode = req.body?.mode === 'live' ? 'live' : 'mock';
    if (!ai.runGolden || (mode === 'live' && !ai.pool)) return res.status(400).json({ error: mode === 'live' ? 'NO_AI_KEY' : 'NOT_AVAILABLE' });
    const only = Array.isArray(req.body?.only) && req.body.only.length <= 20 && req.body.only.every((x) => typeof x === 'string' && x.length <= 40) ? req.body.only : null; // 일부 문제만 다시 돌릴 때
    lastGolden = await ai.runGolden({ mode, only });
    res.json({ last: lastGolden });
  });

  // 접속 현황: 최근에 서버를 쓴 사람과, 그중 지금 에이전트를 쓰는 사람. 해시 키의 앞부분만 내보낸다.
  // 서버를 다시 켜서 메모리가 비었어도, 최근에 에이전트를 쓴 사람은 실행 기록(DB)에서 다시 채운다 (restored: true).
  router.get('/api/presence', async (req, res) => {
    const runs = (await reader.listRuns({ limit: 100 })).map((r) => ({
      agent: r.agent,
      actorKey: r.actorKey,
      startedAt: r.startedAt,
      endedAt: r.endedAt,
      status: viewOf(r)?.status ?? r.status,
    }));
    const users = restoreUsersFromRuns({ users: presence.snapshot(), runs, now: now(), windowMs: presenceConfig.windowMs, stable: presence.stable });
    const result = describeUsers({ users, runs, now: now(), recentMs: presenceConfig.recentMs });
    res.json({ stable: presence.stable, windowMs: presenceConfig.windowMs, recentMs: presenceConfig.recentMs, ...result });
  });

  // 대시보드 통계 (plan/spec/agent_architecture_v2.md 5-2장 지표): 통과율, 폴백 비율, 소요 시간, 호출 수, 토큰, 실패 사유, 호출 예산
  router.get('/api/stats', async (req, res) => {
    const range = parseRange(req.query.range);
    const runs = await reader.listForStats({ since: sinceOf(range, now()), limit: 1000 });
    const stats = computeStats(runs, { now: now(), range, limits, staleAfterMs: staleFor });
    res.json({ ...stats, capped: runs.length >= 1000, store: storeKind });
  });

  // 전체 흐름 점검(E2E): scripts/e2e_full_flow.mjs가 e2eDir에 남긴 jsonl을 읽어 단계별 통과·막힘·시간을 낸다.
  //   단계 시간대에 시작한 에이전트 실행 기록을 이어 붙여, 어느 노드에서 왜 실패했는지 함께 보여 준다.
  //   공유 DB(check_results)에 올라간 세트도 합친다 (배포 서버에는 결과 파일이 없으므로 DB가 유일한 출처다).
  router.get('/api/e2e', async (req, res) => {
    const fromFiles = await readE2eSets(e2eDir);
    const dbSets = checkReader ? await checkReader.e2eSets().catch(() => []) : [];
    const sets = mergeByKey(fromFiles.sets, dbSets, (s) => `${s.runId}#${s.setNo}`).sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt))).slice(-500);
    const { badLines, files } = fromFiles;
    const since = sets[0]?.startedAt ?? null;
    const runs = since ? await reader.listForStats({ since, limit: E2E_RUNS_LIMIT }) : [];
    // 최신순으로 잘리므로, 상한에 닿으면 오래된 세트의 단계에 실행 기록이 빠질 수 있다 (runsCapped로 알린다)
    res.json({ dir: e2eDir ? 'set' : null, files, badLines, db: Boolean(checkReader), dbSets: sets.filter((s) => s.source === 'db').length, runsCapped: runs.length >= E2E_RUNS_LIMIT, live: await readE2eLive(e2eDir, { now: now() }), ...computeE2eStats(sets, { runs }) });
  });

  // 하네스(전체 점검): scripts/harness.mjs가 harnessDir에 남긴 실행 기록과 ralph-loop 상태 파일을 읽는다 (읽기만).
  router.get('/api/harness', async (req, res) => {
    const fromFiles = await readHarnessRuns(harnessDir);
    const dbRuns = checkReader ? await checkReader.harnessRuns().catch(() => []) : [];
    const runs = mergeByKey(fromFiles.runs, dbRuns, (r) => r.runId).sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt))).slice(0, 30);
    const bad = fromFiles.bad;
    res.json({
      dir: harnessDir ? 'set' : null,
      db: Boolean(checkReader), // 공유 DB의 점검 결과 요약도 읽는지
      badFiles: bad,
      live: await readHarnessLive(harnessDir, { now: now() }),
      ralph: await readRalphState(ralphStateFile),
      runs: runs.map((r) => ({ runId: r.runId, lane: laneOf(r), label: r.label ?? null, source: r.source ?? 'file', startedAt: r.startedAt, endedAt: r.endedAt, ms: r.ms, allPass: Boolean(r.allPass), checks: r.checks })),
      ...summarizeHarness(runs),
    });
  });

  // 승인 대기: 장소 DB 갱신 후보 (미션 출제 검수와 주의 장소 설명 검수는 아직 없다)
  router.get('/api/approvals', async (req, res) => {
    const list = ai.candidates ? await ai.candidates.list() : [];
    const pending = list.filter((c) => c.status === 'pending');
    res.json({ placeCandidates: { pending: pending.length, caution: pending.filter((c) => c.caution).length }, missionReview: null, cautionExplain: null });
  });

  router.get('/api/runs', async (req, res) => {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 30, 1), 100);
    const runs = await reader.listRuns({ limit });
    res.json({ runs: runs.map(brief) });
  });

  router.get('/api/runs/:id', async (req, res) => {
    const run = UUID.test(req.params.id) ? await reader.getRun(req.params.id) : null;
    if (!run) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ run: present(run) });
  });

  // 시나리오 실행: 실행 id를 바로 돌려주고 끝까지 기다리지 않는다. 화면이 진행 상황을 계속 물어서 본다.
  router.post('/api/scenarios/:name/run', (req, res) => {
    const { name } = req.params;
    if (!Object.hasOwn(SCENARIOS, name)) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    if (active.size >= MAX_ACTIVE) {
      res.status(429).json({ error: 'TOO_MANY_RUNNING' });
      return;
    }
    // 시연 유저(가짜)가 에이전트를 쓰는 것으로 기록한다. 실제 사용자와 섞이지 않게 키가 'demo:'로 시작한다.
    const demoKey = `${DEMO_PREFIX}${DEMO_USERS[demoSeq % DEMO_USERS.length]}`;
    demoSeq += 1;
    presence.touchDemo(demoKey);
    const run = recorder.startRun({ agent: SCENARIOS[name].agent, actorKey: demoKey });
    active.set(run.id, run);
    runScenario(name, { run, limits, delayMs })
      .catch(() => {}) // runScenario는 안에서 에러를 폴백으로 바꾼다. 여기까지 오는 것은 예상 밖이라 조용히 끝낸다.
      .finally(() => active.delete(run.id));
    res.status(202).json({ runId: run.id });
  });

  // 저장 일치 검사: "보내려던 기록"과 "저장소에서 읽어 온 기록"을 맞춰 본다.
  router.post('/api/runs/:id/check', async (req, res) => {
    const { id } = req.params;
    const events = UUID.test(id) ? loggedStore.eventsFor(id) : [];
    if (events.length === 0 && !active.has(id)) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    if (!events.some((e) => e.type === 'run_end')) {
      res.status(409).json({ error: 'RUN_NOT_FINISHED' });
      return;
    }
    await active.get(id)?.flush(); // 밀린 쓰기가 끝나길 기다린다 (에이전트 요청이 아니라 관리자 확인 요청이라 기다려도 된다)
    const result = await checkConsistency({ expectedEvents: events, reader, runId: id });
    res.json({ ...result, store: storeKind, recorderFailures: recorder.failures });
  });

  return router;
}
