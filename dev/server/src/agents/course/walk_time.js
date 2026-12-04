import { getWalkingRoute } from '../../tmap/pedestrian.js';

// 순서 정하기가 쓰는 도보 시간 함수. T맵을 서버가 직접 부른다 (MCP 사용 안 함). LLM에는 노출하지 않는다.
//   반환: async (a, b) => 분 | null.  a, b는 { lat, lng } (장소 좌표. 이용자 좌표가 아니다).
// 같은 구간은 24시간 동안 다시 부르지 않는다. TMAP API 약관: 얻은 데이터는 저장 후 24시간 이상 쓸 수 없다
//   (https://tmapapi.tmapmobility.com/terms.html, 2026-11-30 확인). 실패하면 null을 돌려주고 추정식으로 내려간다.
// TMAP_APP_KEY가 없으면 null을 돌려주는 함수가 된다 (추정식 사용).
export const WALK_TIME_TTL_MS = 24 * 60 * 60 * 1000;

export function createWalkTime({ getRoute = getWalkingRoute, env = process.env, now = () => Date.now(), ttlMs = WALK_TIME_TTL_MS } = {}) {
  if (getRoute === getWalkingRoute && !env.TMAP_APP_KEY) return async () => null;
  const memo = new Map(); // key → { at, min }
  return async function walkTime(a, b) {
    const key = `${a.lat},${a.lng}>${b.lat},${b.lng}`;
    const hit = memo.get(key);
    if (hit && now() - hit.at < ttlMs) return hit.min;
    let min = null;
    let failed = false;
    try {
      const r = await getRoute(a, b);
      if (Number.isFinite(r?.time)) min = Math.ceil(r.time / 60); // T맵의 time은 초
    } catch {
      min = null; // 원본 에러는 버린다 (좌표가 섞일 수 있음)
      failed = true;
    }
    // 오래된 항목을 지워 기억이 쌓이지 않게 한다.
    for (const [k, v] of memo) if (now() - v.at >= ttlMs) memo.delete(k);
    // 호출 실패(타임아웃·429·5xx 등 일시 오류)는 기억하지 않는다. 다음 요청 때 다시 부른다.
    if (!failed) memo.set(key, { at: now(), min });
    return min;
  };
}
