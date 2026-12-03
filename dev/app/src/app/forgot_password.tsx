/*
 * [forgot_password.tsx] 비밀번호 찾기 화면 (주소: /forgot_password)
 *
 * 역할
 *  - 메일로 받은 코드로 본인을 확인하고 새 비밀번호를 저장한다.
 *  - 메일의 링크는 쓰지 않는다. Supabase의 Reset Password 메일 템플릿에 {{ .Token }}(코드)을 넣어야 한다
 *    (dev/account_recovery_design_v3.md).
 *
 * 상태
 *  - step     : 'email'(이메일 입력) | 'code'(코드와 새 비밀번호 입력)
 *  - verified : 코드 확인이 끝났는데 비밀번호 저장만 남은 상태 (코드는 한 번만 쓸 수 있다)
 *
 * 동작 순서
 *  1) resetPasswordForEmail()로 코드를 보낸다. 가입하지 않은 주소여도 Supabase는 오류를 주지 않는다.
 *  2) "바꾸기"를 누르면 verifyOtp()로 코드를 확인한 뒤 updateUser()로 비밀번호를 저장한다.
 *  3) 저장에 성공하면 홈으로 간다 (프로필이 없으면 _layout.tsx가 첫 만남 화면으로 보낸다).
 *
 * 주의
 *  - 코드를 확인하면 로그인 상태가 된다. 그래서 _layout.tsx는 이 화면에서 자동 이동을 하지 않는다.
 *  - 확인 뒤에 "돌아가기"를 누르면 로그아웃한다. 확인 뒤에 앱을 닫으면 옛 비밀번호 그대로 로그인이 남을 수 있다.
 *  - 비밀번호, 코드, 입력값은 console.log로 출력하지 않는다.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../components/app_text';
import { AuthFrame, PasswordCheck, PxButton, PxInput, PxMessage } from '../components/auth_ui';
import { useCaptcha } from '../components/use_captcha';
import { CAPTCHA_FAILED } from '../lib/captcha';
import { logAuthError } from '../lib/auth_debug';
import { CODE_MAX, CODE_PLACEHOLDER, CODE_WRONG, TOO_MANY_MAIL } from '../lib/mail_code';
import { checkNewPassword, MIN_PASSWORD, passwordSaveError } from '../lib/password';
import { supabase } from '../lib/supabase';
import { COLOR } from '../lib/theme';

type Notice = { tone: 'ok' | 'error'; text: string } | null;

export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [verified, setVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const captcha = useCaptcha();

  const sendCode = async () => {
    setSubmitting(true);
    setNotice(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { captchaToken: captcha.token });
    logAuthError('비밀번호 찾기 코드 보내기(resetPasswordForEmail)', error);
    captcha.reset();
    if (error) {
      const other = error.status === 429 ? TOO_MANY_MAIL : '코드를 보내지 못했어요. 이메일을 확인해 주세요.';
      setNotice({ tone: 'error', text: error.code === 'captcha_failed' ? CAPTCHA_FAILED : other });
    } else {
      setStep('code');
      setCode('');
      setNotice({ tone: 'ok', text: '가입한 주소라면 코드를 보냈어요. 메일을 확인해 주세요.' });
    }
    setSubmitting(false);
  };

  const changePassword = async () => {
    const problem = checkNewPassword(password, confirm);
    if (problem) {
      setNotice({ tone: 'error', text: problem });
      return;
    }
    setSubmitting(true);
    setNotice(null);
    if (!verified) {
      const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' });
      if (error) {
        logAuthError('비밀번호 찾기 코드 확인(verifyOtp)', error);
        setNotice({ tone: 'error', text: CODE_WRONG });
        setSubmitting(false);
        return;
      }
      setVerified(true);
    }
    const { error } = await supabase.auth.updateUser({ password });
    logAuthError('새 비밀번호 저장(updateUser)', error);
    setSubmitting(false);
    if (error) {
      setNotice({ tone: 'error', text: passwordSaveError(error) });
      return;
    }
    router.replace('/');
  };

  const goLogin = async () => {
    if (verified) await supabase.auth.signOut({ scope: 'local' });
    router.replace('/login');
  };

  const emailStep = step === 'email';
  const disabled = submitting || (emailStep
    ? !captcha.ready || email.trim().length === 0
    : (!verified && code.trim().length === 0) || password.length === 0 || confirm.length === 0);
  // Enter: 지금 단계의 버튼(코드 받기/바꾸기)을 누를 수 있을 때만 누른다
  const submitIfReady = () => {
    if (!disabled) (emailStep ? sendCode : changePassword)();
  };

  return (
    <AuthFrame title="비밀번호 찾기" subtitle="새로 정하기">
      {emailStep ? (
        <PxInput
          placeholder="가입한 이메일"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoCorrect={false}
          onSubmitEditing={submitIfReady}
        />
      ) : (
        <>
          {!verified && (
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
          <PxInput
            placeholder={`새 비밀번호 (${MIN_PASSWORD}자 이상)`}
            value={password}
            onChangeText={setPassword}
            password
            autoCapitalize="none"
            onSubmitEditing={submitIfReady}
          />
          <PxInput
            placeholder="새 비밀번호 확인"
            value={confirm}
            onChangeText={setConfirm}
            password
            autoCapitalize="none"
            onSubmitEditing={submitIfReady}
          />
          <PasswordCheck password={password} confirm={confirm} min={MIN_PASSWORD} />
        </>
      )}

      {notice && <PxMessage tone={notice.tone}>{notice.text}</PxMessage>}
      {!verified && captcha.box}

      <PxButton
        label={submitting ? '확인하는 중...' : emailStep ? '코드 받기' : '바꾸기'}
        onPress={emailStep ? sendCode : changePassword}
        disabled={disabled}
      />

      {!emailStep && !verified && (
        <Pressable onPress={sendCode} disabled={submitting || !captcha.ready}>
          <Text style={styles.link}>코드 다시 받기</Text>
        </Pressable>
      )}
      <Pressable onPress={goLogin} disabled={submitting}>
        <Text style={styles.link}>로그인으로 돌아가기</Text>
      </Pressable>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  link: { color: COLOR.redDark, fontWeight: '700', fontSize: 13, textAlign: 'center', padding: 8 },
});
