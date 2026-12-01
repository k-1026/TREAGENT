// 생각 과정 상태: 요청 하나를 보내는 동안 서버가 보낸 단계를 모은다 (lib/think_steps.ts).
//   begin() → (요청에 onStep을 넘김) → end()가 접힌 요약 카드 값을 돌려준다 (단계가 없으면 null).
// 메모리에만 둔다.
import { useCallback, useRef, useState } from 'react';
import type { TalkCard } from './talk_input';
import { applyStep, ProgressEvent, ThinkStep } from './think_steps';

// task: 앱이 아는 "지금 하는 일" (서버 단계가 아직 없거나 오지 않을 때 보인다)
export type Thinking = { steps: ThinkStep[]; startedAt: number; task: string };

// 지금 하는 일: 서버가 하고 있는 단계(⟳)가 있으면 그 이름, 없으면 앱이 아는 일
export const currentTask = (t: Thinking) => [...t.steps].reverse().find((s) => s.status === 'run')?.label ?? t.task;

export function useThinking() {
  const [thinking, setThinking] = useState<Thinking | null>(null);
  const ref = useRef<Thinking | null>(null);

  const begin = useCallback((task = '하랑이가 생각하는 중') => {
    ref.current = { steps: [], startedAt: Date.now(), task };
    setThinking(ref.current);
  }, []);

  const onStep = useCallback((e: ProgressEvent) => {
    if (!ref.current) return;
    ref.current = { ...ref.current, steps: applyStep(ref.current.steps, e) };
    setThinking(ref.current);
  }, []);

  const end = useCallback((): TalkCard | null => {
    const t = ref.current;
    ref.current = null;
    setThinking(null);
    if (!t || t.steps.length === 0) return null;
    return { type: 'thought', steps: t.steps, ms: Date.now() - t.startedAt };
  }, []);

  return { thinking, begin, onStep, end };
}
