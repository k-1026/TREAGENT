// 첫 만남 튜토리얼 (주소: /tutorial) — 로그인 직후 프로필이 없을 때 한 번 재생한다. 화면은 components/first_meet_tutorial.tsx.
// 프로필이 이미 있으면 (다시 들어온 경우) 덮어쓰지 않도록 홈으로 보낸다.
// 내 정보의 "첫 만남 다시 보기"는 /tutorial?replay=1 로 들어온다: 저장하지 않고, 이름 입력 없이 저장된 호칭으로 보여 주고, 끝나면 뒤로 간다.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FirstMeetTutorial, type SaveResult } from '../components/first_meet_tutorial';
import { useProfile } from '../lib/profile_context';
import { ERROR_LABEL } from '../lib/labels';

export default function TutorialScreen() {
  const { save, status, profile } = useProfile();
  const { replay } = useLocalSearchParams<{ replay?: string }>();
  const isReplay = replay === '1';
  // 처음 열 때 프로필이 없었는지 기억한다. 저장하면 status가 ready로 바뀌지만 튜토리얼은 끝까지 간다.
  // useState 초기값으로 한 번만 정한다 (렌더 중에 ref를 읽지 않게)
  const [isNew] = useState(() => status === 'none');

  if (!isNew && !isReplay) {
    router.replace('/');
    return null;
  }

  const onSave = async (nickname: string | null, ageGroup: Parameters<typeof save>[0]['ageGroup']): Promise<SaveResult> => {
    const r = await save({ nickname, ageGroup });
    return r.ok ? { ok: true } : { ok: false, error: ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER };
  };

  if (isReplay) {
    return (
      <FirstMeetTutorial
        save={async () => ({ ok: true })}
        // 바로 주소로 연 경우(뒤로 갈 곳이 없음)에는 내 정보로 보낸다
        onFinish={() => (router.canGoBack() ? router.back() : router.replace('/me'))}
        replay={{ nickname: profile?.nickname ?? null }}
      />
    );
  }

  // 이름이나 나이대를 아직 안 정했으면 스킵해도 설정 화면을 거쳐 나간다
  const needsSetup = !profile?.nickname || !profile?.ageGroup;
  return <FirstMeetTutorial save={onSave} onFinish={() => router.replace('/')} needsSetup={needsSetup} />;
}
