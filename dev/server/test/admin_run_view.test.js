import test from 'node:test';
import assert from 'node:assert/strict';
import { GRAPHS } from '../src/admin/agent_graphs.js';
import { describeRun } from '../src/admin/run_view.js';

const g = GRAPHS.course;
const step = (seq, node, verdict = 'pass', reasonCode = null) => ({ seq, node, verdict, reasonCode });
const run = (steps, extra = {}) => ({ status: 'running', startedAt: '2026-11-25T00:00:00.000Z', steps, ...extra });
const NOW = Date.parse('2026-11-25T00:00:10.000Z');

test('아직 끝난 노드가 없으면 첫 노드가 도는 중이다', () => {
  assert.deepEqual(describeRun(run([]), g, { now: NOW }).currentNodes, ['prepare']);
});

test('마지막으로 끝난 노드가 통과면 화살표의 다음 노드가 도는 중이다', () => {
  const v = describeRun(run([step(1, 'prepare'), step(2, 'history')]), g, { now: NOW });
  assert.deepEqual(v.currentNodes, ['order']);
  assert.equal(v.status, 'running');
});

test('확인이 실패하면 테마 AI로 되돌아가고, 실제로 돌아간 테마의 되돌이만 센다', () => {
  const steps = [step(1, 'prepare'), step(2, 'nature'), step(3, 'order'), step(4, 'checker', 'fail', 'NOT_OPEN'), step(5, 'nature')];
  const v = describeRun(run(steps.slice(0, 4)), g, { now: NOW });
  assert.deepEqual(v.currentNodes, ['history', 'culture', 'nature']); // 기록만으로는 어느 테마로 돌아갈지 모른다
  const full = describeRun(run(steps), g, { now: NOW });
  const hit = (to) => full.loopHits.find((l) => l.from === 'checker' && l.to === to);
  assert.deepEqual([hit('nature').count, hit('history').count], [1, 0]);
  assert.deepEqual(full.nodeStats.checker, { runs: 1, fails: 1, lastReason: 'NOT_OPEN' });
  assert.equal(full.nodeStats.nature.runs, 2);
});

test('상한을 다 쓰고 대체 코스로 가면 실제로 돈 테마의 되돌이만 소진으로 표시된다', () => {
  const steps = [step(1, 'history'), step(2, 'order'), step(3, 'checker', 'fail', 'NOT_OPEN'), step(4, 'history'), step(5, 'order'), step(6, 'checker', 'fail', 'NOT_OPEN'), step(7, 'substitute')];
  const v = describeRun(run(steps, { status: 'ended' }), g, { now: NOW });
  const hit = (to) => v.loopHits.find((l) => l.from === 'checker' && l.to === to);
  assert.deepEqual([hit('history').count, hit('history').exhausted], [1, true]);
  assert.equal(hit('culture').exhausted, false);
});

test('끝 줄이 있으면 도는 노드가 없다', () => {
  const v = describeRun(run([step(1, 'prepare')], { status: 'ended' }), g, { now: NOW });
  assert.deepEqual(v.currentNodes, []);
  assert.equal(v.status, 'ended');
});

test('끝 줄 없이 오래되면 중단됨(stale)이고 도는 노드는 없다', () => {
  const v = describeRun(run([step(1, 'prepare')]), g, { now: NOW, staleAfterMs: 5_000 });
  assert.equal(v.status, 'stale');
  assert.deepEqual(v.currentNodes, []);
});

test('마지막 노드가 에러면 도는 노드가 없다 (폴백으로 끝나는 중)', () => {
  const v = describeRun(run([step(1, 'prepare'), step(2, 'history', 'error', 'LLM_TIMEOUT')]), g, { now: NOW });
  assert.deepEqual(v.currentNodes, []);
  assert.equal(v.nodeStats.history.lastReason, 'LLM_TIMEOUT');
});

test('구조도에 없는 노드 이름은 unknownNodes에 모이고 통계에서 빠진다', () => {
  const v = describeRun(run([step(1, 'prepare'), step(2, 'mystery')]), g, { now: NOW });
  assert.deepEqual(v.unknownNodes, ['mystery']);
  assert.equal(v.nodeStats.mystery, undefined);
});

test('단계 순서가 섞여 들어와도 seq로 정렬해서 계산한다', () => {
  const v = describeRun(run([step(2, 'history'), step(1, 'prepare')]), g, { now: NOW });
  assert.deepEqual(v.currentNodes, ['order']);
});

test('입력 run을 바꾸지 않는다', () => {
  const r = run([step(2, 'history'), step(1, 'prepare')]);
  describeRun(r, g, { now: NOW });
  assert.deepEqual(r.steps.map((s) => s.seq), [2, 1]);
});
