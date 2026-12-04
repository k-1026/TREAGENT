# dev/server — 대프리카 서버 (Node.js + Express)

앱과 관리자 웹이 부르는 API 서버입니다. 날씨 판단, 길 추천, AI 에이전트(하랑이), 게임 순위표, 관리자 웹을 맡고, DB와 외부 API에 접속하는 유일한 곳입니다.

![Node.js](https://img.shields.io/badge/Node.js%2022-5FA04E?logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express%205-000000?logo=express&logoColor=white) ![LangGraph](https://img.shields.io/badge/LangGraph-1C3C3C?logo=langchain&logoColor=white) ![Gemini](https://img.shields.io/badge/Gemini-8E75B2?logo=googlegemini&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)

![전체 구성도](../images/system_overall.svg)

## 실행

```bash
cp .env.example .env        # Windows: Copy-Item .env.example .env
npm install
npm start                   # node --env-file-if-exists=.env src/index.js
```

| 방법 | 준비 | 명령 |
|---|---|---|
| Node 직접 | Node 22.9 이상 | `npm start` |
| Docker | Docker Desktop | `docker compose up --build` (이미지에 `.env`를 넣지 않고 실행할 때 주입) |

- 확인: http://localhost:3000/health → `{"status":"ok"}`
- 테스트: `npm test` (`node --test`, `test/` 파일 93개)
- 배포: Railway가 `Dockerfile`(node:22-alpine)로 빌드합니다. Root Directory는 `dev/server`, 주소는 https://treagent-production.up.railway.app

## 환경변수

값은 로컬 `.env`와 Railway Variables에만 둡니다. 각 값의 설명은 [.env.example](.env.example)에 있습니다.

| 묶음 | 변수 | 없으면 |
|---|---|---|
| 기본 | `PORT`, `CORS_ORIGIN` | 3000번, 웹 요청 모두 막힘 (쉼표로 여러 주소) |
| DB·로그인 | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` | 로그인 확인 503 `AUTH_NOT_CONFIGURED`, 아이디 로그인 503 |
| 날씨 | `WEATHER_SOURCE`(`kma`/`mock`), `KMA_SERVICE_KEY` | 가짜 날씨 |
| AI | `GOOGLE_API_KEY`, `GEMINI_MODEL`, `AGENT_TALK`, `AGENT_DAILY_MAX`, `TAVILY_API_KEY` | 에이전트 503 `AGENT_OFF`, 틀 결과로 대체 |
| 여행 카드 그림 | `ANTHROPIC_API_KEY`, `HF_MCP_AUTH`, `HF_MCP_MODEL`, `HF_MCP_REF_MEDIA_IDS` | Gemini 이미지 또는 코드 틀 |
| 지도 | `TMAP_APP_KEY` | "경로를 불러오지 못했어요" |
| 관리자 웹 | `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`, `ADMIN_PUBLIC_VIEW` | `/admin` 503 (계정은 `node scripts/make_admin_account.js`로 만듦) |
| 점검 | `E2E_RESULTS_DIR`, `HARNESS_RESULTS_DIR`, `CHECK_RESULTS_DATABASE_URL` | 기본 폴더 사용 |

## 요청이 지나가는 길

1. 요청 기록 → CORS → (경로별) 로그인 확인 `require_login` (`src/app.js`)
2. `/agents`는 그 뒤에 **문지기 입구**(위험한 말 차단) → **문지기 출구**(개인정보·말투 검사) → 하루 상한을 지납니다 (`src/gate/gate.js`).
3. 라우터 → 도메인 코드(규칙·AI·저장소) → 외부 서비스

![7계층 구조](../images/system_layers.svg)

## API

`/health`만 로그인 없이 열려 있고, 나머지는 `Authorization: Bearer <Supabase 토큰>`이 필요합니다.

| 경로 | 메서드·주소 | 하는 일 |
|---|---|---|
| `/account` | `POST /username/check`, `POST /login`, `GET·POST /username`, `POST /delete` | 아이디 확인·아이디 로그인·탈퇴 |
| `/profile` | `GET /`, `POST /check`, `PUT /` | 닉네임·나이대 |
| `/weather` | `POST /`, `POST /mode` | 기상청 날씨, 날씨 → 모드 판단 |
| `/recommend` | `POST /` | 오늘의 길 후보 (AI 길 구성 + 하랑이 한마디) |
| `/courses` | `GET /`, `POST /:id/route` | 코스 목록, 코스의 오늘 경로 |
| `/walk` | `POST /` | T맵 도보 경로 |
| `/parties` | `POST /`, `POST /join`, `GET /:id`, `POST /:id/recommend·candidates·route·start·refresh` | 친구와 함께 (팀) |
| `/agents` | `POST /talk`, `POST /chat`, `POST /mission/start·submit·hint·replay`, `GET /stamps`, `POST /diary`, `POST /card` | 하랑이 지휘자, 미션·도장, 일기, 여행 카드 |
| `/games` | `POST /start`, `POST /finish`, `GET /board` | 게임 시작·점수 다시 계산·순위표 |
| `/room` | `GET /`, `PUT /` | 3D 방 꾸미기 저장 |
| `/place-status` | `GET /` | 장소 운영 상태 (운영자가 관리) |
| `/admin` | 관리자 웹과 `/admin/api` 31개 경로 | 아래 "관리자 웹" |

- 시퀀스 다이어그램과 오류 응답 규칙: [설계서](../../plan/spec/treagent_design_docs_v1.html) API 장

## AI 에이전트 (`src/agents/`)

![AI 에이전트 전체 구조](../images/ai_agent_overall.svg)

| 폴더 | 역할 |
|---|---|
| `orchestrator/` | 지휘자(하랑이). 말을 받아 LangGraph tool calling으로 도구를 고름. 제출·칩은 AI 없이 코드가 바로 처리 |
| `course/` | 코스 설계. 테마별(역사·문화·자연) AI가 장소를 고르고 코드가 순서·영업·걷는 시간을 확인 |
| `mission/` | 미션 시작·판정·힌트. 종류·채점은 코드, Gemini는 사진 질문에만 답함 |
| `chat/` | 하랑이와 이야기하기. 장소 찾기·근거 조회(코드) 뒤 답변 AI 1번 |
| `diary/` | 기록 정리(일기) |
| `card/` | 여행 카드 그림. Claude가 장면 묘사, Higgsfield MCP가 그림 (없으면 Gemini·코드 틀) |
| `place_db/` | 장소 DB 갱신. 지휘자 도구가 아니라 운영자가 관리자 웹에서 돌리는 배치 |
| `common/` | LLM 호출·키 전환, 실행 기록(추가만), 민감 정보 제거, 하루 상한, 요청당 호출 수·시간 상한 |
| `eval/`, `golden/` | 에이전트 평가 사례와 정답 묶음 |

- 원칙: AI는 고르고 쓰고, 코드가 거부권을 가집니다. 점수·도장을 바꾸는 AI 도구는 없고, 어디서 막혀도 틀 결과로 내려갑니다.
- 설계: [agent_architecture_v3.md](../../plan/spec/agent_architecture_v3.md)

## 그 밖의 모듈 (`src/`)

| 폴더 | 하는 일 |
|---|---|
| `rules/` | 규칙 엔진 `decide_mode`: 날씨 → 모드 5개 (EXPLORE, SHADE 28℃ 이상, INDOOR 33℃ 이상, SAFETY 특보, UNKNOWN). 기준 온도는 코드의 임시값 (`rule_config.js`) |
| `weather/` | 기상청 단기예보 어댑터 (격자 변환, 기준 시각, 캐시, 가짜 데이터) |
| `ai/` | 오늘의 길 구성 그래프(LangGraph), 하랑이 브리핑·한마디, 경로 검증·대체 경로 |
| `places/`, `courses/` | 장소·장소 이야기·코스 읽기, 조건으로 장소 고르기 |
| `tmap/` | T맵 보행자 경로, 장소 검색, 대중교통 |
| `search/` | Tavily 웹 검색 (공식 사이트만) |
| `party/`, `profile/`, `account/`, `room/` | 팀·프로필·계정·3D 방 규칙과 저장소 |
| `games/` | 게임 규칙 복사본으로 점수 다시 계산(`replay.js`), 순위표 |
| `auth/` | 토큰 확인, 로그인 필수, 호출 제한 |
| `gate/` | 문지기 입구·출구 |
| `admin/` | 관리자 웹 (화면 `public/`, API, 세션) |

## 관리자 웹 (`/admin`)

<table>
<tr><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/admin_dashboard.jpg" width="200" alt="대시보드"><br><sub>대시보드</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/admin_agents.jpg" width="200" alt="에이전트 실행 기록"><br><sub>에이전트 실행 기록</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/admin_status.jpg" width="200" alt="장소 상태"><br><sub>장소 상태</sub></td><td align="center"><img src="../../plan/spec/treagent_design_docs_v1_images/admin_e2e.jpg" width="200" alt="E2E 점검"><br><sub>E2E 점검</sub></td></tr>
</table>


- 탭: 대시보드, 에이전트, AI, DB, 장소 상태, 시험, E2E 점검, 하네스 (`src/admin/public/index.html`)
- 계정은 앱 이용자와 따로입니다. 배포에서는 `ADMIN_PUBLIC_VIEW`로 로그인 없이 보기만 열어 두었습니다 (#554).

## 점검 스크립트 (`scripts/`)

| 스크립트 | 하는 일 |
|---|---|
| `e2e_full_flow.mjs` | 가입부터 탈퇴까지 앱 순서대로 불러 보고 결과를 jsonl로 남김 (관리자 "E2E 점검") |
| `harness.mjs`, `harness_lanes.mjs` | 단위 테스트·타입 검사·DB·API·E2E를 한 번에 (관리자 "하네스") |
| `eval_agents.mjs`, `eval_toolcall.mjs` | 에이전트·도구 선택 평가 |
| `make_admin_account.js` | 관리자 계정 값 3개 만들기 |
| `find_place_coords.mjs`, `measure_course_walks.mjs` | 장소 좌표 찾기, 코스 걷는 시간 재기 |
| `copy_game_engines.mjs` | 앱 게임 규칙을 서버로 복사 |

- 점검은 로컬 Supabase(`supabase start`)와 `.env.e2e`로 돌립니다. 결과: [e2e_flow_check_report_v1.md](../e2e_flow_check_report_v1.md)

## 출처

- `dev/server/package.json`, `Dockerfile`, `.env.example`, `src/app.js`, `src/routes/*.js`, `src/admin/public/index.html`
- `dev/server/scripts/` 각 파일 맨 위 주석, `plan/spec/agent_architecture_v3.md`
