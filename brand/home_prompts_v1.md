# 홈 화면 도트 배경 프롬프트 v1 (GPT 이미지)

- 작성일: 2026-11-17
- 상태: 초안. 아직 생성하지 않았습니다. 결정은 팀이 합니다.
- 표기: **사용자 결정**, **창작**, `[확인 필요]`
- 짝 문서: storyboard/app_home_screen_v1.md (요소·배치·변형 기준), brand/character/prompts.md (하랑이 프롬프트)
- 문서 분담: 이 문서는 홈 배경 이미지의 지시문과 점검 기준만 다룹니다. 화면 구성 이유는 짝 문서에 있습니다.

---

## 1. 쓰는 법

- 순서: ① 기본본(평상시·낮) 생성 → 채택 → ② 그 이미지를 첨부해 날씨·시간대 변형 → ③ 외출 전환 프레임.
- 첨부할 이미지: 하랑이 도트 시트 `brand/images/characters/sprites/harangi_fullbody_pixel.webp` (화풍 기준으로만 첨부). 변형은 채택한 기본본을 첨부합니다.
- 하랑이는 그리지 않습니다. 앱이 스프라이트와 말풍선을 따로 얹습니다 (storyboard/app_home_screen_v1.md 2절).
- 글자·숫자는 모든 프롬프트에서 금지합니다. GPT는 한글을 자주 틀리고, 글자는 앱이 얹습니다.
- 도트 정확도: GPT는 정확한 픽셀 격자를 못 지킵니다. 결과를 약 180 x 180 으로 줄였다가 정수 배로 키우는 후처리를 권합니다 `[확인 필요: 디자인 담당 도구]`.

## 2. 공통 화풍 블록 (모든 프롬프트 앞에 붙임, 창작)

```
Simple cute pixel art in the same style as the attached reference sheet: chunky visible pixels, crisp hard edges, flat colors with very little dithering, dark brown outlines, warm limited palette, soft and cozy mood. Side-on 2D view, no perspective, no 3D, no neon, no oversaturated colors.
```

한국어 참고: 첨부한 시트와 같은 단순하고 귀여운 도트. 굵은 픽셀, 또렷한 가장자리, 디더링 거의 없는 평면 색, 짙은 갈색 윤곽선, 따뜻하고 제한된 팔레트, 아늑한 분위기. 정면에서 본 2D, 원근·3D 없음.

- 색 기준 (창작, 조정 가능): 벽 크림 #fbefdc, 나무 따뜻한 갈색 #b9825a, 윤곽선 짙은 갈색 #5b2a22, 포인트 능금 빨강 #dc3b30, 풀색 연한 세이지 #9fb58a, 하늘 #bfdcec.
  - 포인트 빨강은 장부와 능금 소품에만 씁니다. 하랑이와 시선이 겹치지 않게 하기 위해서입니다.

## 3. P1 · 기본본: 평상시 · 낮 (정사각형 1:1)

```
[공통 화풍 블록]

Subject: the inside of a small cozy room, seen straight from the front, as a game background. Cream plaster wall, warm wooden floor with a thin round rug in the center-left.
Left side: a small wooden door with a round window and a hook beside it (the way out to the alley).
Upper right: a large window showing a sunny Korean alley: tiled roofs, a small tree, a clear blue sky. Soft sunlight makes a window-shaped light patch on the floor.
Right side: a low wooden desk with a big open ledger book (blank pages, no writing) and a small bowl of red apples. A small floor cushion next to the desk. A folded paper fan resting on a shelf.

Layout rules: keep the upper-left corner of the wall calm and low-detail. Keep the center-left floor in front of the door completely empty (a character will be placed there later), with clear empty wall space above it. The most important objects stay inside the central 85% of the image height.

NO text, NO letters, NO numbers, NO logos, NO brand names, NO people, NO animals, NO characters.
```

한국어 참고: 작은 아늑한 방을 정면에서 본 게임 배경. 크림 벽, 따뜻한 나무 바닥, 가운데 왼쪽에 둥근 러그. 왼쪽에 둥근 창이 달린 작은 나무 문(골목으로 나가는 문). 오른쪽 위 큰 창으로 맑은 대구풍 골목(기와지붕, 작은 나무, 파란 하늘), 바닥에 창 모양 햇빛. 오른쪽에 펼친 장부(빈 페이지)와 능금 그릇이 놓인 낮은 책상, 바닥 방석, 선반 위 접부채. 왼쪽 위 모서리는 단순하게, 문 앞 왼쪽 바닥은 하랑이를 얹을 빈 자리. 글자·숫자·로고·사람·동물·캐릭터 없음.

- 넣은 이유 (왜 굳이 / 없으면 깨지는 것):
  - **문과 창**: 문은 외출 연출의 출구이고, 창은 날씨·시간대 변형이 들어갈 자리입니다. 없으면 변형마다 방 전체를 다시 그려야 합니다.
  - **장부와 능금 그릇**: 장부 탭과 하랑이 정체성을 한눈에 이어 줍니다. 장부는 빈 페이지로 둡니다. 안내 정보는 검수된 DB에서만 가져오고 그림은 연출입니다 (brand/worldview.md 5-3절).
  - **빈 자리**: 하랑이 스프라이트와 말풍선이 겹치지 않게 합니다.
  - **부채**: 하랑이의 소품이 방에 놓여 있어 같은 세계로 읽힙니다 (brand/character/profile/harangi_character.md 6절).
  - **상표 금지**: 능금 상표·로고는 쓰지 않습니다 (brand/character/profile/harangi_squirrel.md).

## 4. 변형 지시 (기본본을 첨부하고 아래를 붙임, 창작)

공통 앞머리:

```
Use the attached image as the base. Keep the room, furniture, door, camera framing and empty character area exactly the same. Change only the window view, sky, light color, light patch on the floor, and the small props listed below. Same pixel art style. No text, no people, no animals, no characters.
```

**날씨 (낮)**

| 번호 | 시나리오 | 이어 붙일 문장 |
|---|---|---|
| W1 | 더운 날·그늘 | `Strong bright sunlight, pale yellow-white sky, faint heat shimmer above the rooftops outside, a bamboo blind half-lowered over the window, a small standing fan on the floor near the desk.` |
| W2 | 폭염·실내 | `Very bright hazy white-yellow sky, curtains mostly closed with a thin bright gap, the standing fan on, a glass of water with ice on the desk, a cooler calm color feel inside the room.` |
| W3 | 약한 비 | `Gray-blue sky, light rain streaks and drops on the window, wet rooftops outside, soft cool light with a faint light patch on the floor, an umbrella standing by the door.` |
| W4 | 호우·이동 보류 | `Dark gray-blue sky, heavy rain on the window, a warm cozy lamp lit inside the room, soft lamplight patch on the floor, a closed umbrella by the door. No lightning, nothing scary.` |

**시간대 (맑음)**

| 번호 | 시간대 | 이어 붙일 문장 |
|---|---|---|
| D1 | 아침 | `Early morning: pale blue and pink sky, low sun, long soft light patch on the floor, cool fresh feeling.` |
| D2 | 저녁 | `Evening: orange and pink sunset sky, long warm light patch on the floor, rooftops in warm silhouette.` |
| D3 | 밤 | `Night: deep navy sky with a crescent moon and a few stars, a warm lamp lit on the desk, soft lamplight patch on the floor.` |

- 폭염·호우 변형에는 위험·공포 연출을 쓰지 않습니다 (CLAUDE.md 민감한 소재). 기준 시각과 운영 시간은 이미지가 아니라 앱 문구로 적습니다.
- 시간대 구분 수와 경계 시각이 정해지면 D 번호를 고칩니다 (storyboard/app_home_screen_v1.md 6절).

## 5. 외출 전환 프레임 (기본본을 첨부, 창작)

| 번호 | 프레임 | 지시 |
|---|---|---|
| X1 | 문이 조금 열림 | `Use the attached image as the base. Keep everything the same, but the wooden door is slightly ajar with a thin line of bright warm light coming through. Same pixel art style. No text, no people, no animals, no characters.` |
| X2 | 문이 활짝 열림 | `Same base and framing. The wooden door is fully open and shows a sunny Korean alley outside: tiled roofs, a stone wall, a small tree, blue sky. A bright light patch spreads on the floor from the door. Same pixel art style. No text, no people, no animals, no characters.` |
| X3 | 문 밖 골목 | `A sunny Korean alley seen straight from the front, as the view right after stepping out: stone wall, tiled roofs, small tree, clear blue sky, a narrow pale path leading forward. Empty center-left area for a character. Same pixel art style. No text, no people, no animals, no characters.` |

- 날씨 변형과 함께 쓰려면 X2·X3도 같은 날씨로 다시 만듭니다 `[결정 필요: 변형 범위]`.

## 5-2. 하랑이 옆모습 걷기 스프라이트 (외출 연출용, 창작)

- 왜 굳이: 외출 때 하랑이가 옆을 보고 문 쪽으로 걸어가면 "집을 나선다"가 보입니다. 정면 스프라이트를 좁혀서는 걷는 느낌이 나지 않습니다 (목업은 임시로 흉내만 냄).
- 없으면 깨지는 것: 외출 연출이 페이드 전환뿐이라 컨셉(코스를 고르면 나선다)이 약해집니다.
- 방향: 오른쪽을 보는 한 벌만 만들고, 문이 왼쪽이라 앱에서 좌우 반전해 씁니다.
- 프레임 수 (창작 후보 2개): 후보 1 **2프레임**(다리 번갈아, 위아래 한 칸 흔들림, 만들기 쉬움) / 후보 2 **4프레임**(더 부드럽지만 일관성 확인 필요).
- 배경은 단색으로 받고 이후 배경 제거를 합니다 (GPT가 투명 배경을 안정적으로 못 줌 `[확인 필요]`).

```
[공통 화풍 블록]

Using the attached Harangi pixel reference sheet, draw the SAME character (apple-red squirrel, cream face and belly, small green leaf on the head, cream hood vest, red strap with a small cream pouch) in SIDE VIEW facing right, as a walking cycle sprite sheet: 4 frames in one row, evenly spaced, same size and same ground line in every frame, legs alternating, a gentle one-pixel body bob, the tail swinging slightly. Solid plain light background, nothing else. Keep the vest and pouch in all frames.

NO text, NO letters, NO numbers, NO logos, NO other characters, NO shadows on the ground.
```

한국어 참고: 첨부한 하랑이 도트 시트와 같은 캐릭터를 오른쪽을 보는 옆모습으로 걷기 스프라이트 4프레임(한 줄, 같은 크기·같은 바닥선, 다리 번갈아, 몸 한 칸 흔들림, 꼬리 살짝 흔들림). 조끼와 포쉐트는 모든 프레임에 유지. 단색 배경. 글자·로고·다른 캐릭터·바닥 그림자 없음.

## 6. 생성 뒤 점검

- [ ] 글자, 숫자, 간판 글씨가 없는가
- [ ] 문 앞 왼쪽 바닥과 그 위 벽이 비어 있는가 (하랑이와 말풍선 자리)
- [ ] 왼쪽 위 모서리가 단순한가 (날씨 배지 자리)
- [ ] 장부 페이지에 글씨가 없는가
- [ ] 능금 상표·로고처럼 보이는 것이 없는가
- [ ] 하랑이 시트와 윤곽선 색, 픽셀 굵기가 크게 다르지 않은가
- [ ] 변형에서 방과 가구, 구도가 기본본과 같은가
- [ ] 폭염·호우 변형이 위협적으로 보이지 않는가
- [ ] 3:2 그림을 폭 390에 맞춰 (높이 260) 썼을 때 중요한 물건이 잘리지 않는가
- [x] (옆모습 스프라이트, 팀 제작본 확인 2026-11-17) 프레임 크기와 바닥선이 같은가, 조끼와 포쉐트가 모든 프레임에 있는가, 정면 시트와 색이 같은가

## 7. 시도 기록

| 번호 | 날짜 | 대상 | 프롬프트 요약 | 결과 (채택 / 보류 / 폐기) | 메모 |
|---|---|---|---|---|---|
| 1 | 2026-11-17 | P1 기본본 | 평상시·낮 (1:1 요청) | 채택 후보 | 결과는 3:2(1536x1024)로 나옴, 요청 비율을 따르지 않음. 글자·캐릭터 없음, 하랑이 자리 비어 있음, 장부 빈 페이지. 바닥·벽이 주황 계열이라 하랑이 빨강과 겹칠 수 있어 합성 확인 필요 |
| 2 | 2026-11-17 | 옆모습 걷기 (5-2) | 4프레임 한 줄 시트 | 채택 | 팀 제작본. 프레임 사이 꼬리 조각 제거, 640x660 / 바닥선 y=652로 분할 |

## 7-2. UI 에셋 시트 (C2, 창작 초안, 2026-11-30)

- 왜 굳이: React Native는 CSS 틀을 쓸 수 없어서 카드·버튼·말풍선 틀과 아이콘을 이미지로 받아야 합니다 (todo_des_con_v1 C2, 명세 부록 A-09·A-10).
- 없으면 깨지는 것: 화면마다 틀과 아이콘 모양이 달라지고, 도트 스타일이 홈 배경과 따로 놉니다.
- 글자는 넣지 않습니다. 탭·배지 글자는 앱이 얹습니다 (1절과 같은 이유).
- 포인트 빨강(능금)은 틀에 쓰지 않습니다. 장부와 능금 소품에만 씁니다 (2절).

공통 화풍 블록 (모든 UI 시트 앞에 붙임):

```
Simple cute pixel art in the same style as the attached reference sheet: chunky visible pixels, crisp hard edges, flat colors with very little dithering, dark brown outlines, warm limited palette (cream #fbefdc, warm brown #b9825a, dark brown outline #5b2a22, sage green #9fb58a, sky #bfdcec). Flat front view, no perspective, no shadows, no 3D, no gradients, no glow. Plain solid light magenta background (#ff00ff) for easy cut-out. NO text, NO letters, NO numbers, NO logos, NO brand names, NO people, NO characters.
```

한국어 참고: 첨부한 시트와 같은 단순하고 귀여운 도트. 굵은 픽셀, 또렷한 가장자리, 디더링 거의 없는 평면 색, 짙은 갈색 윤곽선, 따뜻하고 제한된 팔레트(2절 색 기준). 정면 평면, 원근·그림자·3D·그라데이션·빛 번짐 없음. 배경은 잘라내기 쉬운 단색 마젠타. 글자·숫자·로고·사람·캐릭터 없음.

**S1 · 탭 아이콘 (생성하지 않음)**: 홈·장부·내 정보 탭 아이콘은 [dev/app/src/components/pixel_icons.tsx](dev/app/src/components/pixel_icons.tsx)에 코드로 이미 있어서 이 시트에서 만들지 않습니다.

**S2 · 장소·날씨 아이콘 (옮김)**: 실내·야외·쉼터는 글자 칩으로 쓰고 아이콘을 만들지 않습니다 (사용자 결정, 2026-11-30). 날씨 아이콘은 7-3절 시트로 옮겼습니다. 흐림·걷기는 명세에 없어서 뺍니다.

**S3 · 날씨 배지와 카드·버튼 틀 (A-10·A-11 바탕), 가로로 긴 틀**

```
[공통 화풍 블록]

Flat pixel frames on a plain solid magenta background (#ff00ff). Canvas 1024 x 1024 pixels. Three plain rounded rectangles stacked vertically and centered horizontally, each with a thick dark brown outline (about 12 pixels) and an empty inside, no text, no decoration inside. Top: a pill-shaped badge frame, cream fill, 360 x 120 pixels, top edge at y=150. Middle: a card frame, cream paper fill with a thin inner line, 760 x 260 pixels, top edge at y=380. Bottom: a button frame, sage green fill, 760 x 140 pixels, top edge at y=760. Corner radius: fully round for the badge, 24 pixels for the card and button. Keep the inside completely empty and flat so text can be placed on top. Clean corners and straight edges.
```

한국어 참고: 1024 x 1024 마젠타 배경에 틀 세 개를 세로로 놓고 가로 가운데 맞춤. 위: 알약 모양 배지 틀 360 x 120 (y 150부터, 크림). 가운데: 얇은 안쪽 선이 있는 카드 틀 760 x 260 (y 380부터, 크림 종이). 아래: 버튼 틀 760 x 140 (y 760부터, 세이지 초록). 테두리는 약 12px 굵은 진한 갈색. 배지는 완전한 둥근 끝, 카드·버튼 모서리는 반지름 24px. 안은 비움.

**S4 · 하랑이 말풍선 틀 (A-10), 꼬리는 아래쪽**

```
[공통 화풍 블록]

One pixel speech bubble frame on a plain solid magenta background (#ff00ff). Canvas 1024 x 1024 pixels. A rounded cream rectangle, 640 x 260 pixels, top-left corner at (192, 200), corner radius 40 pixels, with a dark brown outline about 12 pixels thick. A small triangular tail, 60 pixels tall, points down from the bottom center of the rectangle. Inside is empty and flat, no text. Clean corners and straight edges so the bubble can be stretched horizontally and grown upward.
```

한국어 참고: 1024 x 1024 마젠타 배경에 크림 말풍선 틀 하나. 640 x 260, 왼쪽 위 모서리 (192, 200), 모서리 반지름 40px, 테두리 약 12px 진한 갈색. 아래 가운데에서 높이 60px 꼬리가 내려옴. 안은 비움.

- 생성 뒤 확인: 말풍선 꼬리가 하랑이 머리 방향에 맞는지는 앱에서 확인합니다 (storyboard/app_home_screen_v1.md 장면 절).

**S5 · 생성 뒤 점검 (UI 시트)**

- [ ] 글자, 숫자, 로고가 없는가
- [ ] 크기와 위치가 지정대로인가 (S3 배지·카드·버튼 y 150·380·760, S4 말풍선 (192, 200))
- [ ] 배경이 단색 마젠타로 깨끗하게 분리되는가 (잘라내기 후 가장자리 흰 띠 없음)
- [ ] 틀 안쪽이 비어 있어 글자를 얹을 수 있는가
- [ ] 아이콘 선 굵기와 크기가 한 시트 안에서 같은가
- [ ] 홈 배경 시트(2절 색 기준)와 색이 같은가
- [ ] 줄여서 보았을 때 아이콘이 구분되는가 (`[확인 필요]` 실제 기기 크기)

## 7-3. 날씨 상태 아이콘 시트 (GPT, 5개 한 장, 2026-11-30)

- 왜 굳이: 날씨 배지의 상태 아이콘 5개를 한 장에서 같은 화풍으로 받아 크기와 색을 맞추기 위해서입니다. 코드로 한 칸씩 그리는 방식은 번개 모양을 잡는 데 여러 번 고쳐야 해서, GPT로 먼저 만들고 기존 픽셀 아이콘과 나란히 비교합니다.
- 없으면 깨지는 것: 아이콘마다 화풍과 선 굵기가 달라지고, 배지 안에서 상태를 한눈에 구분하기 어려워집니다.
- 범위: 맑음, 약한 비, 폭염, 호우·낙뢰, 확인 불가 5개입니다. 흐림, 강풍, 우박, 눈, 쉼터는 넣지 않습니다 (명세 기준, 쉼터는 MVP 제외).
- 글자 없음, 단색 진한 갈색.
- 배경: 투명 (사용자 결정, 2026-11-30). 첫 요청에 투명을 적고, 결과가 투명이 아니면 아래 "후속 요청" 문장을 보냅니다. 흰 띠나 찌꺼기가 남으면 마젠타 잘라내기(7-2절)로 바꿉니다. 7-2절의 마젠타 결정은 UI 시트에만 적용합니다.
- 크기와 배치 (지정함): 캔버스 1536 x 1024 가로형 (GPT의 가로 기본 비율). 아이콘 하나는 11 x 11 칸, 칸 크기는 모든 아이콘이 같습니다. 아이콘 사이 간격은 2칸입니다. 다섯 개는 한 줄로 가로·세로 가운데에 놓습니다. 가로 전체는 5 x 11칸 + 4 x 2칸 = 63칸입니다.
- 첨부 참고 자료 (2개, 순서대로):
  1. `brand/images/characters/sprites/harangi_fullbody_pixel.webp`: 픽셀 화풍 기준 (홈 배경 프롬프트와 같은 자료)
  2. `brand/images/items/key_sprite_v1.png`: 픽셀 한 칸 크기와 선 굵기 기준
  - 첨부할 때 "첫 번째는 화풍만, 두 번째는 칸 크기와 선 굵기만 참고하고 내용은 베끼지 마라"고 프롬프트에 적습니다 (아래 공통 블록의 첫 두 문장).
- 후속 요청 (배경이 투명이 아닐 때 그대로 보냄): `Make the background fully transparent (alpha 0 outside the icons). Keep all icons exactly the same, do not redraw them.`
- 후처리: 생성한 시트에서 아이콘 다섯 개를 잘라 11 x 11 칸 격자에 맞춰 줄였다가 정수 배로 키웁니다. 담당은 `[결정 필요]`.

공통 화풍 블록 (영문, 모든 날씨 시트 앞에 붙임):

```
Pixel art icon sheet in the same pixel style as the first attached reference image: chunky visible square pixels, crisp hard edges, no anti-aliasing, no gradients, no shadows, no glow, flat front view. Use the second attached image only for pixel size and line weight; do not copy its content. Use a single dark brown color (#5b2a22) for all icon pixels and nothing else. Transparent background: alpha 0 everywhere except the icons, no fill, no white box. Landscape canvas 1536 x 1024 pixels. Each icon fits an 11 x 11 pixel-cell grid, and every cell is the same size for all icons. Keep 2 empty cells between neighboring icons. The five icons form one horizontal row, centered horizontally and vertically on the canvas, with equal gaps. NO text, NO letters, NO numbers, NO logos, NO characters.
```

한국어 참고: 첫 번째 첨부 화풍(굵고 보이는 정사각 픽셀, 선명한 가장자리, 안티앨리어싱·그라데이션·그림자·빛 번짐 없음, 정면 평면)을 따름. 두 번째 첨부는 픽셀 크기와 선 굵기만 참고하고 내용은 베끼지 않음. 모든 아이콘 픽셀은 진한 갈색(#5b2a22) 하나. 배경은 알파 0인 투명. 캔버스는 1536 x 1024 가로형. 아이콘 하나는 11 x 11 칸 격자이고 칸 크기는 모두 같음. 이웃한 아이콘 사이는 빈 칸 2개. 다섯 개는 한 줄로 가로·세로 가운데에 두고 간격은 같게. 글자·숫자·로고·캐릭터 없음.

날씨 시트 (한 줄 5칸, 왼쪽부터 순서대로):

```
[공통 화풍 블록]

A horizontal row of five pixel icons, equal size and equal spacing, left to right:
1. Clear weather: a round sun with eight short rays.
2. Light rain: a small cloud with two short slanted raindrops below it.
3. Heat wave: a sun on the left with a thermometer on its right side, the thermometer filled to the top.
4. Heavy rain and thunder: a full dark cloud, heavy vertical rain lines below it, and one clear zigzag lightning bolt under the cloud, about two pixels wide.
5. Unknown weather: a single large pixel question mark, centered, no cloud.
```

한국어 참고: 한 줄에 아이콘 5개, 같은 크기·간격, 왼쪽부터.
1. 맑음: 짧은 광선 8개가 있는 둥근 해.
2. 약한 비: 작은 구름 아래 짧고 비스듬한 빗방울 2개.
3. 폭염: 왼쪽에 해, 오른쪽에 온도계(위까지 채워진 것).
4. 호우·낙뢰: 진한 구름 한 덩이, 아래 굵은 빗줄기, 구름 아래 뚜렷한 지그재그 번개 하나(두 픽셀 굵기).
5. 확인 불가: 가운데 큰 물음표 하나, 구름 없음.

- 주의: 번개와 호우 모양은 생성 결과를 직접 보고 한 번 더 다듬습니다. 여러 번 생성할 때는 같은 문장을 그대로 쓰고 번호만 기록합니다.
- 점검: 글자가 없는가, 다섯 개 크기가 같은가, 색이 한 가지인가, 번개가 구름과 붙지 않고 독립적으로 읽히는가, 맑음과 폭염의 해가 잘리지 않는가.

## 8. 결정 필요

- [ ] 도트 후처리(줄였다 키우기) 담당과 도구
- [ ] 변형 조합 범위 (날씨 5 x 시간대 4 전부는 만들지 않음)
- [ ] 색 기준(2절)의 확정
- [ ] 장부 책상을 탭 가능한 요소로 만들지 (지금은 장식)
- [ ] 하랑이 스프라이트 사용 파일
- [x] UI 시트 투명 배경 처리: **마젠타(#ff00ff) 단색 배경으로 생성하고 잘라냄** (사용자 결정, 2026-11-30). GPT 투명 배경은 쓰지 않음
- [ ] 아이콘 세트 범위: 쉼터·날씨 아이콘을 A-09 전체로 볼지, 지금 8개만 볼지

## 출처

- storyboard/app_home_screen_v1.md (구성, 변형, 외출 전환)
- brand/images/characters/sprites/harangi_fullbody_pixel.webp (화풍 기준)
- brand/character/prompts.md (프롬프트 기록 형식, 영문 원문 + 한국어 참고)
- brand/worldview.md (5-3절 장부는 연출), brand/character/profile/harangi_squirrel.md (상표·로고 금지)
- plan/spec/treagent_tech_spec_v1.md:506-512 (날씨 시나리오)
- CLAUDE.md (민감한 소재, 브랜드·캐릭터 작업)
- 사용자 제공 (대화, 2026-11-17)
