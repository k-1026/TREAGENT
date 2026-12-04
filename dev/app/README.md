# dev/app — 대프리카 앱 (Expo)

폰(안드로이드·Expo Go)과 웹에서 같은 코드로 도는 이용자 앱입니다. 앱 이름은 "대프리카", 패키지는 `com.treagent.daeprica`입니다 (`app.json`).

![Expo](https://img.shields.io/badge/Expo%2058-000020?logo=expo&logoColor=white) ![React Native](https://img.shields.io/badge/React%20Native%200.88-61DAFB?logo=react&logoColor=black) ![React](https://img.shields.io/badge/React%2019-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![three.js](https://img.shields.io/badge/three.js-000000?logo=threedotjs&logoColor=white)

## 화면 미리보기

<table>
<tr><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/title.jpg" width="170" alt="타이틀"><br><sub>타이틀</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/tutorial.jpg" width="170" alt="첫 만남 튜토리얼"><br><sub>첫 만남 튜토리얼</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/home.jpg" width="170" alt="홈 (3D 방)"><br><sub>홈 (3D 방)</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/today.jpg" width="170" alt="하랑이와 오늘의 길"><br><sub>하랑이와 오늘의 길</sub></td></tr>
<tr><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/today_routes.jpg" width="170" alt="오늘의 길 후보"><br><sub>오늘의 길 후보</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/travel_map.jpg" width="170" alt="여행 지도"><br><sub>여행 지도</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/mission_quiz.jpg" width="170" alt="미션 (퀴즈)"><br><sub>미션 (퀴즈)</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/mission_stamp.jpg" width="170" alt="도장"><br><sub>도장</sub></td></tr>
<tr><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/trip_card_done.jpg" width="170" alt="여행 카드"><br><sub>여행 카드</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/ledger.jpg" width="170" alt="장부"><br><sub>장부</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/games.jpg" width="170" alt="게임 주머니"><br><sub>게임 주머니</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/mole.jpg" width="170" alt="쏙쏙 하랑이"><br><sub>쏙쏙 하랑이</sub></td></tr>
</table>

- 캡처: [설계서](../../plan/spec/treagent_design_docs_v1.html) 화면설계서 (`plan/spec/treagent_design_docs_v1_images/`, 2026-12-03)

## 한눈에 보기

- 화면 이동은 **expo-router**(파일 이름 = 주소)를 씁니다. `src/app/today.tsx` → `/today`.
- 앱은 DB와 외부 API에 직접 접속하지 않습니다. 로그인만 Supabase에 직접 하고, 나머지는 모두 서버(`EXPO_PUBLIC_SERVER_URL`)를 부릅니다 (`src/lib/supabase.ts`, `src/lib/server_api.ts`).
- 서버 요청에는 로그인 세션의 토큰(`Authorization: Bearer ...`)이 자동으로 붙습니다.
- 위치는 앱을 쓰는 동안만 씁니다 (`app.json`의 `locationWhenInUsePermission`).

## 실행

```bash
cp .env.example .env        # Windows: Copy-Item .env.example .env
npm install
npx expo start -c           # 폰: Expo Go로 QR 스캔 / 웹: w 키 또는 npx expo start --web
```

| 변수 | 값 |
|---|---|
| `EXPO_PUBLIC_SERVER_URL` | `https://treagent-production.up.railway.app` (로컬 서버면 `http://localhost:3000`) |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 주소 (팀에서 받음) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon(공개) 키 (팀에서 받음) |
| `EXPO_PUBLIC_TMAP_APP_KEY` | 여행 지도 표시용 T맵 키. 비우면 지도가 그려지지 않음 |
| `EXPO_PUBLIC_TURNSTILE_SITE_KEY` | 선택. 가입 CAPTCHA(Cloudflare Turnstile) 공개 키 |
| `EXPO_PUBLIC_KAKAO_JS_KEY`, `EXPO_PUBLIC_META_APP_ID` | 선택. 지금 코드는 쓰지 않음 (비우면 폰 기본 공유창) |

- `EXPO_PUBLIC_` 값은 앱 안에 그대로 들어갑니다. 서버용 비밀 키는 넣지 않습니다.
- `.env`를 고친 뒤에는 `npx expo start -c`로 다시 시작합니다.

| 명령 | 하는 일 |
|---|---|
| `npm run lint` | ESLint (`expo lint`) |
| `npx tsc --noEmit` | 타입 검사 |
| `npm run build:room` | 3D 방 장면 html(`assets/room/room_scene.html`)을 다시 묶음 |

## 빌드와 배포

| 대상 | 방법 | 설정 |
|---|---|---|
| 웹 | Vercel이 `npx expo export --platform web`으로 빌드, 출력 `dist` | `vercel.json` (`main`·`dev`만 배포, `dev/app` 변경 없으면 건너뜀) |
| 안드로이드 APK | `eas build -p android --profile preview` | `eas.json` `preview` → APK, `production` → AAB |

- 주소: https://treagent-web.vercel.app
- APK 배포 링크 `[확인 필요]`

## 폴더 구조

```
dev/app/
├─ app.json, eas.json, vercel.json   앱 이름·권한, APK 빌드, 웹 배포 설정
├─ assets/          앱에 들어가는 그림·소리·3D 모형 (bgm/, models/, room/ 등)
├─ scripts/         에셋을 만드는 스크립트 (배경음악, 아이콘, 3D 방 묶기, 점 모형 색 입히기)
└─ src/
   ├─ app/          화면 (expo-router, 파일 = 주소)
   ├─ components/   여러 화면이 같이 쓰는 부품
   ├─ lib/          서버 연결, 로그인·프로필 상태, 위치, 여행 상태, 하랑이 대사·모션
   ├─ games/        미니 게임 6종의 규칙·그리기 (게임마다 폴더)
   ├─ room3d/       홈 3D 방 (three.js 장면, 웹뷰 연결, 점 모형)
   └─ data/         고정 데이터 (코스 A)
```

## 화면 (`src/app/`)

| 묶음 | 주소 | 화면 |
|---|---|---|
| 시작 | `/title`, `/login`, `/signup`, `/find_id`, `/forgot_password`, `/set_username` | 타이틀, 로그인, 가입, 아이디·비밀번호 찾기, 가입 마무리 |
| 첫 만남 | `/welcome`, `/tutorial`, `/location`, `/district` | 닉네임·나이, 첫 만남 튜토리얼, 위치 확인, 구·군 선택 |
| 홈 | `/` | 홈 S-03 (3D 방, 날씨 배지, ★ 메뉴) |
| 하랑이 | `/chat`, `/today` | 하랑이와 대화하기, 대화로 오늘의 길 고르기 |
| 길 | `/today/routes`, `/today/route/[n]`, `/courses`, `/course/[id]`, `/reroute` | 오늘의 길 후보 3개, 코스 브리핑, 모든 길, 코스 상세, 경로 변경 |
| 여행 | `/travel`, `/mission`, `/cutscene` | 여행 지도(T맵), 미션 흐름 S-15~S-18, 컷씬 |
| 기록 | `/ledger`, `/trip_card`, `/today_page`, `/pouch` | 장부, 내 여행 카드, 오늘 페이지, 주머니 |
| 친구와 함께 | `/team`, `/team/create`, `/team/join`, `/team/[id]`, `/team/[id]/candidates` | 팀 만들기·초대 코드·대기실·후보 길 |
| 게임 | `/games`, `/games/guide`, `/games/tetris`, `/mole`, `/card_flip`, `/stairs`, `/sacheon`, `/solitaire` | 게임 모음, 설명·순위표, 미니 게임 6종 |
| 설정 | `/me`, `/weather`, `/location_setting` | 내 정보(글자 크기·탈퇴), 날씨 상세, 위치 설정 |
| 개발용 | `/badge_preview`, `/tutorial_preview`, `/map_test`, `/soon` | 로그인 없이 확인하는 미리보기 (배포 빌드에서는 막힘) |

- 화면마다 파일 맨 위 주석에 주소와 따른 목업(`storyboard/*.html`)을 적어 두었습니다.
- 화면 흐름도와 화면 목록 25개: [설계서](../../plan/spec/treagent_design_docs_v1.html) SCR-03·SCR-04

## 주요 모듈 (`src/lib/`)

| 파일 | 하는 일 |
|---|---|
| `supabase.ts`, `auth_context.tsx`, `social_login.ts` | 로그인 세션, 구글·카카오 로그인 |
| `server_api.ts`, `agents_api.ts`, `games_api.ts` | 서버 호출 (토큰 자동 첨부) |
| `profile_context.tsx`, `account_context.tsx`, `username.ts` | 프로필·계정 상태 |
| `location.ts`, `use_live_location.ts`, `walk_nav.ts`, `tmap_html.ts` | 위치 확인, 걷는 중 위치, 길 안내, T맵 지도 |
| `today_context.tsx`, `trip_talk_context.tsx`, `trip_store.ts` | 오늘의 길·진행 중 여행 상태 |
| `talk_lines.ts`, `tutorial_script.ts`, `harangi_motion.ts`, `harangi_views.ts` | 하랑이 대사, 튜토리얼 대본, 모션·방향 그림 |
| `save_card.ts`, `trip_card_data.ts` | 여행 카드 그림 저장·공유 |
| `home_sound.ts`, `tutorial_sound.ts`, `font_scale.tsx`, `theme.ts` | 배경음악, 글자 크기, 색·글꼴 |

## 미니 게임 (`src/games/`)

| 폴더 | 게임 | 화면 |
|---|---|---|
| `tetris/` | 하랑이 테트리스 | `/games/tetris` |
| `mole/` | 쏙쏙 하랑이 (두더지잡기) | `/games/mole` |
| `card_flip/` | 카드 뒤집기 | `/games/card_flip` |
| `stairs/` | 계단 오르기 | `/games/stairs` |
| `sacheon/` | 사천성 | `/games/sacheon` |
| `solitaire/` | 카드 쌓기 (솔리테어) | `/games/solitaire` |

- 게임마다 규칙(`engine.ts`)과 그리기·조작을 나눕니다. 점수는 서버가 다시 계산해 순위표에 올립니다 (`dev/server/src/games/`).
- 게임 작성 규칙: [src/games/CLAUDE.md](src/games/CLAUDE.md)

## 막혔을 때

- "서버에 연결하지 못했어요": `.env`의 서버 주소 확인 후 `npx expo start -c`
- 로컬 웹에서만 서버 오류: 배포 서버의 `CORS_ORIGIN`에 로컬 주소가 없음 → 서버도 로컬로 실행 ([dev/README.md](../README.md) "PC 브라우저로 개발")
- 폰에서 안 열림: 같은 Wi-Fi, 방화벽에서 Node.js 허용, 안 되면 `--tunnel`

## 출처

- `dev/app/package.json`, `app.json`, `eas.json`, `vercel.json`, `.env.example`
- `dev/app/src/app/*.tsx` 각 파일 맨 위 주석, `dev/app/src/lib/`, `dev/app/src/games/`
