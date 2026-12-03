/*
 * [bottom_tab.tsx] 하단 탭 — 홈 · 장부 · 내 정보 (홈 목업 storyboard/app_home_mockup_v1.html의 nav.tab)
 *
 * 모양: 높이 84, 종이색 바탕, 위쪽 잉크색 3px 선. 지금 화면의 탭은 잉크색, 나머지는 흐린 갈색.
 * 이동: 홈 → /, 장부 → /ledger, 내 정보 → /me (홈·장부는 탭끼리 바꾸는 것이라 replace)
 * 쓰는 곳: 홈 화면(app/index.tsx), 장부(app/ledger.tsx)
 */
import { router } from 'expo-router';
import { Image, ImageSourcePropType, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './app_text';
import { COLOR } from '../lib/theme';

type TabKey = 'home' | 'ledger' | 'me';

export const BOTTOM_TAB_H = 84; // 탭 높이. 게임 화면은 이만큼 아래를 비워 둔다 (games/shared/nav_space.ts)

// 탭 아이콘: 목업의 모양(집·펼친 책·사람)을 흰색 그림으로 만든 것. 색은 tintColor로 입힌다.
const TABS: { key: TabKey; label: string; icon: ImageSourcePropType; go: () => void }[] = [
  { key: 'home', label: '홈', icon: require('../../assets/tab_home.png'), go: () => router.replace('/') },
  { key: 'ledger', label: '장부', icon: require('../../assets/tab_book.png'), go: () => router.replace('/ledger') },
  { key: 'me', label: '내 정보', icon: require('../../assets/tab_me.png'), go: () => router.push('/me') },
];

export function BottomTab({ current }: { current: TabKey }) {
  // 폰 네비게이션 바가 있으면 그만큼 탭을 올리고, 종이색 바탕은 바 뒤까지 잇는다 (2026-12-04)
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { height: BOTTOM_TAB_H + insets.bottom, paddingBottom: insets.bottom }]}>
      {TABS.map((t) => {
        const on = t.key === current;
        const color = on ? COLOR.ink : COLOR.muted;
        return (
          <Pressable key={t.key} onPress={on ? undefined : t.go} style={styles.button} accessibilityState={{ selected: on }}>
            <Image source={t.icon} style={styles.icon} tintColor={color} resizeMode="contain" />
            <Text style={[styles.label, { color }]} maxFontSizeMultiplier={1.2}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: BOTTOM_TAB_H, backgroundColor: COLOR.paper, borderTopWidth: 3, borderTopColor: COLOR.ink, flexDirection: 'row', paddingTop: 8 },
  button: { flex: 1, alignItems: 'center', gap: 5, paddingTop: 6 },
  icon: { width: 22, height: 20 },
  label: { fontSize: 12, fontWeight: '700' },
});
