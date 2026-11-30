-- 회원 탈퇴 (dev/account_delete_design_v1.md).
-- 서버가 delete_account(본인 id) 하나만 부르면 도장·미션 제출·일기·카드와 계정이 한 번에 지워진다.
-- 함수 안에서 하나라도 실패하면 아무것도 지워지지 않는다. 프로필과 일행은 계정을 따라 지워진다 (on delete cascade).
-- 에이전트 실행 기록(agent_runs 등)은 해시 키만 있어 남긴다 [결정 필요].
-- 실행 순서: 25번. 9·10번(profiles, parties)과 13번(create_agent_game_tables.sql) 다음. 여러 번 실행해도 된다.

begin;

-- ① 장부 지킴이: 고치기는 계속 막고, 지우기는 "지금 탈퇴하는 사람의 행"만 허용한다.
--    app.delete_user_id는 delete_account가 자기 트랜잭션 안에서만 켠다.
create or replace function public.agent_game_forbid_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and old.user_id = current_setting('app.delete_user_id', true) then
    return old;
  end if;
  raise exception 'agent game records are insert-only';
end;
$$;

drop trigger if exists agent_stamps_insert_only on public.agent_stamps;
create trigger agent_stamps_insert_only before update or delete on public.agent_stamps
  for each row execute function public.agent_game_forbid_change();
drop trigger if exists agent_submissions_insert_only on public.agent_submissions;
create trigger agent_submissions_insert_only before update or delete on public.agent_submissions
  for each row execute function public.agent_game_forbid_change();
drop trigger if exists agent_diaries_insert_only on public.agent_diaries;
create trigger agent_diaries_insert_only before update or delete on public.agent_diaries
  for each row execute function public.agent_game_forbid_change();
drop trigger if exists agent_cards_insert_only on public.agent_cards;
create trigger agent_cards_insert_only before update or delete on public.agent_cards
  for each row execute function public.agent_game_forbid_change();

-- ② 없는 계정으로는 새 기록을 만들지 못한다.
--    탈퇴해도 이미 받은 로그인 토큰은 만료 전까지 서버 검사를 통과하기 때문이다.
--    for key share: 탈퇴가 진행 중이면 끝날 때까지 기다린 뒤 판단한다.
create or replace function public.agent_game_require_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from auth.users where id = new.user_id::uuid for key share;
  if not found then
    raise exception 'unknown account';
  end if;
  return new;
end;
$$;

drop trigger if exists agent_stamps_require_user on public.agent_stamps;
create trigger agent_stamps_require_user before insert on public.agent_stamps
  for each row execute function public.agent_game_require_user();
drop trigger if exists agent_submissions_require_user on public.agent_submissions;
create trigger agent_submissions_require_user before insert on public.agent_submissions
  for each row execute function public.agent_game_require_user();
drop trigger if exists agent_diaries_require_user on public.agent_diaries;
create trigger agent_diaries_require_user before insert on public.agent_diaries
  for each row execute function public.agent_game_require_user();
drop trigger if exists agent_cards_require_user on public.agent_cards;
create trigger agent_cards_require_user before insert on public.agent_cards
  for each row execute function public.agent_game_require_user();

-- ③ 탈퇴. 계정이 있어서 지웠으면 true, 이미 없으면 false.
create or replace function public.delete_account(p_user_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  -- 계정 행을 먼저 잠근다: 같은 순간에 새 기록이 끼어들지 못한다.
  perform 1 from auth.users where id = p_user_id for update;
  if not found then
    return false;
  end if;

  perform set_config('app.delete_user_id', p_user_id::text, true);
  delete from public.agent_cards where user_id = p_user_id::text;
  delete from public.agent_diaries where user_id = p_user_id::text;
  delete from public.agent_submissions where user_id = p_user_id::text;
  delete from public.agent_stamps where user_id = p_user_id::text;
  perform set_config('app.delete_user_id', '', true);

  delete from auth.users where id = p_user_id;
  return true;
end;
$$;

-- 앱의 공개 키(anon)나 로그인 사용자(authenticated)가 이 함수를 직접 부르면 남의 계정도 지울 수 있다. 반드시 회수한다.
revoke all on function public.delete_account(uuid) from public, anon, authenticated;
revoke all on function public.agent_game_forbid_change() from public, anon, authenticated;
revoke all on function public.agent_game_require_user() from public, anon, authenticated;

comment on function public.delete_account(uuid) is '회원 탈퇴. 서버만 부른다. 게임 기록과 계정을 한 번에 지운다.';

commit;

-- 확인 (실행한 뒤 따로 실행): 세 값이 모두 false여야 한다.
-- select has_function_privilege('anon', 'public.delete_account(uuid)', 'execute') as anon,
--        has_function_privilege('authenticated', 'public.delete_account(uuid)', 'execute') as authenticated,
--        has_function_privilege('public', 'public.delete_account(uuid)', 'execute') as everyone;
