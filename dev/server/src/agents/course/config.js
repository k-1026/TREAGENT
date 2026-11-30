// 코스 설계 에이전트 설정표. 숫자는 모두 임시값이다. [결정 필요] 팀이 정하면 이 파일만 고친다.
export const COURSE_LIMITS = Object.freeze({
  maxSegmentWalkMin: 25, // 장소 사이 구간 도보 시간 상한(분)
  maxTotalWalkMin: 60, // 코스 전체 도보 시간 상한(분). 내 위치에서 첫 장소까지는 넣지 않는다.
  evidenceMaxChars: 160, // 근거 한 줄의 최대 길이
});

// 한 코스의 장소 수. 이용자가 대화나 설정으로 고른다 (사용자 결정 2026-11-30: 2~5곳, 기본 3곳).
// [팀 확인 필요] 팀 결정 #118은 "코스 3곳, 도장 3개"였다.
// 5곳 상한: 길 안내(/walk)가 내 위치를 넣으면 장소 5곳까지 받는다 (T맵 경유지 한도).
export const PLACE_COUNT = Object.freeze({ min: 2, max: 5, default: 3 });

// 장소 수를 범위 안으로 맞춘다. 숫자가 아니면 기본값.
export function clampPlaceCount(n) {
  if (!Number.isInteger(n)) return PLACE_COUNT.default;
  return Math.min(PLACE_COUNT.max, Math.max(PLACE_COUNT.min, n));
}

// 프롬프트 버전. 실행 기록에 남는다. 프롬프트를 바꾸면 올린다.
export const PROMPT_VERSION = 'course-v2';

// 에이전트 스위치. COURSE_AGENT=on일 때만 켠다 (기본 꺼짐). [결정 필요] 기본값은 팀이 정한다.
export const isCourseAgentOn = (env = process.env) => env.COURSE_AGENT === 'on';
