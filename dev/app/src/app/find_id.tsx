/*
 * [find_id.tsx] 아이디 찾기 화면 (주소: /find_id)
 *
 * 역할
 *  - 가입한 이메일로 코드를 보내 본인을 확인한 뒤, 그 계정의 아이디를 보여 주고 바로 로그아웃한다.
 *  - Supabase의 Magic Link 메일 템플릿에 {{ .Token }}(코드)이 있어야 한다 (dev/account_recovery_design_v3.md).
 *
 * 상태
 *  - step : 'email'(이메일 입력) | 'code'(코드 입력) | 'done'(아이디 표시)
 *
 * 동작 순서
 *  1) signInWithOtp()로 코드를 보낸다 (shouldCreateUser: false라 새 계정은 만들지 않는다).
 *     가입하지 않은 주소여도 같은 안내를 보여 가입 여부를 드러내지 않는다.
 *  2) verifyOtp()로 코드를 확인하면 로그인 상태가 된다. 서버에서 내 아이디를 읽는다.
 *  3) 이 기기에서만 로그아웃한다 (scope: 'local'. 다른 기기의 로그인은 그대로 둔다).
 *
 * 주의
 *  - 코드를 확인하면 로그인 상태가 된다. 그래서 _layout.tsx는 이 화면에서 자동 이동을 하지 않는다.
 *  - 이메일, 코드, 아이디는 console.log로 출력하지 않는다.
 *  - 실패하면 오류의 종류·코드·상태·메시지만 콘솔에 남긴다 (lib/debug_log.ts).
 */
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../components/app_text';
import { AuthFrame, PxButton, PxInput, PxMessage } from '../components/auth_ui';
import { useCaptcha } from '../components/use_captcha';
import { CAPTCHA_FAILED } from '../lib/captcha';
import { logAuthError } from '../lib/auth_debug';
import { ERROR_LABEL } from '../lib/labels';
import { CODE_MAX, CODE_PLACEHOLDER, CODE_WRONG, TOO_MANY_MAIL } from '../lib/mail_code';
import { getMyUsername } from '../lib/server_api';
import { supabase } from '../lib/supabase';
import { COLOR } from '../lib/theme';

type Notice = { tone: 'ok' | 'error'; text: string } | null;

export default function FindIdScreen() {
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const captcha = useCaptcha();

  const sendCode = async () => {
    setSubmitting(true);
    setNotice(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false, captchaToken: captcha.token },
    });
    captcha.reset();
    logAuthError('find_id.sendCode', error); // otp_disabled(가입 안 한 주소)도 콘솔에는 남긴다
    // 가입하지 않은 주소는 'otp_disabled'(422)로 온다. 가입한 주소와 같은 안내를 보여 준다.
    if (error && error.code !== 'otp_disabled') {
      logAuthError('아이디 찾기 코드 보내기(signInWithOtp)', error);
      const other = error.status === 429 ? TOO_MANY_MAIL : '코드를 보내지 못했어요. 이메일을 확인해 주세요.';
      setNotice({ tone: 'error', text: error.code === 'captcha_failed' ? CAPTCHA_FAILED : other });
    } else {
      setStep('code');
      setCode('');
      setNotice({ tone: 'ok', text: '가입한 주소라면 코드를 보냈어요. 메일을 확인해 주세요.' });
    }
    setSubmitting(false);
  };

  const showId = async () => {
    setSubmitting(true);
    setNotice(null);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    if (error) {
      logAuthError('아이디 찾기 코드 확인(verifyOtp)', error);
      setNotice({ tone: 'error', text: CODE_WRONG });
      setSubmitting(false);
      return;
    }
    const r = await getMyUsername(); // 실패하면 server_api가 콘솔에 남긴다
    const out = await supabase.auth.signOut({ scope: 'local' });
    logAuthError('find_id.signOut', out.error);
    setSubmitting(false);
    if (!r.ok) {
      logAuthError('아이디 찾기 내 아이디 읽기(GET /account/username)', r.error);
      setStep('email'); // 코드는 한 번만 쓸 수 있어 처음부터 다시 한다
      setNotice({ tone: 'error', text: `${ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER}. 코드를 다시 받아 주세요.` });
      return;
    }
    setStep('done');
    setNotice({
      tone: 'ok',
      text: r.data.username
        ? `가입한 아이디는 ${r.data.username} 이에요.`
        : '이 계정은 아직 아이디가 없어요. 이메일로 로그인하면 아이디를 정할 수 있어요.',
    });
  };

  const sendDisabled = submitting || !captcha.ready || email.trim().length === 0;
  const showDisabled = submitting || code.trim().length === 0;
  // Enter: 지금 단계의 버튼(코드 받기/아이디 확인)을 누를 수 있을 때만 누른다
  const submitIfReady = () => {
    if (step === 'email' && !sendDisabled) sendCode();
    if (step === 'code' && !showDisabled) showId();
  };

  return (
    <AuthFrame title="아이디 찾기" subtitle="이메일로 찾기">
      {step === 'email' && (
        <PxInput
          placeholder="가입한 이메일"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoCorrect={false}
          onSubmitEditing={submitIfReady}
        />
      )}
      {step === 'code' && (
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
      {step !== 'done' && captcha.box}

      {step === 'email' && (
        <PxButton label={submitting ? '보내는 중...' : '코드 받기'} onPress={sendCode} disabled={sendDisabled} />
      )}
      {step === 'code' && (
        <>
          <PxButton label={submitting ? '확인하는 중...' : '아이디 확인'} onPress={showId} disabled={showDisabled} />
          <Pressable onPress={sendCode} disabled={submitting || !captcha.ready}>
            <Text style={styles.link}>코드 다시 받기</Text>
          </Pressable>
        </>
      )}

      <Link href="/login" style={styles.link}>
        로그인으로 돌아가기
      </Link>
      <Link href="/forgot_password" style={styles.link}>
        비밀번호 찾기
      </Link>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  link: { color: COLOR.redDark, fontWeight: '700', fontSize: 13, textAlign: 'center', padding: 8 },
});
