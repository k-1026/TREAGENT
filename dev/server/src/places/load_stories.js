// 장소 이야기 문장 로더 (place_stories 표). 팀이 확인한(status='reviewed') 문장만 읽는다 (사용자 결정 2026-11-30).
// 결과: Map(장소 id → [{ id, sentence, caution }]). 코스 설계의 테마 AI가 근거로 쓴다.
// 표가 없거나 DB가 실패하면 빈 Map을 돌려준다. 이야기 문장이 없어도 코스는 DB 값만으로 만든다.
// 에러 내용에는 접속 정보가 섞일 수 있어 출력하지 않는다.
const SQL = `
  select id, place_id as "placeId", sentence, caution
  from public.place_stories
  where status = 'reviewed'
  order by place_id, id`;

export function createStoryLoader({ query, ttlMs = 5 * 60 * 1000, now = () => Date.now() }) {
  let cache = null; // { at, byPlace }
  return async function loadStories() {
    if (cache && now() - cache.at < ttlMs) return cache.byPlace;
    let rows = [];
    try {
      rows = await query(SQL);
    } catch {
      return new Map(); // 실패는 기억하지 않는다 (다음 요청에서 다시 읽는다)
    }
    const byPlace = new Map();
    for (const r of rows) {
      const list = byPlace.get(r.placeId) ?? [];
      list.push({ id: r.id, sentence: r.sentence, caution: r.caution === true });
      byPlace.set(r.placeId, list);
    }
    cache = { at: now(), byPlace };
    return byPlace;
  };
}
