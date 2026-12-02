/*
 * [font_scale.tsx] 글자 크기 설정 (앱 전체)
 *
 * 2026-12-03 사용자 요청 (팀 확인 전): 글자가 작아서, 내 정보 화면에서 글자 크기를 고를 수 있게 한다.
 *  - 단계: 작게(예전 크기) · 보통(기본) · 크게 · 아주 크게. 배율 값은 [확인 필요] (기기에서 보고 조정)
 *  - 고른 값은 이 기기에만 저장한다 (AsyncStorage). 서버에는 보내지 않는다.
 *  - 글자에 배율을 곱하는 일은 components/app_text.tsx의 Text가 한다.
 *    폰 자체의 글자 크기 설정(접근성)은 그대로 함께 적용된다.
 *
 * 쓰는 곳: _layout.tsx(FontScaleProvider), components/app_text.tsx, app/me.tsx(고르는 곳)
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const FONT_STEPS = [
  { key: 's', label: '작게', scale: 1 },
  { key: 'm', label: '보통', scale: 1.08 },
  { key: 'l', label: '크게', scale: 1.18 },
  { key: 'xl', label: '아주 크게', scale: 1.3 },
] as const;

export type FontStepKey = (typeof FONT_STEPS)[number]['key'];
const DEFAULT_STEP: FontStepKey = 'm';
const STORAGE_KEY = 'font_scale_step';

const isStep = (v: unknown): v is FontStepKey => FONT_STEPS.some((s) => s.key === v);

type FontScaleValue = { step: FontStepKey; scale: number; setStep: (s: FontStepKey) => void };

const FontScaleContext = createContext<FontScaleValue>({ step: DEFAULT_STEP, scale: 1.08, setStep: () => {} });

export function FontScaleProvider({ children }: { children: ReactNode }) {
  const [step, setStepState] = useState<FontStepKey>(DEFAULT_STEP);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (isStep(v)) setStepState(v);
      })
      .catch(() => {}); // 읽지 못하면 기본값을 쓴다
  }, []);

  const setStep = useCallback((s: FontStepKey) => {
    setStepState(s);
    AsyncStorage.setItem(STORAGE_KEY, s).catch(() => {});
  }, []);

  const value = useMemo(() => ({ step, scale: FONT_STEPS.find((s) => s.key === step)!.scale, setStep }), [step, setStep]);
  return <FontScaleContext.Provider value={value}>{children}</FontScaleContext.Provider>;
}

export function useFontScale() {
  return useContext(FontScaleContext);
}
