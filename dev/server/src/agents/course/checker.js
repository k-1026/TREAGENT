import { isAvailable } from '../../places/select_places.js';
import { COURSE_LIMITS } from './config.js';

// 순서 정하기 앞의 장소 검사와 확인(코드). LLM은 이 판정을 뒤집지 못한다 (거부권은 코드).

// 테마 AI가 고른 장소 목록 검사. 결과: { ok, code, placeIds }
// 사유 코드: NOT_ARRAY, IDS_COUNT, IDS_DUPLICATE, IDS_NOT_CANDIDATE
export function checkPicks({ draft, candidates, count }) {
  const list = draft?.places;
  if (!Array.isArray(list)) return { ok: false, code: 'NOT_ARRAY' };
  const placeIds = list.map((x) => x?.placeId);
  if (placeIds.length !== count) return { ok: false, code: 'IDS_COUNT' };
  if (new Set(placeIds).size !== placeIds.length) return { ok: false, code: 'IDS_DUPLICATE' };
  const known = new Set(candidates.map((p) => p.id));
  if (!placeIds.every((id) => known.has(id))) return { ok: false, code: 'IDS_NOT_CANDIDATE' };
  return { ok: true, code: null, placeIds };
}

// 확인: 오늘 영업, 걷는 시간 상한. 결과: { ok, code, badPlaceIds }
// 사유 코드: NOT_OPEN, WALK_TOO_LONG
//   ordered: 방문 순서대로 장소, legsMin: 장소 사이 구간 걷는 시간
export function checkRoute({ ordered, legsMin, context = {}, limits = COURSE_LIMITS }) {
  // 오늘 영업: 모르면 연 것으로 보지 않는다 (isAvailable).
  const closed = ordered.filter((p) => !isAvailable(p, context)).map((p) => p.id);
  if (closed.length > 0) return { ok: false, code: 'NOT_OPEN', badPlaceIds: closed };
  const tooLong = legsMin.findIndex((m) => m > limits.maxSegmentWalkMin);
  if (tooLong >= 0) return { ok: false, code: 'WALK_TOO_LONG', badPlaceIds: [ordered[tooLong + 1].id] };
  const total = legsMin.reduce((s, m) => s + m, 0);
  if (total > limits.maxTotalWalkMin) {
    // 가장 긴 구간의 도착 장소를 교체 대상으로 알린다.
    const worst = legsMin.indexOf(Math.max(...legsMin));
    return { ok: false, code: 'WALK_TOO_LONG', badPlaceIds: [ordered[worst + 1].id] };
  }
  return { ok: true, code: null, badPlaceIds: [] };
}
