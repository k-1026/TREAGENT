// 메일로 보내는 인증 코드(Supabase OTP)의 입력 규칙과 안내 문구. 가입, 아이디 찾기, 비밀번호 찾기가 같이 쓴다.
// 코드 길이는 Supabase 설정을 따른다. 길이가 바뀌어도 입력할 수 있게 넉넉히 받는다. [확인 필요]
export const CODE_MAX = 10;
export const CODE_PLACEHOLDER = '메일로 받은 인증 코드';
export const CODE_WRONG = '코드가 맞지 않거나 시간이 지났어요. 코드를 다시 확인해 주세요.';
export const TOO_MANY_MAIL = '메일을 너무 자주 요청했어요. 잠시 뒤 다시 해 주세요.';
