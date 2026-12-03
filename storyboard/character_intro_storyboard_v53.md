# 캐릭터 소개 홍보 영상 스토리보드 v53 (25.47초, 제작 완료)

- 작성일: 2026-12-03
- 상태: **렌더링 완료 · 검수 전**. 자막 없음, 소리 없음. 결과물: `storyboard/character_ad/character_ad_v53.mp4` (25.47초, 1080×1920, 30fps)
- 이전 버전: [v52](character_intro_storyboard_v52.md)
- 렌더러: `storyboard/character_ad/render_character_ad_v53.py`

## 1. v52에서 바꾼 것

| 번호 | 요청 | v53 |
|---|---|---|
| 1 | 거대 얼굴 → 다음 장면 전환을 앞당김 | 거대 얼굴 장면(블록) 4.0초 → **3.8초**. 뒤 장면이 0.2초 앞당겨짐 |
| 2 | 마지막 반짝을 조금 더 뜸들였다가 | 반짝 시작 2.5초 → **2.7초** (로고 장면 기준) |
| 3 | 반짝을 조금 더 크게 | 빛줄기 길이 290·240px (이전 230·190px), 중심 발광 48px (이전 38px), 중심 광점 13px (이전 10px) |

- 블록 장면을 줄여서 얼굴 벽이 쌓이는 속도도 약 5% 빨라짐.
- 전체 길이: 25.65초 → 25.47초.

## 2. 확인 필요

- 블록 장면 축소로 얼굴 벽 속도가 너무 빨라지지 않았는지 재생으로 확인 `[미확인]`.
- 반짝이 2.7초에 나타나는 시점이 로고 정지 직전인지 확인.
- 반짝이 크림 배경에서 여전히 약하게 보이는 문제는 v52와 같음 `[결정 필요]`.

## 3. 검수 상태

- 정지 화면 확인: 24.75초 (로고 오른쪽 끝의 흰 빛, 빛줄기가 더 길고 크게 보임). 확인 파일: `storyboard/character_ad/qa/v53_check.png`.
- 길이: 25.47초 (ffmpeg로 확인), 1080×1920, 30fps.

## 출처

- `storyboard/character_ad/render_character_ad_v53.py` (SEGMENTS 블록 3.8초, `GLINT_T = 2.7`, `draw_logo_glint` 크기, `DUR = 25.45`)
- `storyboard/character_ad/character_ad_v53.mp4` (ffmpeg `-f null`로 길이 확인)
- `storyboard/character_ad/qa/v53_check.png` (반짝 검수)
