-- 미니 게임 순위표 기록 (게임 주머니 대시보드·장소별 대시보드).
-- 한 줄 = 한 판. 점수는 앱이 보낸 숫자가 아니라 서버가 같은 판을 다시 돌려 계산한 값이다 (dev/server/src/games/replay.js).
-- 추가만 한다: 고치기는 막는다 (절대 규칙 3). 지우기는 계정이 지워질 때(on delete cascade)만 일어난다.
-- 서버만 읽고 쓴다. RLS를 켜고 정책은 만들지 않는다 (앱은 DB에 직접 접근하지 않는다, 절대 규칙 2).
-- 좌표는 넣지 않는다 (절대 규칙 1). 장소 도착 여부만 on_site로 남긴다.
-- 실행 순서: 29번. 9번(profiles, 닉네임 조회에 씀) 다음. 아니요 (이미 있으면 오류). 공유 DB 실행 전.

create table public.game_plays (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  game text not null check (game in ('tetris', 'mole', 'stairs', 'card_flip', 'sacheon', 'solitaire')),
  mode text not null check (mode ~ '^[a-z0-9_]{1,20}$'),
  place_id text check (place_id is null or place_id ~ '^[A-Za-z0-9_-]{1,40}$'),
  on_site boolean not null default false, -- 그 장소에 도착이 확인된 뒤 시작한 판인지
  cleared boolean not null,               -- 끝까지 깼는지 (짝 맞추기·사천성·카드 쌓기는 다 깼는지)
  score integer not null check (score >= 0),
  duration_ms integer not null check (duration_ms >= 0),
  moves integer not null check (moves >= 0),
  ticket_id uuid not null unique,         -- 판 하나에 기록 하나 (같은 판을 두 번 올리지 못하게)
  created_at timestamptz not null default now(),
  check (on_site = false or place_id is not null)
);

-- 순위표 조회용: 게임·모드별 기간, 장소별
create index game_plays_board_idx on public.game_plays (game, mode, created_at);
create index game_plays_place_idx on public.game_plays (place_id, game, mode, created_at) where on_site;

alter table public.game_plays enable row level security;

-- 고치기만 막는다. 지우기는 계정 삭제가 cascade로 지울 수 있게 열어 둔다.
create or replace function public.game_plays_forbid_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'game_plays is insert-only';
end;
$$;

create trigger game_plays_no_update before update on public.game_plays
  for each row execute function public.game_plays_forbid_update();

comment on table public.game_plays is '미니 게임 한 판 기록. 서버가 다시 계산한 점수만 넣는다. 추가만 한다. 서버만 읽고 쓴다.';
comment on column public.game_plays.duration_ms is '게임 안에서 흐른 시간(ms). 멈춘 시간은 뺀다. 짝 맞추기·사천성·카드 쌓기 순위의 기준.';
