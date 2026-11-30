// 장소 웹 검색 (Tavily Search API). 코스 설계의 근거로 쓴다 (사용자 결정 2026-11-30: DB + 웹 검색).
// 공식 문서: https://docs.tavily.com/documentation/api-reference/endpoint/search (2026-11-30 확인)
//   POST https://api.tavily.com/search, 헤더 Authorization: Bearer <키>
//   search_depth 'basic'은 1크레딧. 무료는 매월 1,000크레딧 (https://docs.tavily.com/documentation/api-credits).
// 규칙
//   - 보내는 것은 장소 이름 검색어뿐이다. 사용자 좌표·계정은 보내지 않는다 (절대 규칙 1).
//   - 키는 서버 .env / Railway의 TAVILY_API_KEY에만 둔다. 에러 내용(키가 섞일 수 있음)은 버린다.
//   - 공식 사이트로만 좁힌다 (CLAUDE.md 출처 우선순위). 결과 글은 한 줄로 줄여 "정보"로만 쓴다.
//   - 같은 장소는 ttlMs 동안 기억해 크레딧을 아낀다. 실패는 기억하지 않는다.
// 한계: 공식 사이트 글이어도 팀이 대조한 문장은 아니다 [확인 필요].
export const OFFICIAL_DOMAINS = Object.freeze([
  'tour.daegu.go.kr', // 대구관광
  'jung.daegu.kr', // 대구 중구청
  'encykorea.aks.ac.kr', // 한국민족문화대백과사전
  'heritage.go.kr', // 국가유산청
]);
const URL = 'https://api.tavily.com/search';
const MAX_RESULTS = 3;
const TEXT_MAX = 300;

const oneLine = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const allowedHost = (url) => {
  try {
    const host = new globalThis.URL(url).hostname;
    return OFFICIAL_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
};

// 새 장소 찾기(장소 DB 갱신)용 지역 검색. 관광·구청 사이트만 본다.
//   반환: async (area) => [{ title, url, snippet }]  (키가 없거나 실패하면 [])
//   지역 이름은 운영자가 관리자 화면에서 넣는 값이다 (이용자 입력이 아니다).
export const AREA_DOMAINS = Object.freeze(['tour.daegu.go.kr', 'jung.daegu.kr']);
export function createAreaWebSearch({ apiKey = process.env.TAVILY_API_KEY, fetchImpl = globalThis.fetch, timeoutMs = 8000 } = {}) {
  return async function searchArea(area) {
    if (!apiKey) return [];
    try {
      const res = await fetchImpl(URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: `대구 중구 ${oneLine(area)} 가볼 만한 곳`, search_depth: 'basic', max_results: 8, chunks_per_source: 1, include_domains: [...AREA_DOMAINS] }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) return [];
      const json = await res.json();
      return (Array.isArray(json?.results) ? json.results : [])
        .filter((r) => typeof r?.url === 'string' && AREA_DOMAINS.some((d) => { try { const h = new globalThis.URL(r.url).hostname; return h === d || h.endsWith(`.${d}`); } catch { return false; } }))
        .map((r) => ({ title: oneLine(r.title).slice(0, 100), url: r.url, snippet: oneLine(r.content).slice(0, TEXT_MAX) }));
    } catch {
      return []; // 원본 에러는 버린다
    }
  };
}

// 반환: async (place) => [{ url, text }]  (키가 없거나 실패하면 [])
export function createPlaceWebSearch({
  apiKey = process.env.TAVILY_API_KEY,
  fetchImpl = globalThis.fetch,
  now = () => Date.now(),
  ttlMs = 7 * 24 * 60 * 60 * 1000,
  timeoutMs = 6000,
} = {}) {
  const memo = new Map(); // place id → { at, results }
  return async function searchPlace(place) {
    if (!apiKey || !place?.name) return [];
    const hit = memo.get(place.id);
    if (hit && now() - hit.at < ttlMs) return hit.results;
    let results;
    try {
      const res = await fetchImpl(URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: `${oneLine(place.name)} 대구 중구`,
          search_depth: 'basic',
          max_results: MAX_RESULTS,
          chunks_per_source: 1,
          include_domains: [...OFFICIAL_DOMAINS],
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) return [];
      const json = await res.json();
      results = (Array.isArray(json?.results) ? json.results : [])
        .filter((r) => typeof r?.url === 'string' && allowedHost(r.url))
        .map((r) => ({ url: r.url, text: oneLine(r.content).slice(0, TEXT_MAX) }))
        .filter((r) => r.text.length > 0);
    } catch {
      return []; // 원본 에러는 버린다
    }
    for (const [k, v] of memo) if (now() - v.at >= ttlMs) memo.delete(k);
    memo.set(place.id, { at: now(), results });
    return results;
  };
}
