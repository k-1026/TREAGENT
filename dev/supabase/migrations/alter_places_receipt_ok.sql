-- 장소에 "영수증 미션을 낼 수 있는가" 열(receipt_ok)을 추가하고, 처음 값을 장소 종류(place_kind)로 채운다.
-- 미션 에이전트는 receipt_ok = true인 장소에서만 영수증 미션을 무작위 후보에 넣는다 (dev/server/src/agents/mission/rules.js kindsFor).
-- 처음 값은 이름에 박물관·미술관·갤러리·화랑·카페·시장·백화점·상가·상점가·상권이 든 장소를 true로 둔 추정값이다.
-- [팀 확인 필요] 입장료가 없는 박물관·갤러리는 영수증이 없을 수 있다. 팀이 장소마다 확인한 뒤 값을 고친다.
-- 실행 순서: 27번. 1번(create_places) 다음. 다시 실행해도 안전하다 (열은 if not exists, 값은 아직 false인 행만 바꾼다).
alter table public.places
  add column if not exists receipt_ok boolean not null default false;

comment on column public.places.receipt_ok is '영수증 미션 가능 여부. true면 미션 종류 후보에 영수증이 들어간다. 처음 값은 place_kind 키워드로 넣은 추정값 [팀 확인 필요].';

update public.places
set receipt_ok = true, updated_at = now()
where receipt_ok = false
  and place_kind ~ '(박물관|미술관|갤러리|화랑|카페|시장|백화점|상가|상점가|상권)';
