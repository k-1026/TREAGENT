/*
 * [_layout.tsx] 모든 화면의 입구 (화면 보호)
 *
 * 역할
 *  - 앱 전체를 <AuthProvider>로 감싸 로그인 상태를 공유한다.
 *  - 로그인 여부에 따라 /login 과 홈 사이를 자동으로 이동시킨다.
 *
 * 판단 규칙 (Gate)
 *  1) loading 중이면 아무것도 그리지 않는다.
 *  2) 로그인 안 했는데 로그인 전 화면(title, login, signup)이 아니면 -> /title 로 이동
 *  3) 로그인 했는데 아이디·비밀번호·이메일 인증 중 빠진 것이 있으면  -> 가입 마무리(/set_username)로 이동
 *     (간편 로그인과 아이디 로그인을 둘 다 쓸 수 있게 하기 위해서다. account_context.tsx)
 *  4) 로그인 했는데 로그인 전 화면이면                               -> 홈(또는 첫 만남)으로 이동
 *  5) 그 외에는 그대로 화면을 보여 준다.
 *  예외) 아이디 찾기(find_id)와 비밀번호 찾기(forgot_password)는 로그인 여부와 상관없이 그대로 보여 준다.
 *        메일의 코드를 확인하면 로그인 상태가 되는데, 이때 화면을 비우거나 옮기면 아이디를 보여 주거나 새 비밀번호를 저장할 수 없다.
 *
 * 왜 Gate를 따로 두나
 *  - useAuth()는 <AuthProvider> 안쪽 컴포넌트에서만 쓸 수 있다.
 *
 * 왜 <Redirect>와 <Stack>을 같이 그리나
 *  - 루트 레이아웃이 마운트되기 전에 이동하면 오류가 나서, <Stack>은 항상 그린다.
 *  - 대신 이동해야 하는 동안에는 screenLayout으로 각 화면의 내용을 비운다.
 *    (로그인 없이 주소를 직접 열었을 때 보호 화면이 한 프레임 그려져 서버 호출이 나가는 것을 막는다.)
 *  - 이것은 화면 표시용 가드다. 진짜 보호는 서버가 한다 (dev/server/src/auth/require_login.js).
 */
import { Redirect, Stack, useSegments } from 'expo-router';
import type { Href } from 'expo-router';
import { Pressable, SafeAreaView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { installWebScrollbar } from '../lib/web_scrollbar';
import { Text } from '../components/app_text';
import { AccountProvider, useAccount } from '../lib/account_context';
import { AuthProvider, useAuth } from '../lib/auth_context';
import { PlaceProvider } from '../lib/place_context';
import { ProfileProvider, useProfile } from '../lib/profile_context';
import { supabase } from '../lib/supabase';
import { COLOR } from '../lib/theme';
import { FontScaleProvider } from '../lib/font_scale';
import { PhoneColumn } from '../components/phone_column';
import { KeyOverlayProvider } from '../components/key_overlay';
import { TodayProvider } from '../lib/today_context';
import { TripTalkProvider } from '../lib/trip_talk_context';

// 프로필을 불러오지 못했을 때. 첫 만남 화면으로 보내면 이미 있는 프로필을 덮어쓸 수 있어서, 다시 해 보기만 준다.
function ProfileError({ onRetry }: { onRetry: () => void }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLOR.cream, padding: 20, gap: 12 }}>
      <Text style={{ color: COLOR.ink }}>내 정보를 불러오지 못했어요.</Text>
      <Pressable onPress={onRetry}>
        <Text style={{ color: COLOR.red, fontWeight: '700' }}>다시 해 보기</Text>
      </Pressable>
      <Pressable onPress={() => supabase.auth.signOut()}>
        <Text style={{ color: COLOR.muted }}>로그아웃</Text>
      </Pressable>
    </SafeAreaView>
  );
}

// 아래 여백(폰 네비게이션 바 높이)을 화면이 스스로 챙기는 곳: 홈(방이 바닥까지 채움), 여행·대화(키보드와 함께 계산),
// 오늘(키보드와 함께 계산), 장부·내 정보(하단 탭이 챙김), 첫 만남 안내(대화창 위치를 직접 계산),
// 컷신·완주 카드(어두운 배경은 바닥까지, 대사창·버튼만 올림), 게임 화면 전부(useNavSpace, games/shared/nav_space.ts).
// 나머지 화면은 아래 Stack이 여백을 둔다 (2026-12-04). 화면 이름 전체로 비교한다 (today와 today/routes는 다르다)
const SELF_BOTTOM = new Set(['index', 'travel', 'chat', 'today', 'ledger', 'me', 'tutorial', 'cutscene', 'trip_card']);
const selfBottom = (name: string) => SELF_BOTTOM.has(name) || name.startsWith('games/');

function Gate() {
  const { session, loading } = useAuth();
  const { status, retry } = useProfile();
  const { status: account } = useAccount();
  const segments = useSegments();
  const insets = useSafeAreaInsets(); // 네비게이션 바가 없는 폰(제스처 방식)은 0에 가깝다

  if (loading) return null;

  // 로그인 전 화면: 타이틀, 로그인, 가입
  const onAuthScreen = segments[0] === 'title' || segments[0] === 'login' || segments[0] === 'signup';
  const onWelcome = segments[0] === 'welcome';
  // 첫 만남 튜토리얼: 프로필을 저장한 뒤에도 끝까지 보여 준다 (ready가 되어도 홈으로 보내지 않는다)
  const onTutorial = segments[0] === 'tutorial';
  const onSetUsername = segments[0] === 'set_username';
  // 아이디·비밀번호 찾기: 도중에 로그인 상태가 바뀌어도 프로필을 기다리거나 다른 화면으로 보내지 않는다
  const onRecovery = segments[0] === 'find_id' || segments[0] === 'forgot_password';

  if (!onRecovery && session && (status === 'loading' || account === 'loading')) return null;
  if (!onRecovery && session && status === 'error') return <ProfileError onRetry={retry} />;

  // 지금 화면이 맞지 않으면 이동할 곳을 정한다. 맞으면 null (서로 겹치지 않는 경우만 있다).
  let redirectTo: Href | null = null;
  // 개발용 미리보기: 개발 빌드에서만 로그인 없이 연다 (배지 미리보기 화면, 또는 홈 주소에 ?state= 를 붙인 경우)
  const devHomePreview = __DEV__ && (segments as string[]).length === 0 && typeof window !== 'undefined' && window.location.search.includes('state=');
  // 게임 모음(/games)도 개발 빌드에서만 로그인 없이 열어 화면을 확인한다. 배포 앱에서는 로그인해야 연다
  const devGames = __DEV__ && segments[0] === 'games';
  // 완주 카드(/trip_card)도 개발 빌드에서만 로그인 없이 열어 앞면 그림을 확인한다 (2026-12-03 사용자 요청)
  const devTripCard = __DEV__ && segments[0] === 'trip_card';
  // 공유 링크로 연 완주 카드(/trip_card?shared=1)는 배포 앱에서도 로그인 없이 연다 (2026-12-03 사용자 결정, 팀 확인 전 [결정 필요])
  // 링크를 받은 사람은 브라우저로 열기 때문에 웹 주소창 값으로만 판단한다. 카드에는 길 이름·장소 이름·도장만 보인다
  const sharedTripCard = segments[0] === 'trip_card' && typeof window !== 'undefined' && !!window.location?.search?.includes('shared=1');
  if (onRecovery || (__DEV__ && (segments[0] === 'badge_preview' || segments[0] === 'tutorial_preview')) || devHomePreview || devGames || devTripCard || sharedTripCard) {
    redirectTo = null;
  } else if (!session) {
    if (!onAuthScreen) redirectTo = '/title';
  } else if (account === 'missing') {
    if (!onSetUsername) redirectTo = '/set_username';
  } else if (onAuthScreen || onSetUsername) {
    redirectTo = status === 'ready' ? '/' : '/tutorial';
  } else if (status === 'none' && !onWelcome && !onTutorial) {
    redirectTo = '/tutorial';
  } else if (status === 'ready' && onWelcome) {
    redirectTo = '/';
  }

  return (
    <>
      {redirectTo && <Redirect href={redirectTo} />}
      <Stack
        screenOptions={{ headerShown: false }}
        // 이동하는 동안에는 화면 내용을 그리지 않는다 (화면 안의 서버 호출이 실행되지 않게).
        // 화면마다 자기 이름(route.name)으로 아래 여백을 정해서, 화면이 넘어가는 동안에도 각자 여백을 지킨다.
        screenLayout={({ children, route }) =>
          redirectTo ? (
            <></>
          ) : (
            <View style={{ flex: 1, paddingBottom: selfBottom(route.name) ? 0 : insets.bottom }}>{children}</View>
          )
        }
      />
    </>
  );
}

installWebScrollbar(); // 웹의 모든 스크롤바를 갈색으로 (앱에서는 아무 일도 안 함)

export default function RootLayout() {
  return (
    // 글자 크기 설정 (내 정보 화면에서 고름, lib/font_scale.tsx). 모든 글자가 이 값을 쓴다
    <FontScaleProvider>
    <AuthProvider>
      <AccountProvider>
        <ProfileProvider>
          <PlaceProvider>
            <TodayProvider>
              {/* 여행 중 하랑이 대화·대화 미션 상태 (길마다 메모리에만, trip_talk_context.tsx) */}
              <TripTalkProvider>
                <PhoneColumn>
                  {/* 로그인 성공 열쇠 연출은 모든 화면 위에 그린다 (key_overlay.tsx) */}
                  <KeyOverlayProvider>
                    <Gate />
                  </KeyOverlayProvider>
                </PhoneColumn>
              </TripTalkProvider>
            </TodayProvider>
          </PlaceProvider>
        </ProfileProvider>
      </AccountProvider>
    </AuthProvider>
    </FontScaleProvider>
  );
}