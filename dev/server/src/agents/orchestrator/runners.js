import { trackProgress } from '../common/progress.js';
import { decideMode } from '../../rules/decide_mode.js';
import { briefingFor, composeMany, koreaClock } from '../../routes/recommend.js';
import { GAME_RULES } from '../chat/game_rules.js';
import { KST_OFFSET_MS } from '../common/config.js';

// 도구가 실제로 부르는 부분: 요청에서 필요한 값을 만들어 기존 에이전트를 부른다 (routes/agents.js와 같은 규칙).
//   각 실행기: async (args, request) → { ok: true, data } | { ok: false, error }
//   사용자 위치(request.position)는 날씨·도착 계산에만 쓰고 결과에 담지 않는다.
const ok = (data) => ({ ok: true, data });
const fail = (error) => ({ ok: false, error });
// 코스 결과의 장소: 앱에 보여 줄 공개 필드만 고른다 (좌표는 넣지 않는다. ai/compose_route.js toPublicPlace와 같은 칸).
const coursePlace = (p) => ({
  id: p.id, name: p.name, district: p.district ?? null, type: p.type ?? null, zone: p.zone ?? null,
  hoursText: p.hoursText ?? null, caution: p.caution ?? null, address: p.address ?? null,
});

// 코스 결과의 길 한 개 (앱의 길 카드 값). 장소별 이유는 장소마다 붙이고 placeReasons로도 둔다.
function courseRoute(r) {
  const why = new Map((r.placeReasons ?? []).map((x) => [x.placeId, x]));
  return {
    picker: r.picker ?? 'ai', title: r.title, reason: r.reason,
    durationMin: r.durationMin ?? null, durationBasis: r.durationBasis ?? null, orderBasis: r.orderBasis ?? null, isNew: r.isNew !== false,
    places: r.places.map((p) => ({ ...coursePlace(p), reason: why.get(p.id)?.reason ?? null, sources: why.get(p.id)?.sources ?? [] })),
    placeReasons: (r.placeReasons ?? []).map((x) => ({ placeId: x.placeId, reason: x.reason ?? null, sources: x.sources ?? [] })),
  };
}

// profileStore: 이용자 프로필(나이대)을 읽는다 { find(userId) }. 없거나 실패하면 나이대 없이 코스를 만든다.
// harangiLine: 하랑이 "오늘의 길" 브리핑 (있으면 briefing: true일 때 길마다 붙인다). /recommend와 같은 함수.
// topicSearch: 대화 중 주제 웹 검색 (search/tavily.js createTopicWebSearch). 없으면 웹 검색 도구는 AGENT_OFF로 답한다.
export function createRunners({ agents, stores, weatherService, composeRoute = null, profileStore = null, harangiLine = null, topicSearch = null, now = () => new Date() }) {
  const kstDate = () => new Date(now().getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
  const findPlace = (request, id) => (request.places ?? []).find((p) => p.id === id) ?? null;
  const stampsOf = (request) => stores.stamp.listStamps(request.userKey);

  return {
    // theme은 도구가 정해 넣는다 (history_course → history). placeCount는 이용자가 말했을 때만 온다.
    // count·exclude·briefing은 앱의 칩(command)만 보낸다: 후보 길 count개(최대 3), 이미 본 장소 빼기, 브리핑 붙이기.
    // 길 여러 개는 /recommend와 같은 함수(composeMany)로 만든다. 결과의 맨 위 값은 첫 길이고, routes에 전부 담는다.
    async course({ theme, companion, placeCount, count = 1, exclude = [], briefing = false }, request) {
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
      const clock = koreaClock(now());
      const temperatureC = weather.status === 'ok' ? (weather.apparentTemperatureC ?? weather.temperatureC) : undefined;
      const made = await composeMany(composeRoute, {
        mode,
        places: request.allPlaces ?? request.places ?? [],
        context: clock,
        prefs: { theme, companion: companion ?? 'solo', ...(ageGroup ? { ageGroup } : {}) },
        start: request.position,
        temperatureC,
        placeCount,
        refresh: exclude.length > 0,
        exclude,
      }, Math.min(3, Math.max(1, count)));
      if (!made.ok) return fail(made.reason ?? 'COURSE_FAILED');
      // 앱의 길 카드에 필요한 값을 함께 돌려준다: 방문 순서대로 놓인 공개 장소 필드(좌표 없음), 소요 시간, 장소별 이유·출처.
      const routes = await Promise.all(made.routes.map(async (r) => {
        const out = courseRoute(r);
        if (briefing && harangiLine) out.briefing = await trackProgress({ agent: 'course', node: 'briefing' }, () => briefingFor(harangiLine, { mode, hour: clock.hour, temperatureC, theme, route: r }), (b) => ({ ok: b !== null }));
        return out;
      }));
      return ok({ mode, ...routes[0], routes });
    },

    async mission({ action, placeId, kind }, request) {
      const agent = agents.mission;
      if (!agent) return fail('AGENT_OFF');
      if (action === 'start') {
        const place = findPlace(request, placeId);
        if (!place) return fail('NEED_PLACE');
        if (!request.position) return fail('NEED_POSITION');
        // 종류는 미션 에이전트가 장소 값으로 정하고 무작위로 고른다 (코드).
        // kind: 앱 개발 모드(시연 촬영)가 원한 종류. 에이전트는 개발 스위치(MISSION_SIM_ALLOWED=1)가 켜져 있을 때만 따른다.
        const r = await agent.start({ place, position: request.position, userKey: request.userKey, preferKind: kind ?? null });
        return r.ok ? ok({ action, mission: r.mission, place: { id: place.id, name: place.name } }) : fail(r.reason);
      }
      const ticketId = request.context?.ticketId;
      if (!ticketId) return fail('NO_MISSION');
      const r = await agent[action]({ ticketId, userKey: request.userKey });
      if (!r.ok) return fail(r.reason);
      return ok(action === 'hint' ? { action, hint: r.hint } : { action, task: r.task });
    },

    async submit({ ticketId, answer, imageBase64, sim }, request) {
      const agent = agents.mission;
      if (!agent) return fail('AGENT_OFF');
      const r = await agent.submit({ ticketId, submission: { answer, imageBase64, position: request.position, sim: sim === true }, userKey: request.userKey });
      if (!r.ok) return fail(r.reason);
      return ok({ status: r.status, code: r.code ?? null, stamp: r.stamp ? { id: r.stamp.stampId } : null, submitsLeft: r.submitsLeft ?? null });
    },

    async talk({ question, placeId }, request) {
      if (!agents.chat) return fail('AGENT_OFF');
      const one = findPlace(request, placeId);
      const routePlaces = request.places ?? [];
      // "여기"는 장소가 하나로 정해질 때만 그 장소다. 길 전체 목록의 첫 장소는 지금 있는 곳이 아닐 수 있다 (2026-12-04 점검 루프).
      const here = one ? [one] : (routePlaces.length === 1 ? routePlaces : []);
      // 미션 중에는 앱이 보낸 장소(퀴즈 중인 장소는 앱이 뺀다)에서만 이름을 찾는다. 전체 장소에서 찾으면 퀴즈 장소 근거가 답으로 샌다.
      const named = request.context?.ticketId ? routePlaces : (request.allPlaces ?? routePlaces);
      const r = await agents.chat({ question, places: here, allPlaces: [...here, ...named], rulesText: GAME_RULES });
      return ok({ reply: r.reply, kind: r.kind, sources: r.sources ?? [] });
    },

    // 웹 검색: 지휘자가 정한 검색어로 찾아 결과 글을 돌려준다. AI는 이 글을 근거로 답한다 (근거에 없는 숫자는 답 검증에서 막힌다).
    //   detail: 생각 과정에 보일 한 줄 (검색어·건수·첫 출처 사이트). 이용자 위치·계정은 쓰지 않는다.
    async search({ query }) {
      if (!topicSearch) return fail('AGENT_OFF');
      const { query: q, results } = await topicSearch(query);
      const host = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
      const first = results[0] ? host(results[0].url) : '';
      const detail = results.length > 0 ? `'${q}' · ${results.length}건 · ${first}${results.length > 1 ? ' 외' : ''}` : `'${q}' · 찾은 글 없음`;
      return {
        ok: true,
        data: { query: q, found: results.length, results: results.map((r, i) => ({ id: `W${i + 1}`, official: r.official, text: r.text, url: r.url })) },
        detail,
      };
    },

    // 일기: 방문 사실은 서버 도장 장부로 정한다.
    async diary(_args, request) {
      if (!agents.diary) return fail('AGENT_OFF');
      const places = request.places ?? [];
      if (places.length === 0) return fail('NEED_PLACE');
      const stamps = await stampsOf(request);
      const visits = places.map((p) => {
        const s = stamps.find((x) => x.placeId === p.id);
        return { placeName: p.name, stamped: Boolean(s), quizPassed: s?.kind === 'quiz' ? true : null };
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
