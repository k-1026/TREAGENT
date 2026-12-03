import { createCourseAgent } from './course/agent.js';
import { COURSE_SCHEMAS } from './course/gemini.js';
import { createWalkTime } from './course/walk_time.js';
import { createChatAgent, CHAT_SCHEMAS } from './chat/agent.js';
import { createDiaryAgent, DIARY_SCHEMAS } from './diary/agent.js';
import { createMissionAgent, MISSION_SCHEMAS } from './mission/agent.js';
import { createCardAgent, CARD_SCHEMAS } from './card/agent.js';
import { createPlaceDbAgent, PLACE_DB_SCHEMAS } from './place_db/agent.js';
import { createGeminiLlmsWithPool } from './common/gemini.js';
import { createPlaceEvidence } from './common/place_evidence.js';
import { AGENT_LIMITS } from './common/config.js';

// 에이전트 6개를 한곳에서 만든다. 키·모델 전환 풀(pool) 하나를 모든 에이전트가 같이 쓴다.
// 키가 없으면(pool이 null) LLM이 필요한 에이전트는 null이다 (라우트가 503 AGENT_OFF로 답한다). 장소 DB 갱신의 수동 등록은 LLM 없이도 된다.
//   courseOn: COURSE_AGENT=on 일 때만 코스 설계 에이전트를 켠다 (기본 꺼짐).
//   loadStories: 팀이 확인한 장소 이야기 문장을 읽는 함수 (코스 설계의 근거). 없으면 DB 값만 근거로 쓴다.
//   webSearch: 공식 사이트 웹 검색 (search/tavily.js). TAVILY_API_KEY가 없으면 빈 결과라 웹 근거 없이 만든다.
//   areaSearch: 새 장소 찾기용 지역 검색. 키가 있을 때만 넣는다 (없으면 장소 DB 갱신의 웹 검색은 꺼져 있다).
//   llmsFor: (스키마 목록) => llms | null. 테스트에서는 가짜 LLM을 돌려주는 함수를 넣는다.
//   gameClears: 게임 미션 확인 (순위표 저장소 hasClear). simPhoto: 개발용 시뮬레이션 사진 통과 (MISSION_SIM_ALLOWED=1).
//   imageGen: 카드 그림 생성기 (Higgsfield MCP 또는 Gemini 이미지). promptWriter: 카드 장면 묘사(Claude). 없으면 코드 틀.
export function createAgents({ pool = null, stores, recorder, gameClears = null, simPhoto = false, courseOn = false, loadStories = async () => new Map(), webSearch = null, areaSearch = null, fixedCard = null, prepareImage, imageGen = null, promptWriter = null, llmsFor = (defs) => createGeminiLlmsWithPool(defs, pool) }) {
  const out = { pool, course: null, mission: null, chat: null, diary: null, card: null, placeDb: null };

  const course = llmsFor(COURSE_SCHEMAS);
  if (courseOn && course) out.course = createCourseAgent({ llms: course, walkTime: createWalkTime(), loadStories, webSearch, recorder });

  // 공통 근거 조회 (DB·확인된 이야기 문장·웹): 이야기하기·기록 정리·미션 퀴즈 출제가 같이 쓴다.
  const evidence = createPlaceEvidence({ loadStories, webSearch });
  out.evidence = evidence;

  const chat = llmsFor(CHAT_SCHEMAS);
  if (chat) out.chat = createChatAgent({ llms: chat, evidence, recorder });

  // 일기 저장은 라우트가 한다 (이용자 id가 필요해서). 에이전트의 saveDiary는 쓰지 않는다.
  const diary = llmsFor(DIARY_SCHEMAS);
  if (diary) out.diary = createDiaryAgent({ llms: diary, evidence, recorder });

  const mission = llmsFor(MISSION_SCHEMAS);
  if (mission) out.mission = createMissionAgent({ llms: mission, store: stores.stamp, prepareImage, evidence, recorder, gameClears, simPhoto });

  // 카드: imageGen(Gemini 이미지 모델)이 있으면 그림을 만들고, 없으면 image 노드가 항상 실패해서 고정 카드 틀로 내려간다.
  // 카드: 글 LLM 없이 이미지 생성 하나만 쓴다. 키가 없으면(풀 없음) null이라 카드도 꺼진다.
  const card = llmsFor({});
  if (card) {
    const image = imageGen ?? (async () => { throw Object.assign(new Error('IMAGE_GEN_NOT_CONFIGURED'), { code: 'IMAGE_GEN_NOT_CONFIGURED' }); });
    // 이미지 생성은 글보다 오래 걸려서 카드 에이전트만 시간 상한을 더 준다 [결정 D-19 임시값].
    // Higgsfield는 대기열을 거쳐 그리므로 한 번 호출 110초, 전체 170초까지 기다린다 [확인 필요: 실제 걸리는 시간].
    out.card = createCardAgent({
      llms: { ...card, image, ...(promptWriter ? { prompt: promptWriter } : {}) },
      fixedCard,
      recorder,
      limits: { ...AGENT_LIMITS, llmTimeoutMs: 110000, deadlineMs: 170000 },
    });
  }

  // 장소 DB 갱신: 새 장소는 지역 검색(areaSearch), 기존 정보 갱신은 장소 이름 검색(webSearch). 검색이 없으면(키 없음) 각각 하지 않는다.
  out.placeDb = createPlaceDbAgent({
    llms: llmsFor(PLACE_DB_SCHEMAS) ?? {},
    ...(areaSearch ? { search: areaSearch } : {}),
    candidateStore: stores.candidates,
    applyToPlaces: stores.applyToPlaces,
    updateStore: stores.updates ?? null,
    applyUpdate: stores.applyUpdate ?? null,
    webSearch: areaSearch ? webSearch : null,
    recorder,
  });
  return out;
}
