import { Router } from 'express';
import { isValidCoordinate } from './weather.js';
import { getWalkingRoute } from '../tmap/pedestrian.js';
import { getTransitRoute } from '../tmap/transit.js';
import { distanceKm } from '../ai/order_places.js';

const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const MAX_PLACES = 6; // 내 위치에서 출발하면 경유지가 최대 5개(TMAP 한도)

// POST /walk  본문: { placeIds: ['J05','J11',…] (순서대로), latitude?, longitude? }
//  - latitude/longitude(내 위치)가 있으면 내 위치 → 첫 장소부터, 없으면 첫 장소부터 경로를 잡는다.
//  - mode: 'walk'(기본) | 'transit'. transit이면 구간마다 TMAP 대중교통(버스·지하철)을 쓰고, 가깝거나 경로가 없으면 그 구간만 걷는다.
//  - 규칙: 내 위치는 본문으로만 받고, 저장·로그하지 않는다. TMAP에는 경로 계산 때만 넘긴다.
// 이 거리(m)보다 가까운 구간은 대중교통을 타지 않고 걷는다 (타는 시간이 더 걸린다).
const TRANSIT_MIN_M = 700;

// 같은 점(1m 안)이 연달아 오면 TMAP이 400을 낸다 (2026-12-01 재현: 출발=도착이면 TMAP_HTTP_400).
// 겹친 점은 빼고 부른 뒤, 앱이 장소 번호로 legs·legEnds를 읽으므로 길이 0 구간을 다시 끼운다.
const SAME_M = 1;
const isSame = (a, b) => distanceKm(a, b) * 1000 < SAME_M;

function dropRepeats(points) {
  const kept = [points[0]];
  const map = [0]; // map[i]: 원래 점 i가 kept의 몇 번째 점인지
  for (let i = 1; i < points.length; i++) {
    if (!isSame(kept[kept.length - 1], points[i])) kept.push(points[i]);
    map.push(kept.length - 1);
  }
  return { kept, map };
}

function restoreLegs(route, map) {
  const legs = [];
  const legEnds = [];
  for (let i = 1; i < map.length; i++) {
    if (map[i] === map[i - 1]) {
      legs.push({ distance: 0, time: 0 });
      legEnds.push(legEnds.length ? legEnds[legEnds.length - 1] : 0); // 제자리 구간
    } else {
      legs.push(route.legs[map[i] - 1]);
      legEnds.push(route.legEnds[map[i] - 1]);
    }
  }
  return { ...route, legs, legEnds };
}

// 구간 여러 개를 대중교통(안 되면 도보)으로 이어 붙여 도보 경로와 같은 모양으로 만든다.
//   points: 지나갈 점들 (내 위치가 있으면 첫 점). 구간 i는 points[i] → points[i+1].
async function composeTransit(points, { getRoute, getTransit }) {
  const segs = await Promise.all(points.slice(1).map(async (to, i) => {
    const from = points[i];
    if (isSame(from, to)) {
      return { kind: 'walk', path: [from], distance: 0, time: 0, fare: null, transfers: 0, legs: [], steps: [] }; // 제자리 구간
    }
    const near = distanceKm(from, to) * 1000 < TRANSIT_MIN_M;
    if (!near) {
      try {
        const t = await getTransit(from, to);
        return { kind: 'transit', ...t };
      } catch {
        // 대중교통 경로가 없거나 호출이 실패하면 이 구간만 걷는다. 에러 원문은 버린다.
      }
    }
    const w = await getRoute(from, to, []);
    return { kind: 'walk', path: w.path, distance: w.distance, time: w.time, fare: null, transfers: 0, legs: [{ mode: 'WALK', route: null, time: w.time, distance: w.distance, from: null, to: null, stops: null }], steps: w.steps };
  }));
  const path = [];
  const steps = [];
  const legEnds = [];
  for (const sg of segs) {
    const base = path.length;
    for (const p of sg.path) {
      const last = path[path.length - 1];
      if (!last || last.lat !== p.lat || last.lng !== p.lng) path.push(p);
    }
    for (const st of sg.steps ?? []) steps.push({ ...st, pathIndex: Math.min(path.length - 1, base + (st.pathIndex ?? 0)) });
    legEnds.push(Math.max(0, path.length - 1));
  }
  return {
    path,
    distance: segs.reduce((s, x) => s + x.distance, 0),
    time: segs.reduce((s, x) => s + x.time, 0),
    legs: segs.map((x) => ({ distance: x.distance, time: x.time })),
    legEnds,
    steps,
    segments: segs.map((x) => ({ type: x.kind, time: x.time, distance: x.distance, fare: x.fare, transfers: x.transfers, legs: x.legs })),
    fare: segs.reduce((s, x) => s + (x.fare ?? 0), 0),
  };
}

export function createWalkRouter({ placeLoader, poiFinder, getRoute = getWalkingRoute, getTransit = getTransitRoute }) {
  const router = Router();

  router.post('/', async (req, res) => {
    const body = req.body ?? {};
    const ids = body.placeIds;
    const hasStart = body.latitude !== undefined || body.longitude !== undefined;
    const minPlaces = hasStart ? 1 : 2;
    const valid =
      Array.isArray(ids) &&
      ids.length >= minPlaces &&
      ids.length <= MAX_PLACES &&
      ids.every((id) => typeof id === 'string' && ID_PATTERN.test(id)) &&
      new Set(ids).size === ids.length &&
      (!hasStart || isValidCoordinate(body.latitude, body.longitude)) &&
      (body.mode === undefined || body.mode === 'walk' || body.mode === 'transit');
    if (!valid) {
      res.status(400).json({ error: 'INVALID_INPUT' });
      return;
    }

    const loaded = await placeLoader();
    if (!loaded.ok) {
      res.status(503).json({ error: loaded.reason });
      return;
    }
    const byId = new Map(loaded.places.map((p) => [p.id, p]));
    const picked = ids.map((id) => byId.get(id));
    if (picked.some((p) => !p)) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }

    // 좌표: DB에 있으면 그대로, 없으면 TMAP 장소 검색
    const resolved = await Promise.all(
      picked.map(async (p) => {
        if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
          return { id: p.id, name: p.name, lat: p.lat, lng: p.lng, coordSource: 'db' };
        }
        const found = await poiFinder(p);
        return found ? { id: p.id, name: p.name, lat: found.lat, lng: found.lng, coordSource: 'tmap_poi' } : null;
      }),
    );
    const missing = ids.filter((id, i) => !resolved[i]);
    if (missing.length > 0) {
      res.status(422).json({ error: 'COORD_NOT_FOUND', placeIds: missing }); // 장소 id만 알려 준다
      return;
    }

    const points = resolved.map(({ lat, lng }) => ({ lat, lng }));
    const from = hasStart ? { lat: body.latitude, lng: body.longitude } : points[0];
    const rest = hasStart ? points : points.slice(1);
    const mode = body.mode === 'transit' ? 'transit' : 'walk';
    let route;
    try {
      if (mode === 'transit') {
        route = await composeTransit([from, ...rest], { getRoute, getTransit });
      } else {
        const { kept, map } = dropRepeats([from, ...rest]);
        route = kept.length === 1
          ? { path: [kept[0]], distance: 0, time: 0, steps: [],
              legs: rest.map(() => ({ distance: 0, time: 0 })), legEnds: rest.map(() => 0) }
          : restoreLegs(await getRoute(kept[0], kept[kept.length - 1], kept.slice(1, -1)), map);
      }
    } catch (e) {
      // 진단용: 에러 "코드"만 남긴다 (TMAP_HTTP_403 같은 값). 좌표가 섞인 원문은 남기지 않는다.
      const sameEnds = from.lat === rest[rest.length - 1]?.lat && from.lng === rest[rest.length - 1]?.lng; // 출발·도착이 같은 점인지 (좌표 값은 남기지 않는다)
      console.error('[walk] TMAP 실패 코드:', String(e?.message ?? 'UNKNOWN').slice(0, 40), '| mode:', mode, '| 장소 수:', rest.length, '| 출발=도착:', sameEnds);
      res.status(502).json({ error: 'TMAP_UNAVAILABLE' }); // 에러 원문은 버린다 (좌표가 섞일 수 있음)
      return;
    }

    res.json({
      places: resolved,
      path: route.path,
      distance: route.distance, // m
      time: route.time, // 초
      // legs: 구간별 거리·시간. 내 위치를 보냈으면 legs[0]이 "내 위치 → 첫 장소"
      legs: route.legs,
    legEnds: route.legEnds, // 각 구간이 끝나는 path 위치
      steps: route.steps, // 길 안내 지점
      startIncluded: hasStart,
      mode,
      ...(mode === 'transit' ? { segments: route.segments, fare: route.fare } : {}),
    });
  });

  return router;
}