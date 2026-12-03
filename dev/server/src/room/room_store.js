// 방 배치 저장소(Supabase PostgreSQL). 값은 $1, $2처럼 따로 넘겨서(파라미터) 입력값이 SQL 글자에 섞이지 않는다.
//   query: async (sql, params) => rows
export function createPgRoomStore({ query }) {
  return {
    // 내 배치. 저장한 적 없으면 null
    async find(userId) {
      const rows = await query(`select items from public.room_layouts where user_id = $1::uuid`, [userId]);
      return rows[0]?.items ?? null;
    },

    // 배치를 만들거나 통째로 바꾼다 (사람마다 한 줄)
    async save(userId, items) {
      const rows = await query(
        `insert into public.room_layouts (user_id, items) values ($1::uuid, $2::jsonb)
         on conflict (user_id) do update set items = excluded.items, updated_at = now()
         returning items`,
        [userId, JSON.stringify(items)],
      );
      return rows[0].items;
    },
  };
}

// 메모리에만 저장하는 방 배치 저장소. 테스트와 DB 없는 시연에 쓴다. 서버를 다시 켜면 사라진다.
// 위 DB 저장소와 같은 약속(함수 이름, 결과 모양)을 지킨다.
export function createMemoryRoomStore() {
  const rooms = new Map(); // userId → items
  const copy = (items) => items.map((it) => ({ ...it }));
  return {
    async find(userId) {
      return rooms.has(userId) ? copy(rooms.get(userId)) : null;
    },
    async save(userId, items) {
      rooms.set(userId, copy(items));
      return copy(items);
    },
  };
}
