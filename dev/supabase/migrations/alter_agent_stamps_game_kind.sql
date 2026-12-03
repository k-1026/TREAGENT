-- 미션 종류에 게임(game)을 더한다 (2026-12-03 사용자 결정, 팀 확인 전: 영수증 미션을 없애고 게임 미션을 넣음).
-- 도장 장부(agent_stamps)와 제출 결과(agent_submissions)의 kind 제약을 바꾼다.
-- 영수증(receipt)은 새로 생기지 않지만, 이미 들어간 줄이 있을 수 있어서 제약에는 남겨 둔다 (두 표는 추가만 하는 장부라 지우지 않는다).
-- 제약 이름은 13번(create_agent_game_tables.sql)에서 이름 없이 만든 열 제약의 Postgres 기본 이름이다 [확인 필요: 공유 DB의 실제 이름].
-- 실행 순서: 30번. 13번 다음. 다시 실행해도 안전하다 (if exists로 지우고 다시 만든다).

alter table public.agent_stamps drop constraint if exists agent_stamps_kind_check;
alter table public.agent_stamps
  add constraint agent_stamps_kind_check check (kind in ('quiz', 'photo', 'game', 'receipt'));

alter table public.agent_submissions drop constraint if exists agent_submissions_kind_check;
alter table public.agent_submissions
  add constraint agent_submissions_kind_check check (kind in ('quiz', 'photo', 'game', 'receipt'));
