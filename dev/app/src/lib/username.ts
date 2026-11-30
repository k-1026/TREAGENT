// 로그인 아이디 규칙. 서버 account_rules.js, DB create_account_usernames.sql과 같다. 한쪽을 바꾸면 모두 바꾼다. [확인 필요]
export const USERNAME_MIN = 4;
export const USERNAME_MAX = 20;
export const USERNAME_HINT = `아이디는 영문 소문자와 숫자 ${USERNAME_MIN}~${USERNAME_MAX}자예요.`;

const USERNAME_PATTERN = /^[a-z0-9]{4,20}$/;

// 입력한 아이디를 다듬어(앞뒤 공백, 대문자) 검사한다. 규칙에 안 맞으면 null.
export function readUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const t = raw.trim().toLowerCase();
  return USERNAME_PATTERN.test(t) ? t : null;
}
