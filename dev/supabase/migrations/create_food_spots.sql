-- 코스 근처 밥집 (대구푸드 공식 목록 기준)과 동네 연결 표.
-- 실제 가게라서 permission_state가 granted가 되기 전에는 앱·대사에 보여 주지 않는다 (CLAUDE.md 브랜드·캐릭터 작업).
-- 시각은 자정부터의 분(예: 11:30 → 690). 새벽에 닫으면 24시를 넘겨 적는다 (02:00 → 1560).
-- 서버만 읽는다 (RLS를 켜고 정책은 만들지 않는다).
-- 실행 순서: 18번. 한 번만 실행한다 (이미 있으면 오류).

create table public.food_spots (
  id text primary key,                        -- 예: F001
  name text not null,
  area text not null,                         -- 동네 (주소의 동 기준). area_neighbors와 같은 값
  dong text,
  address text not null,
  menu text,
  hours_text text,
  open_min smallint check (open_min between 0 and 1440),
  close_min smallint check (close_min between 0 and 2880),
  break1_start_min smallint, break1_end_min smallint,
  break2_start_min smallint, break2_end_min smallint,
  closed_text text,
  designation text,                           -- 대구푸드 표기 그대로 (중구맛집, 대를 이은 오래된 음식점 등)
  story text,                                 -- 가게 소개글의 내력을 바꿔 쓴 것 (검증된 역사 사실 아님)
  story_note text,                            -- [충돌]·내력 없음 등
  source_url text not null,
  permission_state text not null default 'unknown' check (permission_state in ('unknown', 'granted', 'denied')),
  checked_at date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((open_min is null) = (close_min is null))
);

-- 코스 장소가 속한 동네 (장소 주소의 동 기준)
create table public.place_areas (
  place_id text primary key,                  -- places.id
  area text not null
);

-- 동네끼리 이웃 관계 (주소상 맞닿은 동네로 정한 가정값). 같은 동네 밥집이 모자라면 이웃 동네에서 채운다.
create table public.area_neighbors (
  area text not null,
  neighbor text not null,
  primary key (area, neighbor)
);

create index food_spots_area_idx on public.food_spots (area);

alter table public.food_spots enable row level security;
alter table public.place_areas enable row level security;
alter table public.area_neighbors enable row level security;

comment on table public.food_spots is '코스 근처 밥집. 출처는 대구푸드(daegufood.go.kr). permission_state=granted만 앱에 노출 [결정 필요].';
comment on column public.food_spots.story is '대구푸드 소개글의 내력. 하랑이 대사에서는 "○○로 소개된다"처럼 출처를 밝혀 쓴다.';
