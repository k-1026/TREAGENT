import test from 'node:test';
import assert from 'node:assert/strict';
import { createStoryLoader } from '../src/places/load_stories.js';

const ROWS = [
  { id: 'J10-01', placeId: 'J10', sentence: '성당 문장', caution: false },
  { id: 'J10-02', placeId: 'J10', sentence: '두 번째 문장', caution: true },
  { id: 'J02-01', placeId: 'J02', sentence: '골목 문장', caution: false },
];

test('팀이 확인한(reviewed) 문장만 읽고 장소 id별로 묶는다', async () => {
  const texts = [];
  const load = createStoryLoader({ query: async (t) => (texts.push(t), ROWS) });
  const r = await load();
  assert.ok(texts[0].includes("status = 'reviewed'"));
  assert.deepEqual(r.get('J10').map((s) => s.id), ['J10-01', 'J10-02']);
  assert.equal(r.get('J10')[1].caution, true);
  assert.equal(r.get('J02').length, 1);
});

test('표가 없거나 DB가 실패하면 빈 묶음을 돌려준다 (코스는 막히지 않는다)', async () => {
  const load = createStoryLoader({ query: async () => { throw new Error('relation "place_stories" does not exist'); } });
  const r = await load();
  assert.equal(r.size, 0);
});

test('잠깐 기억해 두고 시간이 지나면 다시 읽는다', async () => {
  let n = 0;
  let t = 0;
  const load = createStoryLoader({ query: async () => (n += 1, ROWS), ttlMs: 1000, now: () => t });
  await load();
  await load();
  assert.equal(n, 1);
  t = 1000;
  await load();
  assert.equal(n, 2);
});

test('실패도 1분 동안 기억해서 바로 다시 읽지 않고, 1분 뒤에는 다시 읽는다', async () => {
  let n = 0;
  let t = 0;
  const load = createStoryLoader({ query: async () => { n += 1; throw new Error('timeout'); }, failTtlMs: 60000, now: () => t });
  assert.equal((await load()).size, 0);
  assert.equal((await load()).size, 0);
  assert.equal(n, 1);
  t = 60000;
  await load();
  assert.equal(n, 2);
});
