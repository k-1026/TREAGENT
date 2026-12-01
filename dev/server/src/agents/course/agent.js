import { Annotation, StateGraph, START, END } from '@langchain/langgraph';
import { AgentError } from '../common/errors.js';
import { callLlm } from '../common/llm_call.js';
import { createBudget } from '../common/budget.js';
import { AGENT_LIMITS } from '../common/config.js';
import { COURSE_LIMITS, PROMPT_VERSION, clampPlaceCount } from './config.js';
import { pickProfile, COURSE_THEMES } from './profiles.js';
import { clean } from './tools.js';
import { buildEvidence } from './evidence.js';
import { themePrompt } from './prompts.js';
import { bestOrder } from './order.js';
import { checkPicks, checkRoute } from './checker.js';
import { checkDraft } from './validator.js';

// 코스 설계 에이전트 (구조 변경 2026-11-30, 사용자 결정):
//   후보·근거 준비(코드) → 테마 AI(역사·문화·자연 중 부른 하나만) → 순서 정하기(코드) → 확인(코드) → 끝
//   확인에서 거부되면 사유를 안내해 같은 테마 AI가 다시 고른다. 상한을 다 쓰면 대체 코스.
// 원칙: AI는 장소를 고르고 이유를 쓴다. 순서·영업·걷는 시간·근거 검사는 코드가 하고, AI는 이를 뒤집지 못한다. 평가자(LLM)는 없다.
//
// 결과 source:
//   'agent'      에이전트가 만든 코스 (outcome: normal)
//   'substitute' 되돌이 상한을 다 써서 대체 코스를 냈다 (outcome: substitute)
//   'failed'     LLM·예산·시간 문제 등으로 막혔다. 호출하는 쪽이 기존 길 구성으로 내려간다 (outcome: fallback)

const State = Annotation.Root({
  profile: Annotation(),
  evidence: Annotation(), // [{ id, placeId, text, source }]
  draft: Annotation(), // 테마 AI의 답 { keyword, summary, places }
  ordered: Annotation(), // 순서 정하기 결과 { places, legsMin, walkMin, basis }
  excluded: Annotation(), // 확인에서 거부되어 다음 선택에서 뺀 장소 id들
  attempts: Annotation(), // 테마 AI를 부른 횟수
  feedback: Annotation(), // 직전 거부 사유 (다음 테마 AI 프롬프트에 안내로 붙는다)
  route: Annotation(),
  source: Annotation(),
});

const NOOP_RUN = { id: null, step: (meta, fn) => fn(), finish: async () => {}, flush: async () => {} };

// llms: { history, culture, nature }  각각 async ({ system, user }, { signal }) => ({ value, usage })
// walkTime: async (a, b) => 도보 분 | null (장소 좌표만 받는다). 없으면 추정식을 쓴다.
// loadStories: async () => Map(장소 id → 확인된 이야기 문장들). 없으면 DB 값만 근거로 쓴다.
// webSearch: async ({ id, name }) => [{ url, text }] 공식 사이트 웹 검색 (search/tavily.js). 없거나 실패하면 웹 근거 없이 만든다.
// recorder: createRecorder(...) 결과. 없으면 기록하지 않는다 (테스트).
export function createCourseAgent({
  llms,
  walkTime = null,
  loadStories = async () => new Map(),
  webSearch = null,
  recorder = null,
  limits = AGENT_LIMITS,
  courseLimits = COURSE_LIMITS,
  makeBudget = () => createBudget({ maxCalls: limits.maxLlmCalls, deadlineMs: limits.deadlineMs }),
}) {
  // input: { mode, theme, ageGroup, companion, hour, dayOfWeek, temperatureC, candidates(좌표 포함), placeCount, start(내 위치) }
  //   좌표와 내 위치는 서버 안에서만 쓴다. AI 입력과 실행 기록에는 넣지 않는다.
  // substitute: 대체 코스 { title, placeIds, reason } (규칙으로 고른 코스. 호출하는 쪽이 만든다)
  return async function runCourseAgent(input, { substitute, actorKey = null } = {}) {
    const run = recorder ? recorder.startRun({ agent: 'course', actorKey }) : NOOP_RUN;
    const budget = makeBudget();
    const { candidates } = input;
    const context = { hour: input.hour, dayOfWeek: input.dayOfWeek };
    const count = Math.min(clampPlaceCount(input.placeCount), candidates.length);
    const llmInput = { mode: input.mode, theme: input.theme, ageGroup: input.ageGroup, companion: input.companion, hour: input.hour, temperatureC: input.temperatureC };
    const byId = new Map(candidates.map((p) => [p.id, p]));

    // 코드 노드 한 단계. fn은 { ok, code, ... }를 돌려주고, ok가 아니면 fail로 기록한다.
    const codeStep = (node, attempt, summary, fn, toOutput = () => null) =>
      run.step(
        { node, kind: 'code', attempt, summary, toRecord: (r) => ({ verdict: r.ok ? 'pass' : 'fail', reasonCode: r.code ?? null, output: toOutput(r) }) },
        fn,
      );

    const prepare = () =>
      codeStep('prepare', 1, { theme: input.theme, candidates: candidates.length, placeCount: count }, async () => {
        const profile = pickProfile(input.theme);
        let stories = new Map();
        try {
          stories = await loadStories();
        } catch {
          stories = new Map(); // 이야기 문장이 없어도 DB 값만으로 코스를 만든다
        }
        // 웹 검색: 장소 이름만 보낸다 (좌표 없음). 장소마다 따로 실패할 수 있고, 실패한 장소는 웹 근거 없이 간다.
        const web = new Map();
        if (webSearch) {
          await Promise.all(candidates.map(async (p) => {
            try {
              web.set(p.id, await webSearch({ id: p.id, name: p.name }));
            } catch {
              web.set(p.id, []);
            }
          }));
        }
        const evidence = buildEvidence({ candidates, profile, stories, web, maxChars: courseLimits.evidenceMaxChars });
        return { ok: true, profile, evidence };
      }, (r) => ({ evidence: r.evidence.length, stories: r.evidence.filter((e) => e.source === 'story').length, web: r.evidence.filter((e) => e.source === 'web').length })).then((r) => ({
        profile: r.profile,
        evidence: r.evidence,
      }));

    // 테마 AI (부른 테마의 노드 하나만 실행된다)
    const themeNode = (theme) => async (state) => {
      const attempt = state.attempts + 1;
      const pool = candidates.filter((p) => !state.excluded.includes(p.id));
      const prompt = themePrompt({ input: llmInput, profile: state.profile, evidence: state.evidence, candidates: pool, count, retry: state.feedback });
      const r = await run.step(
        {
          node: theme,
          kind: 'llm',
          attempt,
          prompt,
          summary: { pool: pool.length, excluded: state.excluded.length, placeCount: count },
          toRecord: (x) => ({
            output: { placeIds: Array.isArray(x.value?.places) ? x.value.places.map((p) => p?.placeId) : null, keyword: x.value?.keyword ?? null },
            llmCalls: 1,
            model: llms[theme]?.model ?? null,
            promptVersion: PROMPT_VERSION,
            inputTokens: x.usage?.inputTokens ?? null,
            outputTokens: x.usage?.outputTokens ?? null,
            totalTokens: x.usage?.totalTokens ?? null,
          }),
        },
        () => callLlm({ llm: llms[theme], input: prompt, budget, timeoutMs: limits.llmTimeoutMs }),
      );
      return { draft: r.value, attempts: attempt, feedback: null, ordered: null };
    };

    // 순서 정하기(코드): 고른 장소 검사 → 걷는 시간 합이 가장 짧은 순서
    const order = async (state) => {
      const r = await codeStep('order', state.attempts, { placeCount: count }, async () => {
        const picked = checkPicks({ draft: state.draft, candidates, count });
        if (!picked.ok) return picked;
        const ordered = await bestOrder({ places: picked.placeIds.map((id) => byId.get(id)), start: input.start, walkTime, ageGroup: input.ageGroup });
        return { ok: true, ordered };
      }, (x) => (x.ok ? { placeIds: x.ordered.places.map((p) => p.id), walkMin: x.ordered.walkMin, basis: x.ordered.basis } : null));
      return r.ok ? { ordered: r.ordered } : { ordered: null, feedback: r.code };
    };

    // 확인(코드): 영업 → 걷는 시간 상한 → 문장(근거 번호·금칙어·길이·숫자)
    const checker = async (state) => {
      const ids = state.ordered.places.map((p) => p.id);
      const r = await codeStep('checker', state.attempts, { placeIds: ids }, async () => {
        const route = checkRoute({ ordered: state.ordered.places, legsMin: state.ordered.legsMin, context, limits: courseLimits });
        if (!route.ok) return route;
        return checkDraft({ draft: state.draft, placeIds: ids, candidates, evidence: state.evidence, mode: input.mode, theme: input.theme });
      }, (x) => (x.ok ? { title: x.route.title } : { bad: x.badPlaceIds ?? [] }));
      if (r.ok) return { route: r.route, feedback: null };
      return { route: null, feedback: r.code, excluded: [...new Set([...state.excluded, ...(r.badPlaceIds ?? [])])] };
    };

    const substituteNode = async () => {
      await codeStep('substitute', 1, { placeIds: substitute?.placeIds ?? [] }, async () => ({ ok: true }), () => ({ title: substitute?.title ?? null }));
      return { route: substitute, source: 'substitute' };
    };

    const max = limits.maxLoopAttempts;
    const retryOr = (state) => (state.attempts < max && candidates.filter((p) => !state.excluded.includes(p.id)).length >= count ? state.profile.theme : 'substitute');
    const graph = new StateGraph(State).addNode('prepare', prepare);
    for (const theme of COURSE_THEMES) graph.addNode(theme, themeNode(theme)).addEdge(theme, 'order');
    graph
      .addNode('order', order)
      .addNode('checker', checker)
      .addNode('substitute', substituteNode)
      .addEdge(START, 'prepare')
      .addConditionalEdges('prepare', (s) => s.profile.theme) // 부른 테마의 AI 하나만
      .addConditionalEdges('order', (s) => (s.ordered ? 'checker' : retryOr(s)))
      .addConditionalEdges('checker', (s) => (s.route ? END : retryOr(s)))
      .addEdge('substitute', END);
    const compiled = graph.compile();

    try {
      if (count === 0) throw new AgentError('NO_CANDIDATE');
      const out = await compiled.invoke({ excluded: [], attempts: 0, feedback: null, route: null, source: null });
      if (out.source === 'substitute') {
        run.finish({ outcome: 'substitute', fallbackReason: 'ATTEMPTS_EXHAUSTED' });
        return { source: 'substitute', route: substitute, runId: run.id, attempts: out.attempts };
      }
      run.finish({ outcome: 'normal' });
      return {
        source: 'agent',
        route: out.route, // placeIds는 순서 정하기가 정한 방문 순서
        durationBasis: out.ordered.basis,
        walkMin: out.ordered.walkMin,
        runId: run.id,
        attempts: out.attempts,
      };
    } catch (err) {
      const code = typeof err?.code === 'string' ? err.code : 'ERROR';
      run.finish({ outcome: 'fallback', fallbackReason: clean(code) });
      return { source: 'failed', reason: code, runId: run.id };
    }
  };
}
