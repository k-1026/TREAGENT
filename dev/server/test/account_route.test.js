import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { maskEmail } from '../src/account/account_rules.js';
import { createPgAccountStore } from '../src/account/account_store.js';

// 아이디 찾기: 닉네임을 주면 가린 이메일만 알려 준다. 로그인 전에 쓰는 주소라 로그인 검사가 없다.
const NOW = () => new Date('2026-11-30T06:00:00Z');
const ACCOUNTS = { 하랑친구: 'harang.friend@example.test' };
const accountStore = { findEmailByNickname: async (nickname) => ACCOUNTS[nickname] ?? null };

async function withServer(run, options = {}) {
  const server = createApp({ accountStore, tokenVerifier: null, now: NOW, ...options });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const find = async (body, headers = {}) => {
    const res = await fetch(`${base}/account/find-id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  try { await run(find); } finally { await new Promise((r) => server.close(r)); }
}

test('이메일은 앞 두 글자만 남기고 가린다. 두 글자 이하면 한 글자만 남긴다', () => {
  assert.equal(maskEmail('harang.friend@example.test'), 'ha***@example.test');
  assert.equal(maskEmail('abc@example.test'), 'ab***@example.test');
  assert.equal(maskEmail('ab@example.test'), 'a***@example.test');
  assert.equal(maskEmail('a@example.test'), 'a***@example.test');
});

test('이메일 모양이 아니면 가린 값을 만들지 않는다', () => {
  assert.equal(maskEmail(null), null);
  assert.equal(maskEmail(''), null);
  assert.equal(maskEmail('no-at-sign'), null);
  assert.equal(maskEmail('@example.test'), null);
});

test('로그인 없이 닉네임으로 찾으면 가린 이메일만 돌려준다', async () => {
  await withServer(async (find) => {
    const r = await find({ nickname: ' 하랑친구 ' });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { maskedEmail: 'ha***@example.test' });
  });
});

test('없는 닉네임은 404, 규칙에 안 맞는 입력은 400', async () => {
  await withServer(async (find) => {
    assert.deepEqual(await find({ nickname: '없는사람' }), { status: 404, body: { error: 'NOT_FOUND' } });
    assert.deepEqual(await find({ nickname: 'a' }), { status: 400, body: { error: 'INVALID_INPUT' } });
    assert.deepEqual(await find({}), { status: 400, body: { error: 'INVALID_INPUT' } });
  });
});

test('같은 접속 위치에서 5번이 넘으면 429, 다른 위치는 막히지 않는다', async () => {
  await withServer(async (find) => {
    const from = { 'X-Forwarded-For': '203.0.113.9' };
    for (let i = 0; i < 5; i += 1) assert.equal((await find({ nickname: '없는사람' }, from)).status, 404);
    assert.deepEqual(await find({ nickname: '하랑친구' }, from), { status: 429, body: { error: 'TOO_MANY_ATTEMPTS' } });
    assert.equal((await find({ nickname: '하랑친구' }, { 'X-Forwarded-For': '198.51.100.7' })).status, 200);
  });
});

test('접속자가 지어낸 앞쪽 X-Forwarded-For 값으로는 제한을 피할 수 없다', async () => {
  await withServer(async (find) => {
    for (let i = 0; i < 5; i += 1) await find({ nickname: '없는사람' }, { 'X-Forwarded-For': `10.0.0.${i}, 203.0.113.9` });
    assert.equal((await find({ nickname: '없는사람' }, { 'X-Forwarded-For': '10.0.0.99, 203.0.113.9' })).status, 429);
  });
});

test('접속 위치를 바꿔 가며 보내도 전체 100번이 넘으면 429', async () => {
  await withServer(async (find) => {
    for (let i = 0; i < 100; i += 1) {
      assert.equal((await find({ nickname: '없는사람' }, { 'X-Forwarded-For': `198.51.100.${i}` })).status, 404);
    }
    assert.equal((await find({ nickname: '하랑친구' }, { 'X-Forwarded-For': '203.0.113.200' })).status, 429);
  });
});

test('닉네임과 이메일은 로그에 남지 않는다', async (t) => {
  const lines = [];
  t.mock.method(console, 'log', (...args) => lines.push(args.join(' ')));
  await withServer(async (find) => {
    await find({ nickname: '하랑친구' });
  });
  const all = lines.join('\n');
  // 요청 로그는 라우터 안쪽 경로만 찍는다 (다른 라우터와 같은 동작)
  assert.match(all, /POST \/find-id 200/);
  assert.equal(all.includes('하랑친구'), false);
  assert.equal(all.includes('example.test'), false);
});

test('저장소는 닉네임을 파라미터로 넘기고, 대소문자를 구분하지 않고 찾는다', async () => {
  const calls = [];
  const store = createPgAccountStore({
    query: async (sql, params) => {
      calls.push({ sql, params });
      return [{ email: 'harang.friend@example.test' }];
    },
  });
  assert.equal(await store.findEmailByNickname('Harang'), 'harang.friend@example.test');
  assert.deepEqual(calls[0].params, ['Harang']);
  assert.match(calls[0].sql, /lower\(p\.nickname\) = lower\(\$1::text\)/);
  assert.match(calls[0].sql, /auth\.users/);
  assert.equal(calls[0].sql.includes('Harang'), false);

  const empty = createPgAccountStore({ query: async () => [] });
  assert.equal(await empty.findEmailByNickname('Harang'), null);
});
