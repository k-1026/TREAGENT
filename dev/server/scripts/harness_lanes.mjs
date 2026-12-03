// 하네스 레인(기능 단위) 정의. plan/spec/parallel_feature_check_v1.md 2장 표를 코드로 옮겼다 (초안, 팀 확인 전).
// harness.mjs --lane <id>가 이 파일을 읽어 그 레인의 단위 테스트 파일과 features 호출만 돈다.
// 어느 레인에도 안 들어간 테스트 파일은 '공통'(common)이고, 통합 단계(--lane 없이 전체 실행)에서 돈다.
// 이 파일은 부수 효과가 없는 순수 함수만 둔다 (test/harness_lanes.test.js가 직접 불러 검사한다).

export const COMMON = 'common';

// features 점검에서 부르는 호출. 순서가 곧 실행 순서다 (방 PUT은 GET 결과를, 일행 하위 경로는 POST /parties 결과를 쓴다).
// lane이 같은 호출만 --lane 실행에 들어간다. 계정 탈퇴는 맨 끝에 부른다.
export const FEATURE_CALLS = Object.freeze(
  [
    ['POST /account/username', 'account'],
    ['PUT /profile', 'account'],
    ['GET /profile', 'account'],
    ['POST /weather', 'course'],
    ['POST /weather/mode', 'course'],
    ['GET /place-status', 'course'],
    ['GET /room', 'room'],
    ['PUT /room', 'room'],
    ['POST /parties', 'room'],
    ['GET /parties/:id', 'room'],
    ['POST /parties/:id/recommend', 'course'],
    ['POST /parties/:id/candidates', 'room'],
    ['POST /games/start (tetris)', 'games'],
    ['POST /games/start (card_flip)', 'games'],
    ['POST /games/start (solitaire)', 'games'],
    ['GET /games/board', 'games'],
    ['POST /agents/talk', 'chat'],
    ['GET /agents/stamps', 'mission'],
    ['POST /agents/diary', 'card'],
    ['POST /account/delete', 'account'],
  ].map(([id, lane]) => Object.freeze({ id, lane })),
);

// tests: test/ 안 파일 이름의 앞부분 (startsWith로 비교). src: 서버 코드 경로 (dev/server/src 기준, 리뷰 범위 안내용).
export const LANES = Object.freeze(
  [
    {
      id: 'account',
      name: '계정',
      src: ['account', 'auth', 'profile', 'gate'],
      tests: ['account_', 'profile_', 'require_login', 'verify_token', 'gate'],
      e2e: ['first_meet', 'first_setup', 'password_change', 'find_id', 'find_password', 'delete'],
    },
    {
      id: 'course',
      name: '코스·장소',
      src: ['courses', 'places', 'tmap', 'weather', 'agents/course', 'agents/place_db'],
      tests: ['course_', 'courses_', 'select_places', 'order_places', 'weather_', 'kma_', 'transit_', 'route_', 'place_'],
      e2e: ['walk_course'],
    },
    {
      id: 'chat',
      name: '하랑이 대화',
      src: ['agents/chat', 'agents/orchestrator', 'search'],
      tests: ['agents_talk_', 'orchestrator', 'talk_web_search', 'harangi_', 'web_search'],
      e2e: ['chat'],
    },
    { id: 'mission', name: '미션', src: ['agents/mission', 'rules'], tests: ['mission_'], e2e: ['mission_quiz', 'mission_photo', 'mission_game'] },
    { id: 'card', name: '카드·일기', src: ['agents/card', 'agents/diary'], tests: ['card_'], e2e: ['card'] },
    { id: 'games', name: '게임', src: ['games'], tests: ['games_'], e2e: [] },
    { id: 'room', name: '방·일행', src: ['room', 'party'], tests: ['room_', 'parties_', 'party_'], e2e: [] },
    { id: 'admin', name: '관리자', src: ['admin'], tests: ['admin_'], e2e: [] },
  ].map((l) => Object.freeze({ ...l, features: Object.freeze(FEATURE_CALLS.filter((c) => c.lane === l.id).map((c) => c.id)) })),
);

export const LANE_IDS = Object.freeze(LANES.map((l) => l.id));

// --lane을 쓰면 기본으로 도는 점검. app_types, db_tables, api_routes, e2e는 통합 단계용이라 뺀다.
export const LANE_CHECKS = Object.freeze(['unit', 'features']);

export function getLane(id) {
  return LANES.find((l) => l.id === id) ?? null;
}

// 테스트 파일 이름이 맞는 레인 id 목록 (정상이면 0개 또는 1개).
export function lanesOfTestFile(name) {
  return LANES.filter((l) => l.tests.some((p) => name.startsWith(p))).map((l) => l.id);
}

// 테스트 파일 하나의 레인. 어느 레인에도 안 맞으면 'common'.
export function laneOfTestFile(name) {
  return lanesOfTestFile(name)[0] ?? COMMON;
}

// 파일 이름 목록을 { 레인 id: [...], common: [...] }로 나눈다. *.test.js만 본다.
export function classifyTestFiles(names) {
  const out = Object.fromEntries([...LANE_IDS, COMMON].map((id) => [id, []]));
  for (const n of [...names].filter((x) => x.endsWith('.test.js')).sort()) out[laneOfTestFile(n)].push(n);
  return out;
}

// 레인 하나의 테스트 파일. 모르는 레인이면 null.
export function testFilesForLane(id, names) {
  if (!getLane(id) && id !== COMMON) return null;
  return classifyTestFiles(names)[id];
}

// features 호출 id 목록. lane이 없으면 전체, 있으면 그 레인 것만 (모르는 레인이면 null).
export function featureCallsFor(lane) {
  if (!lane) return FEATURE_CALLS.map((c) => c.id);
  const l = getLane(lane);
  return l ? [...l.features] : null;
}
