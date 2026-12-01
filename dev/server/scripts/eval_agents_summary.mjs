// 에이전트 반복 시험의 진행 기록(eval_runs/*.jsonl, 저장소에 올리지 않음)을 모아 요약 파일을 만든다.
//   node scripts/eval_agents_summary.mjs           → src/admin/data/agent_eval.json (저장소에 올린다. 배포 서버의 관리자 화면이 읽는다)
//   node scripts/eval_agents_summary.mjs --print   → 표만 출력
// 진짜 LLM(live) 결과만 담는다. 키·AI 원문은 처음부터 기록에 없다.
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { readLive, SUMMARY_FILE } from '../src/agents/eval/agent_eval.js';

const { cells } = await readLive();
const live = cells.filter((c) => c.mode === 'live').map(({ recentFails, ...c }) => c); // 최근 실패 시각 목록은 요약에서 뺀다
for (const c of live) {
  console.log(`${c.model.padEnd(24)} ${c.agent.padEnd(10)} ${String(c.done).padStart(3)}회 통과 ${String(c.passRate ?? '-').padStart(5)}% (${c.ci95?.join('~') ?? '-'}) 1차 ${c.firstPassRate ?? '-'}% 중앙값 ${(c.msMedian / 1000).toFixed(1)}초 최대 ${(c.msMax / 1000).toFixed(1)}초 호출오류 ${c.infraErrors} 실패 ${c.failCodes.map((x) => `${x.code}×${x.count}`).join(', ') || '-'}`);
}
if (!process.argv.includes('--print')) {
  await mkdir(dirname(SUMMARY_FILE), { recursive: true });
  await writeFile(SUMMARY_FILE, `${JSON.stringify({ updatedAt: new Date().toISOString(), cells: live }, null, 2)}\n`, 'utf8');
  console.log(`저장: ${SUMMARY_FILE} (${live.length}칸)`);
}
