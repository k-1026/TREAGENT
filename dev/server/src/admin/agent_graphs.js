// 에이전트 구조도 데이터. 관리자 화면이 이 데이터로 카드(구조도)를 그린다.
// 구조는 plan/spec/agent_architecture_v2.md 1장·4장, 되돌이는 plan/spec/course_agent_design_v1.md 4-2장 표를 따른다.
//   nodes: { id, label, kind, note?, optional? }   kind: 'llm' | 'code' | 'human'
//          optional: 흐름에 들어가지 않고 요청할 때만 도는 도움말 노드 (점선으로 그린다)
//   edges: { from, to }          통과했을 때 다음 노드
//   loops: { from, to, on, label, exhaustTo }
//          from 노드가 실패하면 to 노드로 되돌아간다. 시도 횟수를 다 쓰면 exhaustTo로 간다 (상한 숫자는 설정에서 읽는다).
//   group: 같은 묶음으로 보여 줄 이름 (미션 3종)
// 주의: 실행 기록의 node 이름은 여기의 노드 id와 같아야 한다 (시나리오 테스트가 검사한다).

const n = (id, label, kind, extra = {}) => ({ id, label, kind, ...extra });
const chain = (...ids) => ids.slice(1).map((to, i) => ({ from: ids[i], to }));
const loop = (from, to, label, exhaustTo) => ({ from, to, on: 'fail', label, exhaustTo });
// 코스 설계의 테마 AI 노드 (실행 기록의 node 이름과 같다: agents/course/agent.js)
const COURSE_THEME_NODES = [['history', '역사 AI'], ['culture', '문화 AI'], ['nature', '자연 AI']];

// 미션 (2026-11-30 구조 변경): 시작은 코드만 (도착 확인 → 종류 무작위 → 과제 대사). LLM 검토 단계는 없다.
// 제출 뒤 과제 확인만 종류마다 다르다: 퀴즈는 코드 채점, 포즈 촬영은 Gemini 사진 판정, 게임은 [미션 완료] 확인(코드, 순위표는 보지 않음).
// 2026-12-03: 영수증 미션을 없애고 게임 미션을 넣었다 (사용자 결정, 팀 확인 전).
// 통과 여부와 도장은 판정 확인(코드)이 정한다.
function mission(title, { submitNote, verify, help, make = [] }) {
  return {
    title,
    group: '미션',
    nodes: [
      n('arrive', '도착 확인', 'code', { note: '서버가 GPS 반경 안인지 계산' }),
      n('pick_kind', '종류 고르기', 'code', { note: '퀴즈·포즈 촬영·게임 중 무작위 (퀴즈는 낼 문제가 있는 장소만)' }),
      ...make,
      n('task', '과제', 'code', { note: '퀴즈는 출제 확인(정답이 근거에 있는지) 뒤 실패하면 DB 값 문제, 포즈 촬영은 포즈 20개 중 무작위, 게임은 게임 후보 중 무작위' }),
      n('submit', '제출', 'human'),
      n('submit_check', '제출 점검', 'code', { note: submitNote }),
      verify,
      n('judge_check', '판정 확인', 'code', { note: '과제 결과·GPS 반경·중복 제출·한 장소 한 번만 도장 (코드가 거부권)' }),
      n('stamp', '도장 기록', 'code'),
      n('fallback', '폴백', 'code', { note: '제출 횟수를 다 쓰거나 판정이 실패하면 도장 보류' }),
      help,
    ],
    edges: chain('arrive', 'pick_kind', ...make.map((x) => x.id), 'task', 'submit', 'submit_check', verify.id, 'judge_check', 'stamp'),
    loops: [
      loop('submit_check', 'submit', '다시 제출', 'fallback'),
      loop('judge_check', 'submit', '다시 제출', 'fallback'),
    ],
  };
}

export const GRAPHS = Object.freeze({
  // 코스 설계 (2026-11-30 구조 변경): 테마 AI 3개 중 부른 하나만 실행된다. 평가자는 없다.
  course: {
    title: '코스 설계',
    nodes: [
      // at: [열, 줄] 화면 배치. 테마 AI 3개를 한 열에 나란히 놓아 갈래로 보이게 한다.
      n('prepare', '후보·근거 준비', 'code', { at: [0, 1], note: '테마 확인, DB 값과 확인된 이야기 문장으로 근거 번호' }),
      ...COURSE_THEME_NODES.map(([id, label], i) => n(id, label, 'llm', { at: [1, i], note: '장소 고르기와 장소별 이유 (부른 테마만 실행)' })),
      n('order', '순서 정하기', 'code', { at: [2, 1], note: 'T맵 도보 시간으로 모든 순서 중 최소' }),
      n('checker', '확인', 'code', { at: [3, 1], note: '영업·걷는 시간 상한·근거 번호·금칙어·근거에 없는 숫자' }),
      n('substitute', '대체 코스', 'code', { at: [4, 1] }),
    ],
    edges: [
      ...COURSE_THEME_NODES.flatMap(([id]) => [{ from: 'prepare', to: id }, { from: id, to: 'order' }]),
      { from: 'order', to: 'checker' },
    ],
    loops: COURSE_THEME_NODES.flatMap(([id]) => [loop('order', id, '다시 고름', 'substitute'), loop('checker', id, '다시 고름', 'substitute')]),
  },
  mission_quiz: mission('미션 · 퀴즈', {
    submitNote: '답 형식·시도 횟수',
    make: [
      n('lookup', '근거 조회', 'code', { note: 'DB 값·확인된 이야기 문장·웹 (공통 근거 조회)' }),
      n('quiz_make', '퀴즈 출제', 'llm', { note: '근거로 문제·정답 1번. 실패하면 DB 값 문제' }),
    ],
    verify: n('grade', '채점', 'code', { note: '코드 채점 (띄어쓰기·말끝 허용, 시각은 18시·오후 6시·18:00)' }),
    help: n('hint', '힌트', 'code', { optional: true, note: '제출 전에 요청 (퀴즈만). 코드가 만든다 (글자 수 → 첫 글자)' }),
  }),
  mission_photo: mission('미션 · 포즈 촬영', {
    submitNote: '형식·EXIF 제거',
    verify: n('judge', '사진 판정', 'llm', { note: 'Gemini 이미지 판정 (장소가 보이는지, 포즈가 맞는지, 부적절한지만 답함)' }),
    help: n('replay', '다시 보기', 'code', { optional: true, note: '과제 대사를 다시 보여 줌 (LLM 호출 없음)' }),
  }),
  mission_game: mission('미션 · 게임', {
    submitNote: '낼 것 없음 (게임을 하고 [미션 완료]를 누르면 제출)',
    verify: n('game_check', '미션 완료 확인', 'code', { note: '[미션 완료]를 내면 통과. 순위표 기록(깬 판)은 보지 않는다 (2026-12-04 사용자 결정, 팀 확인 전). 도착 위치는 판정 확인이 본다' }),
    help: n('replay', '다시 보기', 'code', { optional: true, note: '과제 대사를 다시 보여 줌 (LLM 호출 없음)' }),
  }),
  // 이야기하기 (2026-12-01): 자유 대화. 위험한 말·금칙어는 문지기(gate)가 보고, 분류 AI와 답변 검증은 없다.
  chat: {
    title: '하랑이와 이야기하기',
    nodes: [
      n('find', '장소 찾기', 'code', { note: '질문 속 장소 이름 · "여기"면 지금 장소' }),
      n('lookup', '근거 조회', 'code', { note: '장소가 있을 때만: DB·확인된 이야기 문장·웹 (장소 이름만 검색)' }),
      n('answer', '답변 작성', 'llm', { note: '잡담은 자유, 장소 사실은 근거 안에서만. 실패하면 고정 문장' }),
    ],
    edges: chain('find', 'lookup', 'answer'),
    loops: [],
  },
  diary: {
    title: '기록 정리',
    nodes: [
      n('facts', '사실 묶음', 'code', { note: '서버 도장 장부' }),
      n('lookup', '근거 조회', 'code', { note: '걸은 장소들: DB·확인된 이야기 문장·웹 (RAG)' }),
      n('write', '일기 작성', 'llm', { note: '사실 + 근거 번호. 실패하면 틀 일기' }),
      n('save', '일기 저장', 'code'),
    ],
    edges: chain('facts', 'lookup', 'write', 'save'),
    loops: [],
  },
  card: {
    title: '하랑이 카드',
    nodes: [
      n('facts', '사실 묶음', 'code'),
      n('template', '프롬프트 틀', 'code', { note: '장면 틀 문구 (창작, brand/character/prompts.md)' }),
      n('image', '이미지 생성', 'llm', { note: 'Gemini 1번. 그림이 없으면 고정 카드 틀' }),
      n('assemble', '카드 조립', 'code'),
      n('save', '카드 저장', 'code'),
      n('fixed_card', '고정 카드 틀', 'code'),
    ],
    edges: [...chain('facts', 'template', 'image', 'assemble', 'save'), { from: 'image', to: 'fixed_card' }],
    loops: [],
  },
  place_db: {
    title: '장소 DB 갱신',
    nodes: [
      n('discover', '후보 발굴', 'llm', { note: '웹 검색(대구관광·중구청) 결과 안에서만' }),
      n('planner', '기획자', 'llm'),
      n('checker', '확인자', 'code'),
      n('store', '후보 보관', 'code'),
      n('approve', '사람 승인', 'human'),
      n('apply', 'DB 반영', 'code'),
      n('discard', '폐기', 'code'),
    ],
    edges: chain('discover', 'planner', 'checker', 'store', 'approve', 'apply'),
    loops: [loop('checker', 'planner', '후보 교체', 'discard')],
  },
  // 장소 DB 갱신 · 기존 정보 (2026-12-01): 장소 이름으로 웹 검색해 바뀐 값을 찾고, 사람이 승인한 것만 반영한다.
  place_db_update: {
    title: '장소 DB 갱신 · 기존 정보',
    nodes: [
      n('search', '웹 검색', 'code', { note: '장소 이름으로 공식 사이트 4곳 (최대 5곳)' }),
      n('update', '바뀐 값 찾기', 'llm', { note: '운영 시간·휴관·주소. 검색 결과 안에서만' }),
      n('compare', '비교', 'code', { note: 'DB 값과 다른 것만, 출처가 실제 검색 결과인지, 형식' }),
      n('store', '변경 후보 보관', 'code', { note: '지금 값 ↔ 새 값 (place_updates)' }),
      n('approve', '사람 승인', 'human'),
      n('apply', 'DB 반영', 'code'),
    ],
    edges: chain('search', 'update', 'compare', 'store', 'approve', 'apply'),
    loops: [],
  },
});
