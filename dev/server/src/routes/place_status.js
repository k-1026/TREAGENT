import { Router } from 'express';

// GET /place-status?ids=J05,J11,J01  여행 중인 장소들의 운영 상태 (여행 지도 "다음 장소 일시 중단", 목업 travel_map_mockup_v1.html)
//  - 응답: { places: [{ id, status }] }  status: open(운영) · paused(일시 중단) · unknown(미확인). 없는 번호는 빠진다.
//  - 운영자가 관리자 화면에서 바꾼 places.status를 그대로 알려 준다. 장소 목록은 서버가 잠깐(기본 5분) 기억하므로
//    바뀐 상태는 실시간이 아니라 다음 확인 때 반영된다 (명세 F-08 재평가 기준).
//  - 이름·좌표·주소는 보내지 않는다. 상태만 보낸다.
const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const MAX_IDS = 10;

export function createPlaceStatusRouter({ placeLoader }) {
  const router = Router();
  router.get('/', async (req, res) => {
    const raw = typeof req.query.ids === 'string' ? req.query.ids : '';
    const ids = [...new Set(raw.split(',').map((s) => s.trim()).filter(Boolean))];
    if (ids.length === 0 || ids.length > MAX_IDS || !ids.every((id) => ID_PATTERN.test(id))) {
      res.status(400).json({ error: 'INVALID_INPUT' });
      return;
    }
    const loaded = await placeLoader();
    if (!loaded.ok) {
      res.status(503).json({ error: loaded.reason });
      return;
    }
    const byId = new Map(loaded.places.map((p) => [p.id, p]));
    const places = ids.filter((id) => byId.has(id)).map((id) => ({ id, status: byId.get(id).status ?? 'unknown' }));
    res.json({ places });
  });
  return router;
}
