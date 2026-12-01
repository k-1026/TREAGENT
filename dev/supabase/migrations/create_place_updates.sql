-- 장소 변경 후보 보관소 (기존 장소 정보 갱신). 장소 DB 갱신 에이전트가 웹 검색으로 찾은 "바뀐 값"을 여기에 올리고,
-- 사람이 관리자 화면에서 승인한 것만 서버 코드가 places에 반영한다 (dev/server/src/agents/place_db/agent.js refresh).
-- AI는 places에 직접 쓰지 못한다. 고칠 수 있는 항목은 아래 field 목록뿐이다.
-- 서버만 읽고 쓴다 (RLS를 켜고 정책은 만들지 않는다).
-- 실행 순서: 28번. 13번(create_agent_game_tables) 다음. 한 번만 실행한다 (이미 있으면 오류).

create table public.place_updates (
  id uuid primary key default gen_random_uuid(),
  place_id text not null,
  field text not null check (field in ('openHour', 'closeHour', 'hoursText', 'closedText', 'address')),
  old_value text,
  new_value text not null,
  source_url text not null,
  status text not null default 'pending' check (status in ('pending', 'held', 'applied')),
  status_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index place_updates_place_id_idx on public.place_updates (place_id);

alter table public.place_updates enable row level security;
revoke all on public.place_updates from anon, authenticated;

comment on table public.place_updates is '장소 변경 후보. 웹 검색으로 찾은 바뀐 값(운영 시간·휴관·주소)을 사람이 승인하면 places에 반영한다. status: pending(승인 대기) · held(거절, 보류) · applied(반영됨).';
