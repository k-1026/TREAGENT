// 점검 결과 요약 업로드·읽기 (check_results): 로컬 DB 거부, 출력 원문 제거, 중복 건너뛰기, 파일·DB 합치기
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPgCheckReader, e2eRow, harnessRow, mergeByKey, uploadCheckResults } from '../src/admin/check_results.js';

const harnessRec = {
  runId: '2026-12-04T00-00-00-000Z_x', label: 'x', startedAt: '2026-12-04T00:00:00Z', endedAt: '2026-12-04T00:01:00Z', ms: 60000, allPass: false,
  checks: [{ id: 'unit', result: 'fail', ms: 10, reason: '실패 1개', detail: { fail: 1, failed: ['a'], tail: ['출력 원문'] } }, { id: 'e2e', result: 'skipped', ms: 0, reason: null, detail: null }],
};

// 가짜 DB: (kind, run_id, set_no)가 같으면 넣지 않는다 (on conflict do nothing 흉내)
function fakeDb() {
  const rows = [];
  const client = {
    async query(sql, params) {
      const [kind, runId, setNo] = params;
      if (rows.some((r) => r.kind === kind && r.runId === runId && r.setNo === setNo)) return { rowCount: 0 };
      rows.push({ kind, runId, setNo, body: JSON.parse(params[8]) });
      return { rowCount: 1 };
    },
    async end() {},
  };
  return { rows, connect: async () => client };
}

test('uploadCheckResults: 주소가 없거나 로컬 DB면 올리지 않는다', async () => {
  await assert.rejects(uploadCheckResults('', []), /CHECK_RESULTS_DATABASE_URL/);
  await assert.rejects(uploadCheckResults('postgresql://u:p@127.0.0.1:54322/postgres', [], { connect: fakeDb().connect }), /로컬 DB/);
  await assert.rejects(uploadCheckResults('postgresql://u:p@localhost:5432/postgres', [], { connect: fakeDb().connect }), /로컬 DB/);
});

test('uploadCheckResults: 하네스는 출력 원문(tail)을 빼고 올리고, 같은 실행은 두 번 넣지 않는다', async () => {
  const db = fakeDb();
  const url = 'postgresql://u:p@db.example.test:6543/postgres';
  assert.deepEqual(await uploadCheckResults(url, [harnessRow(harnessRec)], db), { added: 1, skipped: 0 });
  assert.deepEqual(await uploadCheckResults(url, [harnessRow(harnessRec)], db), { added: 0, skipped: 1 });
  assert.equal(db.rows.length, 1);
  const unit = db.rows[0].body.checks.find((c) => c.id === 'unit');
  assert.equal('tail' in unit.detail, false);
  assert.deepEqual(unit.detail.failed, ['a']);
  assert.equal(db.rows[0].setNo, 0);
});

test('e2eRow: 세트 번호로 나뉘어 세트마다 한 줄씩 들어간다', async () => {
  const db = fakeDb();
  const set = (n) => ({ runId: 'r1', label: 'harness', setNo: n, startedAt: `2026-12-04T00:0${n}:00Z`, endedAt: null, ms: 5, fullPass: n === 1, steps: [] });
  const r = await uploadCheckResults('postgresql://u:p@db.example.test/postgres', [set(1), set(2)].map(e2eRow), db);
  assert.deepEqual(r, { added: 2, skipped: 0 });
  assert.deepEqual(db.rows.map((x) => [x.kind, x.setNo]), [['e2e', 1], ['e2e', 2]]);
});

test('createPgCheckReader: DB 줄을 파일 기록과 같은 모양으로 바꾼다', async () => {
  // app.js의 공용 query처럼 행 배열을 바로 돌려준다
  const query = async (sql) => (sql.includes("kind = 'harness'")
    ? [{ run_id: 'h1', label: null, started_at: new Date('2026-12-04T00:00:00Z'), ended_at: null, ms: 3, all_pass: true, body: { checks: [{ id: 'unit', result: 'pass' }] } }]
    : [{ body: { runId: 'e', setNo: 2, startedAt: 'b', steps: [] } }, { body: { runId: 'e', setNo: 1, startedAt: 'a', steps: [] } }]);
  const reader = createPgCheckReader({ query });
  assert.deepEqual(await reader.harnessRuns(), [{ runId: 'h1', label: null, startedAt: '2026-12-04T00:00:00.000Z', endedAt: null, ms: 3, allPass: true, lane: null, checks: [{ id: 'unit', result: 'pass' }], source: 'db' }]);
  assert.deepEqual((await reader.e2eSets()).map((s) => [s.setNo, s.source]), [[1, 'db'], [2, 'db']]);
});

test('mergeByKey: 파일과 DB에 같은 실행이 있으면 파일 것만 남긴다', () => {
  const merged = mergeByKey([{ runId: 'a', from: 'file' }], [{ runId: 'a', from: 'db' }, { runId: 'b', from: 'db' }], (r) => r.runId);
  assert.deepEqual(merged.map((r) => `${r.runId}:${r.from}`), ['a:file', 'b:db']);
});
