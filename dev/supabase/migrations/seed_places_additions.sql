-- 조사로 찾은 중구 관광지 4곳을 places에 추가하고, 공식 페이지로 확인한 값 몇 개를 보탠다.
-- 근거: dev/supabase/inputs/place_additions_input_v1.csv, research/place_corpus_jung_v1.md, research/place_course_data_jung_v1.md (2026-11-27 확인)
-- J54(3·1만세운동길)는 좌표를 못 찾아 status='unknown'으로 넣는다. 좌표를 채운 뒤 open으로 바꾼다.
-- J53(제일교회 기독교역사관)은 종교시설이라 permission_state='unknown'으로 둔다 [결정 필요].
-- 날씨 적합도는 비슷한 장소 값을 따른 추정이라 is_estimated=true로 넣는다.
-- 실행 순서: 15번. 5번(alter_places)·8번(seed_place_mode_fit) 뒤. 다시 실행해도 안전하다 (없는 행만 추가, 빈 값만 채움).

insert into public.places
  (id, name, district, address, place_kind, lat, lng, type, indoor, open_hour, close_hour, closed_weekdays,
   hours_text, closed_text, fee_type, status, verify_state, verified_at, source, caution, note, role, permission_state, coord_source, coord_checked_at)
values
  ('J51', '경상감영공원', '중구', '대구광역시 중구 경상감영길 99', '공원 (조선 경상감영 터)', 35.872268, 128.5920499, 'outdoor', false, null, null, '{}'::smallint[], '제한 없음', '없음', 'free', 'open', 'partial', '2026-11-27', 'https://tour.daegu.go.kr/index.do?menu_id=00002943&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_128', null, '적합도는 비슷한 공원(J19 국채보상운동기념공원) 값을 따른 추정. 장애인 화장실, 지하주차장 62대 (대구관광안내)', 'visit', 'not_needed', 'OpenStreetMap Nominatim (경상감영공원, leisure/park), 2026-11-27', '2026-11-27'),
  ('J52', '대구향교', '중구', '대구광역시 중구 명륜로 112', '향교 (조선 교육시설)', 35.8595084, 128.5959013, 'outdoor', false, 9, 19, '{}'::smallint[], '09:00~19:00', '페이지에 없음', 'unknown', 'open', 'partial', '2026-11-27', 'https://tour.daegu.go.kr/index.do?menu_id=00002943&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_65 ; https://encykorea.aks.ac.kr/Article/E0014147', '1932년 이전 사유(일제의 유생 독립운동 우려) 서술 시 주의', '적합도는 비슷한 고택(J11 이상화·서상돈 고택) 값을 따른 추정. 장애인 편의시설 없음, 주차 가능(유료) (대구관광안내)', 'visit', 'not_needed', 'OpenStreetMap Nominatim (대구향교, 명륜로), 2026-11-27', '2026-11-27'),
  ('J53', '대구제일교회 기독교역사관', '중구', '대구광역시 중구 남성로 23', '교회 역사관 (근대 건축)', 35.8683714, 128.5895259, 'exhibit', true, 9, 18, '{}'::smallint[], '09:00~18:00', '페이지에 없음', 'unknown', 'open', 'partial', '2026-11-27', 'https://tour.daegu.go.kr/index.do?menu_id=00002942&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_150', '종교시설. 예배 시간 방문 미션 금지 여부 확인', '적합도는 다른 실내 전시 장소의 추정 기본값(조건부·적합·적합·적합)을 따름. 장애인용 화장실, 경사로 있음 (대구관광안내)', 'visit', 'unknown', 'OpenStreetMap Nominatim (대구제일교회 구예배당, 남성로), 2026-11-27', '2026-11-27'),
  ('J54', '3·1만세운동길 (90계단)', '중구', '대구광역시 중구 국채보상로102길 일대', '도보 계단길', null, null, 'outdoor', false, null, null, '{}'::smallint[], '페이지에 없음', '없음', 'free', 'unknown', 'partial', '2026-11-27', 'https://tour.daegu.go.kr/index.do?menu_id=00002943&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_278', '3·1운동 소재 주의. 90계단 (60대 이상·휠체어 동선 주의)', '좌표가 없어 이번 코스 생성에서는 뺐음. 청라언덕(J05)과 계산성당(J10) 사이 근대골목 2코스 구간 (대구관광안내 KOATTR_268)', 'visit', 'not_needed', null, null)
on conflict (id) do nothing;

-- 날씨 적합도 (추정)
insert into public.place_mode_fit (place_id, mode, fit, is_estimated, note)
values
  ('J51', 'EXPLORE', 'good', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J51', 'SHADE', 'mostly', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J51', 'INDOOR', 'bad', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J51', 'RAIN', 'bad', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J52', 'EXPLORE', 'mostly', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J52', 'SHADE', 'mostly', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J52', 'INDOOR', 'conditional', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J52', 'RAIN', 'bad', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J53', 'EXPLORE', 'conditional', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J53', 'SHADE', 'good', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J53', 'INDOOR', 'good', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J53', 'RAIN', 'good', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J54', 'EXPLORE', 'good', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J54', 'SHADE', 'conditional', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J54', 'INDOOR', 'bad', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)'),
  ('J54', 'RAIN', 'bad', true, '비슷한 장소 값을 따른 추정 (place_additions_input_v1.csv)')
on conflict (place_id, mode) do nothing;

-- 공식 페이지로 확인했지만 DB에 빠져 있던 값 (비어 있을 때만 채움)
-- J13 대구예술발전소: 매주 월요일 휴관 (대구관광안내 https://tour.daegu.go.kr/index.do?menu_id=00000030)
update public.places set closed_weekdays = '{1}', updated_at = now()
where id = 'J13' and closed_weekdays = '{}';
-- J23 봉산문화회관 09:00~22:00, J30 관덕정 순교 기념관 09:30~18:00 (대구관광안내 KOATTR_224, KOATTR_101)
update public.places set hours_text = '09:00~22:00 (대구관광안내)', updated_at = now() where id = 'J23' and hours_text is null;
update public.places set hours_text = '09:30~18:00 (대구관광안내)', updated_at = now() where id = 'J30' and hours_text is null;
