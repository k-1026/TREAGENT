import { isUsableSupabaseUrl } from '../auth/verify_token.js';

// 아이디 로그인: 서버가 찾은 이메일과 입력받은 비밀번호로 Supabase에 로그인해 토큰을 받는다.
// 공개(anon, publishable) 키만 쓴다. service role 키는 쓰지 않는다.
// 이메일, 비밀번호, 토큰, 오류 원문은 로그에 남기지 않는다.
const FETCH_TIMEOUT_MS = 5000;

// 돌려주는 값: { ok: true, accessToken, refreshToken } | { ok: false, reason: 'INVALID' | 'CAPTCHA' | 'RATE' | 'UNAVAILABLE' }
// captchaToken은 Supabase의 CAPTCHA 보호를 켰을 때 필요하다. supabase-js와 같은 이름(gotrue_meta_security)으로 보낸다.
export function createPasswordLogin({ supabaseUrl, anonKey, fetchImpl = globalThis.fetch }) {
  const url = `${supabaseUrl.replace(/\/+$/, '')}/auth/v1/token?grant_type=password`;
  return async function passwordLogin({ email, password, captchaToken = null }) {
    try {
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: { apikey: anonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, ...(captchaToken ? { gotrue_meta_security: { captcha_token: captchaToken } } : {}) }),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (res.status === 429) return { ok: false, reason: 'RATE' };
      if (res.status >= 400 && res.status < 500) {
        const failed = await res.json().catch(() => null);
        return { ok: false, reason: failed?.error_code === 'captcha_failed' ? 'CAPTCHA' : 'INVALID' };
      }
      if (!res.ok) return { ok: false, reason: 'UNAVAILABLE' };
      const body = await res.json();
      if (typeof body?.access_token !== 'string' || typeof body?.refresh_token !== 'string') return { ok: false, reason: 'UNAVAILABLE' };
      return { ok: true, accessToken: body.access_token, refreshToken: body.refresh_token };
    } catch {
      return { ok: false, reason: 'UNAVAILABLE' };
    }
  };
}

// 환경 변수에서 만든다. 설정이 없으면 null (그러면 아이디 로그인은 503).
//   주소 기준은 로그인 토큰 검사와 같다 (https, 또는 이 컴퓨터의 로컬 Supabase http).
export function createPasswordLoginFromEnv(env = process.env) {
  const url = env.SUPABASE_URL;
  if (!isUsableSupabaseUrl(url) || !env.SUPABASE_ANON_KEY) return null;
  return createPasswordLogin({ supabaseUrl: url, anonKey: env.SUPABASE_ANON_KEY });
}
