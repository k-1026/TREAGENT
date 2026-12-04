// 하네스 결과 읽기: 실행 기록 폴더, 진행 중 파일, ralph-loop 상태 파일, 점검별 요약
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HARNESS_CHECKS, laneOf, parseRalphState, readHarnessLive, readHarnessRuns, readRalphState, summarizeHarness } from '../src/admin/harness_stats.js';

const run = (runId, results) => ({ runId, startedAt: '2026-12-03T00:00:00Z', endedAt: '2026-12-03T00:01:00Z', ms: 60000, allPass: results.every((r) => r === 'pass'), checks: HARNESS_CHECKS.map((c, i) => ({ id: c.id, result: results[i] ?? 'skipped', ms: 10, reason: results[i] === 'fail' ? `${c.id} 깨짐` : null })) });

test('readHarnessRuns: 최근 순으로 읽고 _live.json과 깨진 파일은 빼고 센다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'harness-'));
  try {
    writeFileSync(join(dir, '2026-12-03T01_a.json'), JSON.stringify(run('a', ['pass'])));
    writeFileSync(join(dir, '2026-12-03T02_b.json'), JSON.stringify(run('b', ['fail'])));
    writeFileSync(join(dir, '2026-12-03T03_bad.json'), '{깨짐');
    writeFileSync(join(dir, '_live.json'), JSON.stringify({ runId: 'b', done: false, updatedAt: new Date(0).toISOString() }));
    const { runs, bad } = await readHarnessRuns(dir);
    assert.deepEqual(runs.map((r) => r.runId), ['b', 'a']);
    assert.equal(bad, 1);
    const live = await readHarnessLive(dir, { now: 20 * 60_000 });
    assert.equal(live.runId, 'b');
    assert.equal(live.stale, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.deepEqual(await readHarnessRuns(join(tmpdir(), 'no-such-harness-dir')), { runs: [], bad: 0 });
  assert.equal(await readHarnessLive(null), null);
});

test('parseRalphState: 머리말에서 반복 상태를 읽고 session_id는 내지 않는다', async () => {
  const text = '---\nactive: true\niteration: 2\nsession_id: secret-session\nmax_iterations: 5\ncompletion_promise: "HARNESS GREEN"\nstarted_at: "2026-12-03T00:00:00Z"\n---\n\n하네스를 돌리고 고친다\n';
  const st = parseRalphState(text);
  assert.deepEqual(st, { active: true, iteration: 2, maxIterations: 5, completionPromise: 'HARNESS GREEN', startedAt: '2026-12-03T00:00:00Z', prompt: '하네스를 돌리고 고친다' });
  assert.equal(JSON.stringify(st).includes('secret-session'), false);
  assert.equal(parseRalphState('---\nactive: true\niteration: 1\nmax_iterations: 0\ncompletion_promise: null\n---\nx').maxIterations, null);
  assert.equal(parseRalphState('머리말 없음'), null);
  assert.equal(await readRalphState(join(tmpdir(), 'no-such-ralph.md')), null);
});

test('summarizeHarness: 점검마다 통과 수와 마지막 실패 이유를 센다 (건너뜀은 세지 않는다)', () => {
  const s = summarizeHarness([run('b', ['fail', 'pass']), run('a', ['pass', 'pass'])]);
  assert.equal(s.total, 2);
  assert.equal(s.allPassRuns, 1); // a는 해 본 점검이 모두 통과
  const unit = s.byCheck.find((x) => x.id === 'unit');
  assert.deepEqual([unit.pass, unit.runs, unit.lastFailReason], [1, 2, 'unit 깨짐']);
  assert.equal(s.byCheck.find((x) => x.id === 'e2e').runs, 0);
});

test('summarizeHarness: 레인 실행(--lane)은 전체 점검 통계에 넣지 않고 따로 센다', () => {
  const lane = { ...run('2026-12-03T00-00-00-000Z_lane-admin', ['pass', 'skipped', 'skipped', 'skipped', 'skipped', 'pass']), lane: 'admin' };
  const byId = run('2026-12-03T00-00-00-000Z_lane-card_r1', ['pass']); // lane 필드가 없는 옛 기록은 runId로 본다
  const full = run('full', ['fail', 'pass']);
  assert.equal(laneOf(byId), 'card');
  assert.equal(laneOf(full), null);
  const s = summarizeHarness([lane, byId, full]);
  assert.deepEqual([s.total, s.allPassRuns, s.laneRuns, s.laneAllPassRuns], [1, 0, 2, 1]);
  assert.deepEqual(s.byCheck.find((x) => x.id === 'unit').runs, 1);
});
