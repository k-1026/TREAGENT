// 아이디 규칙: 영문 소문자·숫자 4~20자. create_account_usernames.sql의 check, 앱 username.ts와 같은 규칙이다.
// 한쪽을 바꾸면 모두 바꾼다. [확인 필요] 팀 확인 전
export const USERNAME_PATTERN = /^[a-z0-9]{4,20}$/;
const PASSWORD_MAX = 200;
const CAPTCHA_MAX = 4096;

// 본문 { username }을 검사한다. 대문자와 앞뒤 공백은 다듬고, 규칙에 안 맞으면 null.
export function readUsername(body) {
  const { username } = body ?? {};
  if (typeof username !== 'string') return null;
  const t = username.trim().toLowerCase();
  return USERNAME_PATTERN.test(t) ? t : null;
}

// 본문 { password }를 검사한다. 비밀번호는 다듬지 않는다. 길이가 이상하면 null.
export function readPassword(body) {
  const { password } = body ?? {};
  if (typeof password !== 'string' || password.length === 0 || password.length > PASSWORD_MAX) return null;
  return password;
}

// 본문 { captchaToken }. 앱이 CAPTCHA를 켠 경우에만 온다. 없거나 이상하면 null (검사는 Supabase가 한다).
export function readCaptchaToken(body) {
  const { captchaToken } = body ?? {};
  return typeof captchaToken === 'string' && captchaToken.length > 0 && captchaToken.length <= CAPTCHA_MAX ? captchaToken : null;
}
