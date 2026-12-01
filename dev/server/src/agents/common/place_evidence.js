import { buildEvidence } from '../course/evidence.js';

// 공통 근거 조회 (RAG, 코드): 장소 DB 값 + 팀이 확인한 이야기 문장 + 공식 사이트 웹 검색을 근거 번호(E1, E2 …)로 묶는다.
// 미션 퀴즈 출제, 이야기하기, 기록 정리가 같이 쓴다 (코스 설계는 테마 프로필을 붙여 같은 buildEvidence를 쓴다).
//   loadStories: async () => Map(장소 id → [{ id, sentence, caution }])  (places/load_stories.js)
//   webSearch:   async ({ id, name }) => [{ url, text }]                  (search/tavily.js). 장소 이름만 보낸다.
// 반환: async (places) => [{ id, placeId, text, source: 'db' | 'story' | 'web', url? }]
// 실패한 조회는 건너뛴다 (근거가 줄어들 뿐 에이전트를 막지 않는다).
const GENERAL = Object.freeze({ theme: 'general', focus: ['closedText', 'address'] });

export function createPlaceEvidence({ loadStories = async () => new Map(), webSearch = null, maxChars = 160 } = {}) {
  return async function placeEvidence(places) {
    if (!Array.isArray(places) || places.length === 0) return [];
    let stories = new Map();
    try {
      stories = await loadStories();
    } catch {
      stories = new Map();
    }
    const web = new Map();
    if (webSearch) {
      await Promise.all(places.map(async (p) => {
        try {
          web.set(p.id, await webSearch({ id: p.id, name: p.name }));
        } catch {
          web.set(p.id, []);
        }
      }));
    }
    return buildEvidence({ candidates: places, profile: GENERAL, stories, web, maxChars });
  };
}

// 근거 번호 목록에서 출처 주소만 뽑는다 (웹 근거).
export const sourcesOf = (evidence, ids = null) => [...new Set(evidence.filter((e) => e.url && (!ids || ids.includes(e.id))).map((e) => e.url))];
