// 에이전트 하나 × 모델 하나를 반복 시험한다. 터미널 하나에 하나씩 띄운다 (모델·에이전트 조합마다 따로).
//   node --env-file=<.env 경로> scripts/eval_agents.mjs --agent course --model gemini-3.1-flash-lite --reps 6 --max-calls 50 --gap 30000
//   가짜 LLM(0원): node scripts/eval_agents.mjs --agent course --mode mock --reps 1 --gap 0
// 옵션: --agent  conductor | course | mission | chat | diary | place_db
//       --model  모델 API 이름 (live에서 필요). 키는 .env의 첫 번째 키 하나만 쓴다. 다른 키·모델로 넘어가지 않는다.
//       --reps   문제 전체를 몇 바퀴 돌지  --max-calls  이 터미널이 쓸 AI 호출 몫  --gap  회차 사이 쉬는 시간(ms)
//       --limit  앞에서 몇 회만 (시험 운행)
//       --resume 같은 파일이 있으면 이어서 돈다 (없으면 새로 만든다)  --fresh  있던 파일을 .old로 옮기고 새로 시작
// 결과: eval_runs/<모드>__<모델>__<에이전트>.jsonl (한 회차 한 줄, 관리자 화면 [테스트] 페이지가 5초마다 읽는다)
// 429가 3번 이어지면 그 터미널만 멈춘다. 키 값·AI 원문·좌표는 기록하지 않는다.
import { appendFile, mkdir, readFile, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createFailoverPool, normalizeModel } from '../src/agents/common/failover.js';
import { AGENTS, casesFor } from '../src/agents/eval/agent_cases.js';
import { EVAL_DIR, createMeter, runTrial, parseLines } from '../src/agents/eval/agent_eval.js';
import { PROMPT_VERSION as CHAT_V } from '../src/agents/chat/agent.js';
import { PROMPT_VERSION as COURSE_V } from '../src/agents/course/config.js';
import { PROMPT_VERSION as DIARY_V } from '../src/agents/diary/agent.js';
import { PROMPT_VERSION as MISSION_V } from '../src/agents/mission/agent.js';
import { PROMPT_VERSION as ORCH_V } from '../src/agents/orchestrator/prompt.js';
import { PROMPT_VERSION as PLACE_V } from '../src/agents/place_db/agent.js';

const VERSIONS = { conductor: ORCH_V, course: COURSE_V, chat: CHAT_V, diary: DIARY_V, mission: MISSION_V, place_db: PLACE_V };
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : fallback;
};
const flag = (name) => process.argv.includes(`--${name}`);
const fail = (msg, code = 2) => { console.error(msg); process.exit(code); };

const agent = arg('agent');
const mode = arg('mode', 'live');
const reps = Number(arg('reps', 1));
const maxCalls = Number(arg('max-calls', Infinity));
const gap = Number(arg('gap', 30000));
if (!AGENTS.includes(agent)) fail(`--agent는 ${AGENTS.join(', ')} 중 하나입니다.`);
if (!['live', 'mock'].includes(mode)) fail('--mode는 live 또는 mock입니다.');
if (!(reps >= 1)) fail('--reps는 1 이상입니다.');

let pool = null;
let model = 'mock';
if (mode === 'live') {
  model = normalizeModel(arg('model', ''));
  if (!model) fail('--model을 적어 주세요 (예: gemini-3.1-flash-lite).');
  const key = String(process.env.GOOGLE_API_KEYS ?? process.env.GOOGLE_API_KEY ?? '').split(',').map((x) => x.trim()).find(Boolean);
  if (!key) fail('AI 키가 없습니다. node --env-file=<.env 경로>로 실행해 주세요.');
  pool = createFailoverPool({ entries: [{ apiKey: key, model, keyNo: 1 }], cooldownMs: 0 }); // 키 1개·모델 1개 고정
}

const cases = casesFor(agent);
const limit = Number(arg('limit', Infinity)); // 시험 운행용: 앞에서 몇 회만
const plan = Array.from({ length: reps }, (_, r) => cases.map((c) => ({ c, rep: r + 1 }))).flat().slice(0, limit);
const file = join(EVAL_DIR, `${mode}__${model}__${agent}.jsonl`);
await mkdir(EVAL_DIR, { recursive: true });
const exists = await stat(file).then(() => true, () => false);
let skip = 0;
if (exists && flag('fresh')) await rename(file, `${file}.${Date.now()}.old`);
else if (exists && flag('resume')) skip = parseLines(await readFile(file, 'utf8')).filter((l) => l.type === 'trial').length;
else if (exists) fail(`이미 결과 파일이 있습니다: ${file}\n이어서 돌리려면 --resume, 새로 시작하려면 --fresh를 붙여 주세요.`);

const write = (obj) => appendFile(file, `${JSON.stringify(obj)}\n`, 'utf8');
const meter = createMeter({ maxCalls });
await write({ type: 'start', agent, model, mode, planned: plan.length, maxCalls: Number.isFinite(maxCalls) ? maxCalls : null, gapMs: gap, reps, cases: cases.length, promptVersions: VERSIONS[agent], resumedAt: skip || null, at: new Date().toISOString() });
console.log(`[${agent} · ${model}] 문제 ${cases.length}개 × ${reps}바퀴 = ${plan.length}회 (이미 한 것 ${skip}회), 호출 몫 ${Number.isFinite(maxCalls) ? maxCalls : '제한 없음'}, 간격 ${gap / 1000}초`);

let stopped = null;
process.on('SIGINT', () => { stopped = 'stopped'; });
let reason = 'done';
let n = skip;
for (const { c, rep } of plan.slice(skip)) {
  if (stopped) { reason = stopped; break; }
  if (meter.calls >= maxCalls) { reason = 'budget'; break; }
  if (meter.consecutive429 >= 3) { reason = 'quota'; break; }
  const row = await runTrial({ testCase: c, mode, pool, meter });
  n += 1;
  await write({ ...row, rep, n });
  process.stdout.write(row.ok ? '.' : row.outcome === 'error' || row.errors.length >= row.llmCalls && row.llmCalls > 0 ? 'E' : 'F');
  if (n % 20 === 0) process.stdout.write(` ${n}/${plan.length} (호출 ${meter.calls})\n`);
  if (n < plan.length) await new Promise((r) => setTimeout(r, gap));
}
if (reason === 'done' && meter.consecutive429 >= 3) reason = 'quota';
await write({ type: 'end', reason, calls: meter.calls, retries: meter.retries, at: new Date().toISOString() });
const msg = { done: '끝', budget: '호출 몫을 다 써서 멈춤', quota: '429(한도)가 이어져 멈춤', stopped: '사용자가 멈춤' }[reason];
console.log(`\n[${agent} · ${model}] ${msg}: ${n}/${plan.length}회, AI 호출 ${meter.calls}번 (일시 오류 재시도 ${meter.retries}번)`);
process.exit(0);
