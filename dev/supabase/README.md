# dev/supabase

- 팀이 공유하는 Supabase 클라우드 프로젝트의 스키마 기록 폴더입니다 (데모 단계 선택, 정식 결정은 D-02 `[결정 필요]`).
- 테이블·정책 변경은 대시보드에서 직접 고치지 않고 `migrations/`에 SQL 파일로 남깁니다.
- 파일명은 날짜 없이 `동작_대상.sql`(영문 소문자·밑줄)로 짓고, 실행 순서는 아래 "실행 순서"를 따릅니다. 이 규칙은 팀 확정 전입니다 `[결정 필요]`.
- 이미 실행한 파일은 고치지 않고 새 파일로 변경을 추가합니다.
- 앱에는 anon 키만 씁니다. `service_role` 키와 DB 비밀번호는 저장소·채팅에 올리지 않습니다.

## 실행 순서

Supabase SQL Editor에서 위에서부터 하나씩 실행합니다. 날짜가 없는 이름이라 알파벳 순서로 실행하면 안 됩니다. 새 파일을 추가하면 이 목록 맨 아래에 이어서 적습니다.

| 순서 | 파일 | 내용 | 다시 실행해도 안전한가 |
|---|---|---|---|
| 1 | `create_places.sql` | `places` 표 | 아니요 (이미 있으면 오류) |
| 2 | `seed_places.sql` | 중구 장소 7곳 | 확인 필요 `[확인 필요]` |
| 3 | `create_courses.sql` | `courses`, `course_routes` 표 | 아니요 |
| 4 | `seed_courses.sql` | 코스 C01과 경로 2개 | 확인 필요 `[확인 필요]` |
| 5 | `alter_places.sql` | `places`에 열 추가 (`role`, `permission_state` 등) | 예 (`if not exists`) |
| 6 | `create_place_mode_fit.sql` | `place_mode_fit` 표 | 아니요 |
| 7 | `seed_places_jung.sql` | 엑셀 「중구 장소표」의 새 43곳 추가 | 예 (없는 행만 추가) |
| 8 | `seed_place_mode_fit.sql` | 장소×모드 적합도 199행 | 예 (없는 행만 추가) |
| 9 | `create_profiles.sql` | `profiles` 표 (닉네임·나이대) | 아니요 (이미 있으면 오류) |
| 10 | `create_parties.sql` | `parties`, `party_members`, `party_routes` 표 (일행) | 아니요 (이미 있으면 오류) |
| 11 | `create_party_route_candidates.sql` | `party_route_candidates` 표 (일행 후보 길) | 10번 다음에 실행. 아니요 (이미 있으면 오류) |
| 12 | `create_agent_runs.sql` | `agent_runs`, `agent_run_ends`, `agent_run_steps` 표 (에이전트 실행 기록, 추가만 가능) | 다른 표와 무관. 아니요 (이미 있으면 오류) |
| 13 | `create_agent_game_tables.sql` | `agent_stamps`, `agent_submissions`, `agent_diaries`, `agent_cards`(추가만), `place_candidates`(검수 상태 변경) 표 | 12번 다음에 실행. 아니요 (이미 있으면 오류) |
| 14 | `update_places_coords_tmap.sql` | 좌표가 비어 있던 장소 22곳 중 9곳에 T맵 장소 검색 좌표를 채움 (나머지 13곳은 직접 조사 필요) | 예 (좌표가 비어 있을 때만 바꿈) |
| 15 | `seed_places_additions.sql` | 조사한 관광지 4곳 추가 (J51 경상감영공원, J52 대구향교, J53 제일교회 기독교역사관, J54 3·1만세운동길)와 적합도(추정), J13 월요일 휴관 등 확인값 | 예 (없는 행만 추가, 빈 값만 채움) |
| 16 | `create_place_stories.sql` | `story_sources`, `place_stories` 표 (장소 이야기 코퍼스, RAG용) | 아니요 (이미 있으면 오류) |
| 17 | `seed_place_stories.sql` | 출처 35개, 이야기 문장 87개 (모두 `status='draft'`) | 16번 다음. 예 (없는 행만 추가) |
| 18 | `create_food_spots.sql` | `food_spots`, `place_areas`, `area_neighbors` 표 (코스 근처 밥집과 동네 연결) | 아니요 (이미 있으면 오류) |
| 19 | `seed_food_spots.sql` | 밥집 55곳 (모두 `permission_state='unknown'`), 장소 27곳의 동네, 동네 이웃 관계 | 18번 다음. 예 (없는 행만 추가) |
| 20 | `seed_course_candidates.sql` | 테마·날씨별 코스 후보 113개와 경로 323개 (모두 `published=false`) | 15번 다음. 예 (없는 행만 추가) |
| 21 | `alter_places_access.sql` | `places`에 권역·계단·경사·쉴 곳·교육 적합도 열 추가 (값은 비어 있음). 파일은 전에 있었지만 이 목록에 없었고 공유 DB에도 실행되지 않았음 | 예 (`if not exists`) |
| 22 | `update_places_coords_osm.sql` | 좌표가 비어 있던 장소 중 3곳(J25 동원화랑, J38 남산그린타운 작은도서관, J54 3·1만세운동길)에 OpenStreetMap 좌표를 채우고 J54를 open으로 바꿈. 나머지 11곳은 OSM에 맞는 지점이 없음 | 15번 다음. 예 (좌표가 비어 있을 때만 바꿈) |
| 23 | `update_places_address.sql` | 주소가 비어 있던 35곳에 주소를 채움 (공식 페이지 확인 11곳은 note에 `[주소: 공식]`, 조사 엑셀 2차 자료 24곳은 `[주소: 2차]`). 거리·지역 10곳은 비워 둠 | 예 (주소가 비어 있을 때만 바꿈) |
| 24 | `create_place_status_log.sql` | `place_status_log` 표 (장소 운영 상태 변경 이력, 추가만 가능. 운영자 웹 S-13) | 12번 다음에 실행. 아니요 (이미 있으면 오류) |
| 25 | `create_account_delete.sql` | 회원 탈퇴 함수 `delete_account`, 게임 기록 4표의 삭제 예외와 없는 계정 차단 (`dev/account_delete_design_v1.md`) | 9·10·13번 다음에 실행. 예 (다시 만듦) |
| 26 | `create_account_usernames.sql` | `account_usernames` 표 (로그인 아이디, `dev/account_recovery_design_v3.md`) | 다른 표와 무관. 아니요 (이미 있으면 오류). 공유 DB 실행 전 |
| 27 | `alter_places_receipt_ok.sql` | `places`에 영수증 미션 가능 여부(`receipt_ok`) 열 추가. 처음 값은 장소 종류(박물관·미술관·갤러리·화랑·카페·시장·백화점·상가 등)로 넣은 추정값 `[팀 확인 필요]` | 1번 다음. 예 (`if not exists`, false인 행만 바꿈). 공유 DB 실행 전 |
| 28 | `create_place_updates.sql` | `place_updates` 표 (장소 변경 후보: 웹 검색으로 찾은 운영 시간·휴관·주소 변경, 사람이 승인하면 반영) | 13번 다음. 아니요 (이미 있으면 오류). 공유 DB 실행 전 |
| 29 | `create_game_plays.sql` | `game_plays` 표 (미니 게임 순위표 기록. 서버가 다시 계산한 점수만, 추가만 가능, 계정 삭제 때 함께 지워짐) | 9번 다음. 아니요 (이미 있으면 오류). 공유 DB 실행 전 |
| 30 | `alter_agent_stamps_game_kind.sql` | 도장 장부·제출 결과의 미션 종류에 게임(`game`) 추가 (영수증 미션 삭제, 2026-12-03). 기존 `receipt` 줄은 그대로 둠 | 13번 다음. 예 (제약을 지우고 다시 만듦). 공유 DB 실행 전 |

- 7번은 새 43곳을 모두 `status = open`으로 노출합니다. 허가 확인 전인 민간 시설과 미검증 장소도 포함되어 있어서, 서버가 `permission_state`를 거르기에 쓸지는 서버 PR에서 정합니다 `[결정 필요]`.
- 8번의 `is_estimated = true` 값(엑셀의 "추정:")은 공간 유형만 보고 넣은 값이라 거르는 데 쓰지 않습니다 `[확인 필요]`.
- 15~20번은 조사 자료(research/place_corpus_jung_v1.md, research/food_spots_jung_v1.csv, dev/supabase/inputs/course_candidates_v1.csv)에서 스크립트로 만든 SQL입니다. 1~8번·14번과 함께 로컬 Postgres(PGlite)에서 순서대로 실행해 확인했습니다.
- **공유 DB 실행 기록 (2026-11-30):** 15~21번을 psql 17로 파일마다 한 트랜잭션(`psql -v ON_ERROR_STOP=1 -1 -f`)으로 실행했고 모두 성공했습니다. 실행 뒤 확인: places 54, place_stories 87, food_spots 55, courses 114(공개 1), course_routes 325, 경로에 없는 장소 0, 열려 있지 않은 장소 0, 새 표 RLS 켜짐.
- **공유 DB 실행 기록 (2026-11-30):** 22번을 같은 방식으로 실행했습니다. 좌표가 빈 장소는 14곳 → 11곳 (J07 3호선, J15, J16, J33, J34, J36, J39, J40, J41, J43, J49). 이 11곳은 T맵 키로 `dev/server/scripts/find_place_coords.mjs`를 돌리거나 직접 조사해야 합니다.
- **공유 DB 실행 기록 (2026-11-30):** 23번 실행. 주소가 빈 곳 45곳 → 10곳 (J03, J04, J07, J08, J12, J18, J19, J42, J43, J44: 거리·지역).
- **공유 DB 확인 기록 (2026-11-30):** 25번이 이미 적용돼 있었습니다 (실행한 사람과 방법은 확인하지 못함, Supabase 적용 기록에는 없음). 함수 3개의 본문이 파일과 같고, 트리거 8개가 켜져 있으며, `anon`·`authenticated`·`public`은 실행 권한이 없습니다. 실제 계정 삭제는 하지 않았습니다.
- **공유 DB 실행 기록 (2026-12-03):** 29번 `create_game_plays.sql` 실행, 성공. 실행 뒤 확인: 창고 정리 4×3을 끝까지 했더니 기록이 저장되어 "이번 주 1위에요." 문구가 나왔습니다 (이전에는 "순위에 기록하지 못했어요"가 나왔음).
- **좌표 대조 (2026-11-30):** DB 좌표를 OpenStreetMap 같은 이름 지점과 비교했습니다. 비교할 수 있는 24곳은 모두 72m 안으로 일치했고, 크게 어긋난 곳은 없습니다. 15곳은 OSM에 같은 이름이 없어 대조하지 못했습니다. 결과: `inputs/place_coord_check_v1.csv`.
- 20번의 코스는 앱에 보이지 않습니다. 팀이 고른 코스만 `published=true`로 바꿉니다. 17번 문장은 팀 사실 대조 후 `status='reviewed'`로, 19번 밥집은 가게 허가 후 `permission_state='granted'`로 바꿉니다 `[결정 필요]`.

## 출처
- `plan/spec/treagent_tech_spec_v1.md` 4-1장
