-- 여행 카드 그림: 한 이용자의 한 여행(trip_ref)에 카드 한 장. 완주할 때 한 번만 만든다.
-- 같은 여행으로 다시 요청이 오면 서버는 저장된 카드를 돌려준다 (dev/server/src/routes/agents.js POST /card).
-- 예전 장소별 카드(place_id 있음, trip_ref 없음)는 이 제약에서 뺀다.
-- 실행 순서: create_agent_game_tables.sql 다음. 한 번만 실행한다.
create unique index agent_cards_trip_once
  on public.agent_cards (user_id, trip_ref)
  where trip_ref is not null and place_id is null;
