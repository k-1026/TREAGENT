// 계정 저장소(Supabase PostgreSQL). 값은 $1처럼 따로 넘겨서(파라미터) 입력값이 SQL 글자에 섞이지 않는다.
//   query: async (sql, params) => rows
// auth.users는 Supabase가 관리하는 계정 표다. DB 접속 계정에 읽기 권한이 있어야 한다 [확인 필요].
export function createPgAccountStore({ query }) {
  return {
    // 닉네임(대소문자 무시)의 주인 이메일. 없으면 null. 가리는 일은 호출한 쪽(routes/account.js)이 한다.
    async findEmailByNickname(nickname) {
      const rows = await query(
        `select u.email from public.profiles p
         join auth.users u on u.id = p.user_id
         where lower(p.nickname) = lower($1::text)
         limit 1`,
        [nickname],
      );
      return rows[0]?.email ?? null;
    },

    // 회원 탈퇴. 게임 기록과 계정을 DB 함수 하나가 한 번에 지운다 (create_account_delete.sql).
    // 계정이 있어서 지웠으면 true, 이미 없으면 false.
    async deleteAccount(userId) {
      const rows = await query('select public.delete_account($1::uuid) as deleted', [userId]);
      return rows[0]?.deleted === true;
    },
  };
}
