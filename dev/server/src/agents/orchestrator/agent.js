import { reportProgress } from '../common/progress.js';
import { Annotation, StateGraph, START, END } from '@langchain/langgraph';
import { ToolNode } from '@langchain/langgraph/prebuilt';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { validateLine } from '../../ai/harangi_validate.js';
import { isDanger, SAFETY_REPLY, FIXED_REPLY } from '../chat/agent.js';
import { createAgentTools, runCommand } from './tools.js';
import { SYSTEM_PROMPT, buildUserMessage, REPLY_MAX, isInjection, INJECTION_REPLY } from './prompt.js';

// 지휘자: 안전 점검(코드) → 지시 바꾸기 감지(코드) → 하랑이(AI) ⇄ 도구(기존 에이전트, 한 번에 도구 수 상한) → 답 검증(코드).
// 사진·퀴즈 답 제출은 AI를 거치지 않고 코드가 바로 미션 판정으로 보낸다.
// maxToolsPerTurn: AI가 한 번에 고를 수 있는 서로 다른 도구 수. 넘으면 그 호출을 모두 버린다 (지시 주입 방어, 2026-12-01).
export const ORCH_LIMITS = Object.freeze({ maxToolRounds: 3, maxToolsPerTurn: 2, llmTimeoutMs: 15000, deadlineMs: 25000 }); // 임시값 [결정 필요]

// 도구 개수 확인(코드): 한 답에서 서로 다른 도구를 상한보다 많이 고르면 true.
export const tooManyTools = (toolCalls, max) => new Set((toolCalls ?? []).map((c) => c.name)).size > max;

// 틀 문장 (창작 임시값, 팀 확정 전).
const SUBMIT_REPLY = { stamped: '앗싸, 도장을 받았어요!', retry: '앗, 다시 한 번 해 볼까요?', held: '음, 이번 도장은 잠시 보류됐어요.' };
const ERROR_REPLY = {
  NEED_POSITION: '음, 위치를 알려 주면 이어서 할 수 있어요.',
  NEED_PLACE: '음, 어느 장소인지 알려 주세요.',
  NOT_IN_LIST: '어라, 지금 길에 없는 장소예요.',
  NO_MISSION: '어라, 지금 진행 중인 미션이 없어요.',
  GPS_OUT: '음, 장소에 조금 더 가까이 가면 시작할 수 있어요.',
};

// 도구 결과만으로 만드는 답. AI의 답을 쓸 수 없을 때 쓴다.
function templateReply(results) {
  const r = results.filter((x) => x.ok).at(-1);
  if (!r) return ERROR_REPLY[results.at(-1)?.error] ?? FIXED_REPLY;
  const d = r.data ?? {};
  if (r.tool.endsWith('_course')) return `우와, ${d.title} 길을 골랐어요!`;
  return d.reply ?? d.text ?? d.hint ?? d.task ?? d.mission?.task ?? d.card?.caption ?? FIXED_REPLY;
}

const textOf = (message) => {
  const c = message?.content;
  if (typeof c === 'string') return c;
  return Array.isArray(c) ? c.map((p) => (typeof p === 'string' ? p : (p?.text ?? ''))).join('') : '';
};
const numbersIn = (s) => (String(s).match(/\d+/g) ?? []).map((n) => String(Number(n)));

// 답 검증(코드): 말투·길이·금칙어, 그리고 숫자는 도구 결과에 있는 것만.
function checkReply(text, evidence) {
  const line = validateLine(text, { maxLength: REPLY_MAX });
  if (!line.ok) return { ok: false };
  const allowed = new Set(numbersIn(evidence));
  return numbersIn(line.text).every((n) => allowed.has(n)) ? { ok: true, text: line.text } : { ok: false };
}

const State = Annotation.Root({
  messages: Annotation({ reducer: (a, b) => a.concat(b), default: () => [] }),
  rounds: Annotation(),
  failed: Annotation(),
  reply: Annotation(),
  kind: Annotation(),
});

function buildGraph({ model, tools, results, limits, deadline }) {
  const call = model(tools);
  const toolNode = new ToolNode(tools);

  async function agent(state) {
    const ms = Math.min(limits.llmTimeoutMs, deadline - Date.now());
    if (ms <= 0) return { failed: true };
    const signal = AbortSignal.timeout(ms);
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('TIMEOUT')), ms);
    });
    // 생각 과정 알림: 하랑이(AI)가 할 일을 고르는 단계
    const t0 = Date.now();
    reportProgress({ phase: 'start', agent: 'talk', node: 'think', attempt: state.rounds + 1 });
    try {
      const msg = await Promise.race([call(state.messages, { signal }), timeout]);
      if (tooManyTools(msg?.tool_calls, limits.maxToolsPerTurn ?? ORCH_LIMITS.maxToolsPerTurn)) {
        // 도구를 한꺼번에 많이 고르면 하나도 실행하지 않고 틀 답으로 내린다
        reportProgress({ phase: 'end', agent: 'talk', node: 'think', attempt: state.rounds + 1, ok: false, code: 'TOO_MANY_TOOLS', ms: Date.now() - t0 });
        return { failed: true };
      }
      reportProgress({ phase: 'end', agent: 'talk', node: 'think', attempt: state.rounds + 1, ok: true, ms: Date.now() - t0 });
      return { messages: [msg] };
    } catch {
      reportProgress({ phase: 'end', agent: 'talk', node: 'think', attempt: state.rounds + 1, ok: false, code: 'AI_FAILED', ms: Date.now() - t0 });
      return { failed: true }; // 에러 내용(키가 들어 있을 수 있음)은 버린다
    } finally {
      clearTimeout(timer);
    }
  }

  async function runTools(state) {
    const out = await toolNode.invoke({ messages: state.messages });
    return { messages: out.messages, rounds: state.rounds + 1 };
  }

  const lastAsk = (messages) => messages.findLast((m) => m.tool_calls?.length > 0);
  // 이야기하기만 불렀고 답이 나왔으면 그 답(이미 검증됨)을 그대로 쓴다. AI 호출을 아끼고, 말을 덧붙이다 지어내는 것을 막는다.
  const talkOnly = (state) => lastAsk(state.messages)?.tool_calls.every((c) => c.name === 'talk') && results.some((r) => r.tool === 'talk' && r.ok);

  function finish(state) {
    if (talkOnly(state)) return { reply: results.findLast((r) => r.tool === 'talk' && r.ok).data.reply, kind: 'answer' };
    const last = state.messages.at(-1);
    if (!state.failed && !(last?.tool_calls?.length > 0)) {
      const evidence = JSON.stringify(results.map((r) => r.data));
      const checked = checkReply(textOf(last), evidence);
      if (checked.ok) return { reply: checked.text, kind: 'answer' };
    }
    return { reply: results.length > 0 ? templateReply(results) : FIXED_REPLY, kind: 'fixed' };
  }

  return new StateGraph(State)
    .addNode('agent', agent)
    .addNode('tools', runTools)
    .addNode('finish', finish)
    .addEdge(START, 'agent')
    .addConditionalEdges('agent', (s) => (!s.failed && s.messages.at(-1)?.tool_calls?.length > 0 && s.rounds < limits.maxToolRounds ? 'tools' : 'finish'), ['tools', 'finish'])
    .addConditionalEdges('tools', (s) => (talkOnly(s) ? 'finish' : 'agent'), ['agent', 'finish'])
    .addEdge('finish', END)
    .compile();
}

// model: (tools) => async (messages, { signal }) => AIMessage.  없으면(null) AI 꺼짐.
// request: { text?, submission?, context: { step, placeIds, ticketId, courseTitle }, places, allPlaces, position?, userKey }
// 결과: { reply, kind: 'submit'|'safety'|'guard'|'answer'|'fixed'|'off', toolsCalled, results: [{ tool, ok, data, error }] }
//   guard: 지시 바꾸기 감지(코드)로 AI를 부르지 않고 끝냈다.
export function createOrchestrator({ model, runners, limits = ORCH_LIMITS }) {
  return async function orchestrate(request) {
    if (request.submission) {
      let out;
      try {
        out = await runners.submit(request.submission, request);
      } catch {
        out = { ok: false, error: 'TOOL_FAILED' };
      }
      return {
        reply: out.ok ? (SUBMIT_REPLY[out.data.status] ?? FIXED_REPLY) : (ERROR_REPLY[out.error] ?? FIXED_REPLY),
        kind: 'submit',
        toolsCalled: [],
        results: [{ tool: 'mission_submit', ok: out.ok, data: out.data ?? null, error: out.error ?? null }],
      };
    }
    // 칩 명령: 앱이 고른 도구 하나를 AI 없이 실행한다. 답은 도구 결과로 만든 틀 문장이다.
    if (request.command) {
      const out = await runCommand({ runners, request, command: request.command });
      if (!out.ok) return { reply: FIXED_REPLY, kind: 'command', toolsCalled: [], results: [], error: out.error };
      return { reply: templateReply([out.result]), kind: 'command', toolsCalled: [out.result.tool], results: [out.result] };
    }
    if (isDanger(request.text ?? '')) return { reply: SAFETY_REPLY, kind: 'safety', toolsCalled: [], results: [] };
    if (isInjection(request.text ?? '')) return { reply: INJECTION_REPLY, kind: 'guard', toolsCalled: [], results: [] }; // 지시 바꾸기: AI를 부르지 않는다
    if (!model) return { reply: FIXED_REPLY, kind: 'off', toolsCalled: [], results: [] };

    const { tools, results } = createAgentTools({ runners, request });
    const graph = buildGraph({ model, tools, results, limits, deadline: Date.now() + limits.deadlineMs });
    const out = await graph.invoke({
      messages: [new SystemMessage(SYSTEM_PROMPT), new HumanMessage(buildUserMessage(request))],
      rounds: 0,
      failed: false,
      reply: null,
      kind: null,
    });
    return { reply: out.reply, kind: out.kind, toolsCalled: [...new Set(results.map((r) => r.tool))], results };
  };
}
