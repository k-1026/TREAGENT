/*
 * [phone_column.tsx] 화면 폭 맞추기 — 앱 기준
 *
 * 역할
 *  - 화면은 앱(휴대폰) 기준으로 만든다. 목업(storyboard/app_login_region_mockup_v1.html)의 390 x 844 화면이 기준이다.
 *  - 앱(휴대폰·폴더블·태블릿)에서는 화면 전체 폭을 그대로 쓴다. 폭 상한이 없다 (2026-12-03 사용자 요청: 폰은 화면에 맞게).
 *    예전에는 앱에서도 내용만 430px로 묶여, 넓은 기기에서 머리 띠·버튼과 내용 줄이 어긋났다.
 *  - 웹에서 넓은 화면이면 앱 폭(최대 430px)으로 가운데에 맞추고, 바깥은 목업의 회색 배경으로 둔다.
 *  - CONTENT: 각 화면의 내용 영역 스타일. 앱에서는 화면 폭을 그대로 채우고, 웹에서는 앱 폭을 넘지 않는다.
 *
 * 쓰는 곳: _layout.tsx (모든 화면을 감싼다), 각 화면의 ScrollView 내용 영역 (CONTENT)
 */
import { ReactNode } from 'react';
import { Platform, StyleSheet, View, ViewStyle } from 'react-native';
import type { Edge } from 'react-native-safe-area-context';
import { COLOR } from '../lib/theme';

// 개발용: 웹 주소에 ?fluid=1 을 붙이면 웹도 앱처럼 폭 상한 없이 펼친다 (폴더블·태블릿 화면을 웹 미리 보기로 확인할 때)
const DEV_FLUID = __DEV__ && Platform.OS === 'web' && typeof window !== 'undefined' && window.location.search.includes('fluid=1');
const IS_WEB = Platform.OS === 'web' && !DEV_FLUID; // 폭을 430으로 묶는 웹
const WEB_MAX_WIDTH = 430;

// 화면 폭 상한. 웹은 430, 앱은 사실상 없음 (Math.min(화면 폭, APP_MAX_WIDTH)이 화면 폭이 된다)
export const APP_MAX_WIDTH = IS_WEB ? WEB_MAX_WIDTH : 100000;
export const CONTENT_MAX_WIDTH = APP_MAX_WIDTH;

// SafeAreaView(react-native-safe-area-context)에 줄 가장자리: 위쪽 상태 표시줄만 피한다.
// 예전 RN 기본 SafeAreaView와 같게 아이폰에서만 위를 띄운다. 아래(네비게이션 바)는 _layout.tsx가 모든 화면에 둔다 (2026-12-04)
export const TOP_EDGE: Edge[] = Platform.OS === 'ios' ? ['top'] : [];

// 내용 영역: 웹은 앱 폭을 넘지 않고 가운데에 둔다. 앱은 화면 폭을 그대로 채운다
export const CONTENT: ViewStyle = IS_WEB ? { width: '100%', maxWidth: WEB_MAX_WIDTH, alignSelf: 'center' } : { width: '100%' };

export function PhoneColumn({ children }: { children: ReactNode }) {
  if (!IS_WEB) {
    return <View style={styles.full}>{children}</View>;
  }
  return (
    <View style={styles.webOuter}>
      <View style={styles.webInner}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1, backgroundColor: COLOR.cream },
  webOuter: { flex: 1, alignItems: 'center', backgroundColor: '#e9e4dc' },
  webInner: { flex: 1, width: '100%', maxWidth: WEB_MAX_WIDTH, overflow: 'hidden', backgroundColor: COLOR.cream },
});
