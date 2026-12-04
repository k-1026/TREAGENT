# research/ — 리서치

기획의 **근거**를 모으는 폴더입니다. 대구 지역·장소 조사, 비슷한 사례와 경쟁사, 이용자 문제(페인포인트), 시장 규모와 사업 모델 근거를 둡니다. 확인한 사실에는 출처를, 확인하지 못한 것에는 `[확인 필요]`·`[미검증]`을 붙입니다.

<table><tr><td align="center"><img src="../plan/treagent_planning_doc_v1_images/journey_map_v2.svg" width="380" alt="고객 여정 v2"><br><sub>고객 여정 v2 (VOC 52건)</sub></td><td align="center"><img src="../plan/treagent_planning_doc_v1_images/market_funnel.svg" width="380" alt="시장 규모"><br><sub>시장 규모 TAM·SAM·SOM</sub></td></tr></table>

- 그림: [기획서 v1](../plan/treagent_planning_doc_v1.md)이 이 폴더의 조사를 정리한 그림 (`plan/treagent_planning_doc_v1_images/`)

## 처음 읽는 순서

1. [painpoint/journey_map_v2.md](painpoint/journey_map_v2.md): 1박 2일 대구 혼행객의 고객 여정 (VOC 52건 기준)
2. [benchmark_compare_v1.md](benchmark_compare_v1.md): 우리 프로젝트와 비슷한 사례 비교
3. [bm/market_size_pnl_v1.md](bm/market_size_pnl_v1.md): 시장 규모(TAM·SAM·SOM)와 길 생성 손익

## 대구·중구 장소 조사

| 문서 | 내용 |
|---|---|
| [keyword_map.md](keyword_map.md) | 대구 관광 브랜드 키워드 맵 |
| [daegu_city_history_v1.md](daegu_city_history_v1.md) | 대구 도시 연혁과 통계 교차 확인 |
| [daegu_nunggeum_research_v1.md](daegu_nunggeum_research_v1.md), [nunggeum_source_check_v1.md](nunggeum_source_check_v1.md) | 대구 능금 조사와 출처 검증 (하랑이 모티프 근거) |
| [daegu_10mi_nakjakmandu_v1.md](daegu_10mi_nakjakmandu_v1.md) | 대구 10미와 납작만두 |
| [summer_place_pool_v1.md](summer_place_pool_v1.md), [summer_place_facts_v1.md](summer_place_facts_v1.md) | 여름 장소 후보 풀과 사실 확인표 |
| [place_course_data_jung_v1.md](place_course_data_jung_v1.md) | 중구 장소 운영·날씨 적합 표와 날씨별 코스 후보 |
| [place_corpus_jung_v1.md](place_corpus_jung_v1.md) | 중구 장소 이야기 코퍼스 (하랑이 대화의 근거, RAG용) |
| [course_cards_jung_v1.md](course_cards_jung_v1.md) | 중구 코스 카드 16개 (테마·날씨별) |
| [food_spots_jung_v1.md](food_spots_jung_v1.md) ([csv](food_spots_jung_v1.csv)) | 중구 코스 주변 밥집·간식집 (대구푸드 공식 목록 기준) |
| [tourism_data/tourism_data_jung_v7.xlsx](tourism_data/tourism_data_jung_v7.xlsx) | 중구 관광 장소·맛집·카페·연극 정리. **DB 장소 시드의 원천** |

- 장소 조사 결과는 `dev/supabase/inputs/`의 CSV와 `migrations/seed_*.sql`로 DB에 들어갑니다.

## 사례·경쟁 조사

| 문서 | 내용 |
|---|---|
| [benchmark_similar_cases_v1.md](benchmark_similar_cases_v1.md), [benchmark_compare_v1.md](benchmark_compare_v1.md) | 유사 사례 벤치마킹과 비교표 |
| [daegu_history_tour_cases.md](daegu_history_tour_cases.md) | 대구 역사 관광 콘텐츠와 타 지역 사례 |
| [overseas_benchmark_cases.md](overseas_benchmark_cases.md) | 해외 관광 사업 사례 |
| [personalization_cases.md](personalization_cases.md) | 개인화 콘텐츠 생성 사례 (관광 외) |
| [stamp_tour_operator_sources.md](stamp_tour_operator_sources.md) | 지자체·공공 스탬프 투어 운영 사례 원문 확인 |
| [valuechain/](valuechain/README.md) | 스탬프 투어 밸류체인: 공공 운영 사례 6곳, 상용 솔루션 3곳 비교, 병목·기회 분석 |

### 기업·기관 (`company/<이름>/`)

각 폴더에 `onepager.md`(한 장 요약)와 `sources.md`(출처)가 있습니다.

| 폴더 | 대상 |
|---|---|
| [kh_promotion/](company/kh_promotion/onepager.md) | 국가유산진흥원 |
| [eventus/](company/eventus/onepager.md) | 이벤터스 |
| [qrstp/](company/qrstp/onepager.md) | 큐알스탬프 |
| [questour/](company/questour/onepager.md) | 퀘스투어 |
| [kakao_gotgot/](company/kakao_gotgot/onepager.md) | 카카오 (공시·IR·보도자료 정리, 가치사슬) |

## 이용자 문제 (`painpoint/`, `data/`)

| 문서 | 내용 |
|---|---|
| [painpoint/candidates.md](painpoint/candidates.md) | 페인포인트 후보 (VOC 분류 결과) |
| [painpoint/voc_classified.csv](painpoint/voc_classified.csv) | 분류한 VOC 원본 |
| [painpoint/journey_map_v2.md](painpoint/journey_map_v2.md) ([html](painpoint/customer_journey_map_v1.html), 이전 [v0](painpoint/journey_map.md)) | 고객 여정 지도 |
| [painpoint/persona_simulation_v1.md](painpoint/persona_simulation_v1.md) | 페르소나가 하루를 따라가며 겪는 문제 시뮬레이션 |
| [data/](data/README.md) | 리뷰 데이터 원본·분석·차트와 새 데이터 등록 방법 |

## 시장·사업 모델 (`bm/`)

| 문서 | 내용 |
|---|---|
| [bm_canvas_v2.md](bm/bm_canvas_v2.md) (이전 [v1](bm/bm_canvas_v1.md)) | BM 캔버스 12블록 |
| [vpc_v2.md](bm/vpc_v2.md) (이전 [v1](bm/vpc_v1.md)) | 가치 제안 캔버스: 사용자(혼행객)와 지불자 |
| [market_size_pnl_v1.md](bm/market_size_pnl_v1.md) | 시장 규모(TAM·SAM·SOM)와 길 생성 손익 |
| [jung_summer_tam_sam_som_v3.md](bm/jung_summer_tam_sam_som_v3.md) | TAM·SAM·SOM 근거 v3 |
| [jung_summer_som_unit_economics_v3.md](bm/jung_summer_som_unit_economics_v3.md) (이전 [v2](bm/jung_summer_som_unit_economics_v2.md)) | 이용자 규모와 지자체 계약 매출 |
| [jung_summer_simulation_v2.md](bm/jung_summer_simulation_v2.md) (이전 [v1](bm/jung_summer_simulation_v1.md)) | 사업 시뮬레이션 (인건비·토큰·T맵·서버 포함 3년) |
| [jung_summer_experience_pricing_pnl_v2.md](bm/jung_summer_experience_pricing_pnl_v2.md) | 시장·단가·손익 근거 |
| [jung_som_model_v1.xlsx](bm/jung_som_model_v1.xlsx), [jung_som_inputs_v1.csv](bm/jung_som_inputs_v1.csv), [jung_visitor_yoy_v1.csv](bm/jung_visitor_yoy_v1.csv) | 계산 시트, 입력값, 방문자 증감률 |
| [jung_som_howto_v1.md](bm/jung_som_howto_v1.md), [jung_summer_ppt34_supplement_v1.md](bm/jung_summer_ppt34_supplement_v1.md) | 빈칸 채우는 방법, 발표 3·4장 보완 조사 |
| [redteam_log_v1.md](bm/redteam_log_v1.md), `redteam/` | 레드팀 검증 (고객·경쟁사·투자자 관점) |
| [jung_summer_business_model_v1.md](jung_summer_business_model_v1.md) | 중구 여름 코스 파일럿 사업 모델 근거 |

## 아이디어·크리에이티브

| 문서 | 내용 |
|---|---|
| [daegu_2030_service_ideas_v2.md](daegu_2030_service_ideas_v2.md), [daegu_differentiation_ideas.md](daegu_differentiation_ideas.md) | 대구 2030 대상 AI 에이전트 서비스 아이디어 |
| `creative/` | 크리에이티브 트랙 초안: [캠페인 기획](creative/campaign_plan.md), [시나리오](creative/scenario.md), [스토리 소재](creative/story_seeds.md), [시각 규칙](creative/visual_rules.md), [감정 키워드](creative/emotion_keywords.md), [채점 기준](creative/rubric.md) |

## 규칙

- 수치에는 출처와 기준 연도를 함께 적습니다. 목표 숫자는 쓰지 않습니다.
- 출처는 실제로 열어 본 주소나 파일만 적습니다. 검색 요약만 보고 인용하지 않습니다.
- 기업·기관 조사는 `company/<이름>/` 안에 `onepager.md`, `sources.md`로 둡니다.
- 새 자료는 [archive/metadata.csv](../archive/metadata.csv)에 등록합니다.

## 출처

- 이 폴더 문서들의 제목과 파일 목록 (2026-12-04 `git ls-files research/`)
- 규칙: `CLAUDE.md` "기본 원칙", "파일명 기준"
