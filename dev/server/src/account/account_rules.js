// 아이디(이메일)를 알려 줄 때는 전체를 보여 주지 않는다.
// 앞 두 글자만 남긴다. 이름 부분이 두 글자 이하면 한 글자만 남긴다. 이메일 모양이 아니면 null.
export function maskEmail(email) {
  if (typeof email !== 'string') return null;
  const at = email.lastIndexOf('@');
  if (at < 1 || at === email.length - 1) return null;
  const name = email.slice(0, at);
  const shown = name.slice(0, name.length > 2 ? 2 : 1);
  return `${shown}***${email.slice(at)}`;
}
