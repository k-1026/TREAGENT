-- 아이디: 계정마다 1개, 영문 소문자·숫자 4~20자. 서버만 읽고 쓴다 (dev/account_recovery_design_v3.md).
-- 한 번 정하면 서버가 바꾸지 않는다 (서버는 추가만 한다). 계정이 삭제되면 함께 지워진다.
-- 실행 순서: Supabase 로그인(auth 스키마)이 있는 프로젝트에서 실행한다.

create table public.account_usernames (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9]{4,20}$'),
  created_at timestamptz not null default now()
);

alter table public.account_usernames enable row level security;

comment on table public.account_usernames is '로그인 아이디. 서버만 읽고 쓴다. 규칙은 서버 account_rules.js, 앱 username.ts와 맞춘다.';
