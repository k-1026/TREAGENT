/*
 * [app_text.tsx] 앱 공통 글자 — react-native의 Text 대신 쓴다
 *
 * 하는 일: 스타일의 fontSize·lineHeight에 글자 크기 설정 배율(lib/font_scale.tsx)을 곱한다.
 *  - fontSize가 없는 글자: 바깥 글자 안에 있으면 바깥 크기를 물려받게 그대로 두고,
 *    맨 바깥 글자면 기본 크기(14)에 배율을 곱한다.
 *  - 높이가 고정된 칸(점수 칸, 머리 띠 제목 등)은 maxFontSizeMultiplier로 배율 상한을 둔다.
 *    react-native에서는 폰 글자 크기 설정의 상한이고, 여기서는 앱 글자 크기 설정에도 같은 상한을 쓴다.
 *  - 그림 위에 좌표로 얹은 글자(홈 방 장면, 게임 판, 카드 그림 등)는 FontScaleCap으로 감싸 영역 전체에 상한을 둔다.
 *    그림은 글자 설정과 상관없이 크기가 정해져 있어서, 글자만 커지면 그림을 덮는다.
 *  - 쓰는 법은 react-native의 Text와 같다: import { Text } from '../components/app_text';
 *
 * 쓰는 곳: 앱의 모든 화면·컴포넌트 (2026-12-03 react-native Text에서 일괄로 바꿈)
 */
import { ComponentRef, createContext, forwardRef, ReactNode, useContext } from 'react';
import { Text as RNText, StyleSheet, TextProps } from 'react-native';
import { useFontScale } from '../lib/font_scale';

const RN_DEFAULT_FONT_SIZE = 14;
const InsideText = createContext(false);
const ScaleCap = createContext<number>(Infinity);

// 이 안의 글자는 글자 크기 설정을 max배까지만 따른다 (1이면 설정과 상관없이 원래 크기)
export function FontScaleCap({ max, children }: { max: number; children: ReactNode }) {
  const outer = useContext(ScaleCap);
  return <ScaleCap.Provider value={Math.min(outer, max)}>{children}</ScaleCap.Provider>;
}

export const Text = forwardRef<ComponentRef<typeof RNText>, TextProps>(function AppText({ style, children, ...rest }, ref) {
  const { scale: chosen } = useFontScale();
  const inside = useContext(InsideText);
  const areaCap = useContext(ScaleCap);
  const cap = rest.maxFontSizeMultiplier;
  const scale = Math.min(chosen, areaCap, cap && cap >= 1 ? cap : Infinity);
  let scaled = style;
  if (scale !== 1) {
    const flat = StyleSheet.flatten(style) ?? {};
    const size = typeof flat.fontSize === 'number' ? flat.fontSize : inside ? null : RN_DEFAULT_FONT_SIZE;
    if (size !== null) {
      scaled = [style, { fontSize: size * scale, ...(typeof flat.lineHeight === 'number' ? { lineHeight: flat.lineHeight * scale } : null) }];
    }
  }
  return (
    <RNText ref={ref} style={scaled} {...rest}>
      {inside ? children : <InsideText.Provider value>{children}</InsideText.Provider>}
    </RNText>
  );
});
