// 장소 운영 상태 (운영자 웹 S-12) 와 변경 이력 (S-13). 명세 F-18, 목업 storyboard/operator_web_mockup_v1.html
//   - 상태는 places.status 그대로 쓴다: open(운영) · paused(일시 중단) · unknown(미확인). 추천은 open만 쓴다 (select_places.js).
//   - 바꾸면 places를 고치고 place_status_log에 한 줄을 남긴다. DB에서는 한 SQL 문이라 둘 중 하나만 반영되지 않는다.
//   - 이력은 추가만 한다 (DB 트리거가 수정·삭제를 막는다).
//   - 참여자 앱은 실시간이 아니라 다음 재평가 때 반영된다: 장소 목록은 서버가 5분 동안 기억한다 (load_places.js).
//   - 운영자 칸에는 계정 아이디 대신 역할 이름('관리자')을 넣는다. 사용자 좌표와 개인 정보는 다루지 않는다.
export const PLACE_STATUSES = Object.freeze(['open', 'paused', 'unknown']);
export const OPERATOR = '관리자';
const ID = /^[A-Za-z0-9_-]{1,40}$/;

export const isPlaceStatus = (v) => PLACE_STATUSES.includes(v);
export const isPlaceId = (v) => typeof v === 'string' && ID.test(v);

const iso = (v) => (v == null ? null : new Date(v).toISOString());

// query(text, params) → rows (createPgQuery와 같은 모양)
export function createPgPlaceStatusStore({ query }) {
  return {
    kind: 'db',
    async list() {
      const rows = await query('select id, name, district, status, status_updated_at from public.places order by id');
      return rows.map((r) => ({ id: r.id, name: r.name, district: r.district ?? null, status: r.status, statusUpdatedAt: iso(r.status_updated_at) }));
    },
    // 결과: { ok: true, from, to, changedAt } · { ok: true, unchanged: true, from, to } · { ok: false, reason: 'NOT_FOUND' }
    async setStatus({ placeId, status, operator = OPERATOR }) {
      const rows = await query(
        `with cur as (
           select id, status from public.places where id = $1 for update
         ), upd as (
           update public.places p set status = $2, status_updated_at = now()
           from cur where p.id = cur.id and cur.status <> $2
           returning p.id, cur.status as from_status
         ), ins as (
           insert into public.place_status_log (place_id, from_status, to_status, operator)
           select id, from_status, $2, $3 from upd
           returning changed_at
         )
         select (select status from cur) as cur_status,
                (select from_status from upd) as from_status,
                (select changed_at from ins) as changed_at`,
        [placeId, status, operator],
      );
      const r = rows[0] ?? {};
      if (r.cur_status == null) return { ok: false, reason: 'NOT_FOUND' };
      if (r.from_status == null) return { ok: true, unchanged: true, from: r.cur_status, to: status };
      return { ok: true, from: r.from_status, to: status, changedAt: iso(r.changed_at) };
    },
    async history({ limit = 50 } = {}) {
      const rows = await query(
        `select l.changed_at, l.operator, l.place_id, p.name, l.from_status, l.to_status
           from public.place_status_log l left join public.places p on p.id = l.place_id
          order by l.changed_at desc, l.id desc limit $1`,
        [limit],
      );
      return rows.map((r) => ({ changedAt: iso(r.changed_at), operator: r.operator, placeId: r.place_id, name: r.name ?? r.place_id, from: r.from_status, to: r.to_status }));
    },
  };
}

// DB가 없을 때(로컬·시험): 서버 메모리에만 둔다. 서버를 다시 켜면 사라진다.
export function createMemoryPlaceStatusStore({ places = [], now = () => new Date() } = {}) {
  const rows = places.map((p) => ({ id: p.id, name: p.name, district: p.district ?? null, status: isPlaceStatus(p.status) ? p.status : 'unknown', statusUpdatedAt: null }));
  const log = [];
  return {
    kind: 'memory',
    async list() { return rows.map((r) => ({ ...r })); },
    async setStatus({ placeId, status, operator = OPERATOR }) {
      const row = rows.find((r) => r.id === placeId);
      if (!row) return { ok: false, reason: 'NOT_FOUND' };
      if (row.status === status) return { ok: true, unchanged: true, from: row.status, to: status };
      const changedAt = now().toISOString();
      const from = row.status;
      row.status = status;
      row.statusUpdatedAt = changedAt;
      log.unshift({ changedAt, operator, placeId, name: row.name, from, to: status });
      return { ok: true, from, to: status, changedAt };
    },
    async history({ limit = 50 } = {}) { return log.slice(0, limit).map((h) => ({ ...h })); },
  };
}
