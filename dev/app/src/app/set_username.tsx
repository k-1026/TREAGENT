// 아이디 정하기 화면 (주소: /set_username) — 아이디가 없는 계정이 로그인하면 여기서 한 번만 정한다.
//   아이디를 만들기 전에 가입한 계정, 또는 가입 때 적은 아이디를 그 사이에 다른 사람이 쓴 경우에 온다.
//   저장되면 _layout.tsx의 Gate가 알아서 다음 화면으로 보낸다.
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../components/app_text';
import { AuthFrame, PxButton, PxInput, PxMessage } from '../components/auth_ui';
import { useAccount } from '../lib/account_context';
import { ERROR_LABEL } from '../lib/labels';
import { supabase } from '../lib/supabase';
import { COLOR } from '../lib/theme';
import { readUsername, USERNAME_HINT, USERNAME_MAX } from '../lib/username';

export default function SetUsernameScreen() {
  const { save } = useAccount();
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const name = readUsername(username);
    if (!name) {
      setError(USERNAME_HINT);
      return;
    }
    setSaving(true);
    setError(null);
    const r = await save(name);
    setSaving(false);
    if (!r.ok) setError(ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER);
  };

  return (
    <AuthFrame title="아이디 정하기" subtitle="로그인할 때 써요">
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
        onSubmitEditing={() => {
          // Enter: 정하기 버튼을 누를 수 있을 때만 저장한다
          if (!saving && username.trim().length > 0) submit();
        }}
      />
      {error && <PxMessage tone="error">{error}</PxMessage>}
      <PxButton label={saving ? '저장하는 중...' : '정하기'} onPress={submit} disabled={saving || username.trim().length === 0} />
      <Pressable onPress={() => supabase.auth.signOut({ scope: 'local' })} disabled={saving}>
        <Text style={styles.link}>로그아웃</Text>
      </Pressable>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 12.5, color: COLOR.muted, lineHeight: 18 },
  link: { color: COLOR.redDark, fontWeight: '700', fontSize: 13, textAlign: 'center', padding: 8 },
});
