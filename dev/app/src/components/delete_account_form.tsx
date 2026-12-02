// 내 정보(/me)의 회원 탈퇴 팝업 내용. 지워지는 것을 알린 뒤 현재 비밀번호로 본인을 다시 확인하고 계정을 지운다.
// 삭제는 서버가 한다 (POST /account/delete). 끝나면 이 기기에서 로그아웃하고, _layout.tsx가 타이틀로 보낸다.
// 입력값은 팝업을 닫으면 사라진다. 비밀번호는 console.log로 출력하지 않는다.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from './app_text';
import { useAuth } from '../lib/auth_context';
import { CAPTCHA_FAILED } from '../lib/captcha';
import { ERROR_LABEL } from '../lib/labels';
import { deleteAccount } from '../lib/server_api';
import { supabase } from '../lib/supabase';
import { COLOR, pxBox } from '../lib/theme';
import { useCaptcha } from './use_captcha';

export function DeleteAccountForm({ onClose }: { onClose: () => void }) {
  const { session } = useAuth();
  const captcha = useCaptcha();
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const submit = async () => {
    const email = session?.user.email;
    if (!email) {
      setMessage('로그인 정보를 읽지 못했어요. 다시 로그인해 주세요.');
      return;
    }
    if (password.length === 0) {
      setMessage('현재 비밀번호를 입력해 주세요.');
      return;
    }
    setDeleting(true);
    setMessage(null);
    // 현재 비밀번호 확인: 같은 계정으로 다시 로그인해 본다 (password_form.tsx와 같은 방식).
    const check = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken: captcha.token } });
    captcha.reset();
    if (check.error) {
      const other = check.error.code === 'invalid_credentials' ? '현재 비밀번호가 맞지 않아요.' : '비밀번호를 확인하지 못했어요. 잠시 뒤 다시 해 주세요.';
      setMessage(check.error.code === 'captcha_failed' ? CAPTCHA_FAILED : other);
      setDeleting(false);
      return;
    }
    const r = await deleteAccount();
    if (!r.ok) {
      // NOT_FOUND는 성공으로 치지 않는다: 탈퇴 주소가 없는 예전 서버도 같은 값을 돌려준다.
      setMessage(
        r.error === 'NOT_FOUND'
          ? '탈퇴하지 못했어요. 로그아웃한 뒤 다시 로그인해 확인해 주세요.'
          : (ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER),
      );
      setDeleting(false);
      return;
    }
    // 계정은 이미 지워졌다. 서버에 닿지 않아도 이 기기의 로그인 정보는 지운다.
    await supabase.auth.signOut({ scope: 'local' });
  };

  return (
    <>
      <Text style={styles.title}>회원 탈퇴</Text>
      <Text style={styles.notice}>
        닉네임, 나이대, 도장, 미션 기록, 일기, 카드가 지워져요. 되돌릴 수 없어요.{'\n'}
        방장인 일행은 함께 사라져요. 폰 앨범에 저장한 카드는 남아요. [임시 문구]
      </Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="현재 비밀번호"
        placeholderTextColor={COLOR.muted}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        style={[pxBox(), styles.input]}
      />
      {message && <Text style={{ color: COLOR.ink }}>{message}</Text>}
      {captcha.box}
      <View style={styles.buttons}>
        <Pressable
          onPress={submit}
          disabled={deleting || !captcha.ready}
          style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), styles.button, { opacity: deleting ? 0.6 : pressed ? 0.85 : 1 }]}
        >
          <Text style={[styles.buttonText, { color: '#fff' }]}>{deleting ? '지우는 중' : '탈퇴하기'}</Text>
        </Pressable>
        <Pressable onPress={onClose} disabled={deleting} style={({ pressed }) => [pxBox(), styles.button, pressed && { opacity: 0.85 }]}>
          <Text style={styles.buttonText}>닫기</Text>
        </Pressable>
      </View>
    </>
  );
}

// 모양은 me.tsx의 팝업과 같게 맞춘다
const styles = StyleSheet.create({
  title: { fontSize: 17, fontWeight: '800', color: COLOR.ink },
  notice: { fontSize: 13, lineHeight: 19, color: COLOR.ink },
  input: { padding: 12, color: COLOR.ink, fontSize: 15 },
  buttons: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  button: { width: 110, height: 42, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 15, fontWeight: '800', color: COLOR.ink },
});
