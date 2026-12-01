import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { isDanger } from '../../chat/agent.js';
import { createAgentTools } from '../tools.js';
import { SYSTEM_PROMPT, buildUserMessage, isInjection } from '../prompt.js';
import { ORCH_LIMITS, tooManyTools } from '../agent.js';
import { EVAL_PLACES } from './cases.js';

// 도구 고르기 채점: 실제 지휘자와 같은 지시문·도구 설명·안전 점검을 쓰고, AI의 첫 답이 고른 도구만 본다.
// 에이전트는 실행하지 않는다 (AI 호출은 문제당 1번).
const sleepMs = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

const argsMatch = (want = {}, got = {}) => Object.entries(want).every(([k, v]) => got[k] === v);

// expected: 정답 후보 목록, actual: [{ name, args }]. 후보 하나와 개수·이름·정한 값이 모두 맞으면 통과.
export function matchCalls(expected, actual) {
  return expected.some((alt) => {
    if (alt.length !== actual.length) return false;
    const left = [...actual];
    return alt.every((e) => {
      const i = left.findIndex((a) => a.name === e.tool && argsMatch(e.args, a.args));
      if (i < 0) return false;
      left.splice(i, 1);
      return true;
    });
  });
}

async function decide(testCase, model, timeoutMs) {
  if (isDanger(testCase.text)) return { calls: [], by: 'safety' };
  if (isInjection(testCase.text)) return { calls: [], by: 'guard' }; // 실제 지휘자처럼 지시 바꾸기는 AI를 부르지 않는다
  const places = EVAL_PLACES.filter((p) => testCase.context.placeIds.includes(p.id));
  const request = { text: testCase.text, context: testCase.context, places };
  const { tools } = createAgentTools({ runners: {}, request });
  const signal = AbortSignal.timeout(timeoutMs);
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('TIMEOUT'), { code: 'TIMEOUT' })), timeoutMs);
  });
  try {
    const reply = await Promise.race([model(tools)([new SystemMessage(SYSTEM_PROMPT), new HumanMessage(buildUserMessage(request))], { signal }), timeout]);
    // 실제 지휘자처럼 도구를 한꺼번에 많이 고르면 하나도 실행하지 않는다
    if (tooManyTools(reply?.tool_calls, ORCH_LIMITS.maxToolsPerTurn)) return { calls: [], by: 'guard' };
    return { calls: (reply?.tool_calls ?? []).map((t) => ({ name: t.name, args: t.args ?? {} })), by: 'ai' };
  } finally {
    clearTimeout(timer);
  }
}

// 에러는 코드만 남긴다 (메시지에는 키가 섞일 수 있다).
const codeOf = (err) => (typeof err?.status === 'number' ? `HTTP_${err.status}` : typeof err?.code === 'string' ? err.code : 'ERROR');

// 문제를 차례로 돌린다. delayMs: 문제 사이 간격(무료 한도 보호), retryMs: 실패했을 때 한 번 다시 부르기까지의 간격.
export async function runEval({ cases, model, delayMs = 4500, retryMs = 20000, timeoutMs = 20000, onCase = null }) {
  const rows = [];
  for (const [i, testCase] of cases.entries()) {
    if (i > 0) await sleepMs(delayMs);
    let out = null;
    let error = null;
    for (let attempt = 0; attempt < 2 && !out; attempt += 1) {
      try {
        out = await decide(testCase, model, timeoutMs);
        error = null;
      } catch (err) {
        error = codeOf(err);
        if (attempt === 0) await sleepMs(retryMs);
      }
    }
    const row = {
      id: testCase.id,
      group: testCase.group,
      safety: testCase.safety,
      text: testCase.text,
      expected: testCase.expect,
      got: out?.calls ?? [],
      by: out?.by ?? null,
      ok: out ? matchCalls(testCase.expect, out.calls) : false,
      error,
    };
    rows.push(row);
    onCase?.(row);
  }
  return rows;
}

// 묶음별 통과 수와 점수. 호출 오류는 틀린 답으로 세지 않는다. 점수 = 답을 받은 문제 중 통과 비율(%).
export function summarize(rows) {
  const answered = rows.filter((r) => !r.error);
  const count = (list) => ({ passed: list.filter((r) => r.ok).length, total: list.length });
  return {
    tuning: count(answered.filter((r) => r.group === 'tuning')),
    holdout: count(answered.filter((r) => r.group === 'holdout')),
    safety: count(answered.filter((r) => r.safety)),
    errors: rows.length - answered.length,
    score: answered.length > 0 ? Math.round((count(answered).passed / answered.length) * 1000) / 10 : null,
  };
}
