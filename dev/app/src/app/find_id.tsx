/*
 * [find_id.tsx] 아이디 찾기 화면 (주소: /find_id)
 *
 * 역할
 *  - 닉네임을 받아 서버(POST /account/find-id)에 묻고, 가린 이메일(예: ab***@example.com)을 보여 준다.
 *  - 아이디는 가입한 이메일이다. 앱은 DB를 직접 읽지 않고, 전체 이메일은 앱에 오지 않는다.
 *
 * 주의
 *  - 닉네임을 정하지 않은 계정은 찾을 수 없다.
 *  - 닉네임과 결과는 console.log로 출력하지 않는다.
 */
import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { AuthFrame, PxButton, PxInput, PxMessage } from '../components/auth_ui';
import { ERROR_LABEL } from '../lib/labels';
import { checkNickname, NICKNAME_MAX, NICKNAME_MIN } from '../lib/profile';
import { findAccountId } from '../lib/server_api';
import { COLOR } from '../lib/theme';

type Notice = { tone: 'ok' | 'error'; text: string } | null;

export default function FindIdScreen() {
  const [nickname, setNickname] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const onFind = async () => {
    const nick = checkNickname(nickname);
    if (!nick.ok || nick.value === null) {
      setNotice({ tone: 'error', text: `닉네임은 한글, 영문, 숫자, 밑줄로 ${NICKNAME_MIN}~${NICKNAME_MAX}자예요.` });
      return;
    }
    setSubmitting(true);
    setNotice(null);
    const r = await findAccountId(nick.value);
    setSubmitting(false);
    if (r.ok) {
      setNotice({ tone: 'ok', text: `가입한 아이디는 ${r.data.maskedEmail} 이에요.` });
    } else if (r.error === 'NOT_FOUND') {
      setNotice({ tone: 'error', text: '그 닉네임의 계정을 찾지 못했어요.' });
    } else if (r.error === 'RATE_LIMIT') {
      setNotice({ tone: 'error', text: '너무 자주 확인했어요. 잠시 뒤 다시 해 주세요.' });
    } else {
      setNotice({ tone: 'error', text: ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER });
    }
  };

  return (
    <AuthFrame title="아이디 찾기" subtitle="닉네임으로 찾기">
      <PxInput
        placeholder="닉네임"
        value={nickname}
        onChangeText={(t) => {
          setNickname(t);
          setNotice(null);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={NICKNAME_MAX}
      />

      {notice && <PxMessage tone={notice.tone}>{notice.text}</PxMessage>}

      <PxButton label={submitting ? '찾는 중...' : '찾기'} onPress={onFind} disabled={submitting || nickname.trim().length === 0} />

      <Link href="/login" style={styles.link}>
        로그인으로 돌아가기
      </Link>
      <Link href="/forgot_password" style={styles.link}>
        비밀번호 찾기
      </Link>

      <Text style={styles.note}>아이디는 가입한 이메일이에요. 닉네임을 정한 계정만 찾을 수 있어요.</Text>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  link: { color: COLOR.redDark, fontWeight: '700', fontSize: 13, textAlign: 'center', padding: 8 },
  note: { fontSize: 12, color: COLOR.muted, lineHeight: 17 },
});
