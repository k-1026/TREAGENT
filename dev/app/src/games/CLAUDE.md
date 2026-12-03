# CLAUDE.md — 하랑이 미니 게임 규칙

- 게임 코드(`dev/app/src/games/`, `dev/app/src/app/games/`)를 만들거나 고치기 전에 이 파일을 먼저 읽는다.
- 상위 규칙(루트 `CLAUDE.md`, `dev/CLAUDE.md`, `dev/app/AGENTS.md`)과 충돌하면 상위 규칙을 따른다.

## 폴더 짜임 (게임마다 같게)

- 규칙: `src/games/<게임>/engine.ts`. React 없이 순수 함수만 쓴다. 상태를 받아 새 상태를 돌려주고, 받은 상태는 바꾸지 않는다. 난수는 `Rand`로 밖에서 받는다 (시험용 고정값).
- 시간 흐름: `src/games/<게임>/use_<게임>.ts`. `useReducer`와 타이머를 쓰고, 화면이 사라지면 타이머를 모두 정리한다.
- 그리기: `board.tsx`, 조작: `controls.tsx`. 화면: `src/app/games/<게임>.tsx`.
- 두 게임 이상이 쓰는 부품은 `src/games/shared/`에 둔다 (`hara_face`, `game_cover`, `score_bar`, `hold_button`, `use_game_keys`, `place_backgrounds`).
- 새 게임을 열면 `src/app/games/index.tsx`의 `GAMES`에서 `ready: true`로 바꾼다.
- 게임 id와 파일명은 영문 소문자와 밑줄만 쓴다 (예: `card_flip`).

## 화면

- 앱 디자인을 따른다: `ScreenHead`, `COLOR`, `pxBox()` (`lib/theme.ts`), 앱 폭 최대 430px (`phone_column.tsx`).
- 글자 크기·굵기·색은 `shared/game_text.ts`의 `GAME_TEXT`(title·heading·body·button·small)를 쓴다. 화면에 fontSize 숫자를 새로 적지 않는다. 게임 판 안의 글자(카드 숫자, 점수 터짐 등)는 예외 (2026-12-03 사용자 요청, 팀 확인 전).
- 판 크기는 화면 폭과 남은 높이로 계산한다. 숫자를 고정하지 않는다.
- 배경은 `?place=장소id`로 받아 `placeBackground()`로 고른다. 사진이 없으면 단색 배경을 쓴다.
- 시작·멈춤·끝 안내는 `GameCover`로 판 위에 겹친다.
- 소리: 배경음악은 `useGameBgm('<게임id>', status === 'playing')`, 켜기·끄기는 머리글 오른쪽 `<ScreenHead right={<SoundButton />} />` (`shared/game_sound.tsx`). 곡은 `scripts/make_game_bgm.py`로 코드로 만든다 (2026-12-03 사용자 요청, 팀 확인 전).

## 하랑이

- 얼굴은 `HaraFace`로 표정 시트에서 잘라 쓴다. 새 그림을 만들지 않는다.
- 잘했을 때(줄 지우기, 성공)는 `mood="laugh"`로 웃게 한다.
- 색은 하랑이 몸통 빨강 계열을 쓴다.
- 문구는 해요체로 짧게 쓴다. 금칙어(유일, 최초, 최고)는 쓰지 않는다.
- 게임 이름·문구는 창작 항목이다. 후보 2개를 내고 팀이 정한다.

## 조작 (폰과 웹 모두)

- 버튼을 기본으로 둔다. 누르고 있으면 반복되게 하려면 `HoldButton`을 쓴다.
- 판 위 터치는 View responder 속성(`onResponderGrant` 등)으로 만든다. 렌더 중에 ref를 읽는 PanResponder 방식은 린트에서 막힌다.
- 웹 키보드는 `useGameKeys`로 붙인다.
- 다른 화면으로 가면 `useFocusEffect`로 게임을 멈춘다.

## 점수와 보상

- 순위표(2026-12-02 사용자 결정, 팀 확인 전): 앱은 점수를 보내지 않고 "한 수 목록"을 보낸다. 서버가 같은 규칙·같은 씨앗으로 판을 다시 돌려 점수를 낸다 (`dev/server/src/games/replay.js`, `POST /games/start`·`/games/finish`·`GET /games/board`).
- 그래서 난수는 서버가 준 씨앗으로 만든 `seededRand`(`shared/seeded_rand.ts`)만 쓴다. `Math.random`을 쓰면 서버 점수와 어긋난다.
- `engine.ts`나 `shared/seeded_rand.ts`를 고치면 `cd dev/server && node scripts/copy_game_engines.mjs`로 서버 사본을 다시 만든다. 잊으면 서버 시험(`games_replay.test.js`)이 실패한다.
- 점수로 스탬프·포인트를 주지 않는다 (`dev/CLAUDE.md` 절대 규칙 3). 게임 미션 도장은 점수가 아니라 서버가 확인한 완주로 준다 (PR 3 예정).

## 배경 사진·저작권

- 장소 사진은 사용 허가를 확인하고 EXIF 위치 정보를 지운 뒤 넣는다. 파일명은 `game_bg_<장소>_v1.webp`.
- 민감한 역사 장소는 `주의`로 표시하고, 참사·공포를 연출 소재로 쓰지 않는다.
- 이미 있는 게임의 이름, 캐릭터, 그림, 화면 구성을 그대로 따라 하지 않는다. 장르와 규칙만 참고한다.

## 개발용 미리보기

- 특정 장면을 바로 보는 `?demo=` 값은 `__DEV__`일 때만 받는다.
- 로그인 없이 `/games`를 여는 것도 개발 빌드에서만 된다 (`_layout.tsx`).

## 검사

- `engine.ts`는 고정 난수로 단위 시험을 한다.
- 타입 검사와 린트를 통과시킨다.
- 웹 미리보기에서 폭 360·390·430px로 확인한다. 실제 폰 터치와 성능은 확인 전까지 `[확인 필요]`로 적는다.

## 출처

- `dev/app/src/games/tetris/` (첫 게임 구현)
- `dev/CLAUDE.md` 절대 규칙 3, 루트 `CLAUDE.md` 브랜드·민감한 소재·개인정보
