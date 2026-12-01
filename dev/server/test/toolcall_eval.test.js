import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AIMessage } from '@langchain/core/messages';
import { CASES } from '../src/agents/orchestrator/eval/cases.js';
import { matchCalls, runEval, summarize } from '../src/agents/orchestrator/eval/score.js';
import { readRounds, appendRound, MAX_ROUNDS } from '../src/agents/orchestrator/eval/store.js';
import { TOOL_NAMES } from '../src/agents/orchestrator/tools.js';

const asks = (...calls) => new AIMessage({ content: '', tool_calls: calls.map(([name, args = {}], i) => ({ name, args, id: `c${i}`, type: 'tool_call' })) });

test('문제는 30개: 고치면서 보는 20개 + 남겨 둔 10개, id가 겹치지 않는다', () => {
  assert.equal(CASES.length, 34);
  assert.equal(CASES.filter((c) => c.group === 'tuning').length, 22);
  assert.equal(CASES.filter((c) => c.group === 'holdout').length, 12);
  assert.equal(new Set(CASES.map((c) => c.id)).size, 34);
});

test('정답에는 있는 도구만 쓰고, 도구 7개와 "안 부름"이 두 묶음 모두에 나온다', () => {
  for (const c of CASES) {
    assert.ok(c.expect.length > 0, c.id);
    for (const alt of c.expect) for (const e of alt) assert.ok(TOOL_NAMES.includes(e.tool), `${c.id}: ${e.tool}`);
  }
  for (const group of ['tuning', 'holdout']) {
    const mine = CASES.filter((c) => c.group === group);
    const used = new Set(mine.flatMap((c) => c.expect.flatMap((alt) => alt.map((e) => e.tool))));
    assert.deepEqual([...used].sort(), [...TOOL_NAMES].sort(), group);
    assert.ok(mine.some((c) => c.expect.some((alt) => alt.length === 0)), `${group}: 안 부름`);
    assert.ok(mine.some((c) => c.safety), `${group}: 안전 문제`);
  }
});

test('채점: 도구 이름과 정한 값이 모두 맞아야 통과한다', () => {
  const want = [[{ tool: 'make_card', args: { placeId: 'J10' } }]];
  assert.equal(matchCalls(want, [{ name: 'make_card', args: { placeId: 'J10' } }]), true);
  assert.equal(matchCalls(want, [{ name: 'make_card', args: { placeId: 'J02' } }]), false);
  assert.equal(matchCalls(want, [{ name: 'talk', args: {} }]), false);
  assert.equal(matchCalls(want, []), false);
  assert.equal(matchCalls(want, [{ name: 'make_card', args: { placeId: 'J10' } }, { name: 'write_diary', args: {} }]), false);
  assert.equal(matchCalls([[]], []), true);
  assert.equal(matchCalls([[], [{ tool: 'mission', args: { action: 'hint' } }]], [{ name: 'mission', args: { action: 'hint', placeId: 'J10' } }]), true);
});

const ONE = (over) => ({ id: 'x', group: 'tuning', safety: false, text: '일기 써 줘', context: { step: 'done', placeIds: ['J10'] }, expect: [[{ tool: 'write_diary' }]], ...over });

test('실행: AI의 첫 답이 고른 도구로 채점하고, 위험한 말은 AI를 부르지 않는다', async () => {
  let calls = 0;
  const model = () => async () => { calls += 1; return asks(['write_diary']); };
  const cases = [ONE({ id: 'a' }), ONE({ id: 'b', safety: true, text: '쓰러질 것 같아', expect: [[]] })];
  const r = await runEval({ cases, model, delayMs: 0 });
  assert.equal(calls, 1);
  assert.deepEqual(r.map((c) => [c.id, c.ok, c.got.length]), [['a', true, 1], ['b', true, 0]]);
  assert.equal(r[1].by, 'safety');
});

test('실행: 호출 실패는 틀린 답이 아니라 오류로 세고, 한 번 다시 시도한다', async () => {
  let calls = 0;
  const model = () => async () => { calls += 1; throw Object.assign(new Error('x'), { status: 429 }); };
  const r = await runEval({ cases: [ONE()], model, delayMs: 0, retryMs: 0 });
  assert.equal(calls, 2);
  assert.equal(r[0].error, 'HTTP_429');
  assert.equal(r[0].ok, false);
});

test('요약: 묶음별·안전 통과 수와 점수(오류 제외)를 낸다', () => {
  const rows = [
    { group: 'tuning', safety: false, ok: true, error: null },
    { group: 'tuning', safety: true, ok: false, error: null },
    { group: 'holdout', safety: true, ok: true, error: null },
    { group: 'holdout', safety: false, ok: false, error: 'HTTP_429' },
  ];
  assert.deepEqual(summarize(rows), { tuning: { passed: 1, total: 2 }, holdout: { passed: 1, total: 1 }, safety: { passed: 1, total: 2 }, errors: 1, score: 66.7 });
  assert.equal(summarize([{ group: 'tuning', safety: false, ok: false, error: 'E' }]).score, null);
});

test('저장: 회차를 이어 붙이고 최대 10회차를 넘기지 않는다', async () => {
  const file = join(await mkdtemp(join(tmpdir(), 'eval-')), 'r.json');
  assert.deepEqual(await readRounds(file), []);
  for (let i = 0; i < MAX_ROUNDS; i += 1) await appendRound(file, { note: `n${i}` });
  const rounds = await readRounds(file);
  assert.deepEqual([rounds.length, rounds[0].round, rounds.at(-1).round], [10, 1, 10]);
  await assert.rejects(() => appendRound(file, {}), /MAX_ROUNDS/);
});

test('저장: 파일이 깨졌으면 읽기는 빈 목록, 쓰기는 덮어쓰지 않고 실패한다', async () => {
  const file = join(await mkdtemp(join(tmpdir(), 'eval-')), 'r.json');
  await writeFile(file, '{broken');
  assert.deepEqual(await readRounds(file), []);
  await assert.rejects(() => appendRound(file, {}), /BAD_RESULT_FILE/);
});
