/*
 * [forgot_password.tsx] 비밀번호 찾기 화면 (주소: /forgot_password)
 *
 * 역할
 *  - 재설정 메일을 보내고, 메일의 링크로 들어온 사람의 새 비밀번호를 저장한다.
 *  - Supabase의 기본 메일 템플릿(링크)을 그대로 쓴다. 이 주소가 Redirect URLs에 있어야 여기로 바로 열린다.
 *
 * 상태
 *  - phase : 'email'(메일 보내기) | 'checking'(링크 확인 중) | 'password'(새 비밀번호 입력)
 *
 * 동작 순서
 *  1) resetPasswordForEmail()로 메일을 보낸다. 가입하지 않은 주소여도 Supabase는 오류를 주지 않는다.
 *  2) 메일의 링크로 들어오면 setSession()으로 본인을 확인한다 (인증값은 lib/recovery_link.ts가 읽는다).
 *  3) "바꾸기"를 누르면 updateUser()로 저장하고 홈으로 간다 (프로필이 없으면 _layout.tsx가 첫 만남 화면으로 보낸다).
 *
 * 주의
 *  - 링크를 확인하면 로그인 상태가 된다. 그래서 _layout.tsx는 이 화면에서 자동 이동을 하지 않는다.
 *  - 어느 계정을 바꾸는지 보이도록 이메일을 화면에 적는다.
 *  - 확인 뒤에 "돌아가기"를 누르면 로그아웃한다. 확인 뒤에 창을 닫으면 옛 비밀번호 그대로 로그인이 남을 수 있다.
 *  - 비밀번호, 인증값, 입력값은 console.log로 출력하지 않는다.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { AuthFrame, PxButton, PxInput, PxMessage } from '../components/auth_ui';
import { checkNewPassword, MIN_PASSWORD, passwordSaveError } from '../lib/password';
import { clearRecoveryLink, peekRecoveryLink, resetRedirectUrl } from '../lib/recovery_link';
import { supabase } from '../lib/supabase';
import { COLOR } from '../lib/theme';

type Notice = { tone: 'ok' | 'error' | 'info'; text: string } | null;

const EXPIRED: Notice = { tone: 'error', text: '링크가 만료됐거나 이미 사용됐어요. 메일을 다시 받아 주세요.' };

export default function ForgotPasswordScreen() {
  const [link] = useState(peekRecoveryLink);
  const [phase, setPhase] = useState<'email' | 'checking' | 'password'>(link?.ok ? 'checking' : 'email');
  const [email, setEmail] = useState('');
  const [account, setAccount] = useState(''); // 링크로 확인된 계정의 이메일
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice>(link && !link.ok ? EXPIRED : null);

  useEffect(() => {
    if (!link) return;
    if (!link.ok) {
      clearRecoveryLink();
      return;
    }
    let cancelled = false;
    supabase.auth
      .setSession({ access_token: link.accessToken, refresh_token: link.refreshToken })
      .then(({ data, error }) => {
        clearRecoveryLink();
        if (cancelled) return;
        if (error || !data.session) {
          setPhase('email');
          setNotice(EXPIRED);
          return;
        }
        setAccount(data.session.user.email ?? '');
        setPhase('password');
      });
    return () => {
      cancelled = true;
    };
  }, [link]);

  const sendMail = async () => {
    setSubmitting(true);
    setNotice(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: resetRedirectUrl() });
    if (error) {
      setNotice({
        tone: 'error',
        text: error.status === 429 ? '메일을 너무 자주 요청했어요. 잠시 뒤 다시 해 주세요.' : '메일을 보내지 못했어요. 이메일을 확인해 주세요.',
      });
    } else {
      setNotice({ tone: 'ok', text: '가입한 주소라면 메일을 보냈어요. 메일의 링크를 눌러 주세요.' });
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
    const { error } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (error) {
      setNotice({ tone: 'error', text: passwordSaveError(error) });
      return;
    }
    router.replace('/');
  };

  const goLogin = async () => {
    if (phase === 'password') await supabase.auth.signOut();
    router.replace('/login');
  };

  return (
    <AuthFrame title="비밀번호 찾기" subtitle="새로 정하기">
      {phase === 'email' && (
        <PxInput
          placeholder="가입한 이메일"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoCorrect={false}
        />
      )}
      {phase === 'checking' && <PxMessage tone="info">링크를 확인하는 중이에요.</PxMessage>}
      {phase === 'password' && (
        <>
          <Text style={styles.account}>{account} 계정의 새 비밀번호를 정해요.</Text>
          <PxInput
            placeholder={`새 비밀번호 (${MIN_PASSWORD}자 이상)`}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
          />
          <PxInput
            placeholder="새 비밀번호 확인"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            autoCapitalize="none"
          />
        </>
      )}

      {notice && <PxMessage tone={notice.tone}>{notice.text}</PxMessage>}

      {phase === 'email' && (
        <PxButton label={submitting ? '보내는 중...' : '메일 받기'} onPress={sendMail} disabled={submitting || email.trim().length === 0} />
      )}
      {phase === 'password' && (
        <PxButton
          label={submitting ? '바꾸는 중...' : '바꾸기'}
          onPress={changePassword}
          disabled={submitting || password.length === 0 || confirm.length === 0}
        />
      )}

      <Pressable onPress={goLogin} disabled={submitting || phase === 'checking'}>
        <Text style={styles.link}>로그인으로 돌아가기</Text>
      </Pressable>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  account: { color: COLOR.ink, fontSize: 13, lineHeight: 19 },
  link: { color: COLOR.redDark, fontWeight: '700', fontSize: 13, textAlign: 'center', padding: 8 },
});
