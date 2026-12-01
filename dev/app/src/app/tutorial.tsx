// 첫 만남 튜토리얼 (주소: /tutorial) — 로그인 직후 프로필이 없을 때 한 번 재생한다. 화면은 components/first_meet_tutorial.tsx.
// 프로필이 이미 있으면 (다시 들어온 경우) 덮어쓰지 않도록 홈으로 보낸다.
import { router } from 'expo-router';
import { useState } from 'react';
import { FirstMeetTutorial, type SaveResult } from '../components/first_meet_tutorial';
import { useProfile } from '../lib/profile_context';
import { ERROR_LABEL } from '../lib/labels';

export default function TutorialScreen() {
  const { save, status } = useProfile();
  // 처음 열 때 프로필이 없었는지 기억한다. 저장하면 status가 ready로 바뀌지만 튜토리얼은 끝까지 간다.
  // useState 초기값으로 한 번만 정한다 (렌더 중에 ref를 읽지 않게)
  const [isNew] = useState(() => status === 'none');

  if (!isNew) {
    router.replace('/');
    return null;
  }

  const onSave = async (nickname: string | null, ageGroup: Parameters<typeof save>[0]['ageGroup']): Promise<SaveResult> => {
    const r = await save({ nickname, ageGroup });
    return r.ok ? { ok: true } : { ok: false, error: ERROR_LABEL[r.error] ?? ERROR_LABEL.SERVER };
  };

  return <FirstMeetTutorial save={onSave} onFinish={() => router.replace('/')} />;
}
