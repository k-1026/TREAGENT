-- 집 3D 방 꾸미기 배치. 사람마다 한 줄. 서버만 읽고 쓴다 (앱은 DB에 직접 접근하지 않는다).
-- 계정이 삭제되면 함께 지운다. 물건 종류·개수·위치 규칙은 서버(dev/server/src/room/room_rules.js)가 검사한다.
-- 실행 순서: Supabase 로그인(auth 스키마)이 있는 프로젝트에서 실행한다.

create table public.room_layouts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 2 and 12),
  updated_at timestamptz not null default now()
);

alter table public.room_layouts enable row level security;

comment on table public.room_layouts is '방 꾸미기 배치 [{id, kind, x, z, rot}]. 서버만 읽고 쓴다. 규칙은 서버 room_rules.js, 앱 room3d/protocol.ts와 맞춘다. [확인 필요]';
comment on column public.room_layouts.items is '물건 목록. 2~12개, 탁자(table)·게임 상자(toybox)는 꼭 하나씩. x, z는 방 안쪽 -3~3, rot는 0~3(90도 단위).';
