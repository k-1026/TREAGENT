// 오류를 콘솔에 남긴다. 종류·코드·상태·메시지만 남기고,
// 이메일·인증 코드·아이디·비밀번호·좌표 같은 입력값은 절대 넘기지 않는다.
// 배포된 웹에서도 원인을 볼 수 있도록 __DEV__ 조건을 걸지 않는다.
type AuthLikeError = { name?: string; status?: number; code?: string; message?: string };

export function logAuthError(where: string, e: AuthLikeError | null | undefined) {
  if (!e) return;
  console.error(`[${where}]`, { name: e.name, status: e.status, code: e.code, message: e.message });
}

export function logApiError(info: { method: string; path: string; error: string; status?: number; serverError?: string; detail?: string }) {
  // 주소 뒤의 ?쿼리는 잘라서 남긴다 (값이 들어갈 수 있는 부분)
  console.error('[server_api]', { ...info, path: info.path.split('?')[0] });
}
