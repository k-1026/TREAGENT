# 캐릭터 소개 홍보 영상 스토리보드 v32 (25.0초, 제작 완료)

- 작성일: 2026-12-01
- 상태: **렌더링 완료 · 검수 전**. 자막 없음, 소리 없음. 결과물: `storyboard/character_ad/character_ad_v32.mp4` (25.00초, 1080×1920, 30fps)
- 이전 버전: [v31](character_intro_storyboard_v31.md)
- 렌더러: `storyboard/character_ad/render_character_ad_v32.py`

## 1. v31에서 바꾼 것

| 번호 | 요청 | v32 |
|---|---|---|
| 1 | 능금 → 장부 원 퍼짐에서 흰 링 제거 | 가운데 원 전환(5.2초)의 흰 링 삭제. 흰 → 능금 바닥 원 전환(3.2초)의 링은 유지 |
| 2 | 손 흔드는 움직임이 부자연스러움 → 포즈를 하나씩 천천히 보여주기 | 살랑임·튐 삭제. 하랑이 포즈 5개를 **0.48초씩 하나씩** 보여줌 (약 0.12초 팝인) |

## 2. 포즈 순서 (노란 배경, 8.8~11.2초)

| 순서 | 포즈 | 파일 |
|---|---|---|
| 1 | 기본 (서 있기) | `brand/images/characters/sprites/harangi_pixel_idle_transparent.png` |
| 2 | 손 흔들기 | `harangi_pixel_wave_transparent.png` |
| 3 | 책 들고 보기 | `harangi_pose_look_v2.webp` |
| 4 | 두 손 모으기 | `harangi_pose_pray_v1.webp` |
| 5 | 생각하기 | `harangi_pose_think_v2.webp` |

- `harangi_pose_cheer_v1.png`는 `harangi_pixel_wave_transparent.png`와 바이트가 같아 제외.
- 발을 바닥(GROUND)에 맞춰 세움. 포즈별 세로 높이는 960px 기준.

## 3. 타임라인 (실제 시간)

| 씬 | 시작 | 길이 | 배경 |
|---|---|---|---|
| 1 등장 | 0.0 | 1.7 | 흰색 |
| 2 꼬리 | 1.7 | 1.5 | 흰색 |
| (전환) 흰 → 능금, 바닥 원 (링 있음) | 3.2 | 0.5 | 원이 펼쳐짐 |
| 5 능금 (75%) | 3.2 | 2.0 | 펄 블루 + 점 |
| (전환) 능금 → 장부, 가운데 원 (링 없음) | 5.2 | 0.6 | 원이 펼쳐짐 |
| 4 장부 | 5.2 | 3.6 | 피치 → 라일락 |
| 3 인사 (포즈 5개) | 8.8 | 2.4 | 옐로 |
| 7 소품 → 중앙 얼굴 → 8 얼굴 추가 → 9 거대 얼굴 | 11.2 | 4.6 | 핫 핑크 + 흰 점 |
| 6 빙글빙글 | 15.8 | 1.5 | 민트 + 점 |
| 10 부채 (하늘색 → 노란 원) | 17.3 | 3.5 | 스카이 블루 → 옐로 점 |
| 11 얼굴 줄 | 20.8 | 0.5 | 옐로 + 점 |
| 12 로고 (0.2배 → 1.25배, 앞 0.4초 얼굴 줄과 겹침) | 21.3 | 3.7 | 옐로 → 크림 + 라벤더 점 |

## 4. 확인 필요

- 포즈 한 장당 0.48초가 "천천히"로 느껴지는지 재생으로 확인 `[미확인]`. 더 천천히 하려면 슬롯을 0.6초로 늘리면 됨 (그러면 전체 약 +0.6초).
- 포즈 5장의 크기 차이: 책 포즈와 생각 포즈는 원본 크기가 달라 실루엣이 조금 다름. 재생에서 튀는지 확인 `[확인 필요]`.
- 포즈 사이 컷 전환은 팝인만 있음. 부드럽게 하려면 짧은 디졸브를 넣을 수 있음.

## 5. 검수 상태

- 정지 화면 확인: 9.0 / 9.5 / 10.0 / 10.5초 (기본 → 손 흔들기 → 책 → 두 손 모으기 순서로 바뀌고 발 위치 유지). 확인 파일: `storyboard/character_ad/qa/v32_pose_check.png`.
- 길이: 25.00초 (ffmpeg로 확인), 1080×1920, 30fps.

## 출처

- `storyboard/character_ad/render_character_ad_v32.py` (`POSE_SEQ`, `POSE_SLOT`, `draw_poses_v32`, `TRANSITIONS` 링 플래그, SEGMENTS, `ASSET.update`)
- `storyboard/character_ad/character_ad_v32.mp4` (ffmpeg `-f null`로 길이 확인)
- `storyboard/character_ad/qa/v32_pose_check.png` (포즈 4장 검수)
- `brand/images/characters/sprites/` (포즈 원본 5종, `harangi_pose_cheer_v1.png` 바이트 중복 확인: SHA256 동일)
