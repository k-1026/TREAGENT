/*
 * [signup.tsx] 회원가입 화면 (주소: /signup)
 *
 * 역할
 *  - 아이디, 이메일, 비밀번호로 새 계정을 만들고, 메일로 받은 코드로 이메일을 확인한다.
 *  - 모양은 목업(storyboard/app_login_region_mockup_v1.html ③)을 따른다. (auth_ui.tsx 부품 사용)
 *  - Supabase의 Confirm signup 메일 템플릿에 {{ .Token }}(코드)이 있어야 한다 (dev/account_recovery_design_v3.md).
 *
 * 상태
 *  - step       : 'form'(정보 입력) | 'code'(코드 입력)
 *  - submitting : 요청 중이면 true
 *  - notice     : 오류 또는 안내 문구
 *
 * 동작 순서
 *  1) 아이디 규칙, 비밀번호 길이, 확인값 일치를 먼저 검사하고, 서버에 아이디가 비어 있는지 묻는다.
 *  2) signUp()을 호출한다. 아이디는 계정 정보(username)에 담고, 코드 확인 뒤 account_context.tsx가 저장한다.
 *  3) identities가 빈 배열이면 이미 가입한 주소이므로 로그인을 안내한다.
 *     (Supabase는 인증이 끝난 주소의 재가입에 오류 없이 응답하고 메일을 보내지 않는다.)
 *  4) 세션이 없으면 코드 입력 단계로 간다. verifyOtp()가 성공하면 세션이 생기고 _layout.tsx가 다음 화면으로 보낸다.
 *  5) 세션이 바로 생기면(이메일 확인이 꺼진 경우) _layout.tsx가 보낸다.
 *  6) [구글로 가입하기]는 로그인 화면과 같은 구글 로그인이다 (social_buttons.tsx).
 *     처음 가입한 계정은 _layout.tsx가 가입 마무리(/set_username)로 보내 아이디·비밀번호를 정하게 한다.
 *
 * 주의
 *  - 비밀번호, 코드, 입력값은 console.log로 출력하지 않는다.
 */
import { useState } from 'react';
import { Link } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../components/app_text';
import { supabase } from '../lib/supabase';
import { COLOR } from '../lib/theme';
import { AuthFrame, PasswordCheck, PxButton, PxInput, PxMessage } from '../components/auth_ui';
import { SocialButtons, useSocialSignIn } from '../components/social_buttons';
import { useCaptcha } from '../components/use_captcha';
import { CAPTCHA_FAILED } from '../lib/captcha';
import { ERROR_LABEL } from '../lib/labels';
import { CODE_MAX, CODE_PLACEHOLDER, CODE_WRONG, TOO_MANY_MAIL } from '../lib/mail_code';
import { MIN_PASSWORD } from '../lib/password';
import { logAuthError } from '../lib/auth_debug';
import { checkUsernameAvailable } from '../lib/server_api';
import { readUsername, USERNAME_HINT, USERNAME_MAX } from '../lib/username';

type Notice = { tone: 'ok' | 'error'; text: string } | null;
// 가입 화면에서는 간편 로그인 성공 연출을 따로 하지 않는다 (가입 마무리로 바로 간다)
const NOTHING = () => {};

export default function SignupScreen() {
  const [step, setStep] = useState<'form' | 'code'>('form');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const captcha = useCaptcha();
  const social = useSocialSignIn(NOTHING);

  const fail = (text: string) => {
    setNotice({ tone: 'error', text });
    setSubmitting(false);
  };

  const mailError = (error: { code?: string; status?: number }, otherwise: string) => {
    if (error.code === 'captcha_failed') return CAPTCHA_FAILED;
    return error.status === 429 ? TOO_MANY_MAIL : otherwise;
  };

  const onSignup = async () => {
    const name = readUsername(username);
    if (!name) return fail(USERNAME_HINT);
    if (password.length < MIN_PASSWORD) return fail(`비밀번호는 ${MIN_PASSWORD}자 이상으로 입력해 주세요.`);
    if (password !== confirm) return fail('비밀번호가 서로 달라요.');

    setSubmitting(true);
    setNotice(null);

    const check = await checkUsernameAvailable(name);
    if (!check.ok) logAuthError('아이디 중복 확인(POST /account/username/check)', check.error);
    if (!check.ok) return fail(check.error === 'RATE_LIMIT' ? '확인을 너무 자주 했어요. 잠시 뒤 다시 해 주세요.' : (ERROR_LABEL[check.error] ?? ERROR_LABEL.SERVER));
    if (!check.data.available) return fail(ERROR_LABEL.USERNAME_TAKEN);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { username: name }, captchaToken: captcha.token },
    });
    captcha.reset();

    logAuthError('가입(signUp)', error);
    if (error) return fail(mailError(error, '가입하지 못했어요. 입력한 내용을 확인해 주세요.'));
    if (!data.session && data.user?.identities?.length === 0) return fail('이미 가입한 주소예요. 로그인해 주세요.');
    if (!data.session) {
      setStep('code');
      setCode('');
      setNotice({ tone: 'ok', text: '인증 코드를 메일로 보냈어요. 메일을 확인해 주세요.' });
    }
    setSubmitting(false);
  };

  const verifyCode = async () => {
    setSubmitting(true);
    setNotice(null);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    logAuthError('가입 코드 확인(verifyOtp)', error);
    if (error) return fail(CODE_WRONG);
    setSubmitting(false);
  };

  const resendCode = async () => {
    setSubmitting(true);
    setNotice(null);
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { captchaToken: captcha.token } });
    captcha.reset();
    logAuthError('가입 코드 다시 보내기(resend)', error);
    if (error) return fail(mailError(error, '코드를 보내지 못했어요. 잠시 뒤 다시 해 주세요.'));
    setCode('');
    setNotice({ tone: 'ok', text: '인증 코드를 다시 보냈어요.' });
    setSubmitting(false);
  };

  const formStep = step === 'form';
  const disabled = submitting || social.busy || (formStep
    ? !captcha.ready || [username, email, password, confirm].some((v) => v.length === 0)
    : code.trim().length === 0);
  // Enter: 지금 단계의 버튼(가입하기/인증하기)을 누를 수 있을 때만 누른다
  const submitIfReady = () => {
    if (!disabled) (formStep ? onSignup : verifyCode)();
  };

  return (
    <AuthFrame title="처음이에요" subtitle="가입">
      {formStep ? (
        <>
          <PxInput
            placeholder="아이디 (영문 소문자·숫자 4~20자)"
            value={username}
            onChangeText={setUsername}
            maxLength={USERNAME_MAX}
            autoCapitalize="none"
            autoCorrect={false}
            required
            onSubmitEditing={submitIfReady}
          />
          <PxInput
            placeholder="이메일"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
            required
            onSubmitEditing={submitIfReady}
          />
          <PxInput
            placeholder={`비밀번호 (${MIN_PASSWORD}자 이상)`}
            value={password}
            onChangeText={setPassword}
            password
            autoCapitalize="none"
            required
            onSubmitEditing={submitIfReady}
          />
          <PxInput
            placeholder="비밀번호 확인"
            value={confirm}
            onChangeText={setConfirm}
            password
            autoCapitalize="none"
            required
            onSubmitEditing={submitIfReady}
          />
          <PasswordCheck password={password} confirm={confirm} min={MIN_PASSWORD} />
        </>
      ) : (
        <PxInput
          placeholder={CODE_PLACEHOLDER}
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          maxLength={CODE_MAX}
          autoCorrect={false}
          onSubmitEditing={submitIfReady}
        />
      )}

      {notice && <PxMessage tone={notice.tone}>{notice.text}</PxMessage>}
      {captcha.box}

      <PxButton
        label={submitting ? '확인하는 중...' : formStep ? '가입하기' : '인증하기'}
        onPress={formStep ? onSignup : verifyCode}
        disabled={disabled}
      />

      {formStep && social.error !== '' && <PxMessage tone="error">{social.error}</PxMessage>}
      {formStep && <SocialButtons verb="가입하기" onPress={social.start} disabled={submitting || social.busy} />}

      {!formStep && (
        <Pressable onPress={resendCode} disabled={submitting || !captcha.ready}>
          <Text style={styles.link}>코드 다시 받기</Text>
        </Pressable>
      )}
      <Link href="/login" style={styles.link}>
        이미 계정이 있어요
      </Link>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  link: { color: COLOR.redDark, fontWeight: '700', fontSize: 13, textAlign: 'center', padding: 8 },
});
