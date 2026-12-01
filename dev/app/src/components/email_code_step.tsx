/*
 * [email_code_step.tsx] 이메일 인증 코드 단계 (보내기 → 입력 → 확인)
 *
 * 쓰는 곳
 *  - 가입 마무리 화면: 이메일 인증이 안 끝난 계정일 때 (구글 이메일은 보통 인증된 채로 오므로 드물다)
 *
 * 동작
 *  - signInWithOtp(shouldCreateUser: false)로 코드를 보낸다. 새 계정은 만들지 않는다.
 *    인증 전 계정이면 Supabase가 가입 확인 메일을 보낸다 [확인 필요: 실제 메일 종류]. 두 템플릿 모두 {{ .Token }}이 있어야 한다.
 *  - verifyOtp(type: 'email')가 성공하면 이메일 인증이 끝나고 세션이 생긴다. 화면 이동은 _layout.tsx가 한다.
 *
 * 주의
 *  - 코드와 이메일은 console.log로 출력하지 않는다.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { CAPTCHA_FAILED } from '../lib/captcha';
import { logAuthError } from '../lib/auth_debug';
import { CODE_MAX, CODE_PLACEHOLDER, CODE_WRONG, TOO_MANY_MAIL } from '../lib/mail_code';
import { supabase } from '../lib/supabase';
import { COLOR } from '../lib/theme';
import { PxButton, PxInput, PxMessage } from './auth_ui';
import { useCaptcha } from './use_captcha';

type Notice = { tone: 'ok' | 'error'; text: string } | null;

export function EmailCodeStep({ email, onVerified }: { email: string; onVerified?: () => void }) {
  const captcha = useCaptcha();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const send = async () => {
    setBusy(true);
    setNotice(null);
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, captchaToken: captcha.token } });
    captcha.reset();
    setBusy(false);
    if (error) {
      logAuthError('이메일 인증 코드 보내기(signInWithOtp)', error);
      const text = error.code === 'captcha_failed' ? CAPTCHA_FAILED : error.status === 429 ? TOO_MANY_MAIL : '코드를 보내지 못했어요. 잠시 뒤 다시 해 주세요.';
      setNotice({ tone: 'error', text });
      return;
    }
    setSent(true);
    setCode('');
    setNotice({ tone: 'ok', text: '인증 코드를 메일로 보냈어요. 메일을 확인해 주세요.' });
  };

  const verify = async () => {
    setBusy(true);
    setNotice(null);
    const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) {
      logAuthError('이메일 인증 코드 확인(verifyOtp)', error);
      setNotice({ tone: 'error', text: CODE_WRONG });
      return;
    }
    onVerified?.();
  };

  return (
    <>
      <Text style={styles.note}>이메일 인증이 필요해요. 아래 주소로 인증 코드를 보내요.</Text>
      <Text style={styles.email}>{email}</Text>
      {sent && (
        <PxInput
          placeholder={CODE_PLACEHOLDER}
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          maxLength={CODE_MAX}
          autoCorrect={false}
        />
      )}
      {notice && <PxMessage tone={notice.tone}>{notice.text}</PxMessage>}
      {captcha.box}
      {sent ? (
        <>
          <PxButton label={busy ? '확인하는 중...' : '인증하기'} onPress={verify} disabled={busy || code.trim().length === 0} />
          <Pressable onPress={send} disabled={busy || !captcha.ready}>
            <Text style={styles.link}>코드 다시 받기</Text>
          </Pressable>
        </>
      ) : (
        <PxButton label={busy ? '보내는 중...' : '인증 코드 받기'} onPress={send} disabled={busy || !captcha.ready} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 12.5, color: COLOR.muted, lineHeight: 18 },
  email: { fontSize: 14, color: COLOR.ink, fontWeight: '700' },
  link: { color: COLOR.redDark, fontWeight: '700', fontSize: 13, textAlign: 'center', padding: 8 },
});
