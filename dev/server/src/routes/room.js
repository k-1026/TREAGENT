import { Router } from 'express';
import { readRoomInput } from '../room/room_rules.js';

// 집 3D 방 꾸미기 배치 API. 로그인 검사는 app.js의 requireLogin이 앞에서 한다 (req.userId).
// 사용자 id와 배치 내용은 로그에 남기지 않는다.
export function createRoomRouter({ store }) {
  const router = Router();

  // GET /room → { items } (저장한 적 없으면 items: null → 앱이 기본 배치를 쓴다)
  router.get('/', async (req, res) => {
    res.json({ items: await store.find(req.userId) });
  });

  // PUT /room  본문: { items: [{ id, kind, x, z, rot }] } → { items } (저장한 배치)
  router.put('/', async (req, res) => {
    const items = readRoomInput(req.body);
    if (!items) {
      res.status(400).json({ error: 'INVALID_INPUT' }); // 입력값은 되돌려 주지 않는다
      return;
    }
    res.json({ items: await store.save(req.userId, items) });
  });

  return router;
}
