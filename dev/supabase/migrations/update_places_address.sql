-- 주소가 비어 있던 장소에 도로명(지번) 주소를 채운다. 좌표는 바꾸지 않는다.
-- 확인 수준을 note 끝에 남긴다: [주소: 공식] = 대구관광안내 페이지를 2026-11-27~30에 직접 열어 확인, [주소: 2차] = 조사 엑셀(research/tourism_data/tourism_data_jung_v7.xlsx)의 2차 자료 값.
-- 채우지 않은 곳 (거리·지역이라 한 주소가 없음): J03 동성로, J04 근대골목, J07 3호선, J08 스파크랜드(주소 미확인), J12 반월당역, J18 봉산문화거리, J19 국채보상운동기념공원, J42~J44 교동 골목·시장.
-- 실행 순서: 23번. 다시 실행해도 안전하다 (주소가 비어 있을 때만 바꿈).

update public.places set address = '대구광역시 중구 달구벌대로 2029', note = concat_ws(' ', note, '[주소: 공식] https://tour.daegu.go.kr/index.do?menu_id=00002942&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_88'), updated_at = now() where id = 'J05' and address is null;
update public.places set address = '대구광역시 중구 서성로 10', note = concat_ws(' ', note, '[주소: 공식] https://tour.daegu.go.kr/index.do?menu_id=00002943&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_57'), updated_at = now() where id = 'J10' and address is null;
update public.places set address = '대구광역시 중구 서성로 6-1', note = concat_ws(' ', note, '[주소: 공식] https://tour.daegu.go.kr/kor/attractView.do?BOARD_IDX=144&BRD_ID=attract&IDX=21&grIDX=4&seIDX=21'), updated_at = now() where id = 'J11' and address is null;
update public.places set address = '대구광역시 중구 달성로22길 31-12', note = concat_ws(' ', note, '[주소: 공식] https://tour.daegu.go.kr/index.do?menu_id=00002913&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_275'), updated_at = now() where id = 'J13' and address is null;
update public.places set address = '대구광역시 중구 경상감영길 67', note = concat_ws(' ', note, '[주소: 공식] https://tour.daegu.go.kr/index.do?menu_id=00002942&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_178'), updated_at = now() where id = 'J14' and address is null;
update public.places set address = '대구광역시 중구 대봉동 6-11', note = concat_ws(' ', note, '[주소: 공식] https://tour.daegu.go.kr/index.do?menu_id=00002943&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_215'), updated_at = now() where id = 'J17' and address is null;
update public.places set address = '대구광역시 중구 달성공원로 35', note = concat_ws(' ', note, '[주소: 공식] https://tour.daegu.go.kr/index.do?menu_id=00002913&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_124'), updated_at = now() where id = 'J20' and address is null;
update public.places set address = '대구광역시 중구 태평로 141', note = concat_ws(' ', note, '[주소: 공식] https://tour.daegu.go.kr/index.do?menu_id=00002943&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_301'), updated_at = now() where id = 'J22' and address is null;
update public.places set address = '대구광역시 중구 봉산문화길 77', note = concat_ws(' ', note, '[주소: 공식] https://tour.daegu.go.kr/index.do?menu_id=00002942&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_224'), updated_at = now() where id = 'J23' and address is null;
update public.places set address = '대구광역시 중구 중앙대로 449', note = concat_ws(' ', note, '[주소: 공식] https://tour.daegu.go.kr/index.do?menu_id=00002943&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_308'), updated_at = now() where id = 'J29' and address is null;
update public.places set address = '대구광역시 중구 관덕정길 11', note = concat_ws(' ', note, '[주소: 공식] https://tour.daegu.go.kr/index.do?menu_id=00002943&menu_link=/front/tour/tourMapsView.do&tourId=KOATTR_101'), updated_at = now() where id = 'J30' and address is null;

update public.places set address = '대구광역시 중구 달구벌대로415길 44', note = concat_ws(' ', note, '[주소: 2차] research/summer_place_facts_v1.md P02'), updated_at = now() where id = 'J02' and address is null;
update public.places set address = '대구광역시 중구 교동길 13-3', note = concat_ws(' ', note, '[주소: 2차] 대구관광정보센터 v5 (엑셀 R03)'), updated_at = now() where id = 'J15' and address is null;
update public.places set address = '대구광역시 중구 봉산문화길 4, 1층', note = concat_ws(' ', note, '[주소: 2차] 대구관광정보센터 v5 (엑셀 R03)'), updated_at = now() where id = 'J16' and address is null;
update public.places set address = '대구광역시 중구 명륜로26길 79-2', note = concat_ws(' ', note, '[주소: 2차] ktriptips.com (엑셀 R03)'), updated_at = now() where id = 'J24' and address is null;
update public.places set address = '대구광역시 중구 봉산문화길 42', note = concat_ws(' ', note, '[주소: 2차] 검색 결과 (엑셀 R03), OSM 위치 일치'), updated_at = now() where id = 'J25' and address is null;
update public.places set address = '대구광역시 중구 대봉로 200-29', note = concat_ws(' ', note, '[주소: 2차] art-culture.co.kr (엑셀 R03)'), updated_at = now() where id = 'J26' and address is null;
update public.places set address = '대구광역시 중구 이천로 184-31', note = concat_ws(' ', note, '[주소: 2차] 검색 결과 (엑셀 R03)'), updated_at = now() where id = 'J27' and address is null;
update public.places set address = '대구광역시 중구 달구벌대로 2077', note = concat_ws(' ', note, '[주소: 2차] ehyundai.com 지점 페이지 (엑셀 R03)'), updated_at = now() where id = 'J31' and address is null;
update public.places set address = '대구광역시 중구 공평로10길 25', note = concat_ws(' ', note, '[주소: 2차] 공공데이터 도서관 목록 (엑셀 R03)'), updated_at = now() where id = 'J32' and address is null;
update public.places set address = '대구광역시 중구 태평로 45, 5층', note = concat_ws(' ', note, '[주소: 2차] 공공데이터 도서관 목록 (엑셀 R03)'), updated_at = now() where id = 'J33' and address is null;
update public.places set address = '대구광역시 중구 달구벌대로 1970, 203동 1층', note = concat_ws(' ', note, '[주소: 2차] 공공데이터 도서관 목록 (엑셀 R03)'), updated_at = now() where id = 'J34' and address is null;
update public.places set address = '대구광역시 중구 남산로13길 9', note = concat_ws(' ', note, '[주소: 2차] 공공데이터 도서관 목록 (엑셀 R03)'), updated_at = now() where id = 'J35' and address is null;
update public.places set address = '대구광역시 중구 명륜로23길 2', note = concat_ws(' ', note, '[주소: 2차] 공공데이터 도서관 목록 (엑셀 R03)'), updated_at = now() where id = 'J36' and address is null;
update public.places set address = '대구광역시 중구 달구벌대로440길 27', note = concat_ws(' ', note, '[주소: 2차] 공공데이터 도서관 목록 (엑셀 R03)'), updated_at = now() where id = 'J37' and address is null;
update public.places set address = '대구광역시 중구 달구벌대로 1950, 106동 2층', note = concat_ws(' ', note, '[주소: 2차] 공공데이터 도서관 목록 (엑셀 R03)'), updated_at = now() where id = 'J38' and address is null;
update public.places set address = '대구광역시 중구 태평로 253, 3층', note = concat_ws(' ', note, '[주소: 2차] 공공데이터 도서관 목록 (엑셀 R03)'), updated_at = now() where id = 'J39' and address is null;
update public.places set address = '대구광역시 중구 관덕정길 16, 4층', note = concat_ws(' ', note, '[주소: 2차] 공공데이터 도서관 목록 (엑셀 R03)'), updated_at = now() where id = 'J40' and address is null;
update public.places set address = '대구광역시 중구 국채보상로 541, 5층', note = concat_ws(' ', note, '[주소: 2차] 공공데이터 도서관 목록 (엑셀 R03)'), updated_at = now() where id = 'J41' and address is null;
update public.places set address = '대구광역시 중구 동성로3길 89, 지하1층', note = concat_ws(' ', note, '[주소: 2차] NOL 예매 페이지·문화포털 (엑셀 R03)'), updated_at = now() where id = 'J45' and address is null;
update public.places set address = '대구광역시 중구 교동길 15, 2층', note = concat_ws(' ', note, '[주소: 2차] 2025 공연 판매 페이지 (엑셀 R03)'), updated_at = now() where id = 'J47' and address is null;
update public.places set address = '대구광역시 중구 남일동 109-2, 지하1층', note = concat_ws(' ', note, '[주소: 2차] NOL 예매 페이지 (엑셀 R03). 2015 목록의 중앙대로 394와 다름 [충돌]'), updated_at = now() where id = 'J48' and address is null;
update public.places set address = '대구광역시 중구 동성로1길 29-29', note = concat_ws(' ', note, '[주소: 2차] 2015 기사 (엑셀 R03). 현재 운영 확인 필요'), updated_at = now() where id = 'J46' and address is null;
update public.places set address = '대구광역시 중구 종로 30', note = concat_ws(' ', note, '[주소: 2차] 2015 기사 (엑셀 R03). 현재 운영 확인 필요'), updated_at = now() where id = 'J49' and address is null;
update public.places set address = '대구광역시 중구 경상감영길 294', note = concat_ws(' ', note, '[주소: 2차] 2015 기사 (엑셀 R03). 현재 운영 확인 필요'), updated_at = now() where id = 'J50' and address is null;
