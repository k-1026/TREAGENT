# brand/ — 브랜드·콘텐츠

세계관 "대프리카", 이용자 페르소나, 캐릭터 **하랑이**(능금 모티프 다람쥐)의 설정·이미지·3D 모형, 게임 요소를 둡니다. 앱의 말투와 그림은 이 폴더를 기준으로 합니다.

![하랑이 시트](images/characters/base/harangi_sheet.webp)

<table><tr><td align="center"><img src="images/characters/base/harangi_expressions.webp" width="200" alt="표정"><br><sub>표정</sub></td><td align="center"><img src="images/characters/stickers/sticker_set_final_v4.webp" width="200" alt="스티커"><br><sub>스티커</sub></td><td align="center"><img src="images/characters/sprites/harangi_walk_loop.webp" width="200" alt="걷기"><br><sub>걷기</sub></td><td align="center"><img src="images/characters/motion/harangi_motion.gif" width="200" alt="움직임"><br><sub>움직임</sub></td></tr>
<tr><td align="center"><img src="home/home_room_day_v2.webp" width="200" alt="홈 방 배경"><br><sub>홈 방 배경</sub></td><td align="center"><img src="images/items/travel_items_sheet_v1.webp" width="200" alt="여행 아이템"><br><sub>여행 아이템</sub></td><td align="center"><img src="images/items/stamp_nungeum.webp" width="200" alt="능금 도장"><br><sub>능금 도장</sub></td><td align="center"><img src="product/harangi_crossbody_bag_mockup.webp" width="200" alt="굿즈 시안"><br><sub>굿즈 시안</sub></td></tr></table>

## 처음 읽는 순서

1. [worldview.md](worldview.md): 대구를 가상의 도시국가 "대프리카"로 소개하는 설정 (장소는 실제와 같음)
2. [harangi_character.md](character/profile/harangi_character.md): 하랑이 설정
3. [persona_sheet.md](persona_sheet.md): 브랜드 페르소나 (톤, 금칙어 7장)
4. [game_concept.md](game_concept.md): 게임·서비스 컨셉

## 세계관·페르소나

| 문서 | 내용 |
|---|---|
| [worldview.md](worldview.md) | 대프리카 세계관 설정 (원본. 스킬용 사본은 `.claude/skills/brand-daeprica/worldview.md`) |
| [customer_persona.md](customer_persona.md) | 고객 페르소나 1명 (1박 2일 대구 혼행객, 초안) |
| [persona_sheet.md](persona_sheet.md) | 브랜드 페르소나 시트 (톤, 금칙어, 결정 필요 10장) |
| [decision_nunggeum_motif_v1.md](decision_nunggeum_motif_v1.md) | 결정 기록: 능금을 핵심 모티프로 |

## 하랑이 (`character/`)

| 위치 | 내용 |
|---|---|
| [profile/harangi_character.md](character/profile/harangi_character.md) | 캐릭터 설정 |
| [profile/harangi_squirrel.md](character/profile/harangi_squirrel.md) | 콘셉트: 동물형 SD 다람쥐, 능금 모티프 |
| [profile/harangi_personality_v1.md](character/profile/harangi_personality_v1.md) | 성격 입체화 (창작 후보) |
| [profile/animal_candidates_v1.md](character/profile/animal_candidates_v1.md) | 동물 후보 (대구 특징 기반) |
| [character_fixed_elements_v1.md](character/character_fixed_elements_v1.md) | 그림마다 지킬 고정 요소 표 |
| [pose/pose_list_v1.md](character/pose/pose_list_v1.md) | 포즈 목록 |
| [prompts.md](character/prompts.md) | 이미지 생성 프롬프트 기록 |
| `model/` | 3D 모형 `harangi_model_v1~v6` (`.blend`, `.glb`)와 Blender 생성 스크립트 (`harangi_model_build_v*.py`) |

## 이미지 (`images/`)

| 폴더 | 내용 | 예 |
|---|---|---|
| `characters/base/` | 기준 시트, 표정, 앞·뒤·옆 방향, 3D 렌더 | `harangi_sheet.webp`, `harangi_expressions.webp` |
| `characters/sprites/` | 픽셀 그림, 걷기 프레임, 포즈 | `harangi_pixel_walk_side_sheet_transparent.png` |
| `characters/stickers/` | 스티커 6종과 묶음 | `sticker_set_final_v4.webp` |
| `characters/ui/` | 앱 아이콘·지도 마커·빈 화면 | `harangi_map_marker_v1.png` |
| `characters/motion/` | 움직이는 그림 (gif·mp4) | `harangi_title_screen.gif` |
| `items/` | 여행 아이템, 소품, 도장, 원본 시트 | `stamp_nungeum.webp`, `travel_items_sheet_v1.webp` |
| `scenes/` | 튜토리얼 배경 | `tutorial_alley_bg_v1.webp` |

- 홈 방 배경(낮·폭염·폭풍)은 `home/`, 프롬프트는 [home_prompts_v1.md](home_prompts_v1.md), 지도 시안 프롬프트는 [map_prompts_v1.md](map_prompts_v1.md)에 있습니다.

## 게임 요소·콘텐츠

| 문서 | 내용 |
|---|---|
| [game_concept.md](game_concept.md) | 게임·서비스 컨셉 (게임 요소는 최소로) |
| [game_items_v1.md](game_items_v1.md) | 게임 요소 후보 (돋보기·모자·대구 요소) |
| [quiz_free_places_v1.md](quiz_free_places_v1.md) | 무료 장소 퀴즈 (장소당 3문항) |
| `cutscene/` | 컷씬 시안 html과 소스 ([README](cutscene/README.md)) |
| `product/` | 가상 굿즈 시안 3종 ([README](product/README.md)) |

## 규칙

- 문구는 [brand-daeprica 스킬](../.claude/skills/brand-daeprica/SKILL.md)의 톤을 따릅니다: 짧고 가볍게, 담백하게, 과장 없이.
- 금칙어(유일, 최초, 최고)는 본문과 대사에 쓰지 않습니다 (`persona_sheet.md` 7장).
- 캐릭터 이름에 설비명이나 상표를 쓰지 않습니다. 이름·성격·대사 같은 창작 항목은 "창작" 표시와 함께 후보로 둡니다.
- 이미지는 쓰는 곳 기준으로 둡니다: 캐릭터는 `images/characters/`, 앱 번들용은 `dev/app/assets/`, 발표 전용은 발표일 폴더 `assets/`.
- 구버전: [onepager.md](onepager.md), [one_page_plan.md](one_page_plan.md)(땡볕 탐정단 후보)는 이전 기획입니다.

## 출처

- 이 폴더 문서들의 제목과 파일 목록 (2026-12-04 `git ls-files brand/`)
- 규칙: `CLAUDE.md` "브랜드·캐릭터 작업", "폴더 구조 기준"
