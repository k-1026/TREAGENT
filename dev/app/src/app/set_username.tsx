// 가입 마무리 화면 (주소: /set_username)
//   간편 로그인과 아이디 로그인을 둘 다 쓸 수 있게, 빠진 것을 여기서 채운다. 이미 있는 것은 묻지 않는다.
//   ① 이메일 인증 (안 끝났으면 먼저) → ② 아이디 (한 번 정하면 바꿀 수 없음) → ③ 비밀번호
//   - 구글로 처음 가입한 계정: 아이디와 비밀번호를 정한다.
//   - 아이디를 만들기 전에 가입한 계정, 또는 가입 때 적은 아이디를 그 사이에 다른 사람이 쓴 경우: 아이디만 정한다.
//   모두 저장되면 _layout.tsx의 Gate가 알아서 다음 화면으로 보낸다.
// 주의: 비밀번호와 입력값은 console.log로 출력하지 않는다.
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../components/app_text';
import { AuthFrame, PxButton, PxInput, PxMessage } from '../components/auth_ui';
import { EmailCodeStep } from '../components/email_code_step';
import { useAccount } from '../lib/account_context';
import { useAuth } from '../lib/auth_context';
import { ERROR_LABEL } from '../lib/labels';
import { MIN_PASSWORD } from '../lib/password';
import { supabase } from '../lib/supabase';
import { COLOR } from '../lib/theme';
import { readUsername, USERNAME_HINT, USERNAME_MAX } from '../lib/username';

export default function FinishSignupScreen() {
  const { session } = useAuth();
  const { username: savedName, hasPassword, emailVerified, save, savePassword } = useAccount();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const email = session?.user.email ?? '';
  const needName = !savedName;
  const needPassword = !hasPassword;

  const logout = (
    <Pressable onPress={() => supabase.auth.signOut({ scope: 'local' })} disabled={saving}>
      <Text style={styles.link}>로그아웃</Text>
    </Pressable>
  );

  // ① 이메일 인증. 이메일이 없는 계정은 아이디 로그인을 쓸 수 없어서 가입을 마칠 수 없다.
  if (!emailVerified) {
    return (
      <AuthFrame title="가입 마무리" subtitle="이메일 인증">
        {email ? (
          <EmailCodeStep email={email} />
        ) : (
          <PxMessage tone="error">이 계정에는 이메일이 없어요. 이메일 제공에 동의하거나 다른 방법으로 가입해 주세요.</PxMessage>
        )}
        {logout}
      </AuthFrame>
    );
  }

  const submit = async () => {
    const name = readUsername(username);
    if (needName && !name) return setError(USERNAME_HINT);
    if (needPassword && password.length < MIN_PASSWORD) return setError(`비밀번호는 ${MIN_PASSWORD}자 이상으로 입력해 주세요.`);
    if (needPassword && password !== confirm) return setError('비밀번호가 서로 달라요.');
    setSaving(true);
    setError(null);
    // ② 아이디를 먼저 저장한다. ③ 비밀번호에서 실패하면 다음에는 비밀번호 칸만 보인다.
    if (needName && name) {
      const r = await save(name);
      if (!r.ok) {
        setSaving(false);
        return setError(ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER);
      }
    }
    if (needPassword) {
      const problem = await savePassword(password);
      if (problem) {
        setSaving(false);
        return setError(problem);
      }
    }
    setSaving(false);
  };

  const disabled =
    saving ||
    (needName && username.trim().length === 0) ||
    (needPassword && (password.length === 0 || confirm.length === 0));
  // Enter: 정하기 버튼을 누를 수 있을 때만 저장한다
  const submitIfReady = () => {
    if (!disabled) submit();
  };

  return (
    <AuthFrame title="가입 마무리" subtitle="아이디로도 로그인할 수 있게 정해 주세요">
      {needName && (
        <>
          <Text style={styles.note}>{USERNAME_HINT} 한 번 정하면 바꿀 수 없어요.</Text>
          <PxInput
            placeholder="아이디"
            value={username}
            onChangeText={(t) => {
              setUsername(t);
              setError(null);
            }}
            maxLength={USERNAME_MAX}
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={submitIfReady}
          />
        </>
      )}
      {needPassword && (
        <>
          {!needName && <Text style={styles.note}>아이디 {savedName}로 로그인할 때 쓸 비밀번호를 정해 주세요.</Text>}
          <PxInput
            placeholder={`비밀번호 (${MIN_PASSWORD}자 이상)`}
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              setError(null);
            }}
            password
            autoCapitalize="none"
            onSubmitEditing={submitIfReady}
          />
          <PxInput
            placeholder="비밀번호 확인"
            value={confirm}
            onChangeText={(t) => {
              setConfirm(t);
              setError(null);
            }}
            password
            autoCapitalize="none"
            onSubmitEditing={submitIfReady}
          />
        </>
      )}
      {error && <PxMessage tone="error">{error}</PxMessage>}
      <PxButton label={saving ? '저장하는 중...' : '가입 마치기'} onPress={submit} disabled={disabled} />
      {logout}
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 12.5, color: COLOR.muted, lineHeight: 18 },
  link: { color: COLOR.redDark, fontWeight: '700', fontSize: 13, textAlign: 'center', padding: 8 },
});
