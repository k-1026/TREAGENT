import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryGameStores, createPgGameStores } from '../src/agents/stores/game_stores.js';

const U = { placeId: 'J10', field: 'closeHour', oldValue: '18', newValue: '17', sourceUrl: 'https://tour.daegu.go.kr/x' };

test('메모리 판: 변경 후보를 보관·조회·상태 변경하고, 반영은 기록만 쌓는다', async () => {
  const s = createMemoryGameStores();
  const id = await s.updates.add(U);
  assert.equal((await s.updates.get(id)).status, 'pending');
  await s.updates.setStatus(id, 'applied');
  assert.equal((await s.updates.list())[0].status, 'applied');
  await s.applyUpdate(U);
  assert.deepEqual(s.updatesApplied, [U]);
});

test('DB 판: 고칠 수 있는 항목만 열 이름으로 바꿔 places를 고치고, 값은 따로 넘긴다', async () => {
  const calls = [];
  const s = createPgGameStores({ query: async (sql, params) => (calls.push({ sql, params }), [{ id: 'u1' }]) });
  await s.applyUpdate(U);
  assert.ok(calls[0].sql.includes('set close_hour = $1'));
  assert.deepEqual(calls[0].params, [17, 'J10']);
  await s.applyUpdate({ ...U, field: 'address', newValue: '서성로 10' });
  assert.ok(calls[1].sql.includes('set address = $1'));
  await assert.rejects(() => s.applyUpdate({ ...U, field: 'status', newValue: 'open' }), /BAD_FIELD/);
  assert.equal(calls.length, 2);
  await s.updates.add(U);
  assert.ok(calls[2].sql.includes('insert into public.place_updates'));
});
