import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGeminiLlms } from '../common/gemini.js';
import { createFakeLlm } from '../common/testing/fake_llm.js';
import { createOrchestratorModel } from '../orchestrator/model.js';
import { COURSE_SCHEMAS } from '../course/gemini.js';
import { CHAT_SCHEMAS } from '../chat/agent.js';
import { DIARY_SCHEMAS } from '../diary/agent.js';
import { MISSION_SCHEMAS } from '../mission/agent.js';
import { PLACE_DB_SCHEMAS } from '../place_db/agent.js';

// 에이전트 반복 시험의 공통 부품 (scripts/eval_agents.mjs, 관리자 화면 실시간 표가 쓴다).
// 키 값은 다루지 않는다: 풀(pool)을 받아 쓰기만 하고, 기록에는 모델 이름·에러 코드·시간만 남긴다. AI 원문도 남기지 않는다.

// 진행 기록 폴더 (터미널마다 jsonl 파일 하나). 저장소에 올리지 않는다 (.gitignore).
export const EVAL_DIR = fileURLToPath(new URL('../../../eval_runs/', import.meta.url));
// 실행이 끝난 뒤 모은 요약 (저장소에 올린다). 관리자 화면이 진행 기록이 없을 때 읽는다.
export const SUMMARY_FILE = fileURLToPath(new URL('../../admin/data/agent_eval.json', import.meta.url));

const SCHEMAS = { course: COURSE_SCHEMAS, chat: CHAT_SCHEMAS, diary: DIARY_SCHEMAS, mission: MISSION_SCHEMAS, place_db: PLACE_DB_SCHEMAS };

export const codeOf = (err) => (typeof err?.status === 'number' ? `HTTP_${err.status}` : typeof err?.code === 'string' ? err.code : 'ERROR');
const transient = (code) => /^HTTP_5\d\d$/.test(code) || ['ECONNRESET', 'ETIMEDOUT', 'UND_ERR_SOCKET', 'FETCH_FAILED'].includes(code);
const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

// 호출 계량기: AI 호출 수·시간·에러 코드를 센다. 몫(maxCalls)을 다 쓰면 더 부르지 않는다.
// 같은 모델의 일시 오류(5xx·네트워크)만 한 번 다시 부른다. 429(한도)는 다시 부르지 않고 다른 키·모델로도 넘어가지 않는다.
export function createMeter({ maxCalls = Infinity, retryWaitMs = 3000 } = {}) {
  const m = { calls: 0, retries: 0, consecutive429: 0, trial: null };
  const record = (ms, code) => {
    if (m.trial) {
      m.trial.llmMs.push(ms);
      if (code) m.trial.errors.push(code);
    }
  };
  m.call = async (thunk) => {
    for (let attempt = 0; ; attempt += 1) {
      if (m.calls >= maxCalls) throw Object.assign(new Error('EVAL_BUDGET'), { code: 'EVAL_BUDGET' });
      m.calls += 1;
      if (m.trial) m.trial.llmCalls += 1;
      const t0 = Date.now();
      try {
        const out = await thunk();
        record(Date.now() - t0, null);
        m.consecutive429 = 0;
        return out;
      } catch (err) {
        const code = codeOf(err);
        record(Date.now() - t0, code);
        if (code === 'HTTP_429') m.consecutive429 += 1;
        if (attempt === 0 && transient(code)) {
          m.retries += 1;
          if (m.trial) m.trial.retries += 1;
          await sleep(retryWaitMs);
          continue;
        }
        throw err;
      }
    }
  };
  m.beginTrial = () => { m.trial = { llmCalls: 0, llmMs: [], errors: [], retries: 0 }; return m.trial; };
  m.endTrial = () => { const t = m.trial; m.trial = null; return t; };
  return m;
}

// 풀의 run을 계량기로 감싼다 (Gemini 글 LLM과 지휘자 모델이 모두 pool.run을 거친다).
export const meteredPool = (pool, meter) => ({ ...pool, size: pool.size, currentModel: () => pool.currentModel(), run: (fn, opts) => meter.call(() => pool.run(fn, opts)) });

// 문제 하나에 쓸 LLM을 만든다. values에는 AI가 돌려준 값을 쌓는다 (채점에만 쓰고 기록하지 않는다).
export function buildDeps({ testCase, mode, pool, meter, values }) {
  const capture = (name, fn) => async (input, opts) => {
    const out = await fn(input, opts);
    values.push({ name, value: out?.value });
    return out;
  };
  if (testCase.agent === 'conductor') {
    if (mode === 'mock') {
      const calls = testCase.mock.calls;
      return { model: () => (_messages) => meter.call(async () => ({ tool_calls: calls.map((c) => ({ ...c })) })) };
    }
    return { model: createOrchestratorModel(meteredPool(pool, meter)) };
  }
  let base;
  if (mode === 'mock') {
    base = Object.fromEntries(Object.entries(testCase.mock).map(([name, replies]) => {
      const fake = createFakeLlm(replies);
      return [name, (input, opts) => meter.call(() => fake(input, opts))];
    }));
  } else {
    base = createGeminiLlms({ defs: SCHEMAS[testCase.agent], pool: meteredPool(pool, meter) });
  }
  return { llms: Object.fromEntries(Object.entries(base).map(([n, f]) => [n, capture(n, f)])) };
}

// 문제 하나를 한 번 돈다. 결과 한 줄 (진행 기록 jsonl에 그대로 쓴다).
export async function runTrial({ testCase, mode, pool, meter }) {
  const values = [];
  meter.beginTrial();
  const t0 = Date.now();
  let out;
  try {
    out = await testCase.run({ ...buildDeps({ testCase, mode, pool, meter, values }), values });
  } catch (err) {
    out = { ok: false, firstPass: false, outcome: 'error', code: codeOf(err) };
  }
  const ms = Date.now() - t0;
  const t = meter.endTrial();
  return {
    type: 'trial', caseId: testCase.id, group: testCase.group,
    ok: Boolean(out.ok), firstPass: Boolean(out.firstPass), outcome: out.outcome ?? null, code: out.ok ? null : (out.code ?? 'FAILED'), rejects: (out.rejects ?? []).slice(0, 6),
    ms, llmCalls: t.llmCalls, llmMs: t.llmMs, errors: t.errors, retries: t.retries, at: new Date().toISOString(),
  };
}

// ---------------- 통계 ----------------
const median = (xs) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const i = Math.floor(s.length / 2);
  return s.length % 2 ? s[i] : Math.round((s[i - 1] + s[i]) / 2);
};
// 통과율의 95% 신뢰구간 (Wilson). 표본이 작으면 넓다.
export function wilson(passed, total, z = 1.96) {
  if (total === 0) return null;
  const p = passed / total;
  const d = 1 + (z * z) / total;
  const c = (p + (z * z) / (2 * total)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) / d;
  return [Math.round(Math.max(0, c - h) * 1000) / 10, Math.round(Math.min(1, c + h) * 1000) / 10];
}
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const topCodes = (list, n = 5) => Object.entries(list.reduce((m, c) => ({ ...m, [c]: (m[c] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, n).map(([code, count]) => ({ code, count }));

// 한 파일(한 터미널)의 줄들 → 칸 하나의 통계.
// 호출 오류(429·5xx 등으로 AI 답을 못 받음)로 끝난 회차는 통과율 분모에서 뺀다 (모델 품질이 아니라 한도·장애). 따로 센다.
export function summarizeCell(lines) {
  const start = lines.find((l) => l.type === 'start') ?? {};
  const end = [...lines].reverse().find((l) => l.type === 'end') ?? null;
  const trials = lines.filter((l) => l.type === 'trial');
  const infra = (t) => !t.ok && (t.outcome === 'error' || /^(HTTP_|EVAL_BUDGET|TIMEOUT|LLM_)/.test(t.code ?? '') || ((t.code === 'FIXED_REPLY' || t.code === 'TEMPLATE' || t.code === 'NO_DRAFT' || t.outcome === 'failed') && t.errors.length > 0 && t.errors.length >= t.llmCalls));
  const graded = trials.filter((t) => !infra(t));
  const passed = graded.filter((t) => t.ok).length;
  const first = graded.filter((t) => t.firstPass).length;
  const last = trials.at(-1) ?? null;
  const staleMs = last ? Date.now() - Date.parse(last.at) : null;
  let status = 'waiting';
  if (end) status = end.reason === 'done' ? 'done' : end.reason;
  else if (trials.length > 0) status = staleMs > 5 * 60_000 ? 'stalled' : 'running';
  return {
    agent: start.agent ?? null, model: start.model ?? null, mode: start.mode ?? null, promptVersions: start.promptVersions ?? null,
    planned: start.planned ?? null, budget: start.maxCalls ?? null, startedAt: start.at ?? null, endedAt: end?.at ?? null, status,
    done: trials.length, graded: graded.length, passed, failed: graded.length - passed, infraErrors: trials.length - graded.length,
    passRate: pct(passed, graded.length), ci95: wilson(passed, graded.length), firstPassRate: pct(first, graded.length),
    msMedian: median(trials.map((t) => t.ms)), msMax: trials.length ? Math.max(...trials.map((t) => t.ms)) : null,
    llmMsMedian: median(trials.flatMap((t) => t.llmMs)), llmCalls: trials.reduce((n, t) => n + t.llmCalls, 0),
    retries: trials.reduce((n, t) => n + t.retries, 0),
    failCodes: topCodes(trials.filter((t) => !t.ok).map((t) => t.code ?? 'FAILED')),
    errorCodes: topCodes(trials.flatMap((t) => t.errors)),
    outcomes: topCodes(trials.map((t) => t.outcome ?? '-'), 10),
    groups: Object.fromEntries(['tuning', 'holdout'].map((g) => { const gs = graded.filter((t) => t.group === g); return [g, { passed: gs.filter((t) => t.ok).length, total: gs.length }]; })),
    recentFails: trials.filter((t) => !t.ok).slice(-5).reverse().map((t) => ({ caseId: t.caseId, code: t.code, at: t.at })),
    lastAt: last?.at ?? null,
  };
}

// 저장소에 올린 요약 (scripts/eval_agents_summary.mjs가 만든다). 없거나 깨졌으면 빈 표.
export async function readSummary(file = SUMMARY_FILE) {
  try {
    const j = JSON.parse(await readFile(file, 'utf8'));
    return { cells: Array.isArray(j.cells) ? j.cells : [], updatedAt: j.updatedAt ?? null };
  } catch {
    return { cells: [], updatedAt: null };
  }
}

export const parseLines = (text) => text.split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });

// 폴더의 jsonl을 모두 읽어 칸 목록을 만든다. 파일 이름: <모드>__<모델>__<에이전트>.jsonl
export async function readLive(dir = EVAL_DIR) {
  let names = [];
  try {
    names = (await readdir(dir)).filter((n) => n.endsWith('.jsonl'));
  } catch (err) {
    if (err?.code === 'ENOENT') return { cells: [], updatedAt: new Date().toISOString() };
    throw err;
  }
  const cells = [];
  for (const n of names.sort()) {
    const lines = parseLines(await readFile(join(dir, n), 'utf8'));
    if (lines.length > 0) cells.push({ file: n, ...summarizeCell(lines) });
  }
  return { cells, updatedAt: new Date().toISOString() };
}
