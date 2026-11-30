-- 좌표가 비어 있던 장소 중 3곳에 OpenStreetMap 좌표를 채운다 (2026-11-30 조회, WGS84). 데이터 © OpenStreetMap 기여자 (ODbL).
-- 이 좌표는 "장소의 좌표"다. 사용자 좌표가 아니다 (절대 규칙 1).
-- 이름·주소가 맞고, 주변 확인된 장소와의 거리가 맞는 결과만 넣었다.
--   J25 동원화랑: OSM node 368726572 (amenity=arts_centre, 봉산문화길). 봉산문화거리(J18)에서 79m.
--   J38 남산그린타운 작은도서관: OSM way 1276323190 (남산그린타운 단지, 달구벌대로 1950) 중심점. 도서관은 단지 안 106동 2층이라 단지 중심 좌표다.
--   J54 3·1만세운동길 (90계단): OSM way 902162854 ("3.1운동 계단", highway=steps) 중심점. 계산성당(J10) 110m, 청라언덕(J05) 153m.
-- 넣지 않은 곳: J07 3호선(선이라 한 점이 아님), J15·J16·J33·J34·J36·J39·J40·J41·J43·J49 (OSM에 이름이 맞는 지점이 없음. 남산휴먼시아는 1단지만 있고 J34는 2단지).
-- J54는 좌표가 없어 status='unknown'으로 넣었던 곳이라, 좌표를 채우면서 open으로 바꾼다.
-- 실행 순서: 22번. 15번(seed_places_additions) 뒤. 다시 실행해도 안전하다 (좌표가 비어 있을 때만 바꿈).

update public.places set lat = 35.8618220, lng = 128.5981990,
  coord_source = 'OpenStreetMap node 368726572 (동원화랑, 봉산문화길)', coord_checked_at = '2026-11-30', updated_at = now()
where id = 'J25' and (lat is null or lng is null);

update public.places set lat = 35.8620756, lng = 128.5773412,
  coord_source = 'OpenStreetMap way 1276323190 (남산그린타운 단지 중심, 달구벌대로 1950)', coord_checked_at = '2026-11-30', updated_at = now()
where id = 'J38' and (lat is null or lng is null);

update public.places set lat = 35.8676591, lng = 128.5866631,
  coord_source = 'OpenStreetMap way 902162854 (3.1운동 계단 중심)', coord_checked_at = '2026-11-30',
  status = 'open', status_updated_at = now(), updated_at = now()
where id = 'J54' and (lat is null or lng is null);
