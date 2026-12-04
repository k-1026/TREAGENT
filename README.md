<div align="center">

<img src="logo/title_logo_final.png" alt="대프리카 히든 퀘스트 타이틀 로고" width="420">

**날씨에 맞춰 대구의 걷는 길을 골라 주는 하랑이 여행 앱**

[![Open in Visual Studio Code](https://img.shields.io/badge/Open%20in%20Visual%20Studio%20Code-007ACC?logo=visualstudiocode&logoColor=white)](https://vscode.dev/github/k-1026/TREAGENT)
[![contributors](https://img.shields.io/github/contributors/k-1026/TREAGENT)](https://github.com/k-1026/TREAGENT/graphs/contributors)
[![forks](https://img.shields.io/github/forks/k-1026/TREAGENT)](https://github.com/k-1026/TREAGENT/network/members)
[![stars](https://img.shields.io/github/stars/k-1026/TREAGENT)](https://github.com/k-1026/TREAGENT/stargazers)
[![issues](https://img.shields.io/github/issues/k-1026/TREAGENT)](https://github.com/k-1026/TREAGENT/issues)
[![last commit](https://img.shields.io/github/last-commit/k-1026/TREAGENT/dev)](https://github.com/k-1026/TREAGENT/commits/dev)

[웹 앱](https://treagent-web.vercel.app) · [관리자 웹](https://treagent-production.up.railway.app/admin) · [설계서](plan/spec/treagent_design_docs_v1.html) · [자료 목차](https://k-1026.github.io/TREAGENT/) · [개발 로그](dev/dev_log_v1.md)

</div>

---

**대프리카 히든 퀘스트 (가칭)** 는 그날의 날씨·기온·시간대에 맞춰 대구 중구의 걷는 길을 골라 주고, 다람쥐 캐릭터 **하랑이**와 대화하며 장소마다 도장을 모으는 여행 앱입니다. 앱 안에서는 대구를 가상의 도시국가 "대프리카"로 소개합니다.

- 팀 TREAGENT · AX 크리에이티브 트랙 (콘텐츠 & 뷰티) · 2026-11-03 ~ 2026-12-04
- MVP 범위: **대구 중구** (2026-11-17 팀 결정, `plan/spec/treagent_tech_spec_v1.md` 1-3장)

## 시연·홍보 영상

<div align="center">
<img src="brand/images/characters/motion/harangi_title_screen.gif" alt="하랑이 타이틀 화면" width="280">
</div>

**시연 영상** (그림은 영상 전체를 빨리 돌린 미리보기입니다. 누르면 전체 영상이 열립니다)

<table>
<tr>
<td align="center"><a href="storyboard/harangi_video/game_full_v2.mp4"><img src="storyboard/harangi_video/game_full_v2_preview.webp" width="150" alt="전체 게임 영상 빨리보기"></a><br>전체 게임 영상<br>51.8초</td>
<td align="center"><a href="storyboard/harangi_video/app_demo_signup_v1.mp4"><img src="storyboard/harangi_video/app_demo_signup_preview.webp" width="150" alt="실기기: 가입과 첫 이야기 빨리보기"></a><br>실기기: 가입과 첫 이야기<br>95.4초</td>
<td align="center"><a href="storyboard/harangi_video/app_demo_trip_v1.mp4"><img src="storyboard/harangi_video/app_demo_trip_preview.webp" width="150" alt="실기기: 여행 한 번 빨리보기"></a><br>실기기: 여행 한 번<br>4분 15초</td>
<td align="center"><a href="storyboard/harangi_video/route_sim_v1.mp4"><img src="storyboard/harangi_video/route_sim_preview.webp" width="150" alt="길찾기 시뮬레이션 빨리보기"></a><br>길찾기 시뮬레이션<br>33.0초</td>
<td align="center"><a href="storyboard/harangi_video/game_screen_v1.mp4"><img src="storyboard/harangi_video/game_screen_preview.webp" width="150" alt="게임 화면 영상 빨리보기"></a><br>게임 화면 영상<br>39.9초</td>
</tr>
</table>

| 영상 | 내용 | 길이 |
|---|---|---|
| ▶ [전체 게임 영상 최종본 v2](storyboard/harangi_video/game_full_v2.mp4) | 앱 전체 흐름 시연 (대표, 가입·방 꾸미기·능금도장 메뉴 포함, 이전 [v1](storyboard/harangi_video/game_full_v1.mp4) 44.4초) | 51.8초 |
| ▶ [실기기 시연: 가입과 첫 이야기](storyboard/harangi_video/app_demo_signup_v1.mp4) | 폰 화면 녹화. 회원가입·이메일 인증 → 하랑이 첫 이야기 (아이디·이메일은 `***`로 가림) | 95.4초 |
| ▶ [실기기 시연: 여행 한 번](storyboard/harangi_video/app_demo_trip_v1.mp4) | 폰 화면 녹화. 하랑이 대화로 오늘의 길 → 여행 지도 도보 경로 → 도장 → 미니 게임 → 여행 카드 → 3D 방 | 4분 15초 |
| ▶ [길찾기 시뮬레이션](storyboard/harangi_video/route_sim_v1.mp4) | 길찾기 과정 시뮬레이션 | 33.0초 |
| ▶ [게임 화면 영상](storyboard/harangi_video/game_screen_v1.mp4) | 실제 앱 화면 | 39.9초 |

**홍보 영상**

| 영상 | 내용 | 길이 |
|---|---|---|
| ▶ [게임 소개](storyboard/harangi_video/game_intro_v1.mp4) | 서비스와 게임 요소 소개 | 25.3초 |
| ▶ [게임 스토리 구조 (릴스)](storyboard/harangi_video/harangi_reels_v1.mp4) | 게임 스토리 흐름 | 30.0초 |
| ▶ [게임형 홍보 영상 v2](storyboard/game_ad/game_ad_v2.mp4) | 오늘의 길·미션을 하랑이 대화로 | 29.9초 |
| ▶ [하랑이 캐릭터 소개](storyboard/harangi_video/harangi_intro_v1.mp4) | 캐릭터 소개 | 18.1초 |
| ▶ [하랑이 광고 (FABLE)](storyboard/harangi_video/harangi_ad_fable_v1.mp4) · [SONNET A](storyboard/harangi_video/harangi_ad_sonnet_a_v1.mp4) · [SONNET B](storyboard/harangi_video/harangi_ad_sonnet_b_v1.mp4) | 캐릭터 광고 3종 | 27.6~29.9초 |
| ▶ [캐릭터 광고 v59](storyboard/character_ad/character_ad_v59.mp4) | 코드로 렌더한 캐릭터 광고, BGM v6 | `[확인 필요]` |
| ▶ [하랑이 파자마 파티 춤](storyboard/harangi_video/harangi_pajama_party_v1.mp4) | 짧은 춤 영상. **주의**: 다른 사람의 쇼츠 안무를 참고했고 음악이 들어 있어 원작 사용 허가 확인 전 `[확인 필요]` | 12.5초 |

- 파자마 파티 춤(404×720)과 실기기 화면 녹화 2편(1080×2340)을 빼면 모두 1080×1920 세로 영상입니다 ([영상 목록](storyboard/harangi_video/README.md), `storyboard/game_ad/README.md`).
- GitHub README는 저장소 안 mp4를 바로 재생하지 않습니다. 화면에서 재생하려면 GitHub 웹 편집기에서 mp4를 끌어다 놓아 생긴 주소로 링크를 바꿉니다.
- 외부 공개 허가 범위는 팀 확인 전입니다 `[확인 필요]`.

## 주요 기능

| 기능 | 설명 |
|---|---|
| 🐿️ **하랑이와 대화하기** | 말 한마디로 오늘의 길 고르기, 여행 시작, 미션, 위치 바꾸기까지 대화로 진행 |
| 🌤️ **오늘의 길** | 기상청 날씨·시간대·요일로 모드를 정하고, AI가 장소를 고르면 코드가 순서·영업시간·걷는 시간을 확인 |
| 🗺️ **여행 지도** | T맵 도보 경로, 방향 따라 바뀌는 하랑이 마커, 길 다시 짜기, 폭염·호우 때 야외 안내 중단 |
| 🍎 **미션과 도장** | 포즈 사진·퀴즈·미니 게임 미션, 완주하면 여행 카드 그림 저장·공유 |
| 🏠 **집과 게임 주머니** | 3D 방 꾸미기, 미니 게임 6종과 순위표 |
| 🛠️ **관리자 웹** | 장소 상태 관리, 에이전트 실행 기록, E2E·하네스 점검 결과 |

## 기술 스택

| 영역 | 스택 |
|---|---|
| 앱 | ![Expo](https://img.shields.io/badge/Expo%2058-000020?logo=expo&logoColor=white) ![React Native](https://img.shields.io/badge/React%20Native%200.88-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![three.js](https://img.shields.io/badge/three.js-000000?logo=threedotjs&logoColor=white) |
| 서버 | ![Node.js](https://img.shields.io/badge/Node.js%2022-5FA04E?logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express%205-000000?logo=express&logoColor=white) ![Zod](https://img.shields.io/badge/Zod-3E67B1?logo=zod&logoColor=white) |
| AI | ![LangGraph](https://img.shields.io/badge/LangGraph-1C3C3C?logo=langchain&logoColor=white) ![Gemini](https://img.shields.io/badge/Gemini-8E75B2?logo=googlegemini&logoColor=white) ![Claude](https://img.shields.io/badge/Claude-D97757?logo=anthropic&logoColor=white) ![MCP](https://img.shields.io/badge/MCP-000000?logo=modelcontextprotocol&logoColor=white) |
| 데이터 | ![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white) |
| 외부 API | ![기상청](https://img.shields.io/badge/기상청%20단기예보-0B5394) ![T map](https://img.shields.io/badge/T%20map%20보행자%20경로-E4002B) ![Tavily](https://img.shields.io/badge/Tavily%20검색-111111) |
| 배포 | ![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white) ![Railway](https://img.shields.io/badge/Railway-0B0D0E?logo=railway&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white) ![EAS](https://img.shields.io/badge/EAS%20Build-000020?logo=expo&logoColor=white) ![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-222222?logo=githubpages&logoColor=white) ![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-2088FF?logo=githubactions&logoColor=white) |
| 콘텐츠·도구 | ![Blender](https://img.shields.io/badge/Blender-E87D0D?logo=blender&logoColor=white) ![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white) ![Playwright](https://img.shields.io/badge/Playwright-2EAD33?logo=playwright&logoColor=white) ![Claude Code](https://img.shields.io/badge/Claude%20Code-D97757?logo=anthropic&logoColor=white) |

- 근거: `dev/app/package.json`, `dev/server/package.json`, `dev/server/.env.example`, `.github/workflows/`, `brand/character/model/`, `storyboard/game_ad/`

## 구성도

그림은 [설계서](plan/spec/treagent_design_docs_v1.html)의 도면을 SVG로 옮긴 것입니다 (`dev/images/`).

### 시스템 컨텍스트 (C4)

![시스템 컨텍스트 C4](dev/images/system_context_c4.svg)

### 전체 구성도

![전체 구성도: 앱, Supabase, 서버, 외부 서비스](dev/images/system_overall.svg)

- 앱은 DB와 외부 API에 직접 접속하지 않고 서버만 부릅니다. 로그인만 Supabase에 직접 요청합니다.
- 비밀 키(DB, service role, 기상청, LLM, T맵)는 서버 쪽(Railway Variables)에만 둡니다.

### 계층 구조

![7계층 구조](dev/images/system_layers.svg)

### AI 에이전트 구조

![AI 에이전트 전체 구조](dev/images/ai_agent_overall.svg)

- **AI는 고르고 쓰고, 코드가 거부권을 가집니다.** 순서·영업시간·도장·채점은 코드가 정하고, 점수·도장을 바꾸는 AI 도구는 두지 않습니다.
- 어디서 막혀도 틀 결과(대체 코스, 틀 문장)로 내려갑니다. 좌표·계정·사진은 AI 입력과 기록에 넣지 않습니다.
- 자세히: [agent_architecture_v3.md](plan/spec/agent_architecture_v3.md)

### 이용 흐름

![플로우차트: 앱을 열어 완주해 장부에 남기기까지](dev/images/user_flowchart.svg)

### 배포·운영

![배포·운영 구성](dev/images/deploy_ops.svg)

- 화면 설계(화면 보드·IA), DB 설계(ERD), API 설계(시퀀스·엔드포인트)는 [설계서](plan/spec/treagent_design_docs_v1.html)와 같은 폴더의 PDF 5종을 봅니다.

## 실행 방법

### 바로 써 보기

| 대상 | 주소 |
|---|---|
| 웹 앱 | https://treagent-web.vercel.app (가입·로그인 필요) |
| 관리자 웹 (보기 전용) | https://treagent-production.up.railway.app/admin |
| 서버 상태 | https://treagent-production.up.railway.app/health → `{"status":"ok"}` |
| 안드로이드 APK | `[확인 필요: EAS 빌드 링크]` |

### 요구 사항

- Git, Node.js 22.9 이상 (`dev/server/package.json` engines)
- 폰에서 볼 때: Expo Go 앱
- 서버를 Docker로 띄울 때만: Docker Desktop

### 1. 앱 실행 (대부분은 이것만)

서버는 배포된 Railway를 그대로 씁니다.

**macOS / Linux**

```bash
git clone https://github.com/k-1026/TREAGENT.git
cd TREAGENT && git checkout dev
cd dev/app
cp .env.example .env
npm install
npx expo start -c
```

**Windows (PowerShell)**

```powershell
git clone https://github.com/k-1026/TREAGENT.git
cd TREAGENT; git checkout dev
cd dev/app
Copy-Item .env.example .env
npm install
npx expo start -c
```

`.env`에는 아래 3개만 채웁니다 (값은 팀에서 받습니다).

| 변수 | 값 |
|---|---|
| `EXPO_PUBLIC_SERVER_URL` | `https://treagent-production.up.railway.app` |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 주소 |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon(공개) 키 |

- 폰: Expo Go로 QR을 스캔합니다 (같은 Wi-Fi). 안 되면 `npx expo start --tunnel`.
- 웹: `npx expo start --web`. 배포 서버는 허용한 주소만 받으므로 로컬 웹은 서버도 로컬로 띄웁니다 ([dev/README.md](dev/README.md) "PC 브라우저로 개발").

### 2. 서버 실행 (선택)

```bash
cd dev/server
cp .env.example .env      # Windows: Copy-Item .env.example .env
npm install
npm start                 # 또는 docker compose up --build
```

- 확인: http://localhost:3000/health → `{"status":"ok"}`
- 테스트: `npm test` (`node --test`)
- 서버 환경변수(Supabase, 기상청, Gemini, T맵 등)는 [`dev/server/.env.example`](dev/server/.env.example)의 설명을 따릅니다.

### 3. DB 만들기 (선택)

- Supabase SQL Editor에서 `dev/supabase/migrations/`의 SQL을 순서대로 실행합니다. 순서는 [dev/supabase/README.md](dev/supabase/README.md)를 봅니다.

막혔을 때와 배포 설정은 [dev/README.md](dev/README.md), 새 컴퓨터 세팅은 [세팅 가이드](dev/team_setup_guide_v1.md)를 봅니다.

## 폴더 구조

```
TREAGENT/
├─ research/      리서치: 지역·기업 조사, 시장(bm/), 페인포인트, 리뷰 데이터, 중구 관광자료
├─ plan/          기획: 기획안, 고객 전략, 기능·AI 설계와 설계서(spec/), 발표 피드백(feedback/)
├─ brand/         브랜드: 세계관, 페르소나, 하랑이 설정·3D 모형, 이미지, 굿즈 시안
├─ storyboard/    스토리보드: 앱 화면 설계, 목업 html, 홍보·캐릭터 영상
├─ dev/           개발: Expo 앱(app/), Node 서버(server/), Supabase DB(supabase/), 구성도(images/)
├─ presentation/  발표: 발표일 폴더(20261113/ ~ 20261127/)
├─ archive/       보관: 수집물 메타데이터, 인벤토리, 탈락·보류 후보
├─ docs/agents/   이슈·라벨·도메인 문서 규칙
├─ logo/          타이틀 로고
├─ scripts/       PR 전 점검 스크립트
├─ .claude/       Claude Code 스킬·설정
└─ .github/       Actions(Pages 배포, dev→main 자동 승격, Slack 알림), 이슈·PR 양식
```

| 폴더 | 안내 |
|---|---|
| `research/` | [research/README.md](research/README.md) |
| `plan/` | [plan/README.md](plan/README.md) |
| `brand/` | [brand/README.md](brand/README.md) |
| `storyboard/` | [storyboard/README.md](storyboard/README.md) |
| `dev/` | [dev/README.md](dev/README.md) |
| `dev/app/` | [dev/app/README.md](dev/app/README.md) (앱 화면·모듈·빌드) |
| `dev/server/` | [dev/server/README.md](dev/server/README.md) (API·에이전트·관리자 웹) |
| `presentation/` | [presentation/README.md](presentation/README.md) |
| `archive/` | [archive/README.md](archive/README.md) |

## 기여 방법

- 장수 브랜치: `dev`(개발), `main`(시연·배포), `presentation`(발표 자료)
- 최신 `dev`에서 `<타입>/<영역>-<설명>` 브랜치를 만들고, 작업 하나 = PR 하나로 `dev`에 올립니다. 팀원 1명 승인 뒤 병합합니다.
- `dev → main`은 매일 18:00(한국 시간) 자동 승격되고, 병합되면 Vercel·Railway가 다시 배포합니다.
- 자세한 규칙: [git-convention.md](git-convention.md), [CLAUDE.md](CLAUDE.md)

## 팀

역할은 `plan/team_roles_v1.md`(2026-11-13 합의), 작업과 PR 수는 2026-12-04 기록 기준입니다 (`dev/dev_log_v1.md`). 실제 분담과 다를 수 있어 팀 확인이 필요합니다 `[확인 필요]`.

| 팀원 | 역할 | 맡은 일 | 병합 PR |
|---|---|---|---|
| 소정 | FE · BE · AI | 서버 전체(API·규칙 엔진·날씨), DB 테이블·마이그레이션, AI 에이전트(지휘자·문지기·5종), 관리자 웹·E2E·하네스, 로그인(이메일·아이디·구글·카카오), 3D 방과 하랑이 3D 모형, 배포·자동 승격, 설계서 | 183 |
| 소형 | PM · DES · CON · AI(대사) · FE 화면 | 기획안·게임 흐름 스토리·스토리보드·목업, 세계관과 하랑이 설정·말투·이미지, 홈·튜토리얼·대화 화면, 미니 게임 연출, 캐릭터 광고 영상·BGM, 발표 문서 | 168 |
| 민지 | RES · DES · PM · FE 화면 | 중구 관광자료 조사와 DB 입력 데이터, 시장 규모 근거, 로그인·홈·코스 상세·날씨·여행 카드 화면, 게임 주머니 화면, 관리자 장소 상태 탭, 하랑이 영상 모음·게임 홍보 영상, 11/27 발표 | 97 |

- 그 밖의 기여: 세팅 가이드·구조도(11/19~11/20), 11/04 자료 업로드 `[확인 필요: 기여자와 표기 방법]`

## 출처

- 개요: `plan/daeprica_hidden_quest_plan.md`, `brand/worldview.md`, `plan/spec/treagent_tech_spec_v1.md`
- 구성도: `plan/spec/treagent_design_docs_v1.html`, `plan/spec/agent_architecture_v3.md`, `dev/server/src/app.js`
- 기술 스택: `dev/app/package.json`, `dev/server/package.json`, `dev/server/.env.example`, `.github/workflows/`
- 실행 방법: `dev/README.md`, `dev/app/.env.example`, `dev/server/package.json`
- 팀: `plan/team_roles_v1.md`, `dev/dev_log_v1.md` (2026-12-04 조회), `git log origin/dev`
- 영상: `storyboard/harangi_video/README.md`, `storyboard/game_ad/README.md`, 실기기 시연 영상 2편 (2026-12-04 팀 전달, 길이·해상도는 ffprobe로 확인)
