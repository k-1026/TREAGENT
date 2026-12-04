# plan/ — 기획

서비스를 **무엇으로, 누구에게, 어떻게** 만들지 정한 문서를 둡니다. 리서치(`research/`)에서 찾은 근거를 기획안·명세로 옮기고, 개발(`dev/`)은 이 폴더의 명세를 따라 만듭니다.

## 처음 읽는 순서

1. [대프리카 히든 퀘스트 기획안](daeprica_hidden_quest_plan.md): 서비스 전체 그림. "방향 변경" 절부터 읽습니다 (퀘스트 → 길(코스)로 용어 변경).
2. [고객 전략](treagent_customer_strategy_v1.md): 고객 문제·페르소나·고객 여정·수익화 ([시각화 html](treagent_customer_strategy_visualization_v1.html))
3. [기능·기술·담당 명세 v1](spec/treagent_tech_spec_v1.md): 기능 목록, 역할 7개, MVP 범위(중구)
4. [에이전트 구조 설계 v3](spec/agent_architecture_v3.md): 지금 서버 코드 기준 AI 구조
5. [설계서](spec/treagent_design_docs_v1.html): 아키텍처·AI·화면·DB·API 설계 도면

## 그림으로 보기

<table><tr><td align="center"><img src="treagent_planning_doc_v1_images/service_matrix.svg" width="380" alt="서비스 매트릭스"><br><sub>서비스 매트릭스</sub></td><td align="center"><img src="treagent_planning_doc_v1_images/journey_map_v2.svg" width="380" alt="고객 여정 v2"><br><sub>고객 여정 v2</sub></td></tr>
<tr><td align="center"><img src="treagent_planning_doc_v1_images/bm_canvas.svg" width="380" alt="BM 캔버스"><br><sub>BM 캔버스</sub></td><td align="center"><img src="treagent_planning_doc_v1_images/market_funnel.svg" width="380" alt="시장 깔때기"><br><sub>시장 규모 깔때기</sub></td></tr></table>

- 그림 출처: [기획서 v1](treagent_planning_doc_v1.md) (`treagent_planning_doc_v1_images/`)

![에이전트 전체 구조 v3](spec/agent_architecture_v3_images/agent_overall_v3.svg)

- AI 에이전트 전체 구조 v3 ([설계 문서](spec/agent_architecture_v3.md))

## 기획 문서

| 문서 | 내용 |
|---|---|
| [daeprica_hidden_quest_plan.md](daeprica_hidden_quest_plan.md) | 기획안 (여름 우선, 후속 계절은 검토). 트랙 2종, 세계관, 수익 방향 |
| [treagent_planning_doc_v1.md](treagent_planning_doc_v1.md) | 기획서 v1 (그림은 `treagent_planning_doc_v1_images/`) |
| [treagent_planning_summary_v1.html](treagent_planning_summary_v1.html), [v2](treagent_planning_summary_v2.html) | 기획 요약 html |
| [treagent_customer_strategy_v1.md](treagent_customer_strategy_v1.md) | 고객 문제·페르소나·고객 여정·수익화 (본문 v4) |
| [storyboard_decision_summary_v1.md](storyboard_decision_summary_v1.md) | 스토리보드 결정 요약 |
| [app_mockup_gap_check_v1.md](app_mockup_gap_check_v1.md) | 목업과 실제 앱의 차이 점검 |

## 코스 데이터

| 문서 | 내용 |
|---|---|
| [course_candidates_jung_v1.md](course_candidates_jung_v1.md) | 중구 테마별 코스 후보 113개 (역사 50 · 문화 50 · 자연 13) |
| [course_cards_history_v1.md](course_cards_history_v1.md), [culture](course_cards_culture_v1.md), [nature](course_cards_nature_v1.md) | 테마별 코스 카드 ([엑셀](course_cards_jung_v1.xlsx)) |
| [course_data_decision_proposal_v1.md](course_data_decision_proposal_v1.md) | 코스·장소 데이터 결정 제안서 |

- 코스 후보는 `dev/supabase/inputs/course_candidates_v1.csv`와 `seed_course_candidates.sql`로 DB에 들어갑니다.

## 기능·기술 설계 (`spec/`)

| 묶음 | 문서 |
|---|---|
| 전체 명세 | [treagent_tech_spec_v1.md](spec/treagent_tech_spec_v1.md) |
| AI 에이전트 | [agent_architecture_v1](spec/agent_architecture_v1.md) → [v2](spec/agent_architecture_v2.md) (구현 전 제안) → [**v3**](spec/agent_architecture_v3.md) (현재 구현), 그림은 `agent_architecture_v*_images/` |
| 코스 설계 에이전트 | [course_agent_design_v1.md](spec/course_agent_design_v1.md) |
| 하랑이 대화로 오늘의 길 | [설계 v1](spec/harangi_talk_today_design_v1.md) → [v2 (지휘자 연결)](spec/harangi_talk_today_design_v2.md) → [**v3** (위치 바꾸기·여행 알림)](spec/harangi_talk_today_design_v3.md), [구현 계획](spec/harangi_talk_today_plan_v1.md) |
| 여행·방문·완주 | [설계 초안 v1](spec/trip_visit_design_v1.md), [결정 요청 v1](spec/trip_visit_decision_request_v1.md) |
| 서비스 동작 | [service_simulation_v1.md](spec/service_simulation_v1.md): 날씨·시각에 따른 모드와 코스 |
| 점검·평가 | [에이전트 모델별 반복 시험 결과](spec/agent_eval_report_v1.md), [기능별 병렬 점검 루프 설계](spec/parallel_feature_check_v1.md) |
| 사업 연동 | [travel_agency_supply_v1.md](spec/travel_agency_supply_v1.md): 여행사가 우리 길을 상품에 넣는 방법 |

## 설계서 (`spec/treagent_design_docs_v1.html`)

[treagent_design_docs_v1.html](spec/treagent_design_docs_v1.html): 피그마처럼 캔버스를 움직이며 보는 html 설계서입니다 (2026-12-03 작성, #559로 `presentation/20261203/`에서 옮김). 5개 설계서로 나뉩니다.

| 설계서 | 프레임 | PDF |
|---|---|---|
| 시스템 아키텍처 | ARCH-00 C4 컨텍스트, 01 전체 구성도, 02 계층, 03 앱 모듈, 04 서버 모듈, 05 AI 에이전트, 06 배포·운영, 07 관리자 웹 | [arch](spec/treagent_design_docs_arch_v1.pdf) |
| AI 아키텍처 | AI-01 전체 구조, 02 도구 8개 명세, 03 지휘자 흐름, 도구별 설계, 장소 DB 갱신 | [ai](spec/treagent_design_docs_ai_v1.pdf) |
| 화면설계서 | SCR-00 화면 보드, 01 IA, 02 플로우차트, 03 화면 흐름도, 04 화면 목록 25개, 05 관리자 웹 | [scr](spec/treagent_design_docs_scr_v1.pdf) |
| DB 설계서 | DB-01 ERD 전체 (테이블 28개, 도메인 5개), 도메인별 ERD | [db](spec/treagent_design_docs_db_v1.pdf) |
| 인터페이스(API) 설계서 | API 지도·공통 규칙, 시퀀스 다이어그램, 엔드포인트별 명세 | [api](spec/treagent_design_docs_api_v1.pdf) |

- 같은 내용의 pptx: `spec/treagent_design_docs_v1.pptx` (60장). PDF·pptx는 그림이라 글자를 고치려면 html을 고친 뒤 다시 내보냅니다.
- 앱 화면 캡처는 `spec/treagent_design_docs_v1_images/`, AI 흐름 그림은 `spec/agent_architecture_v3_images/`를 불러옵니다.
- 아키텍처 도면 6개는 SVG로 옮겨 `dev/images/`에 두고 루트 README에서 씁니다.

## 발표 피드백 (`feedback/`)

| 문서 | 내용 |
|---|---|
| [20261113_presentation_feedback_v1.md](feedback/20261113_presentation_feedback_v1.md) | 11/13 중간 발표 피드백 통합 정리 |
| [20261113_external_feedback_v1.md](feedback/20261113_external_feedback_v1.md) | 11/13 외부 피드백 원문 |
| [20261118_pitch_followup_eval_v4.md](feedback/20261118_pitch_followup_eval_v4.md) | 11/18 후속 발표 평가 (최신 v4, 이전 v1~v3). 수익 방향 결정(5-2장) 포함 |

## 팀 운영

| 문서 | 내용 |
|---|---|
| [team_roles_v1.md](team_roles_v1.md) | 역할 분담 (2026-11-13 합의) |
| [todo_des_con_v1.md](todo_des_con_v1.md) | DES·CON·PM·AI 대사·FE 화면 할 일 (11/17 기준) |
| [workflow_status_v1.html](workflow_status_v1.html) | 기획·개발 워크플로우 현황 보드 |

## 규칙

- 새 버전은 새 파일(`_v2`)로 만들고 이전 버전은 남깁니다. 표의 **굵은 글씨**가 최신입니다.
- 사실 문장에는 근거 파일을 붙이고, 팀이 정할 일은 문서의 `결정 필요`에 모읍니다.
- 폐기한 기획은 `archive/rejected/`로 옮깁니다.

## 출처

- 이 폴더 문서들의 제목 (2026-12-04 `git ls-files plan/`)
- 코스 데이터 연결: `dev/supabase/README.md`
