# dev/ — 개발

대프리카 앱, 서버, DB와 개발 문서를 두는 폴더입니다. 작업 규칙은 [CLAUDE.md](CLAUDE.md)를 따릅니다.

![전체 구성도: 앱, Supabase, 서버, 외부 서비스](images/system_overall.svg)

<table><tr><td align="center"><img src="../plan/spec/treagent_design_docs_v1_images/home.jpg" width="150" alt="앱 홈"><br><sub>앱 홈</sub></td><td align="center"><img src="../plan/spec/treagent_design_docs_v1_images/chat.jpg" width="150" alt="하랑이와 대화"><br><sub>하랑이와 대화</sub></td><td align="center"><img src="../plan/spec/treagent_design_docs_v1_images/travel_map.jpg" width="150" alt="여행 지도"><br><sub>여행 지도</sub></td><td align="center"><img src="../plan/spec/treagent_design_docs_v1_images/admin_dashboard.jpg" width="150" alt="관리자 웹"><br><sub>관리자 웹</sub></td></tr></table>

## 폴더

| 폴더 | 내용 | 안내 |
|---|---|---|
| `app/` | Expo 앱 (폰·웹). 화면 40여 개, 미니 게임 6종, 3D 방 | [app/README.md](app/README.md) |
| `server/` | Node.js + Express 서버. API, 규칙 엔진, AI 에이전트, 관리자 웹 | [server/README.md](server/README.md) |
| `supabase/` | DB 구조와 시드 SQL (`migrations/`), 입력 CSV (`inputs/`), 실행 순서 | [supabase/README.md](supabase/README.md) |
| `images/` | 구성도 SVG (설계서에서 옮긴 도면, 세팅 그림) | 아래 "구성도" |
| `room_demo/` | 집 3D 방 데모 (three.js 한 장짜리 html, 시안) | [room_iso_demo_v1.html](room_demo/room_iso_demo_v1.html) |

- **앱만 개발한다면 서버를 직접 띄울 필요가 없습니다.** 배포된 서버(Railway)를 그대로 씁니다.
- 새 컴퓨터나 새 팀원은 [team_setup_guide_v1.md](team_setup_guide_v1.md) 순서대로 세팅합니다.

## 개발 문서

| 문서 | 내용 |
|---|---|
| [dev_log_v1.md](dev_log_v1.md), [dev_log_detail_v1.md](dev_log_detail_v1.md) | 날짜별 작업 기록, PR별 변경 내용 |
| [e2e_flow_check_report_v1.md](e2e_flow_check_report_v1.md) | 전체 흐름 점검(E2E) 결과 |
| [account_recovery_design_v3.md](account_recovery_design_v3.md) | 가입·아이디 로그인·아이디와 비밀번호 찾기 설계 (이전 [v2](account_recovery_design_v2.md), [v1](account_recovery_design_v1.md)) |
| [account_delete_design_v1.md](account_delete_design_v1.md) | 회원 탈퇴 설계 |
| [social_login_setup_v1.md](social_login_setup_v1.md) | 구글 로그인 연결과 가입 마무리 규칙 |
| [app_title_screen_design_v1.md](app_title_screen_design_v1.md) | 타이틀 화면 설계 |
| [git_workflow.md](git_workflow.md) | 개발 브랜치·PR 작업 순서 |

## 구성도

| 그림 | 파일 |
|---|---|
| 시스템 컨텍스트 (C4) | [system_context_c4.svg](images/system_context_c4.svg) |
| 전체 구성도 | [system_overall.svg](images/system_overall.svg) |
| 7계층 구조 | [system_layers.svg](images/system_layers.svg) |
| AI 에이전트 전체 구조 | [ai_agent_overall.svg](images/ai_agent_overall.svg) |
| 이용 플로우차트 | [user_flowchart.svg](images/user_flowchart.svg) |
| 배포·운영 | [deploy_ops.svg](images/deploy_ops.svg) |
| 세팅 그림 (11/20) | [service_architecture.svg](images/service_architecture.svg), [setup_overview.svg](images/setup_overview.svg), [code_and_env_flow.svg](images/code_and_env_flow.svg) |

- 앞의 6개는 [설계서](../plan/spec/treagent_design_docs_v1.html)(2026-12-03) 도면입니다. 11/20 세팅 그림은 그 뒤 바뀐 부분(에이전트, 관리자 웹 등)이 빠져 있습니다.

## 지켜야 할 것

- 앱은 DB와 외부 API에 직접 접속하지 않고 서버만 부릅니다. 로그인(인증)만 Supabase에 직접 요청합니다 (`app/src/lib/supabase.ts`).
- 비밀 키(`service role`, DB 주소, 기상청, LLM, T맵)는 서버 쪽(`Railway Variables` 또는 `server/.env`)에만 둡니다.
- 서버는 `/health`만 로그인 없이 열려 있습니다. 나머지 API는 로그인 토큰이 있어야 답합니다 (`server/src/auth/require_login.js`). 토큰이 없으면 401, 서버에 `SUPABASE_URL`이 없으면 503 `AUTH_NOT_CONFIGURED`입니다.
- `.env`는 GitHub에 올리지 않습니다. 비밀 값은 채팅·GitHub·스크린샷에 올리지 않고, 노출되면 새로 발급합니다.

## 빠른 시작

| 하고 싶은 것 | 위치 | 명령 |
|---|---|---|
| 앱 실행 | `dev/app` | `npm install` → `npx expo start -c` |
| 서버 실행 | `dev/server` | `npm install` → `npm start` (또는 `docker compose up --build`) |
| 서버 테스트 | `dev/server` | `npm test` |
| DB 만들기 | Supabase SQL Editor | `supabase/README.md`의 실행 순서대로 |
| APK 빌드 | `dev/app` | `eas build -p android --profile preview` |

- 환경변수는 [app/README.md](app/README.md), [server/README.md](server/README.md)의 "환경변수"를 봅니다.

## 배포

![배포·운영 구성](images/deploy_ops.svg)

| 대상 | 주소 | 어디서 | 방식 |
|---|---|---|---|
| 서버 | `https://treagent-production.up.railway.app` | Railway | `server/Dockerfile`로 빌드. Root Directory는 `dev/server` |
| 웹 | `https://treagent-web.vercel.app` | Vercel | `dev/app`을 `npx expo export --platform web`으로 빌드, 출력은 `dist` |
| 안드로이드 | `[확인 필요: 배포 링크]` | EAS | `app/eas.json` `preview` 프로필 (APK) |

- 서버와 웹은 `main`을 보고 자동으로 다시 배포됩니다.
- `dev → main`은 `.github/workflows/promote-dev-to-main.yml`이 매일 18:00(한국 시간)에 자동으로 올립니다 (승인 없음). 규칙은 [git-convention.md](../git-convention.md)를 따릅니다.
- Vercel은 `main`, `dev` 푸시만 배포합니다 (`app/vercel.json`의 `git.deploymentEnabled`). 작업 브랜치 미리보기가 하루 배포 한도(100건, https://vercel.com/docs/limits)를 다 써서, 2026-12-03에 `main` 병합(#485, #493)이 배포되지 않은 일이 있었습니다.
- `dev/app/`을 바꾸지 않은 커밋은 Vercel이 빌드를 건너뜁니다 (`app/vercel.json`의 `ignoreCommand`). 건너뛴 기록도 하루 100건에 들어가는지는 `[확인 필요]`.
- Railway 서비스가 2026-12-03 확인 때 `dev`를 보고 있어서 같은 날 `main`으로 되돌렸습니다. Railway 대시보드 → 서비스 → Settings → Source에서 확인합니다.
- 운영 웹이 `main`과 다르면 Vercel 대시보드 → treagent-web → Deployments에서 `main` 최신 커밋 배포를 확인하고, 없으면 Redeploy합니다.
- 서버 확인: `https://treagent-production.up.railway.app/health` → `{"status":"ok"}`.

## 환경변수가 놓이는 곳

| 위치 | 넣는 값 | 비고 |
|---|---|---|
| `dev/app/.env` (내 PC) | `EXPO_PUBLIC_*` | 폰·로컬 웹용 |
| Vercel Environment Variables | `EXPO_PUBLIC_*` | 웹 빌드 때 번들에 들어가므로 바꾸면 다시 배포 |
| Railway Variables | 서버 값 (`DATABASE_URL`, `SUPABASE_*`, `GOOGLE_API_KEY`, `KMA_SERVICE_KEY`, `TMAP_APP_KEY`, `CORS_ORIGIN`, `ADMIN_*` 등) | `PORT`는 Railway가 넣으므로 쓰지 않음 |
| `dev/server/.env` (내 PC) | 위 서버 값 | 서버를 로컬에서 돌릴 때만 |

- `CORS_ORIGIN`은 웹 주소를 글자 그대로 적고, 여러 개는 쉼표로 나눕니다 (예: `https://treagent-web.vercel.app,http://localhost:8081`). `*`는 지원하지 않습니다.

## PC 브라우저로 개발 (선택)

- 배포 서버는 Railway `CORS_ORIGIN`에 적힌 주소만 허용합니다. `http://localhost:8081`이 없으면 로그인 뒤 "내 정보를 불러오지 못했어요"가 나옵니다 (2026-11-30 확인: `https://treagent-web.vercel.app`만 허용).
- 서버도 로컬에서 띄웁니다.
  1. `dev/server/.env`에 `CORS_ORIGIN=http://localhost:8081`을 적고 서버를 실행합니다.
  2. `dev/app/.env`에 `EXPO_PUBLIC_SERVER_URL=http://localhost:3000`을 적습니다.
  3. `dev/app`에서 `npx expo start -c --web`을 실행합니다.
- 폰은 CORS와 무관하므로 Railway 서버를 그대로 써도 됩니다.

## Supabase 로그인 메일 주소

- 가입 인증 메일의 링크는 Supabase **Site URL**로 돌아옵니다. Authentication → URL Configuration에서 Site URL을 `https://treagent-web.vercel.app`, Redirect URLs에 `https://treagent-web.vercel.app/**`를 둡니다.
- 가입 확인, 아이디·비밀번호 찾기는 메일의 코드를 씁니다. 외부 메일 서버(SMTP) 연결과 메일 템플릿 수정이 먼저 필요합니다 ([account_recovery_design_v3.md](account_recovery_design_v3.md)).
- 폰 앱에서 가입했을 때 앱으로 돌아오는 주소(`treagent://`)는 아직 정하지 않았습니다 `[확인 필요]`.

## 막혔을 때

| 증상 | 확인 |
|---|---|
| 앱에 "서버에 연결하지 못했어요" | `dev/app/.env`의 서버 주소, 저장 후 `npx expo start -c`로 다시 시작했는지 |
| 웹에서만 서버 오류 | Railway `CORS_ORIGIN`에 웹 주소가 글자 그대로 있는지 (끝에 `/` 없음) |
| 폰에서 Expo가 안 열림 | 같은 Wi-Fi, Windows 방화벽에서 Node.js 허용, 안 되면 `--tunnel` |
| Vercel 웹에서 `/login`이 404 | `dev/app/vercel.json`이 `main`에 있는지 |
| Docker가 안 켜짐 | CPU 가상화(BIOS)와 WSL2. 안 되면 `npm start`로 대신 |
| 3000 포트 충돌 | `docker ps`, `docker stop <이름>` |

## 결정 필요

- DB 공유 방식과 개발용·배포용 Supabase 분리 여부 (`dev/CLAUDE.md`)
- Node 팀 기준 버전 (권장 22)
- 폰 앱 인증 메일의 복귀 주소(`treagent://`)
- Railway·Vercel 요금과 무료 한도 `[확인 필요]`
- 배포 서버의 `CORS_ORIGIN`에 로컬 웹 주소를 넣을지

## 출처

- `dev/server/package.json`, `Dockerfile`, `docker-compose.yml`, `src/app.js`, `.env.example`
- `dev/app/package.json`, `vercel.json`, `eas.json`, `src/lib/server_api.ts`, `src/lib/supabase.ts`, `.env.example`
- `.github/workflows/promote-dev-to-main.yml`, `git-convention.md`, `plan/spec/treagent_design_docs_v1.html`
