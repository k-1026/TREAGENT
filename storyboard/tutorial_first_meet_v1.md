# 하랑이와의 첫 만남 튜토리얼 대본·스토리보드 v1

- 상태: **초안 (팀 검토 전)**. 대사는 1~2문장 단위로 나눠 대사창마다 한 번에 짧게 말합니다. 창작 대사는 A안으로 정리했고 팀 검토 때 바뀔 수 있습니다.
- 형식: 앱 안에서 재생되는 장면. 영상 파일 아님. 음성 없음. 대사창 텍스트와 화면 연출만 사용.
- 길이: 스토리 진행 약 60초 (1분 이내), 기능 안내 약 20초.
- 목적: 첫 만남 설정(brand/worldview.md 4-7절) 전달 + 홈(머무르는 곳)과 하루 길의 흐름 간략 소개.
- 장소: 대구 중구의 거리 (특정 장소 지정 안 함). 한낮, 여름.
- 가상 상황: 이 튜토리얼은 이야기 속 장면입니다. 체감 수치처럼 화면에 나오는 값은 출처를 표기하지 않습니다.
- 목업: `storyboard/tutorial_first_meet_mockup_v1.html` (대사와 연출 흐름 확인용)

---

## 1. 전체 흐름

| 장면 | 내용 | 인앱 연출 | 목표 시간 |
|---|---|---|---|
| 1 등장 | 능금을 쫓아옴 | 처음엔 아무것도 안 보임 → 능금이 굴러 들어옴 → 탭해서 줍기 → 하랑이 등장 | 12초 |
| 2 손수건 | 손수건을 빌림, 열쇠 발견 | 손수건 탭해서 받기 → 펼치니 열쇠가 나옴 | 10초 |
| 3 열쇠 | 열쇠를 돌려 장부 열기 | 닫힌 장부와 열쇠 → 열쇠 탭해서 돌리기 → 장부 열림 | 14초 |
| 4 그늘 | 그늘로 이동, 오늘 날씨 | 화면 전환 → 그늘 배경 → 날씨 카드 (체감 실시간 값) | 8초 |
| 5 이름 | 이름과 나이대 입력 | 이름 질문 → 입력 화면 (이름, 나이대 버튼 6개, 건너뛰기) → 이름 부르며 돌아옴 | 10초 |
| 6 청함 | 자기소개와 같이 걷자는 청 | 자기소개 한두 줄씩 → 오늘의 빈 칸 카드 → [같이 갈래요] | 12초 |
| 기능 안내 | 머무르는 곳과 하루 길 | 홈 화면 + 카드 3장 | 20초 |

---

## 2. 장면별 대본 (스토리보드)

> 대사 한 줄은 한두 문장을 넘기지 않습니다. 한 대사창을 넘기면 다음 대사창으로 넘어갑니다.
> 말투 기준: harangi_character.md 7절 (해요체, 감정 소리 먼저).
> 표정 기준: 기존 전신 표정 시트 `brand/images/characters/sprites/harangi_pixel_expressions_fullbody.png` (왼쪽 놀람, 가운데 기쁨, 오른쪽 지침). 차분함은 `harangi_pixel_idle_transparent.png`, 부채질은 `harangi_pixel_fan_transparent.png`, 청함은 `harangi_pixel_wave_transparent.png`.
> 호칭 기준: worldview.md 4-7절 (첫 칸 전 "탐험가 {이름} 님", 건너뛰면 "길동무 님").

### 장면 1 등장 (약 12초) · 창작

- 인앱: 화면은 골목 배경만 보입니다. 하랑이는 아직 보이지 않습니다.
- 인앱 연출: 왼쪽에서 능금이 굴러 들어옵니다. 능금 아이콘: `brand/images/items/nunggeum_sprite_v1.png`.
- 이름 칸: `???`
  - 대사 1: "으앗, 기다려! 내 능금~!!"
- 인앱 인터랙션: 능금 탭 → 줍기 (다음 대사로 넘어감)
- 하랑이 등장 (표정: 놀람)
  - 대사 2: "엇, 주워 주신 거예요?!"
- 하랑이 (표정: 지침, 이파리가 처진 느낌은 없어 지친 표정으로 대신함)
  - 대사 3: "고마워요... 후아, 너무 서둘렀나 봐요."

### 장면 2 손수건 (약 10초) · 창작

- 인앱 인터랙션: 손수건 아이콘 `brand/images/items/handkerchief_sprite_v1.png` 탭 → 받기
- 하랑이 (반짝이는 눈, 두 손 모은 기대 포즈 `harangi_pose_pray_v1.webp`)
  - 대사 1: "우와, 손수건이에요?"
- 하랑이 (부채질 포즈, 땀 닦는 중)
  - 대사 2: "고마워요, 잠깐만 빌릴게요!"
- 하랑이 (표정: 놀람, 열쇠 등장)
  - 대사 3: "...어? 안에 뭐가 싸여 있어요."
- 하랑이 (표정: 놀람)
  - 대사 4: "열쇠?!"

### 장면 3 열쇠 (약 14초) · 창작 (설정 요소는 worldview 4-7절)

- 인앱: 닫힌 장부 `brand/images/items/ledger_closed_sprite_v1.png`와 열쇠 `brand/images/items/key_sprite_v1.png`가 나옵니다.
- 하랑이 (표정: 놀람)
  - 대사 1: "이 바람결 문양, 장부 열쇠예요!"
- 하랑이 (차분)
  - 대사 2: "제 장부는 한 번도 안 열렸어요."
  - 대사 3: "사람 손으로 돌려야 열린대요."
- 하랑이 (표정: 기쁨)
  - 대사 4: "저, 이 열쇠 돌려 줄 사람 계속 기다렸어요!"
- 하랑이 (반짝이는 눈, 두 손 모은 기대 포즈)
  - 대사 5: "한번 돌려 주실래요?"
- 인앱 인터랙션: 열쇠 탭 → 돌리기 → 장부 열림 (`brand/images/items/ledger_sprite_v1.webp`)
- 하랑이 (표정: 기쁨)
  - 대사 6: "열렸다! 오늘 날짜가 새겨졌어요."
  - 대사 7: "이제 바람 도사 실습을 시작할 수 있어요, 헤헤!"

### 장면 4 그늘과 날씨 (약 8초) · 창작

- 인앱: 픽셀 배경이 그늘로 전환. 날씨 카드 등장 (체감 `{체감}℃`).
- 하랑이 (차분)
  - 대사 1: "일단 이쪽 그늘로 가요!"
- 하랑이 (표정: 지침)
  - 대사 2: "...후아, 살겠다."
- 하랑이 (차분)
  - 대사 3: "오늘 체감이 {체감}℃래요."
- 규칙: 체감 수치는 실시간 연동 값을 씁니다. 출처와 기준 시각은 표기하지 않습니다 (가상 상황).

### 장면 5 이름과 나이대 (약 10초) · 창작

- 하랑이 (기본 스프라이트)
  - 대사 1: "그러고 보니 이름도 안 물어봤네요!"
- 하랑이 (차분)
  - 대사 2: "뭐라고 불러요?"
- 인앱: **입력 화면**으로 전환. 이름 칸 (예시 "길동"), 나이대 버튼 6개 [10대] [20대] [30대] [40대] [50대] [60대 이상], [건너뛰기] [확인].
  - 나이대는 길 고를 때 참고하는 정보입니다. 내 정보 칸에서 언제든 바꿀 수 있습니다.
- 입력 화면에서 [확인]을 누르면 대화 화면으로 돌아옵니다.
- 하랑이 (표정: 기쁨)
  - 대사 3: "{호칭} 님! 좋은 이름이에요, 헤헤!"
  - 건너뛰었을 때: "그럼 길동무 님이라고 부를게요!"
- 하랑이 (차분)
  - 대사 4: "길을 고를 때 참고할게요."

### 장면 6 청함 (약 12초) · 창작 (실습 얘기는 설정상 창작)

- 하랑이 (손 흔들기)
  - 대사 1: "{호칭} 님! 저는 하랑이예요."
  - 대사 2: "바람 도사 견습생이에요."
- 하랑이 (반짝이는 눈, 기대 포즈)
  - 대사 3: "열쇠로 장부를 열어 준 사람이랑 걸으면 실습이 잘 된대요."
  - 대사 4: "저, 그 사람 기다렸어요!"
- 인앱: 오늘의 빈 칸 카드 미리보기 (아직 아무도 걷지 않은 칸)
- 하랑이 (손 흔들기)
  - 대사 5: "오늘 날씨에 맞는 빈 칸이 있어요."
  - 대사 6: "같이 가 줄래요?"
- 인앱: [같이 갈래요] 버튼 (대사창 안, 마지막 대사에서만 보임)
- 주의: "실습 얘기"는 worldview 4-7절의 창작 설정입니다. 대프리카의 실제 전승처럼 말하지 않습니다.

### 기능 안내: 머무르는 곳과 하루 길 (약 20초)

- 인앱: [같이 갈래요] 뒤 홈 화면으로 전환. 홈 배경은 **한옥 방** (이용자 제공 시안 기준): 나무 문, 창밖으로 골목 기와집이 보이는 창, 낮은 상 위 열린 책, 부채, 방석. 하랑이는 방 안에 서 있습니다. 상단 표시는 "하랑이의 머무르는 곳".
- 하랑이 (차분)
  - 대사 1: "여기가 제가 머무르는 곳이에요!"
  - 대사 2: "장부도 여기 있어요."
- 하랑이 (기쁨)
  - 대사 3: "이제 하루 길을 같이 해 봐요, 헤헤!"
- 카드 3장 (한 장당 약 6초, UI 문구이므로 하랑이 대사가 아닙니다):
  1. **길 고르기**: "날씨에 맞는 길을 골라요."
  2. **같이 걷기**: "장소에 도착하면 인증하고, 장부에 한 칸을 채워요."
  3. **하루 끝**: "오늘 걸은 길이 장부에 남으면 하루가 끝나요."
- 하랑이 (웃는 포즈, `harangi_pose_cheer_v1.png`)
  - 대사 4: "오늘도 같이 걸어요, {호칭} 님!"
- 규칙: 쉼터와 운영 시간은 이 튜토리얼에서 설명하지 않습니다.

---

## 3. 스프라이트·소품 사용 계획 (기존 파일)

| 쓰임 | 파일 |
|---|---|
| 차분 (기본, 그늘) | `brand/images/characters/sprites/harangi_pixel_idle_transparent.png` |
| 놀람·기쁨·지침 | `brand/images/characters/sprites/harangi_pixel_expressions_fullbody.png` (3칸 시트) |
| 부채질 (장면 2) | `brand/images/characters/sprites/harangi_pixel_fan_transparent.png` |
| 기대 포즈 (장면 2, 3) | `brand/images/characters/sprites/harangi_pose_pray_v1.webp` (반짝이는 눈) |
| 웃는 포즈 (기능 안내 마지막) | `brand/images/characters/sprites/harangi_pose_cheer_v1.png` |
| 청함 손 흔들기 (장면 6) | `brand/images/characters/sprites/harangi_pixel_wave_transparent.png` |
| 능금 (장면 1) | `brand/images/items/nunggeum_sprite_v1.png` |
| 손수건 (장면 2) | `brand/images/items/handkerchief_sprite_v1.png` |
| 열쇠 (장면 2, 3) | `brand/images/items/key_sprite_v1.png` |
| 장부 닫힘·열림 (장면 3) | `brand/images/items/ledger_closed_sprite_v1.png`, `brand/images/items/ledger_sprite_v1.webp` |

- 확인 필요: 표정 시트에는 이파리가 처진 지친 얼굴이 없습니다. 지침은 전신 시트의 오른쪽 칸으로 대신합니다.
- 포즈마다 원본 여백이 달라서, 목업은 그림을 불러온 뒤 발 기준으로 가운데 맞춤합니다. 실제 앱에서도 포즈 그림의 발 위치를 같은 기준으로 맞춰야 합니다.
- 스프라이트 외형은 harangi_character.md 6절과 맞아야 합니다.

---

## 4. 배경 이미지 프롬프트 (GPT, 한국어 병기)

- 화면 비율: 앱은 휴대폰 세로 화면에서 돌아가므로 **세로 9:16 (1080×1920)**으로 만듭니다. 16:9 가로 그림은 전체화면에서 좌우가 잘리거나 위아래가 비어 보입니다.
- 구도: 위쪽은 하늘과 나무, 가운데는 골목 길과 하랑이가 설 자리, 아래쪽 3분의 1은 대사창이 덮으므로 디테일을 줄입니다.
- 참고 골목 요소 (사용자 제공 사진 5장, 저장소에 넣지 않음):
  - 붉은 벽돌 담장이 양옆에 있고, 담 위로 회색 기와 처마가 조금 보입니다.
  - 천막이나 크림색 차양 아래 작은 가게 앞, 나무 의자, 화분과 덩굴, 노란 국화 화분.
  - 전깃줄과 파이프, 둥근 등, 바닥은 시멘트 또는 벽돌 포장, 한쪽에만 나무 그늘.
  - 멀리 고층 빌딩이 흐리게 보이고, 여름 햇빛이 강한 날씨.
- 제외: 사람, 차량, 실존 상호 간판, 읽을 수 있는 글자, 사진 워터마크.
- 영문:
  > Pixel art background, a narrow alley street in Jung-gu, Daegu, bright midday summer. Red-brown brick walls on both sides, with small gray tiled roof eaves peeking over the top of a low wall. Under a cream canvas awning, a small shop front with a wooden bench and clay planters of green plants and yellow chrysanthemums along the wall. Ivy and small trees hang over the edges. Thin power lines cross the sky, and one round white lantern hangs from a wall. The ground is concrete or brick paving, with a patch of deep tree shade on one side and faint heat haze over the sunlit road. In the far distance, a few modern high-rise buildings fade into a pale blue sky. Warm muted palette: beige, brick red, sage green, with one accent of apple red on a single planter or awning. No readable signs or text, no people, no vehicles. Tall 9:16 portrait composition for a phone screen (1080x1920), with the alley running up the frame, sky and trees at the top, the walkable path in the middle, and the bottom third kept simple for a dialogue box. Low-resolution pixel art with chunky, clearly visible pixel blocks (about 4 px per pixel at 1080x1920), limited palette of around 32 colors, no anti-aliasing, no smooth gradients, no fine detail smaller than one pixel block. Thin 1-pixel dark brown outline on the main shapes (walls, roof eaves, awning, pots, bench, lamp), matching the outline of the character sprite; no outline on the sky, the ground, or the foliage. Soft even lighting.
- 한국어: 대구 중구의 좁은 골목, 한낮 여름의 밝은 햇빛. 양옆에 붉은 벽돌 담장이 있고, 낮은 담 위로 회색 기와 처마가 살짝 보임. 크림색 천막 차양 아래 작은 가게 앞에 나무 의자와 흙 화분이 있고, 화분에는 초록 식물과 노란 국화가 심겨 있음. 담장 가장자리로 덩굴과 작은 나무가 늘어짐. 전깃줄이 하늘을 가로지르고, 벽에 둥근 흰 등 하나가 달려 있음. 바닥은 시멘트 또는 벽돌 포장이고, 한쪽에만 나무 그늘이 짙게 있으며, 햇빛이 드는 길 위로 아지랑이가 옅게 떠 있음. 멀리 고층 빌딩이 연한 파란 하늘에 흐리게 녹아듦. 따뜻하고 차분한 색 (베이지, 벽돌 빨강, 세이지 그린)에 능금 빨강 포인트 하나 (화분 하나 또는 차양 하나). 읽을 수 있는 간판과 글자, 사람, 차량 없음. 세로 9:16 (1080x1920), 해상도를 낮춘 픽셀 아트로 픽셀 한 칸 약 4px, 색은 32색 안팎, 주요 형태에만 1픽셀 짙은 갈색 외곽선, 하늘·바닥·나뭇잎은 외곽선 없음.
- 채택 기록 (2026-12-01): 채택한 이미지는 `brand/images/scenes/tutorial_alley_bg_v1.webp`입니다. 프롬프트 전문과 기록은 `brand/character/prompts.md`의 P18에 있습니다.
- 참고 메모: 사진은 골목 분위기 참고용입니다. 사진 원본을 게임 에셋으로 쓰지 않습니다. 원본 출처와 사용 허가는 `[확인 필요]`입니다.

---

## 5. 결정 필요

1. **장면 6 실습 얘기**: "열쇠로 장부를 열어 준 사람과 걸으면 실습이 잘 된다"는 설정은 창작입니다. 이 문장을 튜토리얼에 넣을지 팀이 정합니다.
2. **건너뛰기 호칭 연출**: 이름을 건너뛰면 처음부터 "길동무 님"입니다. 호칭이 바뀌는 연출(첫 칸 뒤)의 문구는 별도로 정합니다 (harangi_character.md 8-1절, `[확인 필요]`).
3. **기능 안내 카드 3장 문구**: 길 고르기, 같이 걷기, 하루 끝. 게임 흐름 기준 확인이 필요합니다 (brand/game_concept.md).
4. **지친 표정**: 표정 시트에 이파리가 처진 얼굴이 없습니다. 전신 시트의 지침 칸을 쓸지, 이파리 처짐 표정을 새로 만들지 정합니다.
5. 나이대 구간(6개)과 "머무르는 곳" 이름은 사용자 확정 사항이므로 여기서는 다시 묻지 않습니다.

---

## 출처

- brand/worldview.md (4-7절 첫 만남 순서와 이름 규칙, 2-4절 앱의 위치, 5-3절)
- brand/character/profile/harangi_character.md (6절 외형, 7절 말투 규칙, 8절 예문 1-1~1-8, 8-1절 호칭과 이름 규칙)
- brand/game_concept.md (오늘의 빈 칸, 하루 길 흐름)
- brand/images/characters/sprites/ (표정 시트 `harangi_pixel_expressions_fullbody.png`는 눈으로 확인: 놀람·기쁨·지침 3칸, 얼굴 시트 `harangi_pixel_expressions_transparent.webp`는 기쁨·차분·놀람 3칸)
- brand/images/items/ (능금, 손수건, 열쇠, 장부 스프라이트, 목록은 Glob 결과)
- brand/character/prompts.md (P18 골목 배경 프롬프트)
- CLAUDE.md (금칙어, 창작 항목 표시, 민감한 소재)
