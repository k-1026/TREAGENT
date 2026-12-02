/*
 * [social_login.ts] 구글·카카오 로그인 (Supabase OAuth)
 *
 * 역할
 *  - 구글 또는 카카오 계정으로 로그인한다. 서버 코드는 쓰지 않고 Supabase Auth가 처리한다.
 *  - 로그인에 성공하면 세션이 생기고, 화면 이동은 _layout.tsx가 한다 (아이디가 없으면 /set_username).
 *
 * 동작 순서
 *  - 웹: Supabase 로그인 페이지 → 구글·카카오 → 다시 /login?code=... 로 돌아온다.
 *        supabase.ts의 detectSessionInUrl이 주소의 code를 읽어 세션으로 바꾼다 (PKCE 방식).
 *  - 폰: 앱 안 브라우저(expo-web-browser)로 같은 과정을 거친 뒤 treagent://login?code=... 로 돌아오면
 *        exchangeCodeForSession()으로 세션을 받는다.
 *
 * 사람이 할 설정 (대시보드, 코드 밖)
 *  - Supabase Authentication → Sign In / Providers에서 Google, Kakao를 켜고 각 Client ID·Secret을 넣는다.
 *  - Supabase Authentication → URL Configuration → Redirect URLs에 웹 주소(/login)와 treagent://** 를 넣는다.
 *  - 카카오의 이메일 동의 항목 사용 가능 여부 [확인 필요]. 쓸 수 없으면 Supabase Kakao 설정의 "Allow users without an email"을 켤지 팀이 정한다.
 *
 * 주의
 *  - 주소의 code와 토큰은 console.log로 출력하지 않는다.
 */
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

export type SocialProvider = 'google' | 'kakao';

// 로그인 창이 닫힌 뒤 웹에서 남은 창을 정리한다 (expo-web-browser 안내대로 앱 시작 때 한 번 부른다)
WebBrowser.maybeCompleteAuthSession();

const FAILED = '로그인하지 못했어요. 잠시 뒤 다시 해 주세요.';

// 돌아온 주소에서 값 하나를 읽는다 (?code=... 또는 #error=...)
function readParam(url: string, key: string): string | null {
  const m = url.match(new RegExp(`[?&#]${key}=([^&#]*)`));
  return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
}

// 폰에서 성공하면 null, 실패하면 보여 줄 문구.
// 사용자가 창을 닫았거나 웹에서 페이지를 옮기는 중이면 '' (문구도 성공 연출도 없이 그대로 둔다)
export async function signInWithSocial(provider: SocialProvider): Promise<string | null> {
  if (Platform.OS === 'web') {
    // 같은 창에서 이동한다. 돌아오면 /login 화면이 다시 열리고 supabase.ts가 세션을 만든다.
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/login` },
    });
    return error ? FAILED : ''; // 곧 다른 페이지로 넘어가므로 성공 연출은 돌아온 뒤에도 하지 않는다
  }

  const redirectTo = Linking.createURL('login');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) return FAILED;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return '';

  const code = readParam(result.url, 'code');
  if (!code) return FAILED; // 거절·오류로 돌아오면 code 대신 error가 붙어 온다
  const exchanged = await supabase.auth.exchangeCodeForSession(code);
  return exchanged.error ? FAILED : null;
}

// 웹에서 로그인에 실패하고 돌아왔을 때 주소에 남은 오류를 읽는다. 없으면 null.
export function readSocialErrorFromUrl(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const url = window.location.href;
  return readParam(url, 'error') ? FAILED : null;
}
