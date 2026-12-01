// 전체 흐름 점검(E2E) 결과 모으기: scripts/e2e_full_flow.mjs가 남긴 세트 기록(jsonl)을 읽어
// "어디서 막히는지"와 "각 단계가 얼마나 걸리는지"를 관리자 화면용으로 계산한다. 읽기만 한다.
// 세트 기록 한 줄: { runId, setNo, model, base, startedAt, endedAt, ms, fullPass, steps: [단계] }
// 단계: { step, result: 'pass'|'blocked'|'skipped', reason, detail, startedAt, endedAt, ms, calls: [{ label, ms, status, error }], keys: { before, after } }
// 키 값·이메일·토큰은 기록에 없다. 키는 "키 #번호"로만 남는다.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

// 흐름 순서. 실행기와 화면이 같은 목록을 쓴다.
export const E2E_STEPS = Object.freeze([
  ['signup', '회원가입'],
  ['first_meet', '첫만남 (닉네임 확인)'],
  ['first_setup', '첫설정 (프로필 저장)'],
  ['walk_course', '길찾기 (코스 길 확인)'],
  ['chat', '어떤 말이든 하기'],
  ['course_ai', '테마·동행자 코스 설정'],
  ['walk_route', '길찾기 (코스 경로)'],
  ['mission_quiz', '미션: 퀴즈'],
  ['mission_photo', '미션: 인증샷'],
  ['mission_receipt', '미션: 영수증'],
  ['card', '카드 생성'],
  ['password_change', '비밀번호 변경'],
  ['find_id', '아이디 찾기'],
  ['find_password', '비밀번호 찾기'],
  ['delete', '탈퇴'],
].map(([id, label]) => Object.freeze({ id, label })));

const MAX_SETS = 500; // 화면에 너무 많이 싣지 않는다

// dir 안의 *.jsonl을 모두 읽어 세트 목록을 돌려준다. 폴더가 없으면 빈 목록. 깨진 줄은 건너뛰고 수를 센다.
export async function readE2eSets(dir) {
  if (!dir) return { sets: [], badLines: 0, files: [] };
  let names;
  try {
    names = (await readdir(dir)).filter((n) => n.endsWith('.jsonl')).sort();
  } catch {
    return { sets: [], badLines: 0, files: [] };
  }
  const sets = [];
  let badLines = 0;
  for (const name of names) {
    const text = await readFile(join(dir, name), 'utf8').catch(() => '');
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      try {
        const v = JSON.parse(line);
        if (v && Array.isArray(v.steps)) sets.push({ ...v, file: name });
        else badLines += 1;
      } catch {
        badLines += 1;
      }
    }
  }
  sets.sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)));
  return { sets: sets.slice(-MAX_SETS), badLines, files: names };
}

// 실행기가 지금 돌리고 있는 세트 (scripts/e2e_full_flow.mjs가 단계마다 쓰는 _live.json). 10분 넘게 안 바뀌면 멈춘 것으로 본다.
export async function readE2eLive(dir, { now = Date.now(), staleMs = 10 * 60_000 } = {}) {
  if (!dir) return null;
  try {
    const v = JSON.parse(await readFile(join(dir, '_live.json'), 'utf8'));
    if (!v || !Array.isArray(v.steps)) return null;
    return { ...v, stale: !v.done && now - Date.parse(v.updatedAt) > staleMs };
  } catch {
    return null;
  }
}

const avg = (xs) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
const pick = (sorted, q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * q) - 1))] : null);
export function timing(xs) {
  const v = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  return { n: v.length, avg: avg(v), median: pick(v, 0.5), p95: pick(v, 0.95), min: v[0] ?? null, max: v[v.length - 1] ?? null };
}

// 키 전환: 단계 전후의 키 상태(번호별 실패 수·마지막 오류)를 비교한다.
function keyDelta(keys) {
  const before = new Map((keys?.before ?? []).map((k) => [k.label, k]));
  const out = [];
  for (const k of keys?.after ?? []) {
    const b = before.get(k.label);
    const failures = (k.failures ?? 0) - (b?.failures ?? 0);
    const successes = (k.successes ?? 0) - (b?.successes ?? 0);
    if (failures > 0 || successes > 0) out.push({ label: k.label, failures, successes, lastCode: failures > 0 ? (k.lastCode ?? null) : null });
  }
  return out;
}

// 실행 기록(에이전트 run)과 단계를 시간으로 잇는다. 점검은 이 컴퓨터에서 한 사람(실행기)만 쓰는 것을 전제로 한다.
// 실행 하나는 단계 하나에만 붙는다: 실행이 시작한 시각을 [단계 시작, 단계 끝] 안에 품은 단계 가운데 가장 늦게 시작한 단계.
// (여유 시간을 두면 몇 ms짜리 단계가 연달아 있을 때 다음 단계의 실행이 앞 단계들에 겹쳐 붙는다)
const runView = (r) => ({
  id: r.id ?? null,
  agent: r.agent,
  outcome: r.outcome ?? null,
  fallbackReason: r.fallbackReason ?? null,
  ms: r.endedAt ? Date.parse(r.endedAt) - Date.parse(r.startedAt) : null,
  failedNodes: (r.steps ?? []).filter((s) => s.verdict === 'fail' || s.verdict === 'error').map((s) => ({ node: s.node, reasonCode: s.reasonCode ?? null, verdict: s.verdict })),
  nodes: (r.steps ?? []).map((s) => ({ node: s.node, kind: s.kind, ms: s.durationMs ?? null, verdict: s.verdict ?? null, model: s.model ?? null })),
});
export function assignRuns(steps, runs) {
  const windows = steps.map((st, i) => (st.startedAt && st.endedAt ? { i, a: Date.parse(st.startedAt), b: Date.parse(st.endedAt) } : null)).filter(Boolean);
  const out = steps.map(() => []);
  for (const r of runs) {
    const t = Date.parse(r.startedAt);
    let best = null;
    for (const w of windows) if (t >= w.a && t <= w.b && (!best || w.a >= best.a)) best = w;
    if (best) out[best.i].push(runView(r));
  }
  return out;
}

// sets: readE2eSets의 sets, runs: run_reader.listForStats 결과 (없으면 [])
export function computeE2eStats(sets, { runs = [] } = {}) {
  const stepIds = E2E_STEPS.map((s) => s.id);
  const per = new Map(E2E_STEPS.map((s) => [s.id, { step: s.id, label: s.label, pass: 0, blocked: 0, skipped: 0, msAll: [], msPass: [], msBlocked: [], calls: new Map() }]));
  const blockers = new Map();
  const keyEvents = [];
  const models = new Map();

  const outSets = sets.map((set) => {
    const m = models.get(set.model ?? '(모름)') ?? models.set(set.model ?? '(모름)', { model: set.model ?? '(모름)', sets: 0, fullPass: 0, steps: 0, passSteps: 0, setMs: [] }).get(set.model ?? '(모름)');
    m.sets += 1;
    if (set.fullPass) m.fullPass += 1;
    if (Number.isFinite(set.ms)) m.setMs.push(set.ms);

    const linked = assignRuns(set.steps, runs);
    const steps = set.steps.map((st, si) => {
      const p = per.get(st.step);
      if (p) {
        p[st.result] = (p[st.result] ?? 0) + 1;
        if (st.result !== 'skipped') {
          p.msAll.push(st.ms);
          (st.result === 'pass' ? p.msPass : p.msBlocked).push(st.ms);
          for (const c of st.calls ?? []) (p.calls.get(c.label) ?? p.calls.set(c.label, []).get(c.label)).push(c.ms);
        }
      }
      if (st.result !== 'skipped') {
        m.steps += 1;
        if (st.result === 'pass') m.passSteps += 1;
      }
      if (st.result === 'blocked') {
        const key = `${st.step}|${st.reason ?? '-'}`;
        const b = blockers.get(key) ?? blockers.set(key, { step: st.step, reason: st.reason ?? '-', count: 0, firstSet: set.setNo, firstAt: st.startedAt, msList: [] }).get(key);
        b.count += 1;
        b.msList.push(st.ms);
      }
      const keys = keyDelta(st.keys);
      for (const k of keys) if (k.failures > 0) keyEvents.push({ setNo: set.setNo, step: st.step, at: st.startedAt, ...k });
      return { ...st, keyDelta: keys, runs: linked[si] };
    });
    return { ...set, steps };
  });

  const stepRows = [...per.values()].map((p) => {
    const tried = p.pass + p.blocked;
    return {
      step: p.step, label: p.label, pass: p.pass, blocked: p.blocked, skipped: p.skipped,
      passRate: tried > 0 ? p.pass / tried : null,
      time: timing(p.msAll), timePass: timing(p.msPass), timeBlocked: timing(p.msBlocked),
      calls: [...p.calls.entries()].map(([label, xs]) => ({ label, ...timing(xs) })),
    };
  });

  return {
    steps: E2E_STEPS,
    totals: {
      sets: sets.length,
      fullPass: sets.filter((s) => s.fullPass).length,
      setTime: timing(sets.map((s) => s.ms)),
      firstBlock: firstBlockCounts(sets, stepIds),
    },
    byStep: stepRows,
    slowest: [...stepRows].filter((r) => r.time.p95 != null).sort((a, b) => b.time.p95 - a.time.p95).slice(0, 5).map((r) => ({ step: r.step, label: r.label, p95: r.time.p95, avg: r.time.avg })),
    blockers: [...blockers.values()].sort((a, b) => b.count - a.count || stepIds.indexOf(a.step) - stepIds.indexOf(b.step)).map(({ msList, ...b }) => ({ ...b, avgMs: avg(msList) })),
    keyEvents,
    byModel: [...models.values()].map((m) => ({ model: m.model, sets: m.sets, flowPassRate: m.sets ? m.fullPass / m.sets : null, stepAccuracy: m.steps ? m.passSteps / m.steps : null, setTime: timing(m.setMs) })),
    sets: outSets,
  };
}

// 세트마다 처음 막힌 단계를 센다 ("어디서 처음 막히는가")
function firstBlockCounts(sets, stepIds) {
  const counts = {};
  for (const s of sets) {
    const first = s.steps.find((st) => st.result === 'blocked');
    if (first) counts[first.step] = (counts[first.step] ?? 0) + 1;
  }
  // 많이 막힌 순서. 횟수가 같으면 흐름 앞쪽 단계가 먼저
  return stepIds.filter((id) => counts[id]).map((id) => ({ step: id, count: counts[id] })).sort((a, b) => b.count - a.count || stepIds.indexOf(a.step) - stepIds.indexOf(b.step));
}
