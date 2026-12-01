// 개발용 미리보기 (로그인 없이 첫 만남 튜토리얼 확인). 배포 빌드에서는 게이트가 막는다 (_layout.tsx의 __DEV__ 조건).
// 저장은 하지 않는다. 입력한 값은 버리고 대사만 끝까지 간다.
import { router } from 'expo-router';
import { FirstMeetTutorial } from '../components/first_meet_tutorial';

export default function TutorialPreview() {
  return (
    <FirstMeetTutorial
      save={async () => ({ ok: true })}
      onFinish={() => router.replace('/badge_preview')}
    />
  );
}
