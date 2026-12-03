// [auth_debug.ts] 로그인·가입·계정 찾기 오류를 개발 모드 콘솔에 남긴다 (어디서 막혔는지 찾기용).
//
// 규칙
//  - 개발 모드(__DEV__)에서만 출력한다. 배포된 앱·웹에서는 아무것도 남기지 않는다.
//  - 오류의 종류(status, code, message)와 위치(where)만 남긴다.
//    비밀번호, 인증 코드, 토큰, 이메일·아이디 같은 입력값은 넘기지도 출력하지도 않는다 (CLAUDE.md 개인정보).
//  - 콘솔에서 '[auth]'로 걸러 보면 이 기록만 보인다.
//
// 읽는 법
//  - status 500, message "Error sending ... email": Supabase가 메일을 보내지 못함 (SMTP 설정 확인)
//  - status 429: 너무 자주 요청함 / code captcha_failed: CAPTCHA 확인 실패
//  - 문자열(예: 'UNAVAILABLE', 'RATE_LIMIT'): 우리 서버(dev/server) API의 오류 이름 (server_api.ts)

type ErrorLike = { name?: string; status?: number; code?: string; message?: string } | string | null | undefined;

export function logAuthError(where: string, error: ErrorLike) {
  if (!__DEV__ || !error) return;
  if (typeof error === 'string') {
    console.error(`[auth] ${where} 실패`, { error });
    return;
  }
  console.error(`[auth] ${where} 실패`, {
    name: error.name,
    status: error.status,
    code: error.code,
    message: error.message,
  });
}
