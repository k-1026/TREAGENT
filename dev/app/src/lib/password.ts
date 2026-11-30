// 새 비밀번호 규칙과 안내 문구. 비밀번호 찾기(/forgot_password)와 내 정보의 비밀번호 변경이 같이 쓴다.
// 최소 길이는 가입 화면(signup.tsx의 MIN_PASSWORD)과 같다. 한쪽을 바꾸면 다른 쪽도 바꾼다.
export const MIN_PASSWORD = 8;

// 서버에 보내기 전에 검사한다. 문제가 없으면 null.
export function checkNewPassword(password: string, confirm: string): string | null {
  if (password.length < MIN_PASSWORD) return `비밀번호는 ${MIN_PASSWORD}자 이상으로 입력해 주세요.`;
  if (password !== confirm) return '새 비밀번호가 서로 달라요.';
  return null;
}

// Supabase가 저장을 거절했을 때 보여 줄 문구. 원문 오류는 화면과 로그에 남기지 않는다.
export function passwordSaveError(error: { code?: string }): string {
  if (error.code === 'same_password') return '지금 쓰는 비밀번호와 다른 것으로 정해 주세요.';
  if (error.code === 'weak_password') return '더 어려운 비밀번호로 정해 주세요.';
  return '비밀번호를 바꾸지 못했어요. 잠시 뒤 다시 해 주세요.';
}
