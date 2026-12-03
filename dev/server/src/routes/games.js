import { randomUUID, randomInt } from 'node:crypto';
import express, { Router } from 'express';
import { checkArrival } from '../agents/mission/rules.js';
import { replay } from '../games/replay.js';
import { BOARD_GAMES, BOARD_LIMITS, PLACE_ID_PATTERN, isMode, weekStart } from '../games/board_rules.js';

// 미니 게임 순위표 (게임 주머니 대시보드·장소별 대시보드). 로그인한 사람만 쓴다 (app.js에서 requireLogin).
//
// POST /games/start   { game, mode, placeId?, position? }
//   → { ticketId, seed, onSite }  (서버에 열린 판이 꽉 차면 503 BOARD_BUSY)
//   - 서버가 씨앗(seed)을 정한다. 앱은 이 씨앗으로 난수를 만들어 판을 둔다.
//   - placeId와 position이 오면 미션과 같은 방식(checkArrival, 반경 100m)으로 도착을 확인한다.
//     통과하면 onSite=true: 이 판은 장소 순위에도 들어간다. 통과하지 못해도 게임은 할 수 있다 (주머니 순위에만).
//   - position(좌표)은 도착 계산에만 쓰고 저장·로그에 남기지 않는다 (절대 규칙 1). 티켓에도 넣지 않는다.
//
// POST /games/finish  { ticketId, log, times? }
//   → { score, cleared, durationMs, moves }
//   - 앱이 보낸 한 수 목록으로 서버가 판을 다시 돌려 점수를 낸다 (games/replay.js). 앱의 점수는 받지 않는다.
//   - 티켓은 한 번만 쓴다. 성공하든 실패하든 지운다.
//   - 거절: 게임 시간이 실제 시간보다 길면 TOO_FAST, 시간 게임에서 앱 시간이 실제 시간의 절반보다 짧으면 TIME_MISMATCH.
//
// GET /games/board?game=&mode=&place=&period=week|all
//   → { game, mode, place, period, since, top: [{ rank, name, score, durationMs, moves, me }], me }
//   - place가 있으면 그 장소에서 도착 확인 뒤 시작한 판만 센다.
//
// 티켓은 서버 메모리에 둔다. 서버가 다시 켜지면 하던 판은 기록되지 않는다 [확인 필요: 서버가 여러 대가 되면 DB로 옮김].

const TIMED_ORDER = (game) => BOARD_GAMES[game]?.order === 'time';

const finishJson = express.json({ limit: BOARD_LIMITS.bodyLimit });

const hasPos = (p) => p && typeof p === 'object' && Number.isFinite(p.latitude) && Number.isFinite(p.longitude);

export function createGamesRouter({ store, placeLoader, now = () => new Date(), newId = randomUUID, newSeed = () => randomInt(0, 2 ** 32), limits = BOARD_LIMITS }) {
  const router = Router();
  const tickets = new Map();

  // 새 판 티켓을 넣는다. 넣지 못하면 false.
  //  - 한 사람당 ticketPerUser개까지. 넘으면 그 사람의 가장 오래된 판만 지운다 (다른 사람의 판은 건드리지 않는다).
  //  - 전체가 ticketMax로 꽉 차면 거절한다. 한 사람이 시작을 계속 눌러 남의 판을 밀어내지 못하게 한다.
  function putTicket(t) {
    const at = now().getTime();
    const mine = [];
    for (const [id, v] of tickets) {
      if (at - v.at >= limits.ticketTtlMs) tickets.delete(id);
      else if (v.userId === t.userId) mine.push(id);
    }
    while (mine.length >= limits.ticketPerUser) tickets.delete(mine.shift());
    if (tickets.size >= limits.ticketMax) return false;
    tickets.set(t.id, t);
    return true;
  }

  async function arrived(placeId, position) {
    if (!placeId || !hasPos(position)) return false;
    const loaded = await placeLoader();
    if (!loaded.ok) return false;
    const place = loaded.places.find((p) => p.id === placeId);
    return place ? checkArrival({ position, place }).ok : false;
  }

  router.post('/start', async (req, res) => {
    const { game, mode, placeId = null, position } = req.body ?? {};
    if (!isMode(game, mode) || (placeId !== null && (typeof placeId !== 'string' || !PLACE_ID_PATTERN.test(placeId)))) {
      res.status(400).json({ error: 'INVALID_INPUT' });
      return;
    }
    const onSite = await arrived(placeId, position);
    const t = { id: newId(), at: now().getTime(), userId: req.userId, game, mode, placeId, onSite, seed: newSeed() };
    if (!putTicket(t)) {
      res.status(503).json({ error: 'BOARD_BUSY' });
      return;
    }
    res.json({ ticketId: t.id, seed: t.seed, onSite });
  });

  router.post('/finish', finishJson, async (req, res) => {
    const { ticketId, log, times } = req.body ?? {};
    const t = typeof ticketId === 'string' ? tickets.get(ticketId) : undefined;
    // 다른 사람의 티켓은 없는 것과 똑같이 답한다 (있는지 알려 주지 않는다)
    if (!t || t.userId !== req.userId) {
      res.status(404).json({ error: 'TICKET_NOT_FOUND' });
      return;
    }
    tickets.delete(ticketId);
    const at = now().getTime();
    const wallMs = at - t.at;
    if (wallMs >= limits.ticketTtlMs) {
      res.status(410).json({ error: 'TICKET_EXPIRED' });
      return;
    }
    const r = replay({ game: t.game, mode: t.mode, seed: t.seed, log, times, maxLog: limits.maxLog });
    if (!r.ok) {
      res.status(422).json({ error: r.code });
      return;
    }
    if (r.gameMs > wallMs + limits.wallSlackMs) {
      res.status(422).json({ error: 'TOO_FAST' }); // 실제로 흐른 시간보다 게임 시간이 길다
      return;
    }
    // 시간 게임은 앱이 적은 시간으로 줄을 세우므로, 실제 흐른 시간보다 너무 짧게 적은 기록은 받지 않는다
    if (TIMED_ORDER(t.game) && r.gameMs + limits.gameRatioSlackMs < wallMs * limits.minGameRatio) {
      res.status(422).json({ error: 'TIME_MISMATCH' });
      return;
    }
    const record = { userId: t.userId, game: t.game, mode: t.mode, placeId: t.placeId, onSite: t.onSite, cleared: r.cleared, score: r.score, durationMs: r.gameMs, moves: r.moves, ticketId: t.id, at };
    try {
      await store.add(record);
    } catch (e) {
      if (e?.code === 'DUPLICATE_TICKET') {
        res.status(409).json({ error: 'ALREADY_RECORDED' });
        return;
      }
      throw e;
    }
    res.json({ score: r.score, cleared: r.cleared, durationMs: r.gameMs, moves: r.moves });
  });

  router.get('/board', async (req, res) => {
    const { game, mode, place = null, period = 'week' } = req.query;
    if (!isMode(game, mode) || (place !== null && (typeof place !== 'string' || !PLACE_ID_PATTERN.test(place))) || (period !== 'week' && period !== 'all')) {
      res.status(400).json({ error: 'INVALID_INPUT' });
      return;
    }
    const since = period === 'week' ? weekStart(now()) : new Date(0);
    const { top, me } = await store.board({ game, mode, placeId: place, since, userId: req.userId, topN: limits.topN });
    res.json({ game, mode, place, period, since: since.toISOString(), top, me });
  });

  return router;
}

