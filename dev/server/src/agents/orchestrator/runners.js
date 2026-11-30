import { decideMode } from '../../rules/decide_mode.js';
import { koreaClock } from '../../routes/recommend.js';
import { GAME_RULES } from '../chat/game_rules.js';
import { KST_OFFSET_MS } from '../common/config.js';

// 도구가 실제로 부르는 부분: 요청에서 필요한 값을 만들어 기존 에이전트를 부른다 (routes/agents.js와 같은 규칙).
//   각 실행기: async (args, request) → { ok: true, data } | { ok: false, error }
//   사용자 위치(request.position)는 날씨·도착 계산에만 쓰고 결과에 담지 않는다.
const ok = (data) => ({ ok: true, data });
const fail = (error) => ({ ok: false, error });

// profileStore: 이용자 프로필(나이대)을 읽는다 { find(userId) }. 없거나 실패하면 나이대 없이 코스를 만든다.
export function createRunners({ agents, stores, weatherService, composeRoute = null, profileStore = null, now = () => new Date() }) {
  const kstDate = () => new Date(now().getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
  const findPlace = (request, id) => (request.places ?? []).find((p) => p.id === id) ?? null;
  const stampsOf = (request) => stores.stamp.listStamps(request.userKey);

  return {
    // theme은 도구가 정해 넣는다 (history_course → history). placeCount는 이용자가 말했을 때만 온다.
    async course({ theme, companion, placeCount }, request) {
      if (!composeRoute) return fail('AGENT_OFF');
      if (!request.position) return fail('NEED_POSITION');
      let ageGroup;
      try {
        ageGroup = (await profileStore?.find(request.userKey))?.ageGroup ?? undefined; // 나이대만 쓴다 (닉네임은 쓰지 않는다)
      } catch {
        ageGroup = undefined; // 프로필을 못 읽어도 코스는 만든다
      }
      const weather = await weatherService.getWeather(request.position);
      const { mode } = decideMode(weather);
      const r = await composeRoute({
        mode,
        places: request.allPlaces ?? request.places ?? [],
        context: koreaClock(now()),
        prefs: { theme, companion: companion ?? 'solo', ...(ageGroup ? { ageGroup } : {}) },
        start: request.position,
        temperatureC: weather.status === 'ok' ? (weather.apparentTemperatureC ?? weather.temperatureC) : undefined,
        placeCount,
      });
      if (!r.ok) return fail(r.reason ?? 'COURSE_FAILED');
      const why = new Map((r.placeReasons ?? []).map((x) => [x.placeId, x]));
      return ok({
        mode, title: r.title, reason: r.reason, durationMin: r.durationMin,
        places: r.places.map((p) => ({ id: p.id, name: p.name, reason: why.get(p.id)?.reason ?? null, sources: why.get(p.id)?.sources ?? [] })),
      });
    },

    async mission({ action, placeId }, request) {
      const agent = agents.mission;
      if (!agent) return fail('AGENT_OFF');
      if (action === 'start') {
        const place = findPlace(request, placeId);
        if (!place) return fail('NEED_PLACE');
        if (!request.position) return fail('NEED_POSITION');
        // 종류는 미션 에이전트가 장소 값으로 정하고 무작위로 고른다 (코드).
        const r = await agent.start({ place, position: request.position, userKey: request.userKey });
        return r.ok ? ok({ action, mission: r.mission, place: { id: place.id, name: place.name } }) : fail(r.reason);
      }
      const ticketId = request.context?.ticketId;
      if (!ticketId) return fail('NO_MISSION');
      const r = await agent[action]({ ticketId, userKey: request.userKey });
      if (!r.ok) return fail(r.reason);
      return ok(action === 'hint' ? { action, hint: r.hint } : { action, task: r.task });
    },

    async submit({ ticketId, answer, imageBase64 }, request) {
      const agent = agents.mission;
      if (!agent) return fail('AGENT_OFF');
      const r = await agent.submit({ ticketId, submission: { answer, imageBase64, position: request.position }, userKey: request.userKey });
      if (!r.ok) return fail(r.reason);
      return ok({ status: r.status, code: r.code ?? null, stamp: r.stamp ? { id: r.stamp.stampId } : null, submitsLeft: r.submitsLeft ?? null });
    },

    async talk({ question, placeId }, request) {
      if (!agents.chat) return fail('AGENT_OFF');
      const one = findPlace(request, placeId);
      const r = await agents.chat({ question, places: one ? [one] : (request.places ?? []), allPlaces: request.allPlaces ?? request.places ?? [], rulesText: GAME_RULES });
      return ok({ reply: r.reply, kind: r.kind, sources: r.sources ?? [] });
    },

    // 일기: 방문 사실은 서버 도장 장부로 정한다.
    async diary(_args, request) {
      if (!agents.diary) return fail('AGENT_OFF');
      const places = request.places ?? [];
      if (places.length === 0) return fail('NEED_PLACE');
      const stamps = await stampsOf(request);
      const visits = places.map((p) => {
        const s = stamps.find((x) => x.placeId === p.id);
        return { placeName: p.name, stamped: Boolean(s), quizPassed: s ? s.kind === 'quiz' : null };
      });
      const courseTitle = request.context?.courseTitle ?? '오늘의 길';
      const r = await agents.diary({ courseTitle, date: kstDate(), visits, places }); // 걸은 장소의 근거로 쓴다 (RAG)
      if (!r.ok) return fail(r.reason ?? 'DIARY_FAILED');
      await stores.diary.save({ userKey: request.userKey, tripRef: null, text: r.text, source: r.source });
      return ok({ text: r.text, source: r.source, sources: r.sources ?? [] });
    },

    async card({ placeId }, request) {
      if (!agents.card) return fail('AGENT_OFF');
      const place = findPlace(request, placeId);
      if (!place) return fail('NEED_PLACE');
      const stamp = (await stampsOf(request)).find((s) => s.placeId === placeId);
      const r = await agents.card({ courseTheme: request.context?.theme ?? '', date: kstDate(), result: { placeName: place.name, kind: stamp?.kind ?? 'photo', passed: Boolean(stamp), caution: place.caution } });
      if (!r.ok) return fail(r.reason ?? 'CARD_FAILED');
      await stores.card.save({ userKey: request.userKey, tripRef: null, placeId, card: r.card });
      const c = r.card;
      return ok({ card: { placeName: c.placeName, caption: c.caption, stamp: c.stamp, date: c.date, source: c.source, image: c.image ?? null } });
    },
  };
}
