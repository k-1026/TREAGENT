// 계정 저장소(Supabase PostgreSQL). 값은 $1처럼 따로 넘겨서(파라미터) 입력값이 SQL 글자에 섞이지 않는다.
//   query: async (sql, params) => rows
// auth.users는 Supabase가 관리하는 계정 표다. DB 접속 계정에 읽기 권한이 있어야 한다 [확인 필요].
// account_usernames 표는 create_account_usernames.sql이 만든다.
export function createPgAccountStore({ query }) {
  return {
    // 아이디의 주인 이메일. 없으면 null. 이 값은 서버 안에서 로그인에만 쓰고 앱에 돌려주지 않는다.
    async findEmailByUsername(username) {
      const rows = await query(
        `select u.email from public.account_usernames n
         join auth.users u on u.id = n.user_id
         where n.username = $1::text
         limit 1`,
        [username],
      );
      return rows[0]?.email ?? null;
    },

    async isUsernameTaken(username) {
      const rows = await query('select 1 as taken from public.account_usernames where username = $1::text limit 1', [username]);
      return rows.length > 0;
    },

    async getUsername(userId) {
      const rows = await query('select username from public.account_usernames where user_id = $1::uuid', [userId]);
      return rows[0]?.username ?? null;
    },

    // 추가만 한다. 이미 아이디가 있거나 남이 쓰는 이름이면 DB가 23505 오류를 낸다.
    async createUsername(userId, username) {
      await query('insert into public.account_usernames (user_id, username) values ($1::uuid, $2::text)', [userId, username]);
    },

    // 가입 마무리 확인: 비밀번호가 있는지, 이메일 인증이 끝났는지. 값 자체(이메일, 비밀번호)는 돌려주지 않는다.
    //   구글로만 가입하면 처음엔 비밀번호가 없다. 계정이 없으면 둘 다 false.
    async getSignupStatus(userId) {
      const rows = await query(
        `select coalesce(encrypted_password, '') <> '' as has_password,
                (coalesce(email, '') <> '' and email_confirmed_at is not null) as email_verified
         from auth.users where id = $1::uuid`,
        [userId],
      );
      return { hasPassword: rows[0]?.has_password === true, emailVerified: rows[0]?.email_verified === true };
    },

    // 회원 탈퇴. 게임 기록과 계정을 DB 함수 하나가 한 번에 지운다 (create_account_delete.sql).
    // 계정이 있어서 지웠으면 true, 이미 없으면 false.
    async deleteAccount(userId) {
      const rows = await query('select public.delete_account($1::uuid) as deleted', [userId]);
      return rows[0]?.deleted === true;
    },
  };
}
