/*
 * [login.tsx] 로그인 화면 (주소: /login)
 *
 * 역할
 *  - 아이디 또는 이메일과 비밀번호를 받아 로그인한다.
 *  - 모양은 목업(storyboard/app_login_region_mockup_v1.html ②)을 따른다. (auth_ui.tsx 부품 사용)
 *
 * 상태
 *  - id, password : 입력값 (id는 아이디 또는 이메일)
 *  - submitting   : 요청 중이면 true (버튼 중복 클릭 방지)
 *  - errorMessage : 실패했을 때 보여 줄 문구
 *
 * 동작 순서
 *  1) '@'가 있으면 이메일로 보고 Supabase에 바로 로그인한다.
 *  2) 없으면 아이디로 보고 서버(POST /account/login)에서 토큰을 받아 setSession()으로 로그인한다.
 *  3) 실패하면 오류 문구를 보여 준다.
 *  4) 성공하면 열쇠 돌리기 연출을 켠다 (목업 ② 로그인 성공, key_overlay.tsx).
 *     화면 이동은 여기서 하지 않는다. session이 바뀌면 _layout.tsx가 다음 화면으로 보낸다.
 *  5) [구글로 시작하기]는 social_login.ts로 로그인한다 (social_buttons.tsx).
 *     아이디·비밀번호·이메일 인증 중 빠진 것이 있으면 _layout.tsx가 가입 마무리(/set_username)로 보낸다.
 *     (카카오 버튼은 2026-12-02에 뺐다. social_login.ts의 kakao 코드는 남아 있다.)
 *  6) 입력칸에서 Enter를 누르면 로그인 버튼을 누른 것과 같다 (버튼이 켜져 있을 때만).
 *
 * 주의
 *  - 비밀번호와 입력값은 console.log로 출력하지 않는다.
 *  - 오류 문구는 아이디(이메일)/비밀번호 중 어느 쪽이 틀렸는지 알려 주지 않는다.
 */
import { useState } from 'react';
import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text } from '../components/app_text';
import { supabase } from '../lib/supabase';
import { COLOR } from '../lib/theme';
import { AuthFrame, PxButton, PxInput, PxMessage } from '../components/auth_ui';
import { SocialButtons, useSocialSignIn } from '../components/social_buttons';
import { useKeyOverlay } from '../components/key_overlay';
import { useCaptcha } from '../components/use_captcha';
import { CAPTCHA_FAILED } from '../lib/captcha';
import { ERROR_LABEL } from '../lib/labels';
import { logAuthError } from '../lib/auth_debug';
import { loginWithUsername } from '../lib/server_api';
import { readUsername } from '../lib/username';

const WRONG = '아이디(이메일) 또는 비밀번호를 확인해 주세요.';
const TOO_MANY = '로그인을 너무 많이 시도했어요. 잠시 뒤 다시 해 주세요.';

// 로그인에 성공하면 null, 실패하면 보여 줄 문구
async function signInWithEmail(email: string, password: string, captchaToken?: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } });
  if (!error) return null;
  logAuthError('이메일 로그인(signInWithPassword)', error);
  if (error.code === 'captcha_failed') return CAPTCHA_FAILED;
  if (error.code === 'email_not_confirmed') return '메일 인증이 끝나지 않았어요. [계정이 없어요]에서 같은 이메일로 다시 가입하면 코드를 다시 보내요.';
  return error.status === 429 ? TOO_MANY : WRONG;
}

async function signInWithUsername(raw: string, password: string, captchaToken?: string): Promise<string | null> {
  const username = readUsername(raw);
  if (!username) return WRONG;
  const r = await loginWithUsername(username, password, captchaToken);
  if (!r.ok) {
    logAuthError('아이디 로그인(POST /account/login)', r.error);
    if (r.error === 'CAPTCHA_FAILED') return CAPTCHA_FAILED;
    if (r.error === 'UNAUTHORIZED' || r.error === 'INVALID') return WRONG;
    if (r.error === 'RATE_LIMIT') return TOO_MANY;
    if (r.error === 'UNAVAILABLE') return '지금은 아이디로 로그인할 수 없어요. 이메일로 로그인해 주세요.';
    return ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER;
  }
  const { error } = await supabase.auth.setSession({ access_token: r.data.accessToken, refresh_token: r.data.refreshToken });
  logAuthError('아이디 로그인 세션 저장(setSession)', error);
  return error ? ERROR_LABEL.SERVER : null;
}

export default function LoginScreen() {
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const keyOverlay = useKeyOverlay();
  const captcha = useCaptcha();
  // 간편 로그인. 성공하면 세션이 생기고 _layout.tsx가 다음 화면으로 보낸다.
  const social = useSocialSignIn(keyOverlay.play);

  const onLogin = async () => {
    setSubmitting(true);
    setErrorMessage('');
    social.clearError();

    const value = id.trim();
    const problem = value.includes('@')
      ? await signInWithEmail(value, password, captcha.token)
      : await signInWithUsername(value, password, captcha.token);
    captcha.reset();

    if (problem) {
      setErrorMessage(problem);
    } else {
      keyOverlay.play();
    }
    setSubmitting(false);
  };

  const busy = submitting || social.busy;
  const disabled = busy || !captcha.ready || id.trim().length === 0 || password.length === 0;
  // Enter: 로그인 버튼을 누를 수 있을 때만 로그인한다
  const submitIfReady = () => {
    if (!disabled) onLogin();
  };

  const shownError = errorMessage || social.error;

  return (
    <AuthFrame title="바람 장부 열기" subtitle="로그인">
      <PxInput
        placeholder="아이디 또는 이메일"
        value={id}
        onChangeText={setId}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={submitIfReady}
      />
      <PxInput
        placeholder="비밀번호"
        value={password}
        onChangeText={setPassword}
        password
        autoCapitalize="none"
        onSubmitEditing={submitIfReady}
      />

      {shownError !== '' && <PxMessage tone="error">{shownError}</PxMessage>}

      {captcha.box}

      <PxButton label={submitting ? '로그인 중...' : '로그인'} onPress={onLogin} disabled={disabled} />

      <SocialButtons verb="시작하기" onPress={social.start} disabled={busy} />

      <Link href="/signup" style={styles.link}>
        계정이 없어요
      </Link>

      <View style={styles.findRow}>
        <Link href="/find_id" style={styles.link}>
          아이디 찾기
        </Link>
        <Link href="/forgot_password" style={styles.link}>
          비밀번호 찾기
        </Link>
      </View>

      <Text style={styles.note}>입력한 값은 기록하지 않아요.</Text>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  link: { color: COLOR.redDark, fontWeight: '700', fontSize: 13, textAlign: 'center', padding: 8 },
  findRow: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  note: { fontSize: 12, color: COLOR.muted, lineHeight: 17 },
});
