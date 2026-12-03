/*
 * [me.tsx] 내 정보 S-10 (주소: /me) — 하단 탭 [내 정보]로 연다. 목업 storyboard/app_home_mockup_v1.html의 #v-me
 *
 * 순서 (목업): 호칭 → 지역 → 위치 안내 → 알림 → 로그아웃
 *  - 비밀번호: 로그아웃 위의 한 줄. 누르면 팝업(components/password_form.tsx)에서 바꾼다 (앱 기능, 목업에 없음)
 *  - 회원 탈퇴: 로그아웃 아래의 작은 글자. 누르면 팝업(components/delete_account_form.tsx) (앱 기능, 목업·기획서에 없음 [팀 확인 필요])
 *  - 호칭: 닉네임을 정했으면 "잠김" 한 줄 (한 번 정하면 바꿀 수 없음). 아직이면 입력칸과 [중복 확인] (앱 기능, 목업에 없음)
 *  - 나이대와 [저장]: 추천에 쓰는 앱 기능이라 목업에는 없지만 남겨 둔다
 *  - 지역: 지금 위치(기본 중구)와 [변경] → 위치 확인 화면(/location). MVP는 중구만 [결정 필요: 변경 화면을 남길지]
 *  - 알림: 방식 미정 [결정 D-21]
 *  - 로그아웃: 누르면 확인 상자가 나오고 [로그아웃]을 한 번 더 눌러야 나간다 (목업)
 * 문구는 목업의 [임시 문구]를 그대로 쓴다.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../components/app_text';
import { BottomTab } from '../components/bottom_tab';
import { Chip } from '../components/chip';
import { DeleteAccountForm } from '../components/delete_account_form';
import { PasswordForm } from '../components/password_form';
import { CONTENT } from '../components/phone_column';
import { ScreenHead } from '../components/screen_head';
import { findDistrict } from '../lib/districts';
import { AGE_OPTIONS, ERROR_LABEL } from '../lib/labels';
import { usePlace } from '../lib/place_context';
import { checkNickname, DEFAULT_NICKNAME, NICKNAME_MAX, NICKNAME_MIN } from '../lib/profile';
import { useProfile } from '../lib/profile_context';
import type { AgeGroup } from '../lib/server_api';
import { supabase } from '../lib/supabase';
import { COLOR, pxBox } from '../lib/theme';
import { FONT_STEPS, useFontScale } from '../lib/font_scale';

// 웹에서만 쓰는 스크롤바 모양. 이 화면의 스크롤 영역(testID "me-scroll")에만 적용한다.
// 색은 lib/theme.ts의 COLOR와 같다 (beam 막대, cream 테두리). 누르거나 올려도 색은 바뀌지 않는다.
// 크롬·사파리는 ::-webkit-scrollbar, 파이어폭스는 scrollbar-color를 쓴다.
const ME_SCROLL_CSS = `
[data-testid="me-scroll"]::-webkit-scrollbar { width: 10px; }
[data-testid="me-scroll"]::-webkit-scrollbar-track { background: transparent; margin: 6px 0; }
[data-testid="me-scroll"]::-webkit-scrollbar-thumb { background: #a85a24; border-radius: 6px; border: 2px solid #fbefdc; }
@supports (-moz-appearance: none) {
  [data-testid="me-scroll"] { scrollbar-width: thin; scrollbar-color: #a85a24 transparent; }
}
`;

export default function MeScreen() {
  const { step: fontStep, setStep: setFontStep } = useFontScale();
  useEffect(() => {
    if (Platform.OS !== 'web' || document.getElementById('me-scroll-style')) return;
    const style = document.createElement('style');
    style.id = 'me-scroll-style';
    style.textContent = ME_SCROLL_CSS;
    document.head.appendChild(style);
  }, []);

  const { profile, save, check } = useProfile();
  const { place } = usePlace();
  const locked = !!profile?.nickname; // 이미 정한 닉네임은 바꿀 수 없다
  const [nickname, setNickname] = useState(profile?.nickname ?? '');
  const [ageGroup, setAgeGroup] = useState<AgeGroup | null>(profile?.ageGroup ?? null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [nickNote, setNickNote] = useState<string | null>(null);
  const [confirmOut, setConfirmOut] = useState(false); // 로그아웃 확인 상자
  const [popup, setPopup] = useState<'nick' | 'age' | 'password' | 'delete' | null>(null); // 호칭·나이대·비밀번호·탈퇴 팝업

  const areaName = !place ? '중구' : place.kind === 'district' ? (findDistrict(place.code)?.name ?? '선택한 동네') : '현재 위치';
  const ageLabel = AGE_OPTIONS.find((o) => o.value === profile?.ageGroup)?.label;

  const checkName = async () => {
    const nick = checkNickname(nickname);
    if (!nick.ok) {
      setNickNote(`닉네임은 한글·영문·숫자·밑줄로 ${NICKNAME_MIN}~${NICKNAME_MAX}자까지 쓸 수 있어요`);
      return;
    }
    if (nick.value === null) {
      setNickNote(`비워 두면 "${DEFAULT_NICKNAME}"로 불러요`);
      return;
    }
    setNickNote('확인하는 중이에요');
    const r = await check(nick.value);
    if (!r.ok) {
      setNickNote(r.error === 'RATE_LIMIT' ? '확인을 너무 자주 했어요. 잠시 뒤 다시 해 주세요' : (ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER));
      return;
    }
    setNickNote(r.data.available ? '쓸 수 있는 이름이에요' : ERROR_LABEL.NICKNAME_TAKEN);
  };

  const submit = async () => {
    let value = profile?.nickname ?? null;
    if (!locked) {
      const nick = checkNickname(nickname);
      if (!nick.ok) {
        setMessage(`닉네임은 한글·영문·숫자·밑줄로 ${NICKNAME_MIN}~${NICKNAME_MAX}자까지 쓸 수 있어요`);
        return;
      }
      value = nick.value;
    }
    if (!ageGroup) {
      setMessage('나이대를 골라 주세요');
      return;
    }
    setSaving(true);
    setMessage(null);
    const r = await save({ nickname: value, ageGroup });
    setSaving(false);
    setMessage(r.ok ? '저장했어요' : (ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER));
    if (r.ok) setPopup(null);
  };

  return (
    <View style={styles.safe}>
      {/* 하단 탭 화면이라 뒤로 버튼은 없다 (목업 #v-me) */}
      <ScreenHead title="내 정보" sub="계정과 안내" />
      <ScrollView testID="me-scroll" contentContainerStyle={[CONTENT, styles.scroll]}>
        {/* 호칭: 한 줄. 누르면 팝업에서 확인한다 (정했으면 잠김) */}
        <Text style={styles.h3}>호칭</Text>
        <Pressable onPress={() => setPopup('nick')} style={({ pressed }) => [pxBox(), styles.row, pressed && { opacity: 0.85 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{locked ? profile?.nickname : '아직 정하지 않았어요'}</Text>
            <Text style={styles.rowSmall}>{locked ? '한 번 정하면 바꿀 수 없어요' : '눌러서 정해 주세요'}</Text>
          </View>
          <Text style={locked ? styles.lock : styles.change}>{locked ? '잠김' : '정하기'}</Text>
        </Pressable>

        {/* 나이대: 한 줄. 누르면 팝업에서 고른다 (추천에 쓰는 앱 기능) */}
        <Text style={styles.h3}>나이대</Text>
        <Pressable onPress={() => setPopup('age')} style={({ pressed }) => [pxBox(), styles.row, pressed && { opacity: 0.85 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{ageLabel ?? '아직 정하지 않았어요'}</Text>
            <Text style={styles.rowSmall}>추천에 쓰는 정보예요</Text>
          </View>
          <Text style={styles.change}>변경</Text>
        </Pressable>

        {/* 지역 */}
        <Text style={styles.h3}>
          지역 <Text style={styles.h3Sub}>MVP는 중구만</Text>
        </Text>
        <View style={[pxBox(), styles.row]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{areaName}</Text>
            <Text style={styles.rowSmall}>지금 이용할 수 있는 곳 (F-23)</Text>
          </View>
          <Pressable onPress={() => router.push({ pathname: '/today', params: { only: 'place' } })} style={[pxBox(COLOR.cream), { paddingVertical: 8, paddingHorizontal: 12 }]}>
            <Text style={{ color: COLOR.ink, fontWeight: '700', fontSize: 13 }}>변경</Text>
          </Pressable>
        </View>

        {/* 글자 크기: 이 기기에만 저장한다 (lib/font_scale.tsx). 2026-12-03 사용자 요청 */}
        <Text style={styles.h3}>글자 크기</Text>
        <View style={[pxBox(), styles.row, { flexWrap: 'wrap' }]}>
          {FONT_STEPS.map((f) => (
            <Chip key={f.key} label={f.label} selected={fontStep === f.key} onPress={() => setFontStep(f.key)} textStyle={{ fontSize: 13 }} />
          ))}
        </View>

        {/* 위치 안내 */}
        <Text style={styles.h3}>위치 안내</Text>
        <View style={[pxBox(), styles.row]}>
          <Text style={styles.rowText}>위치는 앱을 쓰는 동안만 써요. 좌표는 저장하지 않아요 [임시 문구, 확인 필요]</Text>
        </View>

        {/* 알림 */}
        <Text style={styles.h3}>
          알림 <Text style={styles.h3Sub}>보류</Text>
        </Text>
        <View style={[pxBox(), styles.row]}>
          <Text style={styles.rowText}>알림 방식은 아직 정하지 않았어요 [결정 D-21]</Text>
        </View>

        {/* 비밀번호: 한 줄. 누르면 팝업에서 바꾼다 (앱 기능, 목업에 없음) */}
        <Text style={styles.h3}>비밀번호</Text>
        <Pressable onPress={() => setPopup('password')} style={({ pressed }) => [pxBox(), styles.row, pressed && { opacity: 0.85 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>비밀번호 변경</Text>
            <Text style={styles.rowSmall}>현재 비밀번호를 확인한 뒤 바꿔요</Text>
          </View>
          <Text style={styles.change}>변경</Text>
        </Pressable>

        {/* 첫 만남 다시 보기: 튜토리얼을 저장 없이 한 번 더 본다 (앱 기능, 목업에 없음) */}
        <Pressable onPress={() => router.push('/tutorial?replay=1')} style={({ pressed }) => [pxBox(), styles.row, pressed && { opacity: 0.85 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>첫 만남 다시 보기</Text>
            <Text style={styles.rowSmall}>하랑이와 처음 만난 장면을 다시 봐요</Text>
          </View>
          <Text style={styles.change}>보기</Text>
        </Pressable>

        {/* 로그아웃: 확인 상자를 한 번 거친다 (목업) */}
        {!confirmOut ? (
          <Pressable onPress={() => setConfirmOut(true)} style={({ pressed }) => [pxBox(), styles.btn, pressed && { opacity: 0.85 }]}>
            <Text style={styles.btnText}>로그아웃</Text>
          </Pressable>
        ) : (
          <>
            <View style={[pxBox(), styles.row]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>로그아웃할까요?</Text>
                <Text style={styles.rowSmall}>다시 들어오려면 로그인해야 해요 [임시 문구]</Text>
              </View>
            </View>
            <Pressable
              onPress={() => supabase.auth.signOut()}
              style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), styles.btn, pressed && { opacity: 0.85 }]}
            >
              <Text style={[styles.btnText, { color: '#fff' }]}>로그아웃</Text>
            </Pressable>
            <Pressable onPress={() => setConfirmOut(false)} style={({ pressed }) => [pxBox(), styles.btn, pressed && { opacity: 0.85 }]}>
              <Text style={styles.btnText}>취소</Text>
            </Pressable>
          </>
        )}

        {/* 회원 탈퇴: 로그아웃과 헷갈리지 않게 작은 글자로 둔다 (앱 기능, 목업에 없음) */}
        <Pressable onPress={() => setPopup('delete')} style={styles.leave}>
          <Text style={styles.leaveText}>회원 탈퇴</Text>
        </Pressable>
      </ScrollView>
      {/* 팝업: 호칭 또는 나이대를 확인하고 고른다. 모달을 쓰지 않고 폰 화면 안(이 View 안)에만 덮는다 */}
      {popup !== null && (
        <View style={styles.dim}>
          <View style={[pxBox(COLOR.paper), styles.popup]}>
            {popup === 'nick' && (
              <>
                <Text style={styles.popupTitle}>호칭</Text>
                {locked ? (
                  <>
                    <Text style={styles.rowTitle}>{profile?.nickname}</Text>
                    <Text style={styles.rowSmall}>한 번 정하면 바꿀 수 없어요. 다른 사람과 같은 이름은 못 써요 [임시 문구]</Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.rowSmall}>한 번 정하면 바꿀 수 없어요. 다른 사람과 같은 이름은 못 써요 [임시 문구]</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 8 }}>
                    <TextInput
                      value={nickname}
                      onChangeText={(t) => {
                        setNickname(t);
                        setNickNote(null);
                      }}
                      placeholder={`${NICKNAME_MIN}~${NICKNAME_MAX}자`}
                      placeholderTextColor={COLOR.muted}
                      style={[pxBox(), styles.input, { flex: 1 }]}
                    />
                    <Pressable onPress={checkName} style={[pxBox(), { paddingHorizontal: 12, justifyContent: 'center' }]}>
                      <Text style={{ color: COLOR.ink, fontWeight: '800', fontSize: 12 }}>중복 확인</Text>
                    </Pressable>
                  </View>
                    {nickNote && <Text style={{ color: COLOR.ink, fontSize: 12 }}>{nickNote}</Text>}
                  </>
                )}
              </>
            )}

            {popup === 'age' && (
              <>
                <Text style={styles.popupTitle}>나이대</Text>
                <View style={styles.ageGrid}>
                  <View style={styles.ageRow}>
                    {AGE_OPTIONS.slice(0, 3).map((o) => (
                      <Chip key={o.value} label={o.label} selected={ageGroup === o.value} onPress={() => setAgeGroup(o.value)} style={styles.ageChip} textStyle={styles.ageChipText} />
                    ))}
                  </View>
                  <View style={styles.ageRow}>
                    {AGE_OPTIONS.slice(3).map((o) => (
                      <Chip key={o.value} label={o.label} selected={ageGroup === o.value} onPress={() => setAgeGroup(o.value)} style={styles.ageChip} textStyle={styles.ageChipText} />
                    ))}
                  </View>
                </View>
              </>
            )}

            {popup === 'password' ? (
              <PasswordForm onClose={() => setPopup(null)} />
            ) : popup === 'delete' ? (
              <DeleteAccountForm onClose={() => setPopup(null)} />
            ) : (
              <>
                {message && <Text style={{ color: COLOR.ink }}>{message}</Text>}
                <View style={styles.popupBtns}>
                  {(popup === 'age' || (popup === 'nick' && !locked)) && (
                    <Pressable
                      onPress={submit}
                      disabled={saving}
                      style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), styles.popupBtn, { opacity: saving ? 0.6 : pressed ? 0.85 : 1 }]}
                    >
                      <Text style={[styles.popupBtnText, { color: '#fff' }]}>저장</Text>
                    </Pressable>
                  )}
                  <Pressable onPress={() => setPopup(null)} style={({ pressed }) => [pxBox(), styles.popupBtn, pressed && { opacity: 0.85 }]}>
                    <Text style={styles.popupBtnText}>닫기</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      )}

      <BottomTab current="me" />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },
  scroll: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 20, gap: 12 },
  h3: { fontSize: 14, fontWeight: '800', color: COLOR.ink, marginTop: 4 },
  h3Sub: { fontSize: 12, fontWeight: '400', color: COLOR.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
  rowTitle: { fontSize: 14, fontWeight: '800', color: COLOR.ink, marginBottom: 4 },
  rowSmall: { fontSize: 12, lineHeight: 18, color: COLOR.muted },
  rowText: { flex: 1, fontSize: 13, lineHeight: 19, color: COLOR.ink },
  lock: { fontSize: 12, fontWeight: '700', color: COLOR.muted },
  input: { padding: 12, color: COLOR.ink, fontSize: 15 },
  btn: { height: 52, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '800', color: COLOR.ink },
  leave: { alignSelf: 'center', padding: 8 },
  leaveText: { fontSize: 12, color: COLOR.muted, textDecorationLine: 'underline' },
  change: { fontSize: 13, fontWeight: '800', color: COLOR.ink },
  // 팝업 덮개: 폰 화면(부모 View)만큼만 덮는다. 좌우 여백 20으로 카드가 폰 폭 안에 든다
  dim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 10, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 },
  popup: { padding: 16, gap: 12, backgroundColor: COLOR.paper },
  // 나이대 2줄: 10·20·30대 / 40·50·60대 이상 (한 줄에 3칸)
  ageGrid: { gap: 6 }, // 나이대 두 줄 사이 간격
  ageRow: { flexDirection: 'row', gap: 4 }, // 한 줄 안 칸 사이 간격 (8 → 4)
  ageChip: { flex: 1 },
  ageChipText: { fontSize: 15 }, // 나이대 버튼 글자 (12 → 15)
  popupTitle: { fontSize: 17, fontWeight: '800', color: COLOR.ink }, // 팝업 제목 (나이대·호칭)
  // 팝업 버튼: 화면을 꽉 채우지 않도록 가운데에 좁게 둔다
  popupBtns: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  popupBtn: { width: 110, height: 42, alignItems: 'center', justifyContent: 'center' },
  popupBtnText: { fontSize: 15, fontWeight: '800', color: COLOR.ink },
});
