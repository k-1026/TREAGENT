// 내 정보(/me)의 비밀번호 변경 팝업 내용. 현재 비밀번호로 본인을 다시 확인한 뒤 새 비밀번호를 저장한다.
// 입력값은 팝업을 닫으면 사라진다. 비밀번호는 console.log로 출력하지 않는다.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from './app_text';
import { useAuth } from '../lib/auth_context';
import { CAPTCHA_FAILED } from '../lib/captcha';
import { checkNewPassword, MIN_PASSWORD, passwordSaveError } from '../lib/password';
import { supabase } from '../lib/supabase';
import { COLOR, pxBox } from '../lib/theme';
import { useCaptcha } from './use_captcha';

export function PasswordForm({ onClose }: { onClose: () => void }) {
  const { session } = useAuth();
  const captcha = useCaptcha();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    const email = session?.user.email;
    if (!email) {
      setMessage('로그인 정보를 읽지 못했어요. 다시 로그인해 주세요.');
      return;
    }
    if (current.length === 0) {
      setMessage('현재 비밀번호를 입력해 주세요.');
      return;
    }
    const problem = checkNewPassword(next, confirm);
    if (problem) {
      setMessage(problem);
      return;
    }
    setSaving(true);
    setMessage(null);
    // 현재 비밀번호 확인: 같은 계정으로 다시 로그인해 본다. 계정이 같아서 화면은 바뀌지 않는다.
    const check = await supabase.auth.signInWithPassword({ email, password: current, options: { captchaToken: captcha.token } });
    captcha.reset();
    if (check.error) {
      const other = check.error.code === 'invalid_credentials' ? '현재 비밀번호가 맞지 않아요.' : '비밀번호를 확인하지 못했어요. 잠시 뒤 다시 해 주세요.';
      setMessage(check.error.code === 'captcha_failed' ? CAPTCHA_FAILED : other);
      setSaving(false);
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: next });
    setSaving(false);
    if (error) {
      setMessage(passwordSaveError(error));
      return;
    }
    setCurrent('');
    setNext('');
    setConfirm('');
    setDone(true);
    setMessage('비밀번호를 바꿨어요.');
  };

  const fields = [
    { placeholder: '현재 비밀번호', value: current, onChangeText: setCurrent },
    { placeholder: `새 비밀번호 (${MIN_PASSWORD}자 이상)`, value: next, onChangeText: setNext },
    { placeholder: '새 비밀번호 확인', value: confirm, onChangeText: setConfirm },
  ];

  return (
    <>
      <Text style={styles.title}>비밀번호 변경</Text>
      {!done && (
        <>
          {fields.map((f) => (
            <TextInput
              key={f.placeholder}
              value={f.value}
              onChangeText={f.onChangeText}
              placeholder={f.placeholder}
              placeholderTextColor={COLOR.muted}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              style={[pxBox(), styles.input]}
            />
          ))}
          <Text style={styles.hint}>현재 비밀번호를 잊었다면 로그아웃한 뒤 비밀번호 찾기를 이용해 주세요.</Text>
        </>
      )}
      {message && <Text style={{ color: COLOR.ink }}>{message}</Text>}
      {!done && captcha.box}
      <View style={styles.buttons}>
        {!done && (
          <Pressable
            onPress={submit}
            disabled={saving || !captcha.ready}
            style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), styles.button, { opacity: saving ? 0.6 : pressed ? 0.85 : 1 }]}
          >
            <Text style={[styles.buttonText, { color: '#fff' }]}>바꾸기</Text>
          </Pressable>
        )}
        <Pressable onPress={onClose} disabled={saving} style={({ pressed }) => [pxBox(), styles.button, pressed && { opacity: 0.85 }]}>
          <Text style={styles.buttonText}>닫기</Text>
        </Pressable>
      </View>
    </>
  );
}

// 모양은 me.tsx의 팝업과 같게 맞춘다
const styles = StyleSheet.create({
  title: { fontSize: 17, fontWeight: '800', color: COLOR.ink },
  input: { padding: 12, color: COLOR.ink, fontSize: 15 },
  hint: { fontSize: 12, lineHeight: 18, color: COLOR.muted },
  buttons: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  button: { width: 110, height: 42, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 15, fontWeight: '800', color: COLOR.ink },
});
