// 지휘자의 도구 고르기 정확도를 진짜 LLM으로 한 회차 시험한다. 결과는 src/admin/data/toolcall_eval.json에 쌓이고
// 관리자 화면의 [테스트] 페이지에서 볼 수 있다. 최대 10회차.
//   node --env-file=<.env 경로> scripts/eval_toolcall.mjs --note "무엇을 바꿨는지" [--delay 4500]
// AI 호출은 문제당 1번(실패하면 1번 더)이고, DB에는 아무것도 쓰지 않는다. 키 값은 출력하지 않는다.
import { createPoolFromEnv } from '../src/agents/common/failover.js';
import { createOrchestratorModel } from '../src/agents/orchestrator/model.js';
import { PROMPT_VERSION } from '../src/agents/orchestrator/prompt.js';
import { CASES } from '../src/agents/orchestrator/eval/cases.js';
import { runEval, summarize } from '../src/agents/orchestrator/eval/score.js';
import { RESULT_FILE, MAX_ROUNDS, readRounds, appendRound } from '../src/agents/orchestrator/eval/store.js';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};

const pool = createPoolFromEnv();
if (!pool) {
  console.error('AI 키가 없습니다. GOOGLE_API_KEY와 GEMINI_MODEL을 담은 .env를 --env-file로 알려 주세요.');
  process.exit(2);
}
const done = (await readRounds()).length;
if (done >= MAX_ROUNDS) {
  console.error(`이미 ${MAX_ROUNDS}회차를 채웠습니다. 더 돌리지 않습니다.`);
  process.exit(3);
}
console.log(`${done + 1}회차 시작 (문제 ${CASES.length}개)`);
const model = createOrchestratorModel(pool);
const rows = await runEval({
  cases: CASES,
  model,
  delayMs: Number(arg('delay', 4500)),
  onCase: (r) => process.stdout.write(r.error ? 'E' : r.ok ? '.' : 'F'),
});
const summary = summarize(rows);
const saved = await appendRound(RESULT_FILE, {
  ranAt: new Date().toISOString(),
  model: model.currentModel(),
  promptVersion: PROMPT_VERSION,
  note: String(arg('note', '')).slice(0, 200),
  summary,
  cases: rows,
});
console.log(`\n${saved.round}회차 점수 ${summary.score ?? '없음'} / 조정 ${summary.tuning.passed}/${summary.tuning.total} / 남겨 둔 문제 ${summary.holdout.passed}/${summary.holdout.total} / 안전 ${summary.safety.passed}/${summary.safety.total} / 호출 오류 ${summary.errors}`);
// 고칠 때는 조정 문제만 본다. 남겨 둔 문제의 내용은 출력하지 않는다.
for (const r of rows.filter((x) => x.group === 'tuning' && !x.ok)) {
  console.log(`  [${r.id}] "${r.text}" → ${r.error ?? JSON.stringify(r.got)}`);
}
const failedCodes = [...new Set(rows.filter((r) => r.error).map((r) => r.error))];
if (failedCodes.length > 0) console.log(`  오류 코드: ${failedCodes.join(', ')}`);
