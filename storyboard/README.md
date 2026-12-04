# storyboard/ — 스토리보드

앱을 **어떤 화면 순서로, 어떤 모습으로** 보여 줄지 정한 스토리보드와 목업 html, 홍보·캐릭터 영상을 둡니다. 앱 화면(`dev/app/src/app/`)은 각 파일 맨 위 주석에 따른 목업을 적어 둡니다.

<table><tr><td align="center"><img src="../plan/spec/treagent_design_docs_v1_images/home.jpg" width="170" alt="홈 (목업 → 앱)"><br><sub>홈 (목업 → 앱)</sub></td><td align="center"><img src="../plan/spec/treagent_design_docs_v1_images/chat.jpg" width="170" alt="하랑이 대화"><br><sub>하랑이 대화</sub></td><td align="center"><img src="../plan/spec/treagent_design_docs_v1_images/mission_photo.jpg" width="170" alt="미션 사진"><br><sub>미션 사진</sub></td><td align="center"><img src="../brand/images/characters/motion/harangi_title_screen.gif" width="170" alt="타이틀 영상"><br><sub>타이틀 영상</sub></td></tr></table>

- 위 화면은 이 폴더의 목업을 옮긴 실제 앱 캡처입니다 (`plan/spec/treagent_design_docs_v1_images/`).

![11/18 스토리보드 프로젝트 발표 표지](../presentation/20261118/assets/storyboard_project/slide_01.webp)

## 처음 읽는 순서

1. [app_screen_storyboard_v1.md](app_screen_storyboard_v1.md): 앱 화면 스토리보드 (S-01 ~ 화면 번호의 기준)
2. [game_flow_story_v1.md](game_flow_story_v1.md): 타이틀부터 홈까지 게임 흐름 스토리
3. [design_system_v1.md](design_system_v1.md): 인터페이스 디자인 기준 (색·글자·간격)

## 화면 설계 문서

| 문서 | 내용 |
|---|---|
| [app_screen_storyboard_v1.md](app_screen_storyboard_v1.md) | 앱 화면 스토리보드 |
| [app_home_screen_v1.md](app_home_screen_v1.md) | 홈 화면(S-03) 구성 |
| [game_flow_story_v1.md](game_flow_story_v1.md) | 게임 흐름 스토리 (타이틀 → 홈) |
| [tutorial_first_meet_v1.md](tutorial_first_meet_v1.md) | 하랑이와의 첫 만남 튜토리얼 대본·스토리보드 |
| [cast_and_late_join_v1.md](cast_and_late_join_v1.md) | 등장인물 규모와 중도 참여 정책 |
| [design_system_v1.md](design_system_v1.md) | 인터페이스 디자인 기준 |
| [20261110_game_storyboard_v1.md](20261110_game_storyboard_v1.md) | 초기 게임 스토리보드 (11/10) |

## 목업 html

브라우저로 바로 열립니다. `main` 반영 뒤에는 [배포 사이트](https://k-1026.github.io/TREAGENT/)에서도 열립니다.

| 화면 | 파일 | 앱 화면 |
|---|---|---|
| 홈 | [app_home_mockup_v1.html](app_home_mockup_v1.html), [home_candidates_v1.html](home_candidates_v1.html) | `/`, `/courses`, `/ledger`, `/me` |
| 로그인·지역 | [app_login_region_mockup_v1.html](app_login_region_mockup_v1.html) | `/login`, `/district` |
| 하랑이 대화 | [chat_harangi_mockup_v1.html](chat_harangi_mockup_v1.html), [harangi_chat_demo_v1.html](harangi_chat_demo_v1.html) (버리는 시안, 서버 연결 없음) | `/chat`, `/today` |
| 미션 | [mission_flow_mockup_v1.html](mission_flow_mockup_v1.html) | `/mission` |
| 경로 변경·쉼터 | [reroute_mockup_v1.html](reroute_mockup_v1.html), [shelter_weather_mockup_v1.html](shelter_weather_mockup_v1.html) | `/reroute`, `/weather` |
| 일기·컷씬·완주 | [diary_mockup_v1.html](diary_mockup_v1.html), [cutscene_mockup_v1.html](cutscene_mockup_v1.html), [closure_demo_v1.html](closure_demo_v1.html) | `/cutscene`, `/trip_card` |
| 빈 화면 | [empty_states_mockup_v1.html](empty_states_mockup_v1.html) | 여러 화면 |
| 운영자 웹 | [operator_web_mockup_v1.html](operator_web_mockup_v1.html) | 서버 `/admin` |
| 비교 시안 | [말풍선 색](compare_bubble_color_v1.html), [버튼](compare_button_style_v1.html), [일기 카드](compare_diary_card_v1.html), [대비](contrast_compare_v1.html), [토큰](token_compare_v1.html), [최소 글자](min_font_fix_v1.html) | 디자인 결정용 |

## 홍보·캐릭터 영상

| 폴더·문서 | 내용 |
|---|---|
| [`harangi_video/`](harangi_video/README.md) | 팀 완성 영상 12개: **전체 게임 영상 최종본 v2(대표 시연)**와 v1, 길찾기 시뮬레이션, 게임 화면, 하랑이 광고 3종, 릴스(게임 스토리 구조), 소개(2개), 게임 소개, 파자마 파티 춤(원작 허가 확인 전) |
| [`game_ad/`](game_ad/README.md) | 게임형 홍보 영상 v1·v2 (29.9초)와 렌더 스크립트. 스토리보드 [v2](game_ad_storyboard_v2.md) ([v1](game_ad_storyboard_v1.md)) |
| `character_ad/` | 캐릭터 소개 광고 영상 v53·v59, 렌더 스크립트(`render_character_ad*.py`), BGM(`bgm/make_bgm_v6.py`) |
| [character_intro_storyboard_v53.md](character_intro_storyboard_v53.md) | 캐릭터 소개 영상 스토리보드 최신 (25.47초, 이전 v1~v41) |
| [character_ad_bgm_v6.md](character_ad_bgm_v6.md) | 캐릭터 소개 영상 BGM v6 설명 |

- 영상은 html 장면을 Chrome으로 프레임마다 찍어 mp4로 묶는 방식입니다 (Python, Playwright, ffmpeg). 다시 만드는 방법은 각 폴더 README를 봅니다.
- 외부 공개 허가 범위는 팀 확인 전입니다 `[확인 필요]`.

## 훅·전환·샷 (발표·영상 기획)

| 문서 | 내용 |
|---|---|
| [hooks_v2_diverse.md](hooks_v2_diverse.md) | 훅 후보 (테마 다양화) |
| [transitions_v2.md](transitions_v2.md) | 테마별 전환 문장 후보 |
| [structure_v1.md](structure_v1.md) | 스토리 구조 |
| [shotlist_v1.md](shotlist_v1.md) | 쇼츠 샷 리스트 초안 (창작) |

## 규칙

- 하랑이 그림은 원본(`brand/images/characters/`)만 쓰고 상대경로로 불러옵니다.
- 앱 화면을 바꾸면 이 폴더의 목업과 차이를 [app_mockup_gap_check_v1.md](../plan/app_mockup_gap_check_v1.md)에 적습니다.

## 출처

- 이 폴더 문서들의 제목과 파일 목록 (2026-12-04 `git ls-files storyboard/`)
- 영상 정보: `harangi_video/README.md`, `game_ad/README.md`
