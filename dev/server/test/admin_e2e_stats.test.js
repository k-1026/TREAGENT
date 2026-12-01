import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { computeE2eStats, readE2eSets, readE2eLive, timing, E2E_STEPS } from '../src/admin/e2e_stats.js';

const T0 = Date.parse('2026-12-01T03:00:00Z');
const iso = (ms) => new Date(ms).toISOString();
// 단계 하나: 시작 시각(at)부터 ms만큼 걸린다
const st = (step, result, ms, at, o = {}) => ({ step, result, reason: result === 'blocked' ? 'GPS_OUT' : result === 'skipped' ? 'NEEDS_x' : null, detail: null, startedAt: result === 'skipped' ? null : iso(at), endedAt: result === 'skipped' ? null : iso(at + ms), ms: result === 'skipped' ? null : ms, calls: [], keys: null, ...o });
const set = (setNo, steps, o = {}) => ({ runId: 'r1', model: 'gemini-3.6-flash-lite', setNo, startedAt: steps[0].startedAt, ms: steps.reduce((s, x) => s + (x.ms ?? 0), 0), fullPass: steps.every((x) => x.result === 'pass'), steps, ...o });

test('timing: 평균·중앙값·p95·최소·최대, 숫자가 아닌 값은 뺀다', () => {
  assert.deepEqual(timing([100, 300, 200, null, 400]), { n: 4, avg: 250, median: 200, p95: 400, min: 100, max: 400 });
  assert.deepEqual(timing([]), { n: 0, avg: null, median: null, p95: null, min: null, max: null });
});

test('어디서 막히는지: 막힌 지점 순위, 처음 막힌 단계, 단계별 통과율(건너뜀은 분모에서 뺀다)', () => {
  const s1 = set(1, [st('signup', 'pass', 500, T0), st('mission_photo', 'blocked', 1200, T0 + 600), st('card', 'skipped')]);
  const s2 = set(2, [st('signup', 'pass', 700, T0 + 10_000), st('mission_photo', 'blocked', 800, T0 + 11_000), st('card', 'pass', 900, T0 + 12_000)]);
  const s3 = set(3, [st('signup', 'blocked', 300, T0 + 20_000, { reason: 'OTP_NOT_ISSUED_404' }), st('mission_photo', 'skipped'), st('card', 'skipped')]);
  const e = computeE2eStats([s1, s2, s3]);
  assert.equal(e.totals.sets, 3);
  assert.equal(e.totals.fullPass, 0);
  assert.deepEqual(e.totals.firstBlock, [{ step: 'mission_photo', count: 2 }, { step: 'signup', count: 1 }]);
  assert.deepEqual(e.blockers.map((b) => [b.step, b.reason, b.count, b.firstSet, b.avgMs]), [['mission_photo', 'GPS_OUT', 2, 1, 1000], ['signup', 'OTP_NOT_ISSUED_404', 1, 3, 300]]);
  const photo = e.byStep.find((r) => r.step === 'mission_photo');
  assert.deepEqual([photo.pass, photo.blocked, photo.skipped, photo.passRate], [0, 2, 1, 0]);
  const card = e.byStep.find((r) => r.step === 'card');
  assert.equal(card.passRate, 1);
  assert.equal(card.time.n, 1);
  assert.equal(e.byStep.length, E2E_STEPS.length);
});

test('시간: 통과·막힘 시간을 나누고, 요청별 시간을 모으고, 느린 단계를 p95로 고른다', () => {
  const calls = (ms) => [{ label: 'POST /agents/chat', ms, status: 200, error: null }];
  const sets = [
    set(1, [st('chat', 'pass', 1000, T0, { calls: calls(950) }), st('signup', 'pass', 200, T0 + 2000)]),
    set(2, [st('chat', 'blocked', 3000, T0 + 5000, { calls: calls(2990) }), st('signup', 'pass', 400, T0 + 9000)]),
  ];
  const e = computeE2eStats(sets);
  const chat = e.byStep.find((r) => r.step === 'chat');
  assert.equal(chat.timePass.avg, 1000);
  assert.equal(chat.timeBlocked.avg, 3000);
  assert.deepEqual(chat.calls.map((c) => [c.label, c.n, c.avg]), [['POST /agents/chat', 2, 1970]]);
  assert.equal(e.slowest[0].step, 'chat');
  assert.equal(e.totals.setTime.avg, 2300);
  assert.deepEqual(e.byModel.map((m) => [m.model, m.sets, m.stepAccuracy]), [['gemini-3.6-flash-lite', 2, 0.75]]);
});

test('키 전환: 단계 전후로 실패가 늘어난 키를 기록한다 (키 값은 없다)', () => {
  const keys = {
    before: [{ label: '키 #1 / m', failures: 0, successes: 3 }, { label: '키 #2 / m', failures: 0, successes: 0 }],
    after: [{ label: '키 #1 / m', failures: 1, successes: 3, lastCode: 'HTTP_429' }, { label: '키 #2 / m', failures: 0, successes: 2 }],
  };
  const e = computeE2eStats([set(1, [st('course_ai', 'pass', 4000, T0, { keys })])]);
  assert.deepEqual(e.keyEvents.map((k) => [k.label, k.failures, k.lastCode, k.step]), [['키 #1 / m', 1, 'HTTP_429', 'course_ai']]);
  assert.deepEqual(e.sets[0].steps[0].keyDelta.map((k) => [k.label, k.failures, k.successes]), [['키 #1 / m', 1, 0], ['키 #2 / m', 0, 2]]);
});

test('단계 시간대에 시작한 에이전트 실행을 잇고, 실패한 노드를 보여 준다', () => {
  const runs = [
    { id: 'a', agent: 'mission_photo', startedAt: iso(T0 + 100), endedAt: iso(T0 + 900), outcome: 'fallback', fallbackReason: 'ATTEMPTS_EXHAUSTED', steps: [{ node: 'judge_check', kind: 'code', verdict: 'fail', reasonCode: 'GPS_OUT', durationMs: 3 }] },
    { id: 'b', agent: 'chat', startedAt: iso(T0 + 5000), endedAt: iso(T0 + 5100), outcome: 'normal', steps: [] },
  ];
  const e = computeE2eStats([set(1, [st('mission_photo', 'blocked', 1000, T0)])], { runs });
  const linked = e.sets[0].steps[0].runs;
  assert.deepEqual(linked.map((r) => [r.id, r.ms, r.failedNodes[0].reasonCode]), [['a', 800, 'GPS_OUT']]);
});

test('readE2eSets: jsonl을 읽고 깨진 줄은 세기만 한다, 폴더가 없으면 빈 목록', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'e2e-'));
  try {
    const good = set(1, [st('signup', 'pass', 100, T0)]);
    await writeFile(join(dir, 'a.jsonl'), `${JSON.stringify(good)}\n{깨진 줄\n\n${JSON.stringify({ no: 'steps' })}\n`);
    await writeFile(join(dir, 'memo.txt'), 'x');
    const r = await readE2eSets(dir);
    assert.equal(r.sets.length, 1);
    assert.equal(r.badLines, 2);
    assert.deepEqual(r.files, ['a.jsonl']);
    assert.deepEqual(await readE2eSets(join(dir, 'none')), { sets: [], badLines: 0, files: [] });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('readE2eLive: 진행 중 세트를 읽고, 오래 안 바뀌면 stale로 표시한다 (jsonl 목록에는 섞이지 않는다)', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'e2e-live-'));
  try {
    assert.equal(await readE2eLive(dir), null);
    const live = { runId: 'r', setNo: 3, totalSets: 40, steps: [st('signup', 'pass', 100, T0)], current: { step: 'first_meet', startedAt: iso(T0 + 200) }, done: false, updatedAt: iso(T0 + 200) };
    await writeFile(join(dir, '_live.json'), JSON.stringify(live));
    const fresh = await readE2eLive(dir, { now: T0 + 1000 });
    assert.deepEqual([fresh.setNo, fresh.current.step, fresh.stale], [3, 'first_meet', false]);
    assert.equal((await readE2eLive(dir, { now: T0 + 11 * 60_000 })).stale, true);
    assert.equal((await readE2eSets(dir)).sets.length, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('실행 하나는 단계 하나에만 붙는다: 몇 ms짜리 단계가 연달아 있어도 다음 단계의 실행이 앞 단계에 겹치지 않는다', () => {
  const steps = [st('signup', 'pass', 60, T0), st('first_meet', 'pass', 3, T0 + 60), st('first_setup', 'pass', 3, T0 + 63), st('chat', 'pass', 1500, T0 + 66)];
  const runs = [{ id: 'c', agent: 'chat', startedAt: iso(T0 + 67), endedAt: iso(T0 + 1500), outcome: 'normal', steps: [] }];
  const e = computeE2eStats([set(1, steps)], { runs });
  assert.deepEqual(e.sets[0].steps.map((x) => x.runs.length), [0, 0, 0, 1]);
  // 경계에서 시작한 실행은 그때 시작한 (뒤) 단계에 붙는다
  const edge = computeE2eStats([set(1, steps)], { runs: [{ ...runs[0], startedAt: iso(T0 + 66) }] });
  assert.deepEqual(edge.sets[0].steps.map((x) => x.runs.length), [0, 0, 0, 1]);
});
