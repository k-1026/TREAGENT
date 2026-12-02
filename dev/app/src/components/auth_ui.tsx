/*
 * [auth_ui.tsx] 로그인·가입 화면 공통 부품 (목업 storyboard/app_login_region_mockup_v1.html)
 *
 * 들어 있는 것
 *  - AuthFrame  : 위쪽 주황 헤더(장부 그림 + 제목) + 아래쪽 크림 바탕 입력 영역
 *  - PxInput    : 잉크색 테두리 입력칸. required면 빨간 *, password면 눈 버튼(보기/숨기기)
 *  - PxButton   : 빨간 버튼 (목업 .btn.px). 누를 수 없을 때는 흐리게 보인다. icon으로 글자 앞에 그림을 붙인다.
 *  - PxMessage  : 오류(분홍) 또는 안내(연두) 문구 상자
 *  - PasswordCheck : 비밀번호 칸 아래의 "8자 이상"·"비밀번호가 같아요" 표시 (가입, 비밀번호 찾기)
 *
 * 색 규칙
 *  - 버튼 빨강은 BTN_RED(#d03a2f). contrast_compare_v1.html의 권장값이다.
 *    앱 전체 빨강(COLOR.red)은 팀 결정 전까지 그대로 둔다.
 */
import { ReactNode, useState } from 'react';
import { Image, ImageSourcePropType, Pressable, ScrollView, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { Text } from './app_text';
import { BTN_RED, COLOR, pxBox } from '../lib/theme';
import { CONTENT } from './phone_column';

// 머리글 장부 그림: 타이틀 화면과 같은 닫힌 바람 장부 (원본 516x529). 예전 도형(72x90)과 같은 높이 90으로 보인다.
// 2026-11-25 팀원 요청으로 임시 도형(PixelBook) 대신 이 그림을 쓴다.
const BOOK_H = 90;
const BOOK_W = Math.round((BOOK_H * 516) / 529);

export function AuthFrame({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <View style={styles.safe}>
      <View style={styles.art}>
        <View style={styles.artBook}>
          <Image
            source={require('../../assets/ledger_closed_sprite_v1.png')}
            style={{ width: BOOK_W, height: BOOK_H }}
            resizeMode="contain"
            accessibilityLabel="바람 장부"
          />
        </View>
        <View style={styles.artTitleBox}>
          <Text style={styles.artTitle}>{title}</Text>
          <Text style={styles.artSub}>{subtitle}</Text>
        </View>
      </View>
      <ScrollView style={styles.form} contentContainerStyle={[styles.formContent, CONTENT]} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </View>
  );
}

// required: 칸 오른쪽에 빨간 * (꼭 입력해야 하는 칸). 입력해도 사라지지 않는다.
// password: 값을 가리고, 눈 버튼으로 보기/숨기기를 바꾼다.
// 테두리는 바깥 상자(inputBox)가 그리므로 다른 화면의 입력칸 모양은 그대로다.
type PxInputProps = TextInputProps & { required?: boolean; password?: boolean };

export function PxInput({ required, password, style, ...props }: PxInputProps) {
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.inputBox}>
      <TextInput
        placeholderTextColor={COLOR.muted}
        returnKeyType="done"
        {...props}
        secureTextEntry={password ? !shown : props.secureTextEntry}
        style={[styles.inputText, style]}
      />
      {required && (
        <Text style={styles.required} accessibilityLabel="필수 입력">
          *
        </Text>
      )}
      {password && (
        <Pressable
          onPress={() => setShown((v) => !v)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={shown ? '비밀번호 숨기기' : '비밀번호 보기'}
          style={styles.eyeButton}
        >
          <EyeIcon open={shown} />
        </Pressable>
      )}
    </View>
  );
}

// 눈 모양을 상자와 점으로 그린다 (아이콘 라이브러리 없이). 가려진 상태면 사선을 긋는다.
function EyeIcon({ open }: { open: boolean }) {
  return (
    <View style={styles.eye}>
      <View style={styles.eyePupil} />
      {!open && <View style={styles.eyeSlash} />}
    </View>
  );
}

// 비밀번호 조건을 입력하는 동안 바로 보여 준다. 맞으면 초록 ✓, 아직이면 회색 ·, 다르면 빨강 ✕.
// 판정은 안내용이다. 실제로 막는 검사는 각 화면의 제출 함수와 Supabase가 한다.
export function PasswordCheck({ password, confirm, min }: { password: string; confirm: string; min: number }) {
  if (password.length === 0 && confirm.length === 0) return null;
  const longEnough = password.length >= min;
  const same = password === confirm;
  return (
    <View style={styles.checkBox}>
      <CheckLine state={longEnough ? 'ok' : 'wait'} text={`${min}자 이상`} />
      {confirm.length > 0 && <CheckLine state={same ? 'ok' : 'bad'} text={same ? '비밀번호가 같아요' : '비밀번호가 서로 달라요'} />}
    </View>
  );
}

function CheckLine({ state, text }: { state: 'ok' | 'wait' | 'bad'; text: string }) {
  const mark = state === 'ok' ? '✓' : state === 'bad' ? '✕' : '·';
  const color = state === 'ok' ? styles.checkOk : state === 'bad' ? styles.checkBad : styles.checkWait;
  return (
    <Text style={[styles.checkText, color]}>
      {mark} {text}
    </Text>
  );
}

// variant: primary = 빨간 버튼, sub = 종이색 버튼 (목업 .btn.sub)
// icon: 글자 앞에 붙는 작은 그림 (예: 구글 로고)
export function PxButton({
  label,
  onPress,
  disabled,
  variant = 'primary',
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'sub';
  icon?: ImageSourcePropType;
}) {
  const isSub = variant === 'sub';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        isSub ? pxBox(COLOR.paper, COLOR.shade) : pxBox(BTN_RED, COLOR.redDark),
        disabled && styles.buttonOff,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <View style={styles.buttonRow}>
        {icon && <Image source={icon} style={styles.buttonIcon} resizeMode="contain" />}
        <Text style={[styles.buttonText, isSub && { color: COLOR.ink }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

export function PxMessage({ tone = 'error', children }: { tone?: 'error' | 'ok' | 'info'; children: ReactNode }) {
  const box =
    tone === 'ok'
      ? pxBox('#e4efd9', '#a8bd96')
      : tone === 'info'
        ? pxBox(COLOR.paper, COLOR.shade)
        : pxBox('#ffe1d6', '#c58a7a');
  return (
    <View style={[styles.message, box]}>
      <Text style={styles.messageText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },

  // 위쪽 헤더 (목업 .art: 높이 190, 주황 바탕, 아래 잉크색 선)
  // 그림과 제목을 위에서 아래로 차례로 쌓는다. 글자 크기를 키우면 헤더가 같이 길어져서 제목이 그림 위로 올라가지 않는다.
  art: {
    minHeight: 190,
    paddingTop: 40,
    paddingBottom: 14,
    justifyContent: 'space-between',
    backgroundColor: COLOR.beam,
    borderBottomWidth: 3,
    borderBottomColor: COLOR.ink,
  },
  artBook: { alignItems: 'center' },
  artTitleBox: { alignItems: 'center', paddingHorizontal: 16, marginTop: 4 },
  artTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    textShadowColor: COLOR.ink,
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 0,
  },
  artSub: { color: '#fff3e0', fontSize: 12, marginTop: 2 },

  // 아래쪽 입력 영역 (목업 .form: 크림 바탕)
  form: { flex: 1, backgroundColor: COLOR.cream },
  formContent: { padding: 26, paddingHorizontal: 24, gap: 12 },

  inputBox: {
    ...pxBox(COLOR.paper, COLOR.shade),
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  inputText: { flex: 1, minWidth: 0, paddingVertical: 12, fontSize: 14, color: COLOR.ink },
  required: { color: BTN_RED, fontSize: 16, fontWeight: '800', marginLeft: 6 },
  eyeButton: { marginLeft: 8, padding: 2 },
  eye: {
    width: 22,
    height: 14,
    borderWidth: 2,
    borderColor: COLOR.ink,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyePupil: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLOR.ink },
  eyeSlash: { position: 'absolute', width: 26, height: 2, backgroundColor: COLOR.ink, transform: [{ rotate: '-35deg' }] },

  checkBox: { gap: 2, marginTop: -4, paddingHorizontal: 4 },
  checkText: { fontSize: 12, fontWeight: '700' },
  checkOk: { color: COLOR.sageInk },
  checkWait: { color: COLOR.muted },
  checkBad: { color: COLOR.redDark },

  button: { paddingVertical: 14, alignItems: 'center' },
  buttonRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonIcon: { width: 18, height: 18 },
  // 누를 수 없을 때도 글씨가 읽히도록 흐리기를 약하게 한다
  buttonOff: { opacity: 0.6 },
  pressed: { opacity: 0.85 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  message: { paddingVertical: 9, paddingHorizontal: 11 },
  messageText: { color: COLOR.ink, fontSize: 12, lineHeight: 18 },
});
