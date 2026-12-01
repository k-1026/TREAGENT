// 위치 권한 안내 (대화용). 위치를 못 읽었을 때 이유에 맞는 안내 문구와 칩을 고른다 (설계 harangi_talk_today_design_v2.md 4-0).
//  - 다시 물을 수 있으면 [위치 권한 허용하기] → 권한을 다시 묻는다.
//  - 휴대폰에서 다시 물을 수 없으면 [설정 열기] → 기기 설정 앱 (Linking.openSettings).
//  - 웹은 설정 앱을 열 수 없어서 브라우저에서 허용하는 방법을 안내한다.
// 좌표는 다루지 않는다. 화면 없는 판단만 한다.
import type { LocationResult } from './location';
import type { TalkChoice } from './talk_input';

export const ALLOW_CHOICE: TalkChoice = { id: 'loc:allow', label: '위치 권한 허용하기', match: /권한|허용/, primary: true };
export const SETTINGS_CHOICE: TalkChoice = { id: 'loc:settings', label: '설정 열기', match: /설정/ };

export type LocationIssue = 'ask' | 'settings' | 'browser' | 'off';

export function locationIssue(r: LocationResult, os: string): LocationIssue | null {
  if (r.status === 'ok') return null;
  if (r.status === 'unavailable') return 'off';
  if (r.canAskAgain) return 'ask';
  return os === 'web' ? 'browser' : 'settings';
}

export const LOCATION_HELP: Record<LocationIssue, string> = {
  ask: '위치 권한이 꺼져 있어요. [위치 권한 허용하기]를 누르면 다시 물어봐요.',
  settings: '위치 권한을 다시 물을 수 없어요. [설정 열기]에서 이 앱의 위치를 허용해 주세요.',
  browser: '브라우저가 위치를 막고 있어요. 주소창 왼쪽의 사이트 설정에서 위치를 허용한 뒤 [위치 권한 허용하기]를 눌러 주세요.',
  off: '기기의 위치 서비스(GPS)가 꺼져 있거나 위치를 읽지 못했어요. 위치 서비스를 켠 뒤 [위치 권한 허용하기]를 눌러 주세요.',
};

export function locationChoices(issue: LocationIssue | null): TalkChoice[] {
  if (!issue) return [];
  return issue === 'settings' ? [SETTINGS_CHOICE, ALLOW_CHOICE] : [ALLOW_CHOICE];
}
