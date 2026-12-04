// 순위표 저장소: 한 판 기록 추가(add)와 순위 조회(board), 깬 판 조회(hasClear, 2026-12-04부터 게임 미션은 쓰지 않는다).
// DB 판(createPgBoardStore)과 서버 메모리 판(createMemoryBoardStore)이 같은 모양이다. DATABASE_URL이 없으면 메모리 판을 쓴다.
// 테이블: dev/supabase/migrations/create_game_plays.sql. 추가만 한다.
// 바깥으로 내보내는 것: 순위, 닉네임(없으면 "길동무"), 점수, 시간, 수, 내 기록인지. 사용자 id는 내보내지 않는다.
import { BOARD_GAMES, BOARD_LIMITS, compareRecords } from './board_rules.js';

const SINCE_ALL = new Date(0);

// 이용자마다 가장 잘한 판 하나씩 골라 줄을 세운다
function rankBest(rows, order) {
  const best = new Map();
  for (const r of rows) {
    const prev = best.get(r.userId);
    if (!prev || compareRecords(order, r, prev) < 0) best.set(r.userId, r);
  }
  return [...best.values()].sort((a, b) => compareRecords(order, a, b)).map((r, i) => ({ ...r, rank: i + 1 }));
}

const publicRow = (r, userId, nameOf) => ({
  rank: r.rank,
  name: nameOf(r.userId) ?? BOARD_LIMITS.defaultName,
  score: r.score,
  durationMs: r.durationMs,
  moves: r.moves,
  me: userId != null && r.userId === userId,
});

export function createMemoryBoardStore({ nicknames = new Map() } = {}) {
  const plays = [];
  return {
    kind: 'memory',
    plays,
    async add(p) {
      if (plays.some((x) => x.ticketId === p.ticketId)) throw Object.assign(new Error('DUPLICATE_TICKET'), { code: 'DUPLICATE_TICKET' });
      plays.push({ ...p, at: p.at ?? Date.now() }); // at: 기록한 시각(ms). 시험에서는 라우터가 넣어 준다
      return { id: plays.length };
    },
    async board({ game, mode, placeId = null, since = SINCE_ALL, userId = null, topN = BOARD_LIMITS.topN }) {
      const order = BOARD_GAMES[game].order;
      const rows = plays.filter(
        (p) =>
          p.game === game &&
          p.mode === mode &&
          p.at >= since.getTime() &&
          (placeId == null || (p.placeId === placeId && p.onSite)) &&
          (order === 'score' || p.cleared),
      );
      const ranked = rankBest(rows, order);
      const nameOf = (id) => nicknames.get(id) ?? null;
      const mine = ranked.find((r) => r.userId === userId);
      return { top: ranked.slice(0, topN).map((r) => publicRow(r, userId, nameOf)), me: mine ? publicRow(mine, userId, nameOf) : null };
    },
    // 게임 미션 확인: since(ms) 뒤에 이 장소에서 도착 확인(onSite) 후 그 게임(game)을 깬 판이 있는가 (모드는 가리지 않는다)
    async hasClear({ userId, placeId, since, game }) {
      return plays.some((p) => p.userId === userId && p.placeId === placeId && p.game === game && p.onSite && p.cleared && p.at >= since);
    },
  };
}

const ORDER_SQL = {
  score: 'score desc, duration_ms asc, created_at asc',
  time: 'duration_ms asc, moves asc, created_at asc',
};

export function createPgBoardStore({ query }) {
  return {
    kind: 'db',
    async add(p) {
      try {
        const rows = await query(
          `insert into public.game_plays (user_id, game, mode, place_id, on_site, cleared, score, duration_ms, moves, ticket_id)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
          [p.userId, p.game, p.mode, p.placeId, p.onSite, p.cleared, p.score, p.durationMs, p.moves, p.ticketId],
        );
        return { id: rows[0]?.id };
      } catch (e) {
        if (e?.code === '23505') throw Object.assign(new Error('DUPLICATE_TICKET'), { code: 'DUPLICATE_TICKET' }); // ticket_id 유니크
        throw e;
      }
    },
    async board({ game, mode, placeId = null, since = SINCE_ALL, userId = null, topN = BOARD_LIMITS.topN }) {
      const order = BOARD_GAMES[game].order;
      const by = ORDER_SQL[order]; // 고정된 두 문장 중 하나만 들어간다 (이용자 입력이 아님)
      const rows = await query(
        `with best as (
           select distinct on (g.user_id) g.user_id, g.score, g.duration_ms, g.moves, g.created_at
           from public.game_plays g
           where g.game = $1 and g.mode = $2 and g.created_at >= $3
             and ($4::text is null or (g.place_id = $4 and g.on_site))
             and ($5::boolean or g.cleared)
           order by g.user_id, ${by}
         ), ranked as (
           select b.*, row_number() over (order by ${by}) as rnk from best b
         )
         select r.rnk, r.user_id::text = $6 as me, r.score, r.duration_ms, r.moves, p.nickname
         from ranked r left join public.profiles p on p.user_id = r.user_id
         where r.rnk <= $7 or r.user_id::text = $6
         order by r.rnk`,
        [game, mode, since, placeId, order === 'score', userId, topN],
      );
      const toRow = (r) => ({
        rank: Number(r.rnk),
        name: r.nickname ?? BOARD_LIMITS.defaultName,
        score: r.score,
        durationMs: r.duration_ms,
        moves: r.moves,
        me: r.me === true,
      });
      const all = rows.map(toRow);
      return { top: all.filter((r) => r.rank <= topN), me: all.find((r) => r.me) ?? null };
    },
    // 게임 미션 확인: since(ms) 뒤에 이 장소에서 도착 확인(on_site) 후 그 게임(game)을 깬 판이 있는가 (모드는 가리지 않는다)
    async hasClear({ userId, placeId, since, game }) {
      const rows = await query(
        `select 1 from public.game_plays
         where user_id::text = $1 and place_id = $2 and game = $3 and on_site and cleared and created_at >= $4
         limit 1`,
        [userId, placeId, game, new Date(since)],
      );
      return rows.length > 0;
    },
  };
}
