// CAPTCHA(Cloudflare Turnstile) 설정. 사이트 키(공개 값)가 없으면 CAPTCHA를 보이지 않고 예전처럼 동작한다.
// 검사는 Supabase가 한다 (Authentication의 CAPTCHA 보호). 비밀 키는 Supabase에만 두고 앱·저장소에 넣지 않는다.
// 켜는 순서는 dev/account_recovery_design_v3.md를 따른다. 앱이 먼저 배포된 뒤에 Supabase에서 켠다.
export const CAPTCHA_SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? '';
export const CAPTCHA_ON = CAPTCHA_SITE_KEY.length > 0;

export const CAPTCHA_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
export const CAPTCHA_FAILED = '사람 확인에 실패했어요. 확인 상자를 다시 눌러 주세요.';
export const CAPTCHA_LOAD_FAILED = '확인 상자를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';

// 확인 상자의 결과. 통과하면 값, 만료·오류면 null.
export type CaptchaBoxProps = { onToken: (token: string | null) => void };
