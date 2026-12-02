# 캐릭터 소개 홍보 영상 스토리보드 v41 (26.1초, 제작 완료)

- 작성일: 2026-12-01
- 상태: **렌더링 완료 · 검수 전**. 자막 없음, 소리 없음. 결과물: `storyboard/character_ad/character_ad_v41.mp4` (26.10초, 1080×1920, 30fps)
- 이전 버전: [v40](character_intro_storyboard_v40.md)
- 렌더러: `storyboard/character_ad/render_character_ad_v41.py`

## 1. v40에서 바꾼 것

| 번호 | 요청 | v41 |
|---|---|---|
| 1 | 거대 얼굴이 너무 커서 이목구비가 잘림 → 이목구비 전부 보이도록 | 거대 얼굴 최종 크기 3500px → **1040px**. 머리 전체(귀 포함)가 화면 폭 안에 들어가고 눈·코·입이 모두 보임 |

- 크기만 바꿈. 등장 방식(한 번 추가되고 유지, 줌 없음), 얼굴 벽, 타이밍은 v40과 동일.
- 얼굴 벽(작은 얼굴들)이 거대 얼굴 위아래와 주변에 남아 있음.

## 2. 확인 필요

- 1040px에서 얼굴 벽이 위아래로 드러나는 것이 "얼굴로 가득 찬" 느낌을 유지하는지 재생으로 확인 `[미확인]`. 더 키우려면 이목구비가 잘리지 않는 범위(약 1100px)까지만 가능.

## 3. 검수 상태

- 정지 화면 확인: 16.40초 (눈, 코, 입과 귀가 모두 화면 안에 있음). 확인 파일: `storyboard/character_ad/qa/v41_t16.40.png`.
- 길이: 26.10초 (ffmpeg로 확인), 1080×1920, 30fps.

## 출처

- `storyboard/character_ad/render_character_ad_v41.py` (`GIANT_FULL_W = 1040`)
- `storyboard/character_ad/character_ad_v41.mp4` (ffmpeg `-f null`로 길이 확인)
- `storyboard/character_ad/qa/v41_t16.40.png` (거대 얼굴 검수)
