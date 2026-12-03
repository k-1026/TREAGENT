/*
 * [nav_space.ts] 게임 화면 아래에 비워 둘 높이 (네비게이션 바 자리)
 *
 * 폰 시스템 네비게이션 바(뒤로·홈 버튼, 제스처 막대) 높이만큼만 비운다. 폰마다 달라서 safe area 아래 여백으로 잰다.
 * 바가 없는 폰은 0에 가깝다.
 * 2026-12-03: 앱 하단 탭 높이(BOTTOM_TAB_H)를 미리 비워 두던 것은 뺐다 (게임 화면에 탭이 없는데 빈칸이 생겨서).
 *  게임 화면에 탭이 실제로 들어오면 그때 components/bottom_tab.tsx의 BOTTOM_TAB_H를 다시 더한다.
 *
 * 쓰는 법: 화면 바깥 View에 paddingBottom으로 주고, 판 크기를 화면 높이로 계산하는 화면은 높이에서도 뺀다.
 * 쓰는 곳: src/app/games/*.tsx (게임 주머니, 게임 설명, 게임 7종)
 */
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function useNavSpace(): number {
  return useSafeAreaInsets().bottom;
}
