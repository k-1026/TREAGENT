// 하네스 레인 정의(scripts/harness_lanes.mjs) 검사: 테스트 파일을 빠짐없이 한 곳에만 나누는지, --lane이 다른 레인 호출을 하지 않는지.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COMMON,
  FEATURE_CALLS,
  LANES,
  LANE_IDS,
  LANE_CHECKS,
  classifyTestFiles,
  featureCallsFor,
  laneOfTestFile,
  lanesOfTestFile,
  testFilesForLane,
} from '../scripts/harness_lanes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TEST_FILES = readdirSync(HERE).filter((n) => n.endsWith('.test.js'));

test('레인은 문서 2장의 8개다', () => {
  assert.deepEqual(LANE_IDS, ['account', 'course', 'chat', 'mission', 'card', 'games', 'room', 'admin']);
  assert.ok(!LANE_IDS.includes(COMMON));
});

test('모든 테스트 파일이 레인 하나 또는 공통에 정확히 한 번 들어간다', () => {
  const groups = classifyTestFiles(TEST_FILES);
  const all = Object.values(groups).flat();
  assert.equal(all.length, TEST_FILES.length);
  assert.deepEqual([...all].sort(), [...TEST_FILES].sort());
  assert.equal(new Set(all).size, all.length);
});

test('테스트 파일 하나가 두 레인에 걸리지 않는다', () => {
  for (const n of TEST_FILES) assert.ok(lanesOfTestFile(n).length <= 1, `${n}: ${lanesOfTestFile(n).join(', ')}`);
});

test('레인마다 테스트 파일이 하나 이상 있다', () => {
  const groups = classifyTestFiles(TEST_FILES);
  for (const id of LANE_IDS) assert.ok(groups[id].length > 0, id);
});

test('파일 이름 앞부분으로 레인을 고른다', () => {
  assert.equal(laneOfTestFile('admin_place_status.test.js'), 'admin');
  assert.equal(laneOfTestFile('place_status_route.test.js'), 'course');
  assert.equal(laneOfTestFile('gate.test.js'), 'account');
  assert.equal(laneOfTestFile('mission_rules.test.js'), 'mission');
  assert.equal(laneOfTestFile('cors.test.js'), COMMON);
  assert.equal(laneOfTestFile('app.test.js'), COMMON);
});

test('testFilesForLane은 모르는 레인이면 null', () => {
  assert.equal(testFilesForLane('nope', TEST_FILES), null);
  assert.deepEqual(testFilesForLane('games', ['games_board.test.js', 'cors.test.js', 'x.md']), ['games_board.test.js']);
});

test('features 호출은 레인 하나에만 속하고, 레인 없이 부르면 전체다', () => {
  for (const c of FEATURE_CALLS) assert.ok(LANE_IDS.includes(c.lane), c.id);
  assert.equal(new Set(FEATURE_CALLS.map((c) => c.id)).size, FEATURE_CALLS.length);
  assert.deepEqual(featureCallsFor(''), FEATURE_CALLS.map((c) => c.id));
  assert.equal(featureCallsFor('nope'), null);
});

test('--lane은 다른 레인의 features 호출을 포함하지 않는다', () => {
  const owner = new Map(FEATURE_CALLS.map((c) => [c.id, c.lane]));
  const seen = [];
  for (const id of LANE_IDS) {
    const calls = featureCallsFor(id);
    for (const c of calls) assert.equal(owner.get(c), id, `${id} 레인에 ${c}`);
    seen.push(...calls);
  }
  assert.equal(seen.length, FEATURE_CALLS.length); // 레인을 다 합치면 전체와 같다
  assert.deepEqual(featureCallsFor('admin'), []);
});

test('계정 탈퇴는 계정 레인에만, 전체 목록에서는 맨 끝이다', () => {
  assert.deepEqual(featureCallsFor('account').at(-1), 'POST /account/delete');
  assert.equal(FEATURE_CALLS.at(-1).id, 'POST /account/delete');
  for (const id of LANE_IDS.filter((x) => x !== 'account')) assert.ok(!featureCallsFor(id).includes('POST /account/delete'), id);
});

test('레인 기본 점검은 unit, features만이다', () => {
  assert.deepEqual([...LANE_CHECKS], ['unit', 'features']);
});

test('harness.mjs가 FEATURE_CALLS의 모든 호출을 구현한다', () => {
  const src = readFileSync(join(HERE, '../scripts/harness.mjs'), 'utf8');
  for (const c of FEATURE_CALLS) assert.ok(src.includes(`'${c.id}'`), c.id);
  for (const l of LANES) assert.ok(Array.isArray(l.src) && l.src.length > 0, l.id);
});
