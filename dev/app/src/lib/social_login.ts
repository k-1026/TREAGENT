/*
 * [social_login.ts] 구글 로그인 (Supabase OAuth)
 *
 * 역할
 *  - 구글 계정으로 로그인하거나 가입한다. 서버 코드는 쓰지 않고 Supabase Auth가 처리한다.
 *  - 로그인에 성공하면 세션이 생기고, 화면 이동은 _layout.tsx가 한다.
 *    아이디·비밀번호·이메일 인증 중 빠진 것이 있으면 가입 마무리(/set_username)로 간다.
 *  - 카카오·네이버는 2026-12-01 사용자 결정으로 뺐다 (팀 확인 전).
 *
 * 동작 순서
 *  - 웹: Supabase 로그인 페이지 → 구글 → 다시 /login?code=... 로 돌아온다.
 *        supabase.ts의 detectSessionInUrl이 주소의 code를 읽어 세션으로 바꾼다 (PKCE 방식).
 *  - 폰: 앱 안 브라우저(expo-web-browser)로 같은 과정을 거친 뒤 treagent://login?code=... 로 돌아오면
 *        exchangeCodeForSession()으로 세션을 받는다.
 *
 * 사람이 할 설정 (대시보드, 코드 밖) — dev/social_login_setup_v1.md
 *
 * 주의
 *  - 주소의 code와 토큰은 console.log로 출력하지 않는다.
 */
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { logAuthError } from './auth_debug';
import { supabase } from './supabase';

export type SocialProvider = 'google';

// 간편 로그인의 결과
//  - signedIn : 세션이 생겼다 (열쇠 연출을 켠다)
//  - error    : 보여 줄 문구. ''이면 아무것도 보여 주지 않는다 (사용자가 창을 닫았거나, 웹에서 다른 페이지로 넘어가는 중)
export type SocialOutcome = { type: 'signedIn' } | { type: 'error'; message: string };

// 로그인 창이 닫힌 뒤 웹에서 남은 창을 정리한다 (expo-web-browser 안내대로 앱 시작 때 한 번 부른다)
WebBrowser.maybeCompleteAuthSession();

const FAILED = '로그인하지 못했어요. 잠시 뒤 다시 해 주세요.';
const QUIET: SocialOutcome = { type: 'error', message: '' };
const fail = (): SocialOutcome => ({ type: 'error', message: FAILED });

// 돌아온 주소에서 값 하나를 읽는다 (?code=... 또는 #error=...)
function readParam(url: string, key: string): string | null {
  const m = url.match(new RegExp(`[?&#]${key}=([^&#]*)`));
  return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
}

export async function signInWithSocial(provider: SocialProvider): Promise<SocialOutcome> {
  if (Platform.OS === 'web') {
    // 같은 창에서 이동한다. 돌아오면 /login 화면이 다시 열리고 supabase.ts가 세션을 만든다.
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/login` },
    });
    logAuthError('구글 로그인 시작(signInWithOAuth)', error);
    return error ? fail() : QUIET; // 곧 다른 페이지로 넘어가므로 성공 연출은 하지 않는다
  }

  const redirectTo = Linking.createURL('login');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  logAuthError('구글 로그인 시작(signInWithOAuth)', error);
  if (error || !data.url) return fail();

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return QUIET;

  const code = readParam(result.url, 'code');
  if (!code) {
    // 거절·오류로 돌아오면 code 대신 error가 붙어 온다
    logAuthError('구글 로그인 복귀(폰)', { code: readParam(result.url, 'error_code') ?? readParam(result.url, 'error') ?? undefined, message: readParam(result.url, 'error_description') ?? undefined });
    return fail();
  }
  const exchanged = await supabase.auth.exchangeCodeForSession(code);
  logAuthError('구글 로그인 코드 교환(exchangeCodeForSession)', exchanged.error);
  return exchanged.error ? fail() : { type: 'signedIn' };
}

// 웹에서 구글 로그인에 실패하고 돌아왔을 때 주소에 남은 오류를 읽는다. 없으면 null.
export function readSocialErrorFromUrl(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const url = window.location.href;
  if (!readParam(url, 'error')) return null;
  // 주소의 오류 설명만 남긴다 (예: "Unable to exchange external code"). 토큰은 주소에 없다.
  logAuthError('구글 로그인 복귀(웹)', { code: readParam(url, 'error_code') ?? readParam(url, 'error') ?? undefined, message: readParam(url, 'error_description') ?? undefined });
  return FAILED;
}
