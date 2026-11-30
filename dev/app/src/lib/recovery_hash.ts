// 비밀번호 재설정 링크로 들어온 주소의 # 뒤를 읽는다 (화면·브라우저와 무관한 순수 함수).
//   ok: true  → 링크의 인증값이 있다
//   ok: false → 링크가 만료됐거나 이미 썼다
//   null      → 재설정 링크가 아니다
export type RecoveryLink = { ok: true; accessToken: string; refreshToken: string } | { ok: false };

export function parseRecoveryHash(hash: string, pathname: string): RecoveryLink | null {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const accessToken = p.get('access_token');
  const refreshToken = p.get('refresh_token');
  if (p.get('type') === 'recovery' && accessToken && refreshToken) {
    return { ok: true, accessToken, refreshToken };
  }
  // 오류 주소에는 type이 없어 가입 확인 링크의 오류와 구분되지 않는다. 비밀번호 찾기 주소로 온 것만 다룬다.
  if (p.get('error_code') && pathname === '/forgot_password') return { ok: false };
  return null;
}
