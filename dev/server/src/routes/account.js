import { Router } from 'express';
import { maskEmail } from '../account/account_rules.js';
import { createRateLimiter } from '../auth/rate_limiter.js';
import { createRequireLogin } from '../auth/require_login.js';
import { readNicknameOnly } from '../profile/profile_rules.js';

// 아이디 찾기는 로그인 전에 쓰는 주소라 누구나 부를 수 있다. 닉네임을 대입해 계정을 훑지 못하게 횟수를 제한한다. [확인 필요] 임시 값
const PER_CLIENT_LIMIT = Object.freeze({ max: 5, windowMs: 10 * 60 * 1000 });
const TOTAL_LIMIT = Object.freeze({ max: 100, windowMs: 10 * 60 * 1000 });

// 접속 위치는 앞단 프록시가 붙인 X-Forwarded-For의 마지막 값을 우선 쓴다 (admin_router.js와 같은 방식).
// [확인 필요] Railway에서 실제 값을 확인한다.
const clientOf = (req) =>
  String(req.headers['x-forwarded-for'] ?? '').split(',').pop().trim() || req.socket?.remoteAddress || 'unknown';

export function createAccountRouter({
  store,
  verifier = null,
  now = () => new Date(),
  clientLimiter = createRateLimiter({ ...PER_CLIENT_LIMIT, now: () => now().getTime() }),
  totalLimiter = createRateLimiter({ ...TOTAL_LIMIT, now: () => now().getTime() }),
}) {
  const router = Router();

  // POST /account/find-id  본문: { nickname }  → { maskedEmail }
  //   닉네임이 주소(URL)에 남지 않게 POST 본문으로 받는다. 닉네임과 이메일은 로그에 남기지 않는다.
  router.post('/find-id', async (req, res) => {
    // 막힌 접속 위치가 전체 횟수를 쓰지 않도록 위치별 검사를 먼저 한다.
    if (!clientLimiter.allow(clientOf(req)) || !totalLimiter.allow('all')) {
      res.status(429).json({ error: 'TOO_MANY_ATTEMPTS' });
      return;
    }
    const nickname = readNicknameOnly(req.body);
    if (!nickname) {
      res.status(400).json({ error: 'INVALID_INPUT' }); // 입력값은 되돌려 주지 않는다
      return;
    }
    const maskedEmail = maskEmail(await store.findEmailByNickname(nickname));
    if (!maskedEmail) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ maskedEmail });
  });

  // POST /account/delete  → { deleted: true }   회원 탈퇴. 로그인이 필요하다.
  //   지울 계정은 로그인 토큰에서만 정한다. 본문은 읽지 않으므로 남의 id를 보내도 소용없다.
  //   DELETE 메서드 대신 POST를 쓴다 (app.js의 CORS가 GET, POST, PUT만 허용한다).
  //   실패하면 app.js의 오류 처리기가 INTERNAL_ERROR로 답한다. 계정 id는 로그에 남기지 않는다.
  router.post('/delete', createRequireLogin(verifier), async (req, res) => {
    if (!(await store.deleteAccount(req.userId))) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ deleted: true });
  });

  return router;
}
