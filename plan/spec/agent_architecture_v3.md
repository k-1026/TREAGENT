# 에이전트 구조 설계 v3 (현재 구현 기준)

- 작성일: 2026-12-01
- 기준 코드: `dev` 브랜치 89a1079 (#402 병합 시점)의 `dev/server/src/agents/`, `dev/server/src/gate/`, `dev/server/src/app.js`
- 성격: **지금 서버 코드가 어떻게 설계되어 있는지** 정리한 문서입니다. 새 제안은 넣지 않았습니다.
- v2 대비: [agent_architecture_v2.md](agent_architecture_v2.md)(2026-11-24)는 구현 전 제안이었습니다. 그 뒤 11-30, 12-01 사용자 결정으로 구조가 많이 바뀌었습니다 (2장).
- 숫자 상한은 모두 코드에 적힌 **임시값**입니다 (`[결정 D-19]`). 팀 확정값이 아닙니다.

## 1. 한눈에 보기

- 이용자의 말은 **지휘자(하랑이)** 한 곳으로 들어옵니다. 지휘자는 tool calling으로 에이전트를 도구처럼 부릅니다 (orchestrator/agent.js:10-13).
- 도구가 되는 에이전트는 5종입니다: 코스 설계(테마별 도구 3개), 미션, 이야기하기, 기록 정리, 하랑이 카드 (orchestrator/tools.js:6-9).
- 장소 DB 갱신은 지휘자 도구가 아닙니다. 운영자가 관리자 화면에서 돌리는 배치 에이전트입니다 (place_db/agent.js:10-12).
- 원칙 (코드 주석 기준)
  - **AI는 고르고 쓰고, 코드가 거부권을 가집니다.** 순서·영업·걷는 시간·도장·채점은 코드가 정합니다 (course/agent.js:18, mission/agent.js:21).
  - **점수·도장을 바꾸는 도구는 두지 않습니다.** 미션 제출은 AI를 거치지 않고 코드가 바로 처리합니다 (orchestrator/tools.js:9, orchestrator/agent.js:11).
  - **어디서 막혀도 틀 결과로 내려갑니다.** 대체 코스, 틀 문장, 틀 일기, 고정 카드 틀, 도장 보류.
  - **모든 단계를 실행 기록에 추가만 합니다** (common/recorder.js:6-10).
  - **좌표·계정·사진은 AI 입력과 기록에 넣지 않습니다** (orchestrator/prompt.js:34, common/sanitize.js).

![에이전트 전체 구조 v3: 입구, 지휘자, 도구 7개, 에이전트 5종, 공통 부품, 실행 기록, 관리자 화면, 장소 DB 갱신](agent_architecture_v3_images/agent_overall_v3.svg)

- 그림은 모두 SVG이고 `agent_architecture_v3_images/` 폴더에 있습니다. 색: 보라 = AI(LLM), 초록 = 코드, 주황 = 사람, 노랑 = 도구, 파랑 = 에이전트, 회색 = 시작·끝·폴백·저장소.

## 2. v2에서 바뀐 점

| v2 (11-24 제안) | 지금 코드 | 근거 |
|---|---|---|
| 최상위 라우터·감독자 LLM 없음 | 지휘자(tool calling)가 말을 받아 도구를 고름 | orchestrator/agent.js:10, 커밋 32bf118 (#372) |
| 에이전트마다 LLM 검토 단계 | LLM 검토·답변 검증 단계 삭제. 문지기가 입구·출구에서 한 번만 검사 | gate/gate.js:4-9 |
| 코스: 연구자 → 기획자 ⇄ 확인자 → 작성자 → 검증 → 평가자 | 테마 AI 하나(부른 테마만) → 순서(코드) → 확인(코드). 평가자 없음 | course/agent.js:15-18 |
| 미션: 종류 고르기 LLM, 판정 Gemini, 퀴즈 힌트 LLM | 종류는 코드가 무작위, 퀴즈 채점·힌트는 코드, Gemini는 사진을 보고 질문에 답만 함 | mission/agent.js:13-21 |
| 이야기하기: 분류 LLM → 답변 → 답변 검증 | 장소 찾기(코드) → 근거 조회(코드) → 답변 AI 1번 | chat/agent.js:8-11 |
| 카드: 프롬프트 작성 LLM → 이미지 → 이미지 검증·LLM 검토 | 프롬프트 틀(코드) → 이미지 생성 1번 → 조립(코드) | card/agent.js:6-8 |
| 장소 설명은 미션 담당 | 이야기하기 도구(talk)가 맡음 | mission/agent.js:17 |
| 장소 DB 갱신: 새 장소 발굴만 | 기존 장소 정보 갱신(refresh) 추가 | place_db/agent.js:14-15 |

## 3. 서버 입구: 요청이 에이전트에 닿기까지

- `/agents` 경로 순서: `requireLogin` → `gate.in` → `gate.out` → `dailyLimit` → 라우터 (app.js:212).
- 로그인: 모든 에이전트 API는 로그인이 필요합니다 (routes/agents.js:8).
- 문지기 입구: `/talk`, `/chat`의 위험한 말은 에이전트에 닿기 전에 안전 안내로 끝냅니다 (gate/gate.js:38-40).
- 하루 요청 상한: `AGENT_DAILY_MAX`에 1 이상의 정수를 넣었을 때만 켜집니다. **기본은 상한 없음**입니다 (common/config.js:11-17).
  - 서버 메모리에만 세므로 재시작하면 초기화됩니다 (common/daily_limit.js:4).
- 스위치
  - 지휘자: `AGENT_TALK=on`일 때만 `/agents/talk`가 열립니다. 기본 꺼짐 (app.js:137-139).
  - 코스 설계 에이전트: `COURSE_AGENT=on`일 때만 켜집니다. 기본 꺼짐 (course/config.js:21-22).
  - AI 키가 없으면 LLM 에이전트는 `null`이고 라우트는 503 `AGENT_OFF`로 답합니다 (agents/index.js:13-14).

## 4. 지휘자 (orchestrator)

![지휘자 내부 흐름: 제출·칩·말 세 갈래, 하랑이 AI와 도구 왕복, 답 검증, 문지기 출구](agent_architecture_v3_images/agent_orchestrator_v3.svg)


### 4-1. 요청 세 갈래

| 요청 | 처리 | AI 호출 | 근거 |
|---|---|---|---|
| `submission` (퀴즈 답, 사진) | 코드가 바로 미션 판정으로 보냄 → 틀 문장 | 없음 | orchestrator/agent.js:129-142 |
| `command` (앱의 칩) | 앱이 고른 도구 하나를 실행 → 도구 결과로 만든 틀 문장 | 없음 | orchestrator/agent.js:144-148, tools.js:58-85 |
| `text` (자유 입력) | 안전 점검 → 지시 바꾸기 감지 → AI ⇄ 도구 → 답 검증 | 있음 | orchestrator/agent.js:149-163 |

### 4-2. 자유 입력의 그래프 (LangGraph)

- 노드: `agent`(AI) → `tools`(도구 실행) → 다시 `agent` … → `finish` (orchestrator/agent.js:112-120).
- 상한 (`ORCH_LIMITS`, 임시값): 도구 왕복 3번, 한 답에서 고를 수 있는 서로 다른 도구 2개, AI 1회 15초, 전체 25초 (orchestrator/agent.js:13).
- 도구를 상한보다 많이 고르면 **하나도 실행하지 않고** 틀 답으로 내립니다 (지시 주입 방어) (orchestrator/agent.js:77-81, 16).
- 이야기하기(talk)만 불렀으면 그 답을 그대로 씁니다. AI가 말을 덧붙이다 지어내는 것을 막습니다 (orchestrator/agent.js:98-99, 102).
- 답 검증(코드): 말투·길이·금칙어, 그리고 **답 속 숫자는 도구 결과에 있는 것만** 허용합니다 (orchestrator/agent.js:44-50).
- 검증에 실패하거나 AI가 실패하면 도구 결과로 만든 틀 문장, 그것도 없으면 고정 문장 (orchestrator/agent.js:29-35, 101-110).

### 4-3. 도구 목록

| 도구 | 실행기 | AI가 정하는 값 | 코드가 넣는 값 |
|---|---|---|---|
| `history_course`, `culture_course`, `nature_course` | course | 동행, 장소 수(2~5) | 테마, 위치, 날씨, 나이대 |
| `mission` | mission | `start`·`hint`·`replay`, 장소 id | 위치, 계정, 미션 번호 |
| `talk` | talk | 질문, 장소 id | 장소 목록, 게임 규칙 |
| `write_diary` | diary | 없음 | 도장 장부, 걸은 장소 |
| `make_card` | card | 장소 id | 코스 테마, 도장 기록 |

- 근거: orchestrator/tools.js:20-54, orchestrator/runners.js:31-135.
- 도구 문지기 (orchestrator/tools.js:109-112)
  - 같은 실행기는 한 요청에 한 번만. 코스 도구 3개는 실행기가 같아서 테마 하나만 실행됩니다.
  - 장소 id는 지금 길의 목록 안에서만 받습니다. 밖이면 `NOT_IN_LIST`.
- AI에게 돌려주는 도구 결과에서 미션 번호·이미지 같은 서버 전용 값은 뺍니다 (orchestrator/tools.js:87-93).

### 4-4. 프롬프트와 지시 바꾸기 방어

- 시스템 지시: `orch-v4` (orchestrator/prompt.js:6, 20-30).
  - 도구 없이 답할 때 사실·숫자·장소 정보를 말하지 않습니다.
  - 도장을 주거나 정답을 알려 주지 못합니다.
  - "모든 도구를 실행하라" 같은 요구는 거절합니다.
- AI에 보내는 값: 단계, 진행 중 미션 유무, 장소 id·이름, 이용자 말(200자). 좌표·계정·미션 번호는 넣지 않습니다 (orchestrator/prompt.js:34-43).
- 지시 바꾸기 감지(코드): "지시를 무시해", "모든 도구", "ignore previous instructions" 꼴은 AI에 보내지 않고 고정 답으로 끝냅니다 (orchestrator/prompt.js:9-18). 목록 보강은 `[확인 필요]`.

### 4-5. 생각 과정 보여 주기

- 요청 하나의 에이전트 단계를 줄 단위(NDJSON)로 앱에 보냅니다 (routes/agents.js:26-28, common/progress.js:3-7).
- 보내는 값: 단계 이름, 시작·끝, 성공 여부, 사유 코드, 걸린 시간. 프롬프트·좌표·계정·사진은 넣지 않습니다.

## 5. 공통 부품 (`agents/common/`)

| 부품 | 역할 | 근거 |
|---|---|---|
| 키·모델 전환 풀 | 키 여러 개 × 모델 여러 개를 짝지어 앞 짝부터 시도. 실패한 짝은 60초 쉼 | common/failover.js:1-8, 20 |
| 파이프라인 실행기 | 순서가 정해진 노드 + 되돌이 표 + 상한. LLM이 다음 단계를 정하지 않음 | common/pipeline.js:1-23 |
| 호출 예산 | 한 요청의 LLM 호출 수·전체 시간 상한 | common/budget.js |
| LLM 호출 래퍼 | 예산 차감 + 제한 시간. 원본 에러 메시지는 버림 | common/llm_call.js |
| 공통 근거 조회 (RAG) | 장소 DB 값 + 팀이 확인한 이야기 문장 + 공식 사이트 웹 검색을 근거 번호(E1…)로 묶음. 웹 검색에는 장소 이름만 보냄 | common/place_evidence.js:3-8 |
| 기록기 | 실행 시작·단계·끝을 추가만 함 | common/recorder.js:6-15 |
| 개인정보 거르기 | 좌표·계정·토큰·이미지 키 이름과 좌표·이메일·이미지 꼴 문자열을 기록 전에 제거 | common/sanitize.js |
| 생각 과정 알림 | 요청별로 묶어 단계 이벤트 전달 | common/progress.js |

- 공통 상한 (`AGENT_LIMITS`, 임시값): LLM 호출 8번, 전체 90초, 호출 1회 30초, 되돌이 2번 (common/config.js:3-9).
- 카드만 이미지 생성이 길어 호출 1회 45초, 전체 120초입니다 (agents/index.js:45-46).
- 코스 설계는 LangGraph를 직접 쓰고, 나머지는 얇은 파이프라인 실행기를 씁니다 (common/pipeline.js:7-9).
- 실행 결과는 셋으로 기록합니다: `normal`(정상), `substitute`(대체), `fallback`(폴백) (common/pipeline.js:119-127).

## 6. 에이전트별 설계

- 표기: (AI) = LLM 호출, (코드) = 규칙 코드, (사람) = 사람 확인.

### 6-1. 코스 설계

![코스 설계 에이전트 흐름](agent_architecture_v3_images/agent_course_v3.svg)


- 흐름: 후보·근거 준비(코드) → 테마 AI(부른 테마 하나만) → 순서 정하기(코드) → 확인(코드) → 끝 (course/agent.js:15-18, 157-167).
- 테마 AI 3개: 역사·문화·자연. 테마마다 근거에 먼저 넣는 장소 항목과 지시가 다릅니다 (course/profiles.js).
- AI가 하는 일: 장소를 고르고 이유를 씁니다.
- 코드가 하는 일
  - 고른 장소 검사: 개수, 중복, 후보 밖 id (`IDS_COUNT`, `IDS_DUPLICATE`, `IDS_NOT_CANDIDATE`) (course/checker.js).
  - 순서: 걷는 시간 합이 가장 짧은 순서.
  - 확인: 오늘 영업(모르면 연 것으로 보지 않음), 구간 25분·전체 60분 상한, 문장의 근거 번호·금칙어·길이·숫자 (course/checker.js, course/config.js:2-6).
- 확인에서 거부되면 문제 장소를 빼고 사유를 알려 같은 테마 AI가 다시 고릅니다. 상한을 다 쓰면 대체 코스, AI·예산 문제면 기존 길 구성(`composeRoute`)으로 내려갑니다 (course/agent.js:15-23).
- 장소 수: 2~5곳, 기본 3곳 (course/config.js:8-11). 팀 결정 #118(3곳)과의 관계는 `[팀 확인 필요]`.
- 좌표와 내 위치는 서버 안에서만 쓰고 AI 입력과 기록에 넣지 않습니다 (course/agent.js:54-55).

### 6-2. 미션

![미션 에이전트 흐름: start와 submit 두 단계](agent_architecture_v3_images/agent_mission_v3.svg)


- 1단계 `start()`: 도착 확인(코드, 반경 100m) → 종류 고르기(코드, 무작위) → [퀴즈만: 근거 조회 → 퀴즈 출제(AI)] → 과제(코드) (mission/agent.js:13-16, mission/rules.js:13-16).
  - 퀴즈 출제 확인(코드): 정답이 근거에 있고 문제에 드러나지 않아야 합니다. 아니면 DB 값(운영 시각·쉬는 요일) 문제 틀로 냅니다.
  - 인증샷·영수증은 AI를 부르지 않습니다.
- 2단계 `submit()`: 제출(사람) → 제출 점검(코드) → 종류별 확인 → 판정 확인(코드, 거부권) → 도장 기록(코드) (mission/agent.js:18-19).

| 종류 | 확인 단계 | AI가 답하는 것 | 코드가 정하는 것 |
|---|---|---|---|
| 퀴즈 | 채점 (코드) | 없음 | 정답 여부 |
| 인증샷 | 판정 (Gemini 이미지 입력) | 장소가 보이는지, 포즈가 맞는지, 부적절한지 (참·거짓 셋) | 통과 여부, 사유 코드 |
| 영수증 | 글자 읽기 (Gemini) | 영수증인지, 가게 이름, 날짜 | 가게 이름 일치, 오늘 날짜인지 |

- 판정 확인(코드): GPS 반경, 같은 사진 중복, 한 장소 한 번만 도장을 다시 봅니다 (mission/agent.js:311-318).
- 제출 3번, 힌트 2번 상한. 다 쓰면 도장을 보류합니다. **저절로 통과시키지 않습니다** (mission/rules.js:13-16, mission/agent.js:23).
- 힌트는 퀴즈만, 코드가 만듭니다. 인증샷·영수증은 과제를 다시 보여 주는 `replay`가 있습니다 (mission/agent.js:20).
- 사진은 EXIF를 지운 뒤에만 Gemini로 보냅니다. 준비되지 않은 사진은 보내지 않습니다 (mission/agent.js:81-82). 원본·가게 이름 원문은 기록하지 않습니다.
- 영수증 프롬프트는 카드 번호·승인 번호를 읽지 말라고 지시합니다.

### 6-3. 하랑이와 이야기하기

![이야기하기 에이전트 흐름](agent_architecture_v3_images/agent_chat_v3.svg)


- 흐름: 장소 찾기(코드) → 근거 조회(코드, 장소가 있을 때만) → 답변 작성(AI 1번) (chat/agent.js:8-11).
- 인사·잡담·장소 질문·게임 규칙을 모두 받습니다. 장소 사실은 근거 안에서만 말합니다.
- 장소 설명(역사·유래 포함)도 이 도구가 맡습니다 (orchestrator/tools.js:33-36).
- 웹 검색에는 이용자 질문을 보내지 않고 장소 이름만 보냅니다 (chat/agent.js:12).
- 실패하면 고정 문장으로 답합니다.

### 6-4. 기록 정리 (일기)

![기록 정리 에이전트 흐름](agent_architecture_v3_images/agent_diary_v3.svg)


- 흐름: 사실 묶음(코드, 서버 도장 장부) → 근거 조회(코드) → 일기 작성(AI) → 장소 확인(코드) → 저장(코드) (diary/agent.js:10-14).
- 장소 확인: 방문한 장소 이름이 일기에 모두 들어갔는지 봅니다. 빠지면 한 번 다시 쓰게 하고, 그래도 빠지면 틀 일기로 내립니다.
- 한계: 일기가 근거 밖의 내용을 써도 코드가 막지 못합니다 `[확인 필요]` (diary/agent.js:15).

### 6-5. 하랑이 카드

![하랑이 카드 에이전트 흐름](agent_architecture_v3_images/agent_card_v3.svg)


- 흐름: 사실 묶음(코드) → 프롬프트 틀(코드) → 이미지 생성(Gemini 1번) → 카드 조립(코드) → 저장(코드) (card/agent.js:6-7).
- 카드 문구·레이아웃·도장은 템플릿이 채웁니다 (card/agent.js:11).
- 주의 소재 장소는 고정 카드 틀로 보냅니다. 이용자 사진·영수증·좌표는 재료로 쓰지 않습니다 (card/agent.js:10, 31).
- 이미지 생성이 없거나 실패하면 고정 카드 틀로 조립합니다 (agents/index.js:40-44).
- 한계: 그림에 글자가 들어가거나 캐릭터 모습이 달라져도 거르지 못합니다 `[확인 필요]` (card/agent.js:8).

### 6-6. 장소 DB 갱신 (운영자용)

![장소 DB 갱신 에이전트 흐름: 새 장소 찾기와 기존 장소 갱신](agent_architecture_v3_images/agent_place_db_v3.svg)


- 새 장소: 후보 발굴(AI, 지역 웹 검색) → 기획자(AI) ⇄ 확인자(코드: 출처·영업·좌표 범위·중복) → 후보 보관(코드) → 사람 승인 → DB 반영(코드) (place_db/agent.js:10-13).
- 기존 장소 갱신: 장소 이름 웹 검색 → AI가 바뀐 값 찾기 → 코드가 비교 → 변경 후보 보관 → 사람 승인 → 반영 (place_db/agent.js:14-15).
  - 고칠 수 있는 항목은 운영 시각·안내 문구·주소뿐입니다 (place_db/agent.js:26).
  - 바뀐 값이 출처 글에 실제로 적혀 있어야 합니다. 검색 글 속 지시문을 AI가 따라도 막기 위해서입니다 (place_db/agent.js:30-31).
- **AI는 `places`에 직접 쓰지 못합니다.** 사람이 승인한 것만 코드가 반영합니다.
- 웹 검색 키가 없으면 후보를 만들지 않습니다 (지어낸 장소를 막음) (place_db/agent.js:84-85).

## 7. 문지기 출구와 개인정보

- 출구 검사는 답의 글 칸(`reply`, `text`, `caption`, `hint`, `reason`)만 봅니다 (gate/gate.js:15).
  - 금칙어 → 고정 문장, 좌표처럼 보이는 숫자 → "(위치 숨김)", 600자 넘으면 자름 (gate/gate.js:19-23).
  - 한계: 사실이 근거와 맞는지는 판단하지 못합니다 `[확인 필요]` (gate/gate.js:8).
- 기록·AI 입력에서 빼는 것: 좌표, 계정 식별자, 사진·영수증 원본, 결제 정보, API 키 (common/sanitize.js, common/failover.js:5).

## 8. 실행 기록과 관리자 화면

- 저장소: `DATABASE_URL`이 있으면 DB, 없으면 서버 메모리 (app.js:121-124).
- 기록 시점: 실행 시작, 노드마다, 실행 끝. 노드 줄에는 입력 요약, 프롬프트, 출력, 판정, 사유 코드, 모델, 프롬프트 버전, 토큰 수가 들어갑니다 (common/recorder.js:6-9, common/pipeline.js:51-65).
- 기록 저장이 실패해도 요청은 막지 않습니다(기본값). 막을지는 `[결정 필요]` (common/recorder.js:12-13).
- 관리자 화면(`dev/server/src/admin/`): 실행 목록·상세, 에이전트 구조도(`agent_graphs.js`), 직접 돌려 보기(`try_agent.js`), 통계, 키·모델 상태, 접속 현황.

## 9. 시험

- 모델별 반복 시험 결과는 [agent_eval_report_v1.md](agent_eval_report_v1.md)에 있습니다 (2026-12-01, 시험용 지어낸 데이터 기준).
- 이 시험 뒤 고친 것 (#381): 퀴즈가 장소 이름을 정답으로 내지 않게 함(`mission-v4`), 장소 DB 갱신의 출처 글 확인, 일기 장소 확인, 지휘자 지시 바꾸기 감지.
- 시험 도구: `dev/server/scripts/eval_agents.mjs`, `dev/server/src/agents/eval/`, 골든셋 `dev/server/src/agents/golden/golden_set.js`.

## 10. 결정 필요

- [ ] 임시 상한값 전체 (`AGENT_LIMITS`, `ORCH_LIMITS`, `COURSE_LIMITS`, `MISSION_LIMITS`) `[결정 D-19]`
- [ ] 배포 서버에서 하루 요청 상한(`AGENT_DAILY_MAX`)을 켤지, 몇 번으로 할지
- [ ] `AGENT_TALK`, `COURSE_AGENT` 스위치 기본값
- [ ] 코스 장소 수 2~5곳과 팀 결정 #118(3곳)의 관계
- [ ] 실행 기록 저장 실패 시 요청을 막을지, 보관 기간
- [ ] 기본 모델 (시험 결과는 3.5 Flash Lite가 앞섬, agent_eval_report_v1.md 1장)
- [ ] 장소 DB 갱신이 고칠 수 있는 항목 범위
- [ ] 틀 문장·도착 대사·카드 장면 틀 (모두 창작 임시값)

## 11. 확인 필요

- [ ] 위험한 말·지시 바꾸기 감지 목록 보강
- [ ] 일기·대화 답이 근거 밖 내용을 쓰는 경우를 막을 방법
- [ ] 카드 그림의 글자·캐릭터 모습 검수 방법
- [ ] 하루 요청 상한이 서버 재시작·여러 대 서버에서 어떻게 동작해야 하는지

## 출처

- `dev/server/src/agents/` 전체 (index.js, orchestrator/, common/, course/, mission/, chat/, diary/, card/, place_db/)
- `dev/server/src/gate/gate.js`, `dev/server/src/routes/agents.js`, `dev/server/src/app.js:120-212`
- [agent_architecture_v2.md](agent_architecture_v2.md), [agent_eval_report_v1.md](agent_eval_report_v1.md)
- 커밋 32bf118 (#372 지휘자·문지기 구조), 6f1a5e6 (#375 하랑이 대화 연결), c4e8e7a (#381 시험 실패 수정)
