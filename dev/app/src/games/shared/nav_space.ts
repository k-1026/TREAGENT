/*
 * [nav_space.ts] 게임 화면 아래에 비워 둘 높이 (네비게이션 바 자리)
 *
 * 2026-12-03 사용자 요청 (팀 확인 전): 게임 화면은 아래에 두 자리를 남겨 둔다.
 *  1) 앱 하단 탭(홈 · 장부 · 내 정보, components/bottom_tab.tsx) 높이만큼. 나중에 게임 화면에도 탭이 들어올 수 있게
 *  2) 폰 시스템 네비게이션 바(뒤로·홈 버튼, 제스처 막대) 높이만큼. 폰마다 달라서 safe area 아래 여백으로 잰다
 *
 * 쓰는 법: 화면 바깥 View에 paddingBottom으로 주고, 판 크기를 화면 높이로 계산하는 화면은 높이에서도 뺀다.
 * 쓰는 곳: src/app/games/*.tsx (게임 주머니, 게임 설명, 게임 7종)
 */
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOTTOM_TAB_H } from '../../components/bottom_tab';

export function useNavSpace(): number {
  return BOTTOM_TAB_H + useSafeAreaInsets().bottom;
}
