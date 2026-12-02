// 생각 과정 (설계 plan/spec/harangi_talk_today_design_v2.md "생각 과정 보여 주기", 사용자 결정 2026-12-01)
// 서버가 /agents/talk에서 보내 주는 단계(agents/common/progress.js)를 한국어 줄로 바꾼다. 앱이 단계를 지어내지 않는다.
// 화면 없는 판단만 둔다.

export type ProgressEvent = { type: 'step'; phase: 'start' | 'end'; agent: string | null; node: string; attempt: number; ok?: boolean; code?: string | null; ms?: number | null; detail?: string | null };
export type ThinkStep = { key: string; label: string; status: 'run' | 'ok' | 'fail'; ms: number | null; note: string | null };

const THEME_NAME: Record<string, string> = { history: '역사', culture: '문화', nature: '자연' };
const TOOL_LABEL: Record<string, string> = {
  history_course: '역사 길 짜기', culture_course: '문화 길 짜기', nature_course: '자연 길 짜기',
  mission: '미션 도구', talk: '이야기하기 도구', web_search: '웹에서 찾아보기', write_diary: '일기 쓰기 도구', make_card: '하랑이 카드 도구',
};
// 에이전트·단계 이름 → 줄 (모르는 단계는 이름을 그대로 보인다)
const NODE_LABEL: Record<string, string> = {
  'talk:think': '하랑이가 할 일 고르기 (AI)',
  'talk:polish': '말투 다듬기 (AI)',
  'course:prepare': '장소 후보와 근거 모으기',
  'course:order': '걷는 순서 계산 (T맵)',
  'course:checker': '확인: 운영·걷는 시간·근거',
  'course:substitute': '규칙으로 고른 대체 길 쓰기',
  'course:briefing': '하랑이 브리핑 쓰기 (AI)',
  'chat:lookup': '장소 자료 찾기',
  'chat:answer': '하랑이가 답 쓰기 (AI)',
  'chat:fallback': '준비된 답 고르기',
  'quiz:arrive': '장소 가까이 왔는지 확인', 'photo:arrive': '장소 가까이 왔는지 확인', 'receipt:arrive': '장소 가까이 왔는지 확인',
  'mission:arrive': '장소 가까이 왔는지 확인',
  'mission:pick_kind': '미션 종류 고르기',
  'quiz:quiz_make': '퀴즈 내기 (AI)',
  'quiz:task': '과제 만들기', 'photo:task': '과제 만들기', 'receipt:task': '과제 만들기',
  'quiz:submit_check': '제출 확인', 'photo:submit_check': '사진 준비 (위치 정보 지우기)', 'receipt:submit_check': '사진 준비 (위치 정보 지우기)',
  'quiz:grade': '답 채점', 'photo:judge': '사진 살펴보기 (AI)', 'photo:judge_check': '사진 판정 확인',
  'receipt:read': '영수증 글자 읽기 (AI)', 'receipt:judge_check': '영수증 판정 확인',
  'quiz:stamp': '도장 찍기', 'photo:stamp': '도장 찍기', 'receipt:stamp': '도장 찍기',
  'quiz:save': '기록 저장', 'photo:save': '기록 저장', 'receipt:save': '기록 저장',
  'diary:facts': '걸은 기록 모으기', 'diary:write': '일기 쓰기 (AI)', 'diary:template': '틀 문장으로 쓰기',
  'card:image': '카드 그림 만들기 (AI)', 'card:fixed_card': '기본 카드 쓰기',
};
// 실패 이유 코드 → 짧은 말 (모르는 코드는 코드를 그대로)
const CODE_NOTE: Record<string, string> = {
  NO_EVIDENCE: '근거가 모자라요 → 다시 고르기',
  WALK_TOO_LONG: '걷는 시간이 길어요 → 다시 고르기',
  NOT_OPEN: '지금 운영하지 않는 곳이 있어요 → 다시 고르기',
  IDS_COUNT: 'AI가 고른 장소 수가 맞지 않아요 → 다시 고르기',
  IDS_DUPLICATE: 'AI가 같은 장소를 두 번 골랐어요 → 다시 고르기',
  IDS_NOT_CANDIDATE: 'AI가 후보에 없는 장소를 골랐어요 → 다시 고르기',
  UNSUPPORTED_NUMBER: '근거 없는 숫자가 있어요 → 다시 고르기',
  PLACE_REASON_FORBIDDEN: '쓰면 안 되는 말이 있어요 → 다시 고르기',
  PLACE_REASON_LENGTH: '이유 문장이 너무 길어요 → 다시 고르기',
  AI_FAILED: 'AI가 답하지 못했어요',
  AGENT_OFF: '지금은 쓸 수 없어요',
  STILL_FORMAL: '말투가 덜 고쳐져서 규칙으로 고쳤어요',
  POLISH_SHORT: '다듬다 내용이 줄어서 규칙으로 고쳤어요',
  ERROR: '문제가 생겼어요',
};

export function stepLabel(e: Pick<ProgressEvent, 'agent' | 'node' | 'attempt'>): string {
  const agent = e.agent?.startsWith('mission_') ? e.agent.slice(8) : e.agent; // 미션 실행 기록 이름: mission_quiz 등
  let base: string;
  if (e.node.startsWith('tool:')) base = TOOL_LABEL[e.node.slice(5)] ?? e.node.slice(5);
  else if (agent === 'course' && THEME_NAME[e.node]) base = `${THEME_NAME[e.node]} AI가 장소 고르기`;
  else base = NODE_LABEL[`${agent}:${e.node}`] ?? NODE_LABEL[`mission:${e.node}`] ?? e.node;
  return e.attempt > 1 ? `${base} (${e.attempt}번째)` : base;
}

const keyOf = (e: ProgressEvent) => `${e.agent}:${e.node}:${e.attempt}`;

// 단계 하나를 목록에 반영한다: 시작이면 줄을 더하고, 끝이면 그 줄을 ✓/✕로 바꾼다
export function applyStep(list: ThinkStep[], e: ProgressEvent): ThinkStep[] {
  const key = keyOf(e);
  if (e.phase === 'start') {
    if (list.some((s) => s.key === key && s.status === 'run')) return list;
    return [...list, { key, label: stepLabel(e), status: 'run', ms: null, note: null }];
  }
  const i = list.findLastIndex((s) => s.key === key && s.status === 'run');
  const done: ThinkStep = {
    key,
    label: stepLabel(e),
    status: e.ok === false ? 'fail' : 'ok',
    ms: e.ms ?? null,
    // 실패면 이유, 성공이면 서버가 보낸 설명(예: 웹 검색어·건수·출처 사이트)
    note: e.ok === false && e.code ? (CODE_NOTE[e.code] ?? e.code) : (e.detail ?? null),
  };
  if (i < 0) return [...list, done];
  return list.map((s, j) => (j === i ? done : s));
}

export const secText = (ms: number) => `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)}초`;
