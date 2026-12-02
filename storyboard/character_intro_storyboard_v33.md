# 캐릭터 소개 홍보 영상 스토리보드 v33 (25.0초, 제작 완료)

- 작성일: 2026-12-01
- 상태: **렌더링 완료 · 검수 전**. 자막 없음, 소리 없음. 결과물: `storyboard/character_ad/character_ad_v33.mp4` (25.00초, 1080×1920, 30fps)
- 이전 버전: [v32](character_intro_storyboard_v32.md)
- 렌더러: `storyboard/character_ad/render_character_ad_v33.py`

## 1. v32에서 바꾼 것

| 번호 | 요청 | v33 |
|---|---|---|
| 1 | 팝인 말고 더 자연스러운 전환 | 포즈 전환을 **0.16초 크로스페이드**로 변경. 이전 포즈는 사라지고 다음 포즈는 약 10px 올라오며 나타남 (`smooth` 이징) |
| 2 | 중심과 위치 맞춤 | 포즈 원본의 반투명 가장자리(알파 128 이하)를 무시하고 몸 영역만 잘라 기준을 통일. 모든 포즈를 높이 960px, 가로 중심 W/2, 발 위치 GROUND에 고정 |

## 2. 포즈 순서 (노란 배경, 8.8~11.2초)

| 순서 | 포즈 | 파일 |
|---|---|---|
| 1 | 기본 (서 있기) | `harangi_pixel_idle_transparent.png` |
| 2 | 손 흔들기 | `harangi_pixel_wave_transparent.png` |
| 3 | 책 들고 보기 | `harangi_pose_look_v2.webp` |
| 4 | 두 손 모으기 | `harangi_pose_pray_v1.webp` |
| 5 | 생각하기 | `harangi_pose_think_v2.webp` |

- 포즈당 0.48초, 전환 0.16초 (포즈 사이의 겹침 구간).

## 3. 타임라인

v32와 동일 (전체 25.00초). 자세한 씬 표는 [v32 스토리보드](character_intro_storyboard_v32.md)를 참고.

## 4. 확인 필요

- 크로스페이드가 "흐릿하게 겹쳐 보인다"고 느껴지는지 재생으로 확인 `[미확인]`. 더 짧게(0.10초) 하거나 전환 중 살짝 크기를 줄이는 방법이 있음.
- 책 포즈와 생각 포즈는 원본 몸 비율이 달라 높이를 960px에 맞추면 머리 크기가 조금 다를 수 있음 `[확인 필요]`.

## 5. 검수 상태

- 정지 화면 확인: 9.00 / 9.14 / 9.30 / 9.50초 (기본 → 전환 중 겹침 → 손 흔들기). 확인 파일: `storyboard/character_ad/qa/v33_pose_check.png`.
- 발 위치와 가로 중심이 4장에서 같은 위치에 맞는 것을 확인.
- 길이: 25.00초 (ffmpeg로 확인), 1080×1920, 30fps.

## 출처

- `storyboard/character_ad/render_character_ad_v33.py` (`_pose_single`, `draw_poses_v33`, `POSE_FADE`)
- `storyboard/character_ad/character_ad_v33.mp4` (ffmpeg `-f null`로 길이 확인)
- `storyboard/character_ad/qa/v33_pose_check.png` (전환 검수)
