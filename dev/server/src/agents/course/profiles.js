import { AgentError } from '../common/errors.js';

// 테마별 AI 프로필. 테마마다 AI가 하나씩 있고, 지휘자가 부른 테마의 AI만 실행된다 (사용자 결정 2026-11-30).
// focus: DB 근거 줄에 우선 넣는 장소 항목 (장소 객체의 키). instruction: 그 테마 AI에게 주는 지시.
// 이야기 문장(팀이 확인한 것)은 테마와 관계없이 근거로 함께 준다.
export const PROFILES = Object.freeze({
  history: {
    label: '역사',
    focus: ['hoursText', 'caution', 'eduFit'],
    instruction: '역사를 느낄 수 있는 장소를 고릅니다. 이야기 문장 근거가 있는 장소를 먼저 봅니다. 근거에 없는 사연이나 유래는 쓰지 않습니다.',
  },
  culture: {
    label: '문화',
    focus: ['hoursText', 'type', 'closedText'],
    instruction: '전시, 공연, 문화 공간을 고릅니다. 운영 시간과 휴관 안내를 봅니다.',
  },
  nature: {
    label: '자연',
    focus: ['stairs', 'slope', 'restSpots'],
    instruction: '초록과 바깥 공기를 느낄 수 있는 장소를 고릅니다. 계단, 경사, 쉴 곳 정보가 있으면 봅니다.',
  },
});

export const COURSE_THEMES = Object.freeze(Object.keys(PROFILES));

// 테마 확인(코드): 테마로 프로필 하나를 고른다. 모르는 테마면 에이전트를 쓰지 않는다.
export function pickProfile(theme) {
  if (!Object.hasOwn(PROFILES, theme ?? '')) throw new AgentError('THEME_UNSUPPORTED');
  return { theme, ...PROFILES[theme] };
}
