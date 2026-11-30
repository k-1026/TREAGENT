-- 장소 운영 상태 변경 이력 (운영자 웹 S-12·S-13, 명세 F-18)
-- 관리자 화면에서 places.status(open·paused·unknown)를 바꾸면 서버가 같은 SQL 문 안에서
-- places를 고치고 이 표에 한 줄을 남긴다. 한 문장이라 둘 중 하나만 반영되는 일은 없다.
-- 운영자 칸에는 계정 아이디를 넣지 않고 '관리자'처럼 역할 이름만 넣는다 (관리자 계정은 하나라서).
-- 사용자 좌표와 개인 정보는 없다.
-- 실행 순서: create_agent_runs.sql(12번) 다음 (agent_runs_forbid_change 함수를 쓴다).

create table public.place_status_log (
  id bigint generated always as identity primary key,
  place_id text not null references public.places(id),
  from_status text not null check (from_status in ('open','paused','unknown')),
  to_status text not null check (to_status in ('open','paused','unknown')),
  operator text not null,
  changed_at timestamptz not null default now()
);

create index place_status_log_changed_at_idx on public.place_status_log (changed_at desc);

comment on table public.place_status_log is '장소 운영 상태 변경 이력. 추가만 한다 (운영자 웹 S-13).';

alter table public.place_status_log enable row level security;

-- 추가만 하는 이력: service role이어도 고치거나 지우지 못하게 DB가 막는다.
create trigger place_status_log_insert_only before update or delete on public.place_status_log
  for each row execute function public.agent_runs_forbid_change();
create trigger place_status_log_no_truncate before truncate on public.place_status_log
  for each statement execute function public.agent_runs_forbid_change();

revoke all on public.place_status_log from anon, authenticated;
