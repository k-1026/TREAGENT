// 비밀번호 재설정 링크. 메일의 링크를 누르면 Supabase가 웹 주소의 # 뒤에 인증값을 붙여 보낸다.
// 앱이 켜질 때 한 번만 읽는다 (화면 이동이 주소를 바꾸기 전에). 폰 앱에서는 쓰지 않는다 (링크는 브라우저에서 열린다).
import { Platform } from 'react-native';
import { parseRecoveryHash, RecoveryLink } from './recovery_hash';

// 폰 앱에서 메일을 요청할 때 링크가 열릴 웹 주소
const WEB_URL = 'https://treagent-web.vercel.app';
const onWeb = Platform.OS === 'web' && typeof window !== 'undefined' && !!window.location;

// 인증값이 주소창과 방문 기록에 남지 않게 # 뒤를 지운다
function eraseHash() {
  if (onWeb && window.location.hash) {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }
}

function readOnce(): RecoveryLink | null {
  if (!onWeb) return null;
  const link = parseRecoveryHash(window.location.hash, window.location.pathname);
  if (link) eraseHash();
  return link;
}

let pending = readOnce();

// 아직 처리하지 않은 링크. 없으면 null.
export const peekRecoveryLink = () => pending;
export const clearRecoveryLink = () => {
  pending = null;
  // 화면 라우터가 켜지면서 처음 주소(# 포함)를 다시 써 넣으므로, 그 뒤에 한 번 더 지운다
  setTimeout(eraseHash, 0);
};

// 재설정 메일의 링크가 열릴 주소. Supabase의 Redirect URLs에 없으면 Site URL로 열린다.
export const resetRedirectUrl = () => `${onWeb ? window.location.origin : WEB_URL}/forgot_password`;
