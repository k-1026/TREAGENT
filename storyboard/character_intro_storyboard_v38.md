# 캐릭터 소개 홍보 영상 스토리보드 v38 (26.1초, 제작 완료)

- 작성일: 2026-12-01
- 상태: **렌더링 완료 · 검수 전**. 자막 없음, 소리 없음. 결과물: `storyboard/character_ad/character_ad_v38.mp4` (26.10초, 1080×1920, 30fps)
- 이전 버전: [v37](character_intro_storyboard_v37.md)
- 렌더러: `storyboard/character_ad/render_character_ad_v38.py`

## 1. v37에서 바꾼 것

| 번호 | 요청 | v38 |
|---|---|---|
| 1 | 포즈 순서 1-4-3-5-2로 변경 | 포즈 순서: 기본 → 책 들고 보기 → 손 흔들기 → 생각하기 → 두 손 모으기 |

- 포즈 연출(슬롯 0.70초, 페이드인 0.25초, 찰칵 플래시, 페이드아웃)과 정렬(발끝 가로 중심, 높이 960px)은 v37과 동일.

## 2. 포즈 순서 (노란 배경, 8.8~11.8초)

| 순서 | 포즈 | 파일 |
|---|---|---|
| 1 | 기본 (서 있기) | `brand/images/characters/sprites/harangi_pixel_idle_transparent.png` |
| 2 | 책 들고 보기 | `brand/images/characters/sprites/harangi_pose_look_v2.webp` |
| 3 | 손 흔들기 | `brand/images/characters/sprites/harangi_pixel_wave_transparent.png` |
| 4 | 생각하기 | `brand/images/characters/sprites/harangi_pose_think_v2.webp` |
| 5 | 두 손 모으기 | `brand/images/characters/sprites/harangi_pose_pray_v1.webp` |

- 인접 포즈 확인: 기본→책→손 흔들기→생각하기→두 손 모으기. 4번(생각하기)과 5번(두 손 모으기)은 둘 다 손이 얼굴·가슴 근처라 비슷해 보일 수 있음 `[확인 필요]`.

## 3. 한 포즈의 흐름 (0.70초, v37과 동일)

| 구간 (초) | 연출 |
|---|---|
| 0.00 ~ 0.25 | 페이드인 (첫 포즈는 0.25초) |
| 0.25 ~ 0.48 | 정지 |
| 0.48 ~ 0.56 | 찰칵 플래시 (최고 92%) |
| 0.50 ~ 0.64 | 페이드아웃 |
| 0.64 ~ 0.70 | 비움 (노란 배경) |

## 4. 타임라인

v37과 동일 (전체 26.10초). 씬 표는 [v37 스토리보드](character_intro_storyboard_v37.md) 참고.

## 5. 확인 필요

- 생각하기 → 두 손 모으기 전환이 비슷하게 보이는지 재생으로 확인 `[미확인]`. 비슷하면 두 포즈 사이에 다른 포즈를 넣거나 순서를 조정할 수 있음.

## 6. 검수 상태

- 길이: 26.10초 (ffmpeg로 확인), 1080×1920, 30fps.
- 재생 검수는 아직 하지 않음.

## 출처

- `storyboard/character_ad/render_character_ad_v38.py` (`POSE_SEQ`)
- `storyboard/character_ad/character_ad_v38.mp4` (ffmpeg `-f null`로 길이 확인)
- `brand/images/characters/sprites/` (포즈 원본 5종)
