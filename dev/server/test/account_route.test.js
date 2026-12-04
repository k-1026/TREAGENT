import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { readPassword, readUsername } from '../src/account/account_rules.js';
import { createPgAccountStore } from '../src/account/account_store.js';
import { createPasswordLogin, createPasswordLoginFromEnv } from '../src/account/password_login.js';

// 아이디 로그인과 아이디 관리 (dev/account_recovery_design_v3.md). 가짜 저장소와 가짜 Supabase를 쓴다.
const NOW = () => new Date('2026-11-30T06:00:00Z');
const MY_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_ID = '22222222-2222-4222-8222-222222222222';
const EMAIL = 'harang.friend@example.test';
const PASSWORD = 'correct-horse-9';

const verifier = {
  verify: async (header) => (header === 'Bearer good' ? { ok: true, userId: MY_ID } : { ok: false }),
};

function memoryStore(initial = [[OTHER_ID, 'harang01']]) {
  const byUser = new Map(initial);
  const taken = (name) => [...byUser.values()].includes(name);
  return {
    byUser,
    findEmailByUsername: async (name) => (name === 'harang01' ? EMAIL : null),
    isUsernameTaken: async (name) => taken(name),
    getUsername: async (userId) => byUser.get(userId) ?? null,
    signup: { hasPassword: true, emailVerified: true },
    async getSignupStatus() { return this.signup; },
    createUsername: async (userId, name) => {
      if (byUser.has(userId) || taken(name)) throw Object.assign(new Error('duplicate'), { code: '23505' });
      byUser.set(userId, name);
    },
    deleteAccount: async () => true,
  };
}

const fakeLogin = async ({ email, password }) =>
  email === EMAIL && password === PASSWORD
    ? { ok: true, accessToken: 'access-1', refreshToken: 'refresh-1' }
    : { ok: false, reason: 'INVALID' };

async function withServer(run, options = {}) {
  const store = options.accountStore ?? memoryStore();
  const server = createApp({ accountStore: store, tokenVerifier: verifier, passwordLogin: fakeLogin, now: NOW, ...options });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/account`;
  const call = async (path, { method = 'POST', body, headers = {} } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
    });
    return { status: res.status, body: await res.json() };
  };
  try { await run(call, store); } finally { await new Promise((r) => server.close(r)); }
}
const AUTH = { Authorization: 'Bearer good' };

test('아이디는 영문 소문자·숫자 4~20자이고, 대문자와 앞뒤 공백은 다듬는다', () => {
  assert.equal(readUsername({ username: ' Harang01 ' }), 'harang01');
  assert.equal(readUsername({ username: 'abcd' }), 'abcd');
  assert.equal(readUsername({ username: 'a'.repeat(20) }), 'a'.repeat(20));
  for (const bad of ['abc', 'a'.repeat(21), 'ha rang', 'harang_1', '하랑이다', 'a@b.com', 1234, undefined]) {
    assert.equal(readUsername({ username: bad }), null);
  }
  assert.equal(readUsername(undefined), null);
});

test('비밀번호는 글자 1~200자만 받고, 다듬지 않는다', () => {
  assert.equal(readPassword({ password: ' a b ' }), ' a b ');
  for (const bad of ['', 'a'.repeat(201), 123, undefined]) assert.equal(readPassword({ password: bad }), null);
});

test('아이디 중복 확인은 로그인 없이 되고, 대소문자를 구분하지 않는다', async () => {
  await withServer(async (call) => {
    assert.deepEqual(await call('/username/check', { body: { username: 'HARANG01' } }), { status: 200, body: { available: false } });
    assert.deepEqual(await call('/username/check', { body: { username: 'newname1' } }), { status: 200, body: { available: true } });
    assert.deepEqual(await call('/username/check', { body: { username: 'a' } }), { status: 400, body: { error: 'INVALID_INPUT' } });
  });
});

test('아이디 중복 확인은 같은 접속 위치에서 30번이 넘으면 429', async () => {
  await withServer(async (call) => {
    const headers = { 'X-Forwarded-For': '203.0.113.9' };
    for (let i = 0; i < 30; i += 1) assert.equal((await call('/username/check', { body: { username: 'newname1' }, headers })).status, 200);
    assert.deepEqual(await call('/username/check', { body: { username: 'newname1' }, headers }), { status: 429, body: { error: 'TOO_MANY_ATTEMPTS' } });
  });
});

test('아이디 로그인은 토큰만 돌려주고 이메일은 돌려주지 않는다', async () => {
  await withServer(async (call) => {
    const r = await call('/login', { body: { username: 'Harang01', password: PASSWORD } });
    assert.deepEqual(r, { status: 200, body: { accessToken: 'access-1', refreshToken: 'refresh-1' } });
  });
});

test('없는 아이디와 틀린 비밀번호는 같은 답이다', async () => {
  await withServer(async (call) => {
    const expected = { status: 401, body: { error: 'INVALID_LOGIN' } };
    assert.deepEqual(await call('/login', { body: { username: 'harang01', password: 'wrong' } }), expected);
    assert.deepEqual(await call('/login', { body: { username: 'nobody99', password: PASSWORD } }), expected);
  });
});

test('로그인 입력이 이상하면 400, 로그인 설정이 없으면 503', async () => {
  await withServer(async (call) => {
    assert.equal((await call('/login', { body: { username: 'harang01' } })).status, 400);
    assert.equal((await call('/login', { body: { password: PASSWORD } })).status, 400);
  });
  await withServer(async (call) => {
    assert.deepEqual(await call('/login', { body: { username: 'harang01', password: PASSWORD } }), { status: 503, body: { error: 'AUTH_NOT_CONFIGURED' } });
  }, { passwordLogin: null });
});

test('Supabase가 막거나 응답하지 않으면 429·503으로 알린다', async () => {
  const body = { username: 'harang01', password: PASSWORD };
  await withServer(async (call) => {
    assert.equal((await call('/login', { body })).status, 429);
  }, { passwordLogin: async () => ({ ok: false, reason: 'RATE' }) });
  await withServer(async (call) => {
    assert.deepEqual(await call('/login', { body }), { status: 503, body: { error: 'LOGIN_UNAVAILABLE' } });
  }, { passwordLogin: async () => ({ ok: false, reason: 'UNAVAILABLE' }) });
});

// i번째 접속 위치에서 아이디 로그인을 한 번 시도한다 (접속 위치별 제한에 걸리지 않게 매번 바꾼다).
const loginFrom = (call, i, password = PASSWORD, username = 'harang01') =>
  call('/login', { body: { username, password }, headers: { 'X-Forwarded-For': `198.51.${Math.floor(i / 250)}.${i % 250}` } });

test('같은 아이디는 접속 위치를 바꿔도 실패가 30번이 넘으면 429', async () => {
  await withServer(async (call) => {
    for (let i = 0; i < 30; i += 1) assert.equal((await loginFrom(call, i, 'wrong')).status, 401);
    assert.equal((await loginFrom(call, 30)).status, 429);
    // 다른 아이디는 막히지 않는다
    assert.equal((await loginFrom(call, 31, 'wrong', 'nobody99')).status, 401);
  });
});

test('접속 위치 하나에서 남의 아이디로 틀린 비밀번호를 보내도, 주인은 다른 곳에서 로그인할 수 있다', async () => {
  await withServer(async (call) => {
    const attacker = { 'X-Forwarded-For': '203.0.113.7' };
    for (let i = 0; i < 10; i += 1) assert.equal((await call('/login', { body: { username: 'harang01', password: 'wrong' }, headers: attacker })).status, 401);
    assert.equal((await call('/login', { body: { username: 'harang01', password: 'wrong' }, headers: attacker })).status, 429); // 공격한 곳만 막힌다
    assert.equal((await loginFrom(call, 0)).status, 200);
  });
});

test('성공한 로그인은 아이디별 실패 횟수에 세지 않는다', async () => {
  await withServer(async (call) => {
    for (let i = 0; i < 29; i += 1) assert.equal((await loginFrom(call, i, 'wrong')).status, 401);
    for (let i = 29; i < 60; i += 1) assert.equal((await loginFrom(call, i)).status, 200);
    assert.equal((await loginFrom(call, 60, 'wrong')).status, 401); // 30번째 실패
    assert.equal((await loginFrom(call, 61)).status, 429);
  });
});

test('Supabase나 DB 문제로 끝난 시도는 아이디별 실패 횟수에 세지 않는다', async () => {
  for (const [passwordLogin, status] of [
    [async () => ({ ok: false, reason: 'UNAVAILABLE' }), 503],
    [async () => ({ ok: false, reason: 'RATE' }), 429],
    [async () => { throw new Error('boom'); }, 500],
  ]) {
    let broken = true;
    await withServer(async (call) => {
      for (let i = 0; i < 60; i += 1) assert.equal((await loginFrom(call, i)).status, status);
      broken = false;
      assert.equal((await loginFrom(call, 60)).status, 200);
    }, { passwordLogin: (input) => (broken ? passwordLogin(input) : fakeLogin(input)) });
  }
});

test('여러 곳의 실패가 많이 쌓여도 다른 사람의 아이디 로그인은 막히지 않는다', async () => {
  await withServer(async (call) => {
    for (let i = 0; i < 300; i += 1) assert.equal((await loginFrom(call, i, 'wrong', `nobody${i}`)).status, 401);
    assert.equal((await loginFrom(call, 300)).status, 200);
  });
});

test('접속자가 지어낸 앞쪽 X-Forwarded-For 값으로는 로그인 제한을 피할 수 없다', async () => {
  await withServer(async (call) => {
    for (let i = 0; i < 10; i += 1) {
      await call('/login', { body: { username: `nobody${i}0`, password: 'x' }, headers: { 'X-Forwarded-For': `10.0.0.${i}, 203.0.113.9` } });
    }
    const r = await call('/login', { body: { username: 'harang01', password: PASSWORD }, headers: { 'X-Forwarded-For': '10.0.0.99, 203.0.113.9' } });
    assert.equal(r.status, 429);
  });
});

test('내 아이디 읽기와 정하기는 로그인이 필요하다', async () => {
  await withServer(async (call, store) => {
    assert.equal((await call('/username', { method: 'GET' })).status, 401);
    assert.equal((await call('/username', { body: { username: 'newname1' } })).status, 401);
    assert.equal(store.byUser.has(MY_ID), false);
  });
});

test('간편 로그인으로만 가입한 계정은 비밀번호·이메일 인증 여부를 함께 알려 준다 (가입 마무리용)', async () => {
  await withServer(async (call, store) => {
    store.signup = { hasPassword: false, emailVerified: false };
    assert.deepEqual(await call('/username', { method: 'GET', headers: AUTH }), { status: 200, body: { username: null, hasPassword: false, emailVerified: false } });
  });
});

test('내 아이디는 처음엔 null이고, 한 번 정하면 바꿀 수 없다 (본문의 다른 id는 무시)', async () => {
  await withServer(async (call, store) => {
    assert.deepEqual(await call('/username', { method: 'GET', headers: AUTH }), { status: 200, body: { username: null, hasPassword: true, emailVerified: true } });
    assert.deepEqual(await call('/username', { body: { username: 'NewName1', userId: OTHER_ID }, headers: AUTH }), { status: 200, body: { username: 'newname1' } });
    assert.equal(store.byUser.get(MY_ID), 'newname1');
    // 같은 값을 다시 보내면 성공으로 본다 (앱이 다시 시도할 수 있게)
    assert.equal((await call('/username', { body: { username: 'newname1' }, headers: AUTH })).status, 200);
    assert.deepEqual(await call('/username', { body: { username: 'other222' }, headers: AUTH }), { status: 409, body: { error: 'USERNAME_LOCKED' } });
    assert.deepEqual(await call('/username', { method: 'GET', headers: AUTH }), { status: 200, body: { username: 'newname1', hasPassword: true, emailVerified: true } });
  });
});

test('남이 쓰는 아이디는 409 USERNAME_TAKEN, 규칙에 안 맞으면 400', async () => {
  await withServer(async (call) => {
    assert.deepEqual(await call('/username', { body: { username: 'harang01' }, headers: AUTH }), { status: 409, body: { error: 'USERNAME_TAKEN' } });
    assert.equal((await call('/username', { body: { username: 'a!' }, headers: AUTH })).status, 400);
  });
});

test('닉네임으로 찾던 주소는 없어졌다', async () => {
  await withServer(async (call) => {
    assert.equal((await call('/find-id', { body: { nickname: '하랑친구' } })).status, 404);
  });
});

test('아이디, 비밀번호, 이메일, 토큰은 로그에 남지 않는다', async (t) => {
  const lines = [];
  t.mock.method(console, 'log', (...args) => lines.push(args.join(' ')));
  await withServer(async (call) => {
    await call('/login', { body: { username: 'harang01', password: PASSWORD } });
  });
  await withServer(async (call) => {
    await call('/login', { body: { username: 'harang01', password: PASSWORD } });
  }, { passwordLogin: async () => { throw new Error(`failed for ${EMAIL} ${PASSWORD}`); } });
  const all = lines.join('\n');
  assert.match(all, /POST \/login 200/);
  for (const secret of ['harang01', PASSWORD, 'example.test', 'access-1']) assert.equal(all.includes(secret), false);
});

// ---------- Supabase 비밀번호 로그인 호출 ----------
test('비밀번호 로그인은 공개 키로 토큰 주소를 부르고 토큰 두 개만 돌려준다', async () => {
  const calls = [];
  const login = createPasswordLogin({
    supabaseUrl: 'https://abc.supabase.test/',
    anonKey: 'anon-key',
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return { ok: true, status: 200, json: async () => ({ access_token: 'a', refresh_token: 'r', user: { email: EMAIL } }) };
    },
  });
  assert.deepEqual(await login({ email: EMAIL, password: PASSWORD }), { ok: true, accessToken: 'a', refreshToken: 'r' });
  assert.equal(calls[0].url, 'https://abc.supabase.test/auth/v1/token?grant_type=password');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers.apikey, 'anon-key');
  assert.deepEqual(JSON.parse(calls[0].init.body), { email: EMAIL, password: PASSWORD });
});

test('비밀번호 로그인 실패는 INVALID, RATE, UNAVAILABLE로 나눈다', async () => {
  const withFetch = (fetchImpl) => createPasswordLogin({ supabaseUrl: 'https://abc.supabase.test', anonKey: 'k', fetchImpl });
  const status = (code, json = {}) => withFetch(async () => ({ ok: code < 300, status: code, json: async () => json }));
  const input = { email: EMAIL, password: PASSWORD };
  assert.deepEqual(await status(400)(input), { ok: false, reason: 'INVALID' });
  assert.deepEqual(await status(429)(input), { ok: false, reason: 'RATE' });
  assert.deepEqual(await status(500)(input), { ok: false, reason: 'UNAVAILABLE' });
  assert.deepEqual(await status(200, {})(input), { ok: false, reason: 'UNAVAILABLE' });
  assert.deepEqual(await withFetch(async () => { throw new Error('net'); })(input), { ok: false, reason: 'UNAVAILABLE' });
});

test('SUPABASE_URL이나 SUPABASE_ANON_KEY가 없으면 아이디 로그인을 만들지 않는다', () => {
  assert.equal(createPasswordLoginFromEnv({}), null);
  assert.equal(createPasswordLoginFromEnv({ SUPABASE_URL: 'https://abc.supabase.test' }), null);
  assert.equal(createPasswordLoginFromEnv({ SUPABASE_URL: 'https://YOUR_PROJECT_REF.supabase.co', SUPABASE_ANON_KEY: 'k' }), null);
  assert.equal(typeof createPasswordLoginFromEnv({ SUPABASE_URL: 'https://abc.supabase.test', SUPABASE_ANON_KEY: 'k' }), 'function');
});

// ---------- CAPTCHA: 검사는 Supabase가 하고, 서버는 앱이 받은 값을 그대로 넘긴다 ----------
test('로그인 토큰 검사처럼, 이 컴퓨터의 로컬 Supabase(http)에서도 아이디 로그인을 만든다', () => {
  for (const url of ['http://127.0.0.1:54321', 'http://localhost:54321/']) {
    assert.equal(typeof createPasswordLoginFromEnv({ SUPABASE_URL: url, SUPABASE_ANON_KEY: 'k' }), 'function', url);
  }
  for (const url of ['http://abc.supabase.test', 'http://127.0.0.1.example.test', 'http://localhost:54321/evil']) {
    assert.equal(createPasswordLoginFromEnv({ SUPABASE_URL: url, SUPABASE_ANON_KEY: 'k' }), null, url);
  }
});

test('아이디 로그인은 CAPTCHA 값을 Supabase 호출에 넘긴다 (긴 값도 받는다)', async () => {
  const seen = [];
  const passwordLogin = async (input) => { seen.push(input); return fakeLogin(input); };
  await withServer(async (call) => {
    const captchaToken = 't'.repeat(2048);
    assert.equal((await call('/login', { body: { username: 'harang01', password: PASSWORD, captchaToken } })).status, 200);
    assert.equal(seen[0].captchaToken, captchaToken);
    assert.equal((await call('/login', { body: { username: 'harang01', password: PASSWORD } })).status, 200);
    assert.equal(seen[1].captchaToken, null);
    for (const bad of [123, '', 'x'.repeat(4097)]) {
      await call('/login', { body: { username: 'harang01', password: PASSWORD, captchaToken: bad } });
      assert.equal(seen.at(-1).captchaToken, null);
    }
  }, { passwordLogin });
});

test('CAPTCHA가 틀리면 400 CAPTCHA_FAILED이고, 아이디별 실패 횟수에 세지 않는다', async () => {
  let rejected = true;
  await withServer(async (call) => {
    for (let i = 0; i < 20; i += 1) assert.deepEqual(await loginFrom(call, i), { status: 400, body: { error: 'CAPTCHA_FAILED' } });
    rejected = false;
    assert.equal((await loginFrom(call, 20)).status, 200);
  }, { passwordLogin: async (input) => (rejected ? { ok: false, reason: 'CAPTCHA' } : fakeLogin(input)) });
});

test('아이디 로그인 말고는 본문 크기 제한이 그대로다', async () => {
  await withServer(async (call) => {
    const r = await call('/username/check', { body: { username: 'newname1', extra: 'x'.repeat(2000) } });
    assert.notEqual(r.status, 200);
  });
});

test('비밀번호 로그인은 CAPTCHA 값이 있을 때만 gotrue_meta_security로 보내고, 거절은 CAPTCHA로 알린다', async () => {
  const bodies = [];
  const login = createPasswordLogin({
    supabaseUrl: 'https://abc.supabase.test',
    anonKey: 'k',
    fetchImpl: async (url, init) => {
      bodies.push(JSON.parse(init.body));
      return { ok: false, status: 400, json: async () => ({ error_code: 'captcha_failed' }) };
    },
  });
  assert.deepEqual(await login({ email: EMAIL, password: PASSWORD, captchaToken: 'tok' }), { ok: false, reason: 'CAPTCHA' });
  assert.deepEqual(bodies[0].gotrue_meta_security, { captcha_token: 'tok' });
  await login({ email: EMAIL, password: PASSWORD, captchaToken: null });
  assert.equal('gotrue_meta_security' in bodies[1], false);
});

// ---------- 회원 탈퇴: 로그인한 본인 계정만 지운다 ----------
async function withDeleteServer(run, { deleteAccount = async () => true, tokenVerifier = verifier } = {}) {
  const calls = [];
  const store = {
    ...memoryStore(),
    deleteAccount: async (userId) => {
      calls.push(userId);
      return deleteAccount(userId);
    },
  };
  await withServer(async (call) => {
    const remove = (authorization, body) => call('/delete', { body, headers: authorization ? { Authorization: authorization } : {} });
    await run(remove, calls);
  }, { accountStore: store, tokenVerifier });
}

test('탈퇴는 로그인이 없으면 401이고 아무것도 지우지 않는다', async () => {
  await withDeleteServer(async (remove, calls) => {
    assert.deepEqual(await remove(null), { status: 401, body: { error: 'UNAUTHORIZED' } });
    assert.deepEqual(await remove('Bearer bad'), { status: 401, body: { error: 'UNAUTHORIZED' } });
    assert.deepEqual(calls, []);
  });
});

test('로그인 설정이 없으면 탈퇴는 503으로 닫혀 있다', async () => {
  await withDeleteServer(async (remove, calls) => {
    assert.deepEqual(await remove('Bearer good'), { status: 503, body: { error: 'AUTH_NOT_CONFIGURED' } });
    assert.deepEqual(calls, []);
  }, { tokenVerifier: null });
});

test('탈퇴는 로그인한 본인 id만 지운다 (본문에 다른 id를 보내도 무시)', async () => {
  await withDeleteServer(async (remove, calls) => {
    const r = await remove('Bearer good', { userId: OTHER_ID });
    assert.deepEqual(r, { status: 200, body: { deleted: true } });
    assert.deepEqual(calls, [MY_ID]);
  });
});

test('이미 없는 계정이면 404', async () => {
  await withDeleteServer(async (remove, calls) => {
    assert.deepEqual(await remove('Bearer good'), { status: 404, body: { error: 'NOT_FOUND' } });
    assert.deepEqual(calls, [MY_ID]);
  }, { deleteAccount: async () => false });
});

test('삭제에 실패하면 500이고, 계정 id와 오류 내용은 응답과 로그에 남지 않는다', async (t) => {
  const lines = [];
  t.mock.method(console, 'log', (...args) => lines.push(args.join(' ')));
  await withDeleteServer(async (remove) => {
    assert.deepEqual(await remove('Bearer good'), { status: 500, body: { error: 'INTERNAL_ERROR' } });
  }, { deleteAccount: async (userId) => { throw new Error(`db failed for ${userId}`); } });
  const all = lines.join('\n');
  assert.equal(all.includes(MY_ID), false);
  assert.equal(all.includes('db failed'), false);
});

// ---------- 저장소 ----------
function recording(rows) {
  const calls = [];
  const store = createPgAccountStore({ query: async (sql, params) => { calls.push({ sql, params }); return rows; } });
  return { store, calls };
}

test('저장소는 계정 id를 파라미터로 넘겨 DB 함수 하나만 부른다', async () => {
  const { store, calls } = recording([{ deleted: true }]);
  assert.equal(await store.deleteAccount(MY_ID), true);
  assert.deepEqual(calls[0].params, [MY_ID]);
  assert.match(calls[0].sql, /public\.delete_account\(\$1::uuid\)/);
  assert.equal(calls[0].sql.includes(MY_ID), false);
  assert.equal(await recording([{ deleted: false }]).store.deleteAccount(MY_ID), false);
});

test('저장소는 아이디를 파라미터로 넘겨 이메일을 찾는다', async () => {
  const { store, calls } = recording([{ email: EMAIL }]);
  assert.equal(await store.findEmailByUsername('harang01'), EMAIL);
  assert.deepEqual(calls[0].params, ['harang01']);
  assert.match(calls[0].sql, /public\.account_usernames/);
  assert.match(calls[0].sql, /auth\.users/);
  assert.equal(calls[0].sql.includes('harang01'), false);
  assert.equal(await recording([]).store.findEmailByUsername('harang01'), null);
});

test('저장소의 아이디 읽기·확인·추가는 값을 파라미터로 넘기고, 바꾸는 문장은 없다', async () => {
  assert.equal(await recording([{ username: 'harang01' }]).store.getUsername(MY_ID), 'harang01');
  assert.equal(await recording([]).store.getUsername(MY_ID), null);
  assert.equal(await recording([{ taken: 1 }]).store.isUsernameTaken('harang01'), true);
  assert.equal(await recording([]).store.isUsernameTaken('harang01'), false);

  const { store, calls } = recording([]);
  await store.createUsername(MY_ID, 'harang01');
  assert.deepEqual(calls[0].params, [MY_ID, 'harang01']);
  assert.match(calls[0].sql, /insert into public\.account_usernames/);
  assert.doesNotMatch(calls[0].sql, /update|on conflict/i);
  assert.equal(calls[0].sql.includes('harang01'), false);
});

test('저장소의 가입 마무리 확인은 auth.users에서 비밀번호·이메일 인증 여부만 읽는다', async () => {
  const { store, calls } = recording([{ has_password: true, email_verified: false }]);
  assert.deepEqual(await store.getSignupStatus(MY_ID), { hasPassword: true, emailVerified: false });
  assert.deepEqual(calls[0].params, [MY_ID]);
  assert.match(calls[0].sql, /from auth\.users/);
  assert.equal(calls[0].sql.includes(MY_ID), false);
  assert.deepEqual(await recording([]).store.getSignupStatus(MY_ID), { hasPassword: false, emailVerified: false });
});
