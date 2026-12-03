-- 점검 결과 요약 (하네스·E2E)
-- 점검은 로컬 Supabase에서 돌고(scripts/harness.mjs, scripts/e2e_full_flow.mjs), --upload일 때 요약만 이 표에 추가한다.
-- 배포된 관리자 화면(/admin "하네스", "E2E 점검")이 이 표를 읽는다.
-- 장부처럼 추가만 한다 (고치거나 지우지 않는다). 같은 실행은 (kind, run_id, set_no)로 한 번만 들어간다.
-- 개인정보 없음: 이메일·비밀번호·토큰·좌표·응답 원문을 넣지 않는다. 키는 "키 #번호"로만 적는다.

create table public.check_results (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('harness', 'e2e')),
  run_id text not null check (length(run_id) between 1 and 120),
  set_no int not null default 0 check (set_no >= 0), -- e2e는 세트 번호, 하네스는 0
  label text check (label is null or length(label) <= 60),
  started_at timestamptz not null,
  ended_at timestamptz,
  ms int check (ms is null or ms >= 0),
  all_pass boolean not null,
  body jsonb not null, -- 하네스: { checks }, e2e: 세트 한 줄 그대로
  created_at timestamptz not null default now(),
  unique (kind, run_id, set_no)
);

create index check_results_kind_started on public.check_results (kind, started_at desc);

-- 서버(DATABASE_URL)만 읽고 쓴다. 앱(anon, authenticated)은 접근하지 않는다.
alter table public.check_results enable row level security;
revoke all on public.check_results from anon, authenticated;
