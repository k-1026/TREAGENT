-- 장소 이야기 코퍼스 (RAG용 검수 자료). plan/spec/treagent_tech_spec_v1.md 15-4장 형식: 장소 ID, 문장, 출처, 확인일, 주의 표시.
-- 검수한 문장만 넣는다. 근거 없는 역사·유래·설화는 넣지 않는다 (CLAUDE.md).
-- 서버만 읽는다 (RLS를 켜고 정책은 만들지 않는다).
-- 실행 순서: 16번. 한 번만 실행한다 (이미 있으면 오류).

create table public.story_sources (
  id text primary key,                       -- 예: S01
  title text not null,
  url text,
  kind text not null default 'web' check (kind in ('web', 'repo')),
  checked_at date,
  created_at timestamptz not null default now()
);

create table public.place_stories (
  id text primary key,                       -- 문장 ID. 예: J10-02 (경상감영 배경 문장은 BG-01)
  place_id text not null,                    -- places.id. 실행 순서 때문에 외래키는 걸지 않았다.
  sentence text not null,
  source_ids text[] not null check (cardinality(source_ids) >= 1),
  caution boolean not null default false,    -- 민감한 역사 소재 (사실 안내만, 연출 금지)
  status text not null default 'draft' check (status in ('draft', 'reviewed', 'retired')),
  note text,
  checked_at date not null,
  created_at timestamptz not null default now()
);

create index place_stories_place_id_idx on public.place_stories (place_id);

alter table public.story_sources enable row level security;
alter table public.place_stories enable row level security;

comment on table public.place_stories is '장소 이야기 문장. 서버가 장소 ID로 먼저 한정한 뒤 검색한다 (15-4장). status=reviewed인 문장만 하랑이 대사 근거로 쓴다 [결정 필요].';
comment on column public.place_stories.status is 'draft=조사 초안(팀 사실 대조 전), reviewed=팀 확인, retired=더 쓰지 않음.';
