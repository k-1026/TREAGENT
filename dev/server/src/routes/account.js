import { Router } from 'express';
import { readCaptchaToken, readPassword, readUsername } from '../account/account_rules.js';
import { createRateLimiter } from '../auth/rate_limiter.js';
import { createRequireLogin } from '../auth/require_login.js';

// 로그인 전에 부를 수 있는 주소(아이디 확인, 아이디 로그인)는 대입 시도를 막으려고 횟수를 제한한다. [확인 필요] 임시 값
const WINDOW_MS = 10 * 60 * 1000;
// 아이디 로그인에는 전체 제한을 두지 않고, 아이디별로는 실패만 센다.
// 남이 시도 횟수를 채워 다른 사람의 로그인을 막기 어렵게 하기 위해서다.
// 그래서 아이디별 실패 한도는 접속 위치 한도의 3배로 둔다. 접속 위치 하나로는 남의 아이디를 잠글 수 없고, 적어도 세 곳이 필요하다.
const LIMITS = Object.freeze({
  checkClient: 30,
  checkTotal: 300,
  loginClient: 10,
  loginNameFail: 30,
});

// 접속 위치는 앞단 프록시가 붙인 X-Forwarded-For의 마지막 값을 우선 쓴다 (admin_router.js와 같은 방식).
// [확인 필요] Railway에서 실제 값을 확인한다.
const clientOf = (req) =>
  String(req.headers['x-forwarded-for'] ?? '').split(',').pop().trim() || req.socket?.remoteAddress || 'unknown';

export function createAccountRouter({ store, verifier = null, passwordLogin = null, now = () => new Date() }) {
  const router = Router();
  const limiter = (max) => createRateLimiter({ max, windowMs: WINDOW_MS, now: () => now().getTime() });
  const limit = Object.fromEntries(Object.entries(LIMITS).map(([name, max]) => [name, limiter(max)]));
  const requireLogin = createRequireLogin(verifier);
  const tooMany = (res) => res.status(429).json({ error: 'TOO_MANY_ATTEMPTS' });
  const invalidInput = (res) => res.status(400).json({ error: 'INVALID_INPUT' }); // 입력값은 되돌려 주지 않는다

  // POST /account/username/check  본문: { username }  → { available }   가입 전에도 쓴다.
  //   저장할 때 DB가 한 번 더 막으므로 이 답은 참고용이다. 아이디가 주소(URL)에 남지 않게 POST 본문으로 받는다.
  router.post('/username/check', async (req, res) => {
    // 막힌 접속 위치가 전체 횟수를 쓰지 않도록 위치별 검사를 먼저 한다.
    if (!limit.checkClient.allow(clientOf(req)) || !limit.checkTotal.allow('all')) return tooMany(res);
    const username = readUsername(req.body);
    if (!username) return invalidInput(res);
    res.json({ available: !(await store.isUsernameTaken(username)) });
  });

  // POST /account/login  본문: { username, password, captchaToken? }  → { accessToken, refreshToken }
  //   없는 아이디와 틀린 비밀번호는 같은 답이다. 이메일은 앱에 돌려주지 않는다.
  router.post('/login', async (req, res) => {
    if (!limit.loginClient.allow(clientOf(req))) return tooMany(res);
    const username = readUsername(req.body);
    const password = readPassword(req.body);
    if (!username || !password) return invalidInput(res);
    if (!passwordLogin) return res.status(503).json({ error: 'AUTH_NOT_CONFIGURED' });
    // 먼저 한 번을 세고(동시에 몰아 보내도 넘지 못하게), 틀린 로그인이 아니었으면 되돌린다.
    if (!limit.loginNameFail.allow(username)) return tooMany(res);
    let result;
    try {
      const email = await store.findEmailByUsername(username);
      result = email ? await passwordLogin({ email, password, captchaToken: readCaptchaToken(req.body) }) : { ok: false, reason: 'INVALID' };
    } finally {
      if (result?.reason !== 'INVALID') limit.loginNameFail.release(username); // 성공, CAPTCHA 거절, 서버·Supabase 문제
    }
    if (result.ok) return res.json({ accessToken: result.accessToken, refreshToken: result.refreshToken });
    if (result.reason === 'RATE') return tooMany(res);
    if (result.reason === 'CAPTCHA') return res.status(400).json({ error: 'CAPTCHA_FAILED' });
    if (result.reason === 'UNAVAILABLE') return res.status(503).json({ error: 'LOGIN_UNAVAILABLE' });
    res.status(401).json({ error: 'INVALID_LOGIN' });
  });

  // GET /account/username  → { username, hasPassword, emailVerified }   내 아이디(없으면 null)와 가입 마무리 상태.
  //   셋 중 하나라도 없으면 앱이 가입 마무리 화면(/set_username)으로 보낸다. 간편 로그인과 아이디 로그인을 둘 다 쓸 수 있게 하기 위해서다.
  router.get('/username', requireLogin, async (req, res) => {
    const [username, status] = await Promise.all([store.getUsername(req.userId), store.getSignupStatus(req.userId)]);
    res.json({ username, hasPassword: status.hasPassword, emailVerified: status.emailVerified });
  });

  // POST /account/username  본문: { username }  → { username }   내 아이디 정하기. 한 번 정하면 바꿀 수 없다.
  //   계정은 로그인 토큰에서만 정한다.
  router.post('/username', requireLogin, async (req, res) => {
    const username = readUsername(req.body);
    if (!username) return invalidInput(res);
    const locked = () => res.status(409).json({ error: 'USERNAME_LOCKED' });
    const current = await store.getUsername(req.userId);
    if (current === username) return res.json({ username }); // 같은 값을 다시 보낸 것은 성공
    if (current) return locked();
    try {
      await store.createUsername(req.userId, username);
    } catch (err) {
      if (err?.code !== '23505') throw err; // 겹친 경우만 409로 바꾼다
      const mine = await store.getUsername(req.userId); // 그 사이에 내 아이디가 저장됐을 수 있다
      if (mine === username) return res.json({ username });
      if (mine) return locked();
      return res.status(409).json({ error: 'USERNAME_TAKEN' });
    }
    res.json({ username });
  });

  // POST /account/delete  → { deleted: true }   회원 탈퇴. 로그인이 필요하다.
  //   지울 계정은 로그인 토큰에서만 정한다. 본문은 읽지 않으므로 남의 id를 보내도 소용없다.
  //   DELETE 메서드 대신 POST를 쓴다 (app.js의 CORS가 GET, POST, PUT만 허용한다).
  //   실패하면 app.js의 오류 처리기가 INTERNAL_ERROR로 답한다. 계정 id는 로그에 남기지 않는다.
  router.post('/delete', requireLogin, async (req, res) => {
    if (!(await store.deleteAccount(req.userId))) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ deleted: true });
  });

  return router;
}
