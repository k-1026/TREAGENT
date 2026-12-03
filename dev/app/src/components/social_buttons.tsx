/*
 * [social_buttons.tsx] 구글 로그인·가입 버튼과 그 상태 (로그인 화면과 가입 화면이 같이 쓴다)
 *
 * useSocialSignIn(onSignedIn)
 *  - start(provider): 구글 로그인을 시작한다 (social_login.ts). 성공하면 onSignedIn을 부른다.
 *  - busy: 진행 중이면 true. error: 보여 줄 문구.
 *
 * <SocialButtons verb="시작하기" | "가입하기" />
 */
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from './app_text';
import { readSocialErrorFromUrl, signInWithSocial, SocialProvider } from '../lib/social_login';
import { COLOR } from '../lib/theme';
import { PxButton } from './auth_ui';

export function useSocialSignIn(onSignedIn: () => void) {
  const [busy, setBusy] = useState(false);
  // 웹에서 구글 로그인에 실패하고 돌아오면 주소에 오류가 붙어 온다
  const [error, setError] = useState(() => readSocialErrorFromUrl() ?? '');

  const start = async (provider: SocialProvider) => {
    setBusy(true);
    setError('');
    const outcome = await signInWithSocial(provider);
    if (outcome.type === 'signedIn') onSignedIn();
    else if (outcome.message) setError(outcome.message);
    setBusy(false);
  };

  return { busy, error, start, clearError: () => setError('') };
}

export function SocialButtons({
  verb,
  disabled,
  onPress,
}: {
  verb: '시작하기' | '가입하기';
  disabled: boolean;
  onPress: (provider: SocialProvider) => void;
}) {
  return (
    <>
      <Text style={styles.or}>또는</Text>
      <PxButton
        label={`구글로 ${verb}`}
        variant="sub"
        icon={require('../../assets/google_g_logo.png')}
        onPress={() => onPress('google')}
        disabled={disabled}
      />
    </>
  );
}

const styles = StyleSheet.create({
  or: { fontSize: 12, color: COLOR.muted, textAlign: 'center' },
});
