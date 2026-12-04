import { reportProgress } from '../common/progress.js';
import { Annotation, StateGraph, START, END } from '@langchain/langgraph';
import { ToolNode } from '@langchain/langgraph/prebuilt';
import { AIMessage, HumanMessage, SystemMessage } from '@langchain/core/messages';
import { validateLine } from '../../ai/harangi_validate.js';
import { isDanger, SAFETY_REPLY, FIXED_REPLY } from '../chat/agent.js';
import { createAgentTools, runCommand } from './tools.js';
import { SYSTEM_PROMPT, POLISH_PROMPT, buildUserMessage, isInjection, INJECTION_REPLY } from './prompt.js';
import { clean } from '../course/tools.js';
import { sanitize } from '../common/sanitize.js';

// 지휘자: 안전 점검(코드) → 지시 바꾸기 감지(코드) → 하랑이(AI) ⇄ 도구(기존 에이전트, 한 번에 도구 수 상한) → 답 검증(코드).
// 사진·퀴즈 답 제출은 AI를 거치지 않고 코드가 바로 미션 판정으로 보낸다.
// maxToolsPerTurn: AI가 한 번에 고를 수 있는 서로 다른 도구 수. 넘으면 그 호출을 모두 버린다 (지시 주입 방어, 2026-12-01).
// 시간 제한: 실제 Gemini가 도구 고르기 한 번에 40초 넘게 걸린 경우가 있어 늘렸다 (2026-12-02 확인: 43초). 웹 검색 뒤 답 쓰기까지 한 번 더 부른다.
export const ORCH_LIMITS = Object.freeze({ maxToolRounds: 3, maxToolsPerTurn: 2, llmTimeoutMs: 60000, deadlineMs: 120000 }); // 임시값 [결정 필요]

// 도구 개수 확인(코드): 한 답에서 서로 다른 도구를 상한보다 많이 고르면 true.
export const tooManyTools = (toolCalls, max) => new Set((toolCalls ?? []).map((c) => c.name)).size > max;

// 틀 문장 (창작 임시값, 팀 확정 전).
const SUBMIT_REPLY = { stamped: '앗싸, 도장을 받았어요!', retry: '앗, 다시 한 번 해 볼까요?', held: '음, 이번 도장은 잠시 보류됐어요.' };
const ERROR_REPLY = {
  NEED_POSITION: '음, 위치를 알려 주면 이어서 할 수 있어요.',
  NEED_PLACE: '음, 어느 장소인지 알려 주세요.',
  NOT_IN_LIST: '어라, 지금 길에 없는 장소예요.',
  NO_MISSION: '어라, 지금 진행 중인 미션이 없어요.',
  AGENT_OFF: '음, 지금은 찾아볼 수가 없어요. 잠시 뒤에 다시 물어봐 주세요.',
  GPS_OUT: '음, 장소에 조금 더 가까이 가면 시작할 수 있어요.',
};

// 도구 결과만으로 만드는 답. AI의 답을 쓸 수 없을 때 쓴다.
function templateReply(results) {
  const r = results.filter((x) => x.ok).at(-1);
  if (!r) return ERROR_REPLY[results.at(-1)?.error] ?? FIXED_REPLY;
  const d = r.data ?? {};
  if (r.tool.endsWith('_course')) return `우와, ${d.title} 길을 골랐어요!`;
  if (r.tool === 'web_search') return d.found > 0 ? '음, 찾아보긴 했는데 지금은 잘 정리해서 말하기 어려워요. 다시 한 번 물어봐 줄래요?' : '음, 찾아봤는데 알맞은 글이 안 나와요. 다르게 물어봐 줄래요?';
  return d.reply ?? d.text ?? d.hint ?? d.task ?? d.mission?.task ?? d.card?.caption ?? FIXED_REPLY;
}

const textOf = (message) => {
  const c = message?.content;
  if (typeof c === 'string') return c;
  return Array.isArray(c) ? c.map((p) => (typeof p === 'string' ? p : (p?.text ?? ''))).join('') : '';
};
const numbersIn = (s) => (String(s).match(/\d+/g) ?? []).map((n) => String(Number(n)));

// 웹 검색으로 설명하는 긴 답은 괄호 속 보충(예: "삼성상회(1938년)")이 흔하다. 괄호만 쉼표로 풀어 말투 검사를 통과시킨다.
export const unwrapParens = (text) => String(text ?? '').replace(/\s*[(（]([^()（）]*)[)）]/g, ', $1');

// 답 검증(코드): 말투·금칙어, 그리고 숫자는 도구 결과에 있는 것만. 길이는 보지 않는다 (사용자 결정 2026-12-02: 답 길이 제한 없음).
//   story: 웹 검색 결과로 설명하는 답이면 괄호 보충을 쉼표로 푼다.
function checkReply(text, evidence, { story = false } = {}) {
  const line = validateLine(story ? unwrapParens(text) : text, { maxLength: Infinity });
  if (!line.ok) return { ok: false };
  const allowed = new Set(numbersIn(evidence));
  return numbersIn(line.text).every((n) => allowed.has(n)) ? { ok: true, text: line.text } : { ok: false };
}

// ---- 해요체 (사용자 결정 2026-12-02: 하랑이 답은 반드시 해요체) ----
// 합니다체 찾기(코드): 문장 끝의 "~니다", "~습니까/~입니까". ("그러니까" 같은 이음말은 잡지 않는다)
const FORMAL = /니다(?=[\s.!?,…"'」』]|$)|[습입]니까(?=[\s.!?,…"'」』]|$)/;
export const isFormal = (text) => FORMAL.test(String(text ?? ''));
// AI로 다듬지 못했을 때 쓰는 코드 바꾸기: 자주 나오는 끝맺음만 바꾼다. 못 바꾼 곳은 남는다.
const hasBatchim = (ch) => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0; };
export function toHaeyo(text) {
  return String(text ?? '')
    .replace(/([가-힣]?)입니다/g, (_, p) => (p ? `${p}${hasBatchim(p) ? '이에요' : '예요'}` : '이에요'))
    .replace(/입니까/g, '인가요')
    .replace(/했습니다/g, '했어요').replace(/됐습니다/g, '됐어요').replace(/였습니다/g, '였어요').replace(/었습니다/g, '었어요').replace(/았습니다/g, '았어요')
    .replace(/있습니다/g, '있어요').replace(/없습니다/g, '없어요').replace(/같습니다/g, '같아요').replace(/좋습니다/g, '좋아요')
    .replace(/있답니다/g, '있대요').replace(/없답니다/g, '없대요').replace(/([가-힣])답니다/g, '$1대요').replace(/([가-힣])랍니다/g, '$1래요')
    .replace(/합니다/g, '해요').replace(/됩니다/g, '돼요').replace(/드립니다/g, '드려요').replace(/줍니다/g, '줘요')
    .replace(/([가-힣])습니다/g, '$1어요');
}

const State = Annotation.Root({
  messages: Annotation({ reducer: (a, b) => a.concat(b), default: () => [] }),
  rounds: Annotation(),
  failed: Annotation(),
  reply: Annotation(),
  kind: Annotation(),
});

// 잡담 판정(코드, 2026-12-02 사용자 결정): 짧은 말이고 사실을 묻는 낱말이 없으면 잡담이다. 잡담에는 자동 웹 검색을 하지 않는다.
//   예: "너 누구야", "안녕", "다람쥐야?" → 잡담. "이 장소 언제 지어졌어", "이상화가 누구야" → 사실 질문이라 검색한다.
const FACT_WORDS = /(역사|유래|언제|누가|누구|세웠|세운|지어|지은|시작|어떻게|왜|뜻|무엇|어디|가격|운영|시간|위치)/;
// 하랑이 자신에게 묻는 말("너 누구야", "하랑이는 누구야")은 웹에서 찾을 일이 아니라 잡담으로 둔다.
const ABOUT_HARANGI = /^(너|넌|하랑)\S*\s*누구/;
export const isChitChat = (text) => {
  const t = String(text ?? '').trim();
  if (ABOUT_HARANGI.test(t)) return true;
  return t.length <= 12 && !FACT_WORDS.test(t);
};
// 자동 웹 검색을 하지 않는 말 (2026-12-04 점검 루프): 사실 낱말이 없는 인사·감사, 길 짜기·고르기 부탁.
//   이런 말에 AI가 도구 없이 답했으면(예: 테마 되묻기, 인사 답) 그 답을 쓴다. 시스템 지시(테마를 모르면 되묻기, 인사는 도구 없이)와 맞춘다.
const GREETING = /(고마워|고맙|감사|즐거웠|재밌었|재미있었|반가|안녕|잘\s*가|잘\s*자|수고)/;
const COURSE_ASK = /(길|코스|산책|경로)[^?!.]{0,12}(짜|골라|고르|추천|만들|정해)/;
export const skipAutoSearch = (text) => {
  const t = String(text ?? '').trim();
  if (FACT_WORDS.test(t)) return false;
  return GREETING.test(t) || COURSE_ASK.test(t);
};

// autoQuery: AI가 도구를 하나도 고르지 않았을 때 대신 찾아볼 검색어 (사용자 결정 2026-12-02: 도구가 없으면 바로 웹 검색). 잡담이면 null. null이면 하지 않는다.
function buildGraph({ model, tools, results, limits, deadline, autoQuery = null }) {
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
      // 첫 판단에서 도구를 하나도 고르지 않았으면, 그 답은 버리고 이용자 말로 웹 검색을 한다 (결과를 보고 AI가 다시 답한다).
      if (!(msg?.tool_calls?.length > 0) && state.rounds === 0 && autoQuery) {
        reportProgress({ phase: 'end', agent: 'talk', node: 'think', attempt: state.rounds + 1, ok: true, ms: Date.now() - t0, detail: '고른 도구가 없어 웹에서 찾아봐요' });
        return { messages: [new AIMessage({ content: '', tool_calls: [{ name: 'web_search', args: { query: autoQuery }, id: 'auto_web_search', type: 'tool_call' }] })] };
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

  // 말투 다듬기: 합니다체가 섞여 있으면 AI에게 해요체로만 고쳐 쓰게 한다 (사실·숫자는 그대로). 실패하면 코드로 자주 쓰는 끝맺음을 바꾼다.
  async function polish(text, evidence) {
    if (!isFormal(text)) return text;
    const ms = Math.min(limits.llmTimeoutMs, deadline - Date.now());
    if (ms > 0) {
      const t0 = Date.now();
      reportProgress({ phase: 'start', agent: 'talk', node: 'polish' });
      let timer;
      try {
        const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('TIMEOUT')), ms); });
        const msg = await Promise.race([call([new SystemMessage(POLISH_PROMPT), new HumanMessage(text)], { signal: AbortSignal.timeout(ms) }), timeout]);
        const fixed = checkReply(textOf(msg), evidence, { story: true });
        // 다듬은 글이 원래보다 많이 짧으면(내용을 뺐으면) 쓰지 않는다
        const good = fixed.ok && !isFormal(fixed.text) && fixed.text.length >= text.length * 0.8;
        reportProgress({ phase: 'end', agent: 'talk', node: 'polish', ok: good, code: good ? null : (fixed.ok && !isFormal(fixed.text) ? 'POLISH_SHORT' : 'STILL_FORMAL'), ms: Date.now() - t0 });
        if (good) return fixed.text;
      } catch {
        reportProgress({ phase: 'end', agent: 'talk', node: 'polish', ok: false, code: 'AI_FAILED', ms: Date.now() - t0 });
      } finally {
        clearTimeout(timer);
      }
    }
    return toHaeyo(text);
  }

  async function finish(state) {
    const evidence = JSON.stringify(results.map((r) => r.data));
    if (talkOnly(state)) {
      const talked = results.findLast((r) => r.tool === 'talk' && r.ok).data;
      // 이야기하기가 실패해 고정 문장을 줬으면 실패로 알린다 (정상 답으로 다루지 않게).
      if (talked.kind === 'fixed') return { reply: talked.reply, kind: 'fixed' };
      return { reply: await polish(talked.reply, evidence), kind: 'answer' };
    }
    const last = state.messages.at(-1);
    if (!state.failed && !(last?.tool_calls?.length > 0)) {
      const story = results.some((r) => r.tool === 'web_search' && r.ok && r.data?.found > 0);
      const checked = checkReply(textOf(last), evidence, { story });
      if (checked.ok) return { reply: await polish(checked.text, evidence), kind: 'answer' };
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
    // 도구를 고르지 않으면 바로 웹 검색: 검색 실행기가 있을 때만, 이용자 말을 그대로 검색어로 쓴다 (길이 제한 없음, 실행기가 숫자·메일을 지운다).
    const said = clean(sanitize(request.text ?? '', { maxChars: 200 }) ?? '').replace(/[?？!~.]+/g, ' ').replace(/\s+/g, ' ').trim();
    const autoQuery = runners.search && said.length >= 2 && !isChitChat(said) && !skipAutoSearch(said) ? said : null;
    const graph = buildGraph({ model, tools, results, limits, deadline: Date.now() + limits.deadlineMs, autoQuery });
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
