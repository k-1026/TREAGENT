import { withProgress } from '../agents/common/progress.js';
import { cleanOutput } from '../gate/gate.js';
import express from 'express';
import { MISSION_KINDS } from '../agents/mission/rules.js';
import { GAME_RULES } from '../agents/chat/game_rules.js';
import { TOOL_NAMES } from '../agents/orchestrator/tools.js';

// 에이전트 API: 미션, 이야기하기, 일기, 카드, 도장. 모두 로그인이 필요하다 (app.js에서 requireLogin을 앞에 끼운다).
// 사용자 위치(position)는 서버 안에서 도착·판정 계산에만 쓰고 저장·기록하지 않는다 (절대 규칙 1). 좌표는 body로만 받는다.
// 응답에는 정답, 장소 좌표, 계정 식별자를 넣지 않는다. 에러는 고정 코드만 돌려준다.
//   agents: { mission, chat, diary, card }  (없으면 해당 경로는 503 AGENT_OFF)
//   stores: createXGameStores()의 결과      placeLoader: 장소 목록 로더
const ID = /^[A-Za-z0-9_-]{1,60}$/;
const isPos = (p) => p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180;

const publicPlace = (p) => ({ id: p.id, name: p.name, district: p.district ?? null, type: p.type });

const STEPS = ['free', 'routes', 'travel', 'mission', 'done'];
const isId = (v) => typeof v === 'string' && ID.test(v);

// 대화 입력 검사: 말(1~200자)·제출·칩 명령 중 하나는 있어야 한다. 모르는 값은 버리고, 이상한 값이면 null.
//   command: { tool, args } — 앱의 칩이 고른 지휘자 도구 하나 (AI가 고르지 않음). args의 자세한 검사는 지휘자가 도구 틀로 한다.
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function readTalk(body) {
  const { text, context = {}, position, submission, command } = body ?? {};
  if (text !== undefined && (typeof text !== 'string' || text.trim().length === 0 || text.length > 200)) return null;
  if (submission !== undefined && !(submission !== null && typeof submission === 'object' && isId(submission.ticketId))) return null;
  if (command !== undefined && !(isPlainObject(command) && TOOL_NAMES.includes(command.tool) && (command.args === undefined || isPlainObject(command.args)))) return null;
  if (text === undefined && submission === undefined && command === undefined) return null;
  if (position !== undefined && !isPos(position)) return null;
  if (context === null || typeof context !== 'object') return null;
  const { step = 'free', placeIds = [], ticketId, courseTitle, theme } = context;
  if (!STEPS.includes(step)) return null;
  if (!(Array.isArray(placeIds) && placeIds.length <= 7 && placeIds.every(isId))) return null;
  if (ticketId !== undefined && !isId(ticketId)) return null;
  if (courseTitle !== undefined && (typeof courseTitle !== 'string' || courseTitle.length > 40)) return null;
  if (theme !== undefined && (typeof theme !== 'string' || theme.length > 20)) return null;
  return {
    text,
    position,
    submission: submission && { ticketId: submission.ticketId, answer: submission.answer, imageBase64: submission.imageBase64, ...(submission.sim === true ? { sim: true } : {}) },
    command: command && { tool: command.tool, args: command.args ?? {} },
    context: { step, placeIds, ticketId, courseTitle, theme },
  };
}

export function createAgentsRouter({ agents, stores, placeLoader, orchestrator = null }) {
  const router = express.Router();
  const small = express.json({ limit: '16kb' });
  const big = express.json({ limit: '8mb' }); // 사진 제출만 크다

  const off = (name) => (req, res, next) => (agents?.[name] ? next() : res.status(503).json({ error: 'AGENT_OFF' }));
  const bad = (res) => res.status(400).json({ error: 'INVALID_INPUT' }); // 입력값은 되돌려 주지 않는다

  async function findPlace(id) {
    const loaded = await placeLoader();
    return loaded.ok ? (loaded.places.find((p) => p.id === id) ?? null) : null;
  }

  // ---- 미션 ----
  router.post('/mission/start', small, off('mission'), async (req, res) => {
    const { placeId, position, allowedKinds } = req.body ?? {};
    if (typeof placeId !== 'string' || !ID.test(placeId) || !isPos(position)) return bad(res);
    if (allowedKinds !== undefined && !(Array.isArray(allowedKinds) && allowedKinds.every((k) => MISSION_KINDS.includes(k)))) return bad(res);
    const place = await findPlace(placeId);
    if (!place) return res.status(404).json({ error: 'NO_PLACE' });
    // 종류(퀴즈·포즈 촬영·게임)는 미션 에이전트가 장소 값으로 정하고 무작위로 고른다. allowedKinds를 보내면 그 안에서만 고른다.
    const r = await agents.mission.start({ place, position, allowedKinds: allowedKinds?.length ? allowedKinds : null, userKey: req.userId });
    if (!r.ok) return res.status(r.reason === 'GPS_OUT' || r.reason === 'NO_POSITION' ? 409 : 503).json({ error: r.reason });
    res.json({ status: r.status, fallback: r.fallback === true, mission: r.mission, place: publicPlace(place) });
  });

  router.post('/mission/submit', big, off('mission'), async (req, res) => {
    const { ticketId, answer, imageBase64, position, sim } = req.body ?? {};
    if (typeof ticketId !== 'string' || !ID.test(ticketId)) return bad(res);
    if (position !== undefined && !isPos(position)) return bad(res);
    // sim: 개발용 걷기 시뮬레이션 표시. 서버가 MISSION_SIM_ALLOWED=1일 때만 의미가 있다 (mission/agent.js simPhoto)
    const r = await agents.mission.submit({ ticketId, submission: { answer, imageBase64, position, sim: sim === true }, userKey: req.userId });
    if (!r.ok) return res.status(r.reason === 'NO_TICKET' ? 404 : 409).json({ error: r.reason });
    res.json({ status: r.status, code: r.code ?? null, stamp: r.stamp ? { id: r.stamp.stampId } : null, submitsLeft: r.submitsLeft ?? null });
  });

  router.post('/mission/hint', small, off('mission'), async (req, res) => {
    const { ticketId } = req.body ?? {};
    if (typeof ticketId !== 'string' || !ID.test(ticketId)) return bad(res);
    const r = await agents.mission.hint({ ticketId, userKey: req.userId });
    if (!r.ok) return res.status(r.reason === 'NO_TICKET' ? 404 : 409).json({ error: r.reason });
    res.json({ hint: r.hint });
  });

  router.post('/mission/replay', small, off('mission'), async (req, res) => {
    const { ticketId } = req.body ?? {};
    if (typeof ticketId !== 'string' || !ID.test(ticketId)) return bad(res);
    const r = await agents.mission.replay({ ticketId, userKey: req.userId });
    if (!r.ok) return res.status(r.reason === 'NO_TICKET' ? 404 : 409).json({ error: r.reason });
    res.json({ task: r.task });
  });

  // ---- 하랑이와 이야기하기 ----
  router.post('/chat', small, off('chat'), async (req, res) => {
    const { question, placeIds } = req.body ?? {};
    if (typeof question !== 'string' || question.length === 0 || question.length > 500) return bad(res);
    if (placeIds !== undefined && !(Array.isArray(placeIds) && placeIds.length <= 5 && placeIds.every((i) => typeof i === 'string' && ID.test(i)))) return bad(res);
    const loaded = await placeLoader();
    const places = loaded.ok ? loaded.places.filter((p) => (placeIds ?? []).includes(p.id)) : [];
    const r = await agents.chat({ question, places, allPlaces: loaded.ok ? loaded.places : places, rulesText: GAME_RULES });
    res.json({ reply: r.reply, kind: r.kind, sources: r.sources ?? [] });
  });

  // ---- 지휘자 (tool calling): 말 하나를 받아 알맞은 에이전트를 부른다. AGENT_TALK=on일 때만 켠다 ----
  // 계정은 로그인에서, 장소는 서버 목록에서 가져온다. 위치와 사진은 코드가 에이전트에만 넘긴다.
  router.post('/talk', big, async (req, res) => {
    if (!orchestrator) return res.status(503).json({ error: 'AGENT_OFF' });
    const input = readTalk(req.body);
    if (!input) return bad(res);
    const loaded = await placeLoader();
    if (!loaded.ok) return res.status(503).json({ error: 'PLACES_UNAVAILABLE' });
    const places = input.context.placeIds.map((id) => loaded.places.find((p) => p.id === id)).filter(Boolean);
    const context = { ...input.context, placeIds: places.map((p) => p.id) };
    const request = { ...input, context, places, allPlaces: loaded.places, userKey: req.userId };
    if (req.body?.stream !== true) {
      res.json(await orchestrator(request));
      return;
    }
    // 생각 과정 보여 주기: 단계가 생길 때마다 한 줄씩 보내고(NDJSON), 마지막 줄에 결과를 보낸다.
    //   단계 줄: { type: 'step', phase, agent, node, attempt, ok?, code?, ms? }  (agents/common/progress.js)
    //   결과 줄: { type: 'done', body }  (출구 검사를 거친 값, stream이 아닐 때의 응답과 같다)  |  { type: 'error', error }
    res.status(200);
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    const line = (obj) => {
      if (!res.writableEnded) res.write(`${JSON.stringify(obj)}
`);
    };
    try {
      const body = await withProgress(line, () => orchestrator(request));
      line({ type: 'done', body: cleanOutput(body) });
    } catch {
      line({ type: 'error', error: 'SERVER' }); // 원본 에러는 보내지 않는다
    }
    res.end();
  });

  // ---- 도장과 기록 ----
  router.get('/stamps', async (req, res) => {
    res.json({ stamps: await stores.stamp.listStamps(req.userId) });
  });

  // 일기: 방문 사실은 서버 장부(도장)로 정한다. 이용자가 보낸 값은 장소 id와 길 이름·날짜뿐이다.
  router.post('/diary', small, off('diary'), async (req, res) => {
    const { courseTitle, date, placeIds, tripRef } = req.body ?? {};
    if (typeof courseTitle !== 'string' || courseTitle.length > 40 || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) return bad(res);
    if (!(Array.isArray(placeIds) && placeIds.length >= 1 && placeIds.length <= 7 && placeIds.every((i) => typeof i === 'string' && ID.test(i)))) return bad(res);
    const loaded = await placeLoader();
    if (!loaded.ok) return res.status(503).json({ error: 'PLACES_UNAVAILABLE' });
    const stamps = await stores.stamp.listStamps(req.userId);
    const walked = placeIds.map((id) => loaded.places.find((p) => p.id === id)).filter(Boolean);
    const visits = walked.map((p) => {
      const s = stamps.find((x) => x.placeId === p.id);
      return { placeName: p.name, stamped: Boolean(s), quizPassed: s?.kind === 'quiz' ? true : null };
    });
    if (visits.length === 0) return bad(res);
    const r = await agents.diary({ courseTitle, date, visits, places: walked }); // 걸은 장소의 근거로 쓴다 (RAG)
    if (!r.ok) return res.status(422).json({ error: r.reason ?? 'DIARY_FAILED' });
    await stores.diary.save({ userKey: req.userId, tripRef: typeof tripRef === 'string' ? tripRef.slice(0, 60) : null, text: r.text, source: r.source });
    res.json({ text: r.text, source: r.source, sources: r.sources ?? [] });
  });

  // 여행 카드: 여행(tripRef) 하나에 한 장. 완주할 때 앱이 부르고, 카드 화면이 같은 요청으로 결과를 받는다 (2026-12-02 사용자 결정).
  //   이미 있으면 저장된 카드를 그대로 돌려준다 (새로 그리지 않는다). 그리는 중이면 그 작업이 끝나길 같이 기다린다.
  //   tripRef는 앱이 여행을 시작할 때 만든 임시 번호다. 여행 표(trips)가 생기면 trips.id로 바꾼다 [결정 필요: B-2].
  const making = new Map(); // `${userId}:${tripRef}` → Promise (서버 한 대 기준. 여러 대면 DB 고유 제약 agent_cards_trip_once가 막는다)
  router.post('/card', small, off('card'), async (req, res) => {
    const { tripRef, courseTitle = '', courseTheme = '', date, placeIds } = req.body ?? {};
    if (!isId(tripRef) || typeof courseTitle !== 'string' || courseTitle.length > 40 || typeof courseTheme !== 'string' || courseTheme.length > 20) return bad(res);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || !(Array.isArray(placeIds) && placeIds.length >= 1 && placeIds.length <= 7 && placeIds.every(isId))) return bad(res);
    const send = (c) => res.json({ card: { caption: c.caption, source: c.source, image: c.image ?? null } });

    const have = await stores.card.findTrip(req.userId, tripRef);
    if (have) return send(have);
    const key = `${req.userId}:${tripRef}`;
    if (!making.has(key)) {
      const job = (async () => {
        const loaded = await placeLoader();
        const places = loaded.ok ? placeIds.map((id) => loaded.places.find((p) => p.id === id)).filter(Boolean) : [];
        if (places.length === 0) return { ok: false, reason: 'NO_PLACE' };
        const r = await agents.card({ courseTitle, courseTheme, date, places: places.map((p) => ({ name: p.name, caution: p.caution })) }, { actorKey: req.userId });
        if (!r.ok) return r;
        try {
          await stores.card.save({ userKey: req.userId, tripRef, placeId: null, card: r.card });
        } catch {
          // 다른 서버가 같은 여행 카드를 먼저 저장했다 (고유 제약). 그 카드를 돌려준다.
          const again = await stores.card.findTrip(req.userId, tripRef);
          if (again) return { ok: true, card: again };
        }
        return r;
      })().finally(() => making.delete(key));
      making.set(key, job);
    }
    const r = await making.get(key);
    if (!r.ok) return res.status(422).json({ error: r.reason ?? 'CARD_FAILED' });
    send(r.card);
  });

  return router;
}
