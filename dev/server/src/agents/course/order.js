import { distanceKm } from '../../ai/order_places.js';
import { DETOUR_FACTOR, WALK_KMH } from '../../ai/estimate_duration.js';

// 순서 정하기(코드): 장소를 점, 걷는 시간을 선의 값으로 보고, 모든 장소를 한 번씩 지나며 합이 가장 작은 순서를 찾는다.
// 장소가 2~5곳이라 가능한 순서(최대 120가지)를 모두 계산한다.
//   장소끼리: walkTime(T맵 보행자 경로, 분). 장소 쌍마다 한 번만 부르고 가는 길과 오는 길은 같다고 본다.
//   내 위치 → 첫 장소: 추정식으로만 계산한다. 내 위치는 T맵에 보내지 않는다 (절대 규칙 1).
//   T맵이 없거나 실패하면 그 구간은 추정식(직선거리 × 1.3 ÷ 걷는 속도).
// 결과: { places(방문 순서), legsMin(장소 사이 구간), walkMin(장소 사이 합), basis: 'tmap' | 'estimate' | 'none' }

const hasCoord = (p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng);

export function estimateWalkMin(a, b, ageGroup) {
  const speed = Object.hasOwn(WALK_KMH, ageGroup) ? WALK_KMH[ageGroup] : WALK_KMH.default;
  return Math.ceil(((distanceKm(a, b) * DETOUR_FACTOR) / speed) * 60);
}

function permutations(items) {
  if (items.length <= 1) return [items];
  const out = [];
  items.forEach((item, i) => {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const tail of permutations(rest)) out.push([item, ...tail]);
  });
  return out;
}

export async function bestOrder({ places, start = null, walkTime = null, ageGroup }) {
  if (places.length === 0 || !places.every(hasCoord)) return { places: [...places], legsMin: [], walkMin: 0, basis: 'none' };

  // 장소 쌍마다 걷는 시간 (분)
  const n = places.length;
  const cost = Array.from({ length: n }, () => Array(n).fill(0));
  let basis = n > 1 ? 'tmap' : 'none';
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const a = { lat: places[i].lat, lng: places[i].lng };
      const b = { lat: places[j].lat, lng: places[j].lng };
      let min = null;
      try {
        min = await walkTime?.(a, b);
      } catch {
        min = null; // 에러 내용(좌표가 섞일 수 있음)은 버린다
      }
      if (!Number.isFinite(min)) {
        min = estimateWalkMin(a, b, ageGroup);
        basis = 'estimate';
      }
      cost[i][j] = min;
      cost[j][i] = min;
    }
  }

  // 내 위치 → 각 장소 (추정식만)
  const from =
    start && Number.isFinite(start.latitude) && Number.isFinite(start.longitude) ? { lat: start.latitude, lng: start.longitude } : null;
  const startCost = places.map((p) => (from ? estimateWalkMin(from, p, ageGroup) : 0));

  let best = null;
  let bestTotal = Infinity;
  for (const order of permutations([...places.keys()])) {
    let total = startCost[order[0]];
    for (let k = 1; k < order.length; k += 1) total += cost[order[k - 1]][order[k]];
    if (total < bestTotal) {
      best = order;
      bestTotal = total;
    }
  }
  const legsMin = best.slice(1).map((idx, k) => cost[best[k]][idx]);
  return { places: best.map((i) => places[i]), legsMin, walkMin: legsMin.reduce((s, m) => s + m, 0), basis };
}
