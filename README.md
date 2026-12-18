<div align="center">

<img src="logo/title_logo_final.png" alt="대프리카 히든 퀘스트 타이틀 로고" width="420">

# 🐿️ 대프리카 히든 퀘스트 (가칭)

**날씨에 맞춰 대구 중구의 걷는 길을 골라 주고, 하랑이와 대화하며 도장을 모으는 AI 에이전트 여행 앱**

[![contributors](https://img.shields.io/github/contributors/k-1026/TREAGENT?style=flat-square)](https://github.com/k-1026/TREAGENT/graphs/contributors)
[![pull requests](https://img.shields.io/github/issues-pr/k-1026/TREAGENT?style=flat-square)](https://github.com/k-1026/TREAGENT/pulls)
[![last commit](https://img.shields.io/github/last-commit/k-1026/TREAGENT/dev?style=flat-square&label=last%20commit%20(dev))](https://github.com/k-1026/TREAGENT/commits/dev)

[웹 앱](https://treagent-web.vercel.app) · [관리자 웹](https://treagent-production.up.railway.app/admin) · [시연 영상](#시연-영상) · [설계서](plan/spec/treagent_design_docs_v1.html) · [자료 목차](https://k-1026.github.io/TREAGENT/) · [개발 로그](dev/dev_log_v1.md)

</div>

## 덥고, 문이 닫혀 있고, 줄이 깁니다

- 🌡️ 대구의 6~8월 평균기온은 **25.5°C**로 전국 평년(23.7°C)보다 **1.8°C** 높고, 여름은 **130일**로 전국 평균보다 **12일** 깁니다. 연간 폭염일수 평년은 **27.6일**입니다.
- 🚪 지도 리뷰·블로그에서 모은 불만·요청 **52건** 중 **10건**이 휴관·공사·운영 변경, **13건**이 대기·혼잡이었습니다. 가 보니 내부 수리로 휴관 중이었다는 식의 **헛걸음**이 나옵니다.
- 🗺️ 중구 방문 장소 48곳 가운데 영업시간을 아는 곳은 **17곳(35%)** 뿐이라, 규칙만으로는 헛걸음을 다 막지 못합니다.

<sub>숫자와 출처는 [기획 배경](#기획-배경)에 있습니다.</sub>

## 대프리카 히든 퀘스트는 이렇게 풉니다

> **하랑이에게 말 한마디 하면, AI 에이전트가 오늘 날씨와 운영 상태에 맞는 길을 고르고 코드가 다시 확인합니다.**

- **지휘자 1개 + 에이전트 5종** · 하랑이(지휘자)가 말을 듣고 코스 설계·미션·이야기하기·기록 정리·하랑이 카드를 도구처럼 부릅니다. 장소 DB 갱신은 운영자가 따로 돌립니다
- **믿을 수 있게** · AI는 고르고 쓰고, 코드가 거부권을 가집니다. 순서·영업시간·걷는 시간·도장·채점은 코드가 정하고, 점수·도장을 바꾸는 AI 도구는 없습니다
- **앱 1개 + 웹 1개** · 이용자용 [웹 앱](https://treagent-web.vercel.app)(Expo, 폰·웹), 팀이 장소 상태와 AI 실행을 점검하는 [관리자 웹](https://treagent-production.up.railway.app/admin)
- **팀·기간** · 팀 TREAGENT · AX 크리에이티브 트랙 (콘텐츠 & 뷰티) · 2026-11-03 ~ 2026-12-04 · MVP 범위 **대구 중구** (2026-11-17 팀 결정)

## 시연 영상

그림은 영상 전체를 빨리 돌린 미리보기입니다. 누르면 전체 영상(mp4)이 열립니다.

| ① 전체 게임 흐름 | ② 실기기: 가입과 첫 이야기 | ③ 실기기: 여행 한 번 |
| :---: | :---: | :---: |
| [<img src="storyboard/harangi_video/game_full_v2_preview.webp" alt="전체 게임 영상 빨리보기: 가입, 방 꾸미기, 능금도장 메뉴까지 앱 전체 흐름" width="220">](storyboard/harangi_video/game_full_v2.mp4) | [<img src="storyboard/harangi_video/app_demo_signup_preview.webp" alt="실기기 영상 빨리보기: 회원가입과 이메일 인증 뒤 하랑이 첫 이야기" width="220">](storyboard/harangi_video/app_demo_signup_v1.mp4) | [<img src="storyboard/harangi_video/app_demo_trip_preview.webp" alt="실기기 영상 빨리보기: 하랑이 대화로 오늘의 길을 고르고 여행 지도, 도장, 미니 게임, 여행 카드, 3D 방까지" width="220">](storyboard/harangi_video/app_demo_trip_v1.mp4) |
| ▶ 51.8초 | ▶ 95.4초 | ▶ 4분 15초 |
| **④ 길찾기 시뮬레이션** | **⑤ 게임 화면** | |
| [<img src="storyboard/harangi_video/route_sim_preview.webp" alt="길찾기 시뮬레이션 영상 빨리보기" width="220">](storyboard/harangi_video/route_sim_v1.mp4) | [<img src="storyboard/harangi_video/game_screen_preview.webp" alt="게임 화면 영상 빨리보기" width="220">](storyboard/harangi_video/game_screen_v1.mp4) | |
| ▶ 33.0초 | ▶ 39.9초 | |

<details>
<summary><b>홍보 영상 7편</b></summary>

| 영상 | 내용 | 길이 |
|---|---|---|
| ▶ [게임 소개](storyboard/harangi_video/game_intro_v1.mp4) | 서비스와 게임 요소 소개 | 25.3초 |
| ▶ [게임 스토리 구조 (릴스)](storyboard/harangi_video/harangi_reels_v1.mp4) | 게임 스토리 흐름 | 30.0초 |
| ▶ [게임형 홍보 영상 v2](storyboard/game_ad/game_ad_v2.mp4) | 오늘의 길·미션을 하랑이 대화로 | 29.9초 |
| ▶ [하랑이 캐릭터 소개](storyboard/harangi_video/harangi_intro_v1.mp4) | 캐릭터 소개 | 18.1초 |
| ▶ [하랑이 광고 (FABLE)](storyboard/harangi_video/harangi_ad_fable_v1.mp4) · [SONNET A](storyboard/harangi_video/harangi_ad_sonnet_a_v1.mp4) · [SONNET B](storyboard/harangi_video/harangi_ad_sonnet_b_v1.mp4) | 캐릭터 광고 3종 | 27.6~29.9초 |
| ▶ [캐릭터 광고 v59](storyboard/character_ad/character_ad_v59.mp4) | 코드로 렌더한 캐릭터 광고, BGM v6 | 25.5초 |
| ▶ [하랑이 파자마 파티 춤](storyboard/harangi_video/harangi_pajama_party_v1.mp4) | 짧은 춤 영상. **주의**: 다른 사람의 쇼츠 안무를 참고했고 음악이 들어 있어 원작 사용 허가 확인 전 `[확인 필요]` | 12.5초 |

- 이전 전체 영상 [v1](storyboard/harangi_video/game_full_v1.mp4)(44.4초)도 남겨 두었습니다. 파자마 파티 춤(404×720)과 실기기 화면 녹화 2편(1080×2340)을 빼면 모두 1080×1920 세로 영상입니다 ([영상 목록](storyboard/harangi_video/README.md), `storyboard/game_ad/README.md`).
- 실기기 가입 영상의 아이디·이메일은 `***`로 가렸습니다. 외부 공개 허가 범위는 팀 확인 전입니다 `[확인 필요]`.
- GitHub README는 저장소 안 mp4를 바로 재생하지 않습니다. 화면에서 재생하려면 GitHub 웹 편집기에서 mp4를 끌어다 놓아 생긴 주소로 링크를 바꿉니다.

</details>

## 기획 배경

**대상** 1박 2일 일정 사이 여유 시간에 휴대폰으로 운영시간과 길을 확인하며 중구를 짧게 둘러보는 방문객 (가설), 그리고 코스를 운영·보고하는 지자체 관광부서·행사 대행사 (가설)

### 조사로 확인한 문제

| | 숫자로 본 현황 | 리뷰에 나온 말 (요약) |
| --- | --- | --- |
| **날씨** | 대구 6~8월 평균 25.5°C (전국 23.7°C), 여름 130일 (전국 118일), 폭염일수 평년 27.6일 (1991~2020) | 덥고 습하거나 바람·냉기 때문에 오래 머물기 어렵다 (VOC 4건) |
| **운영 변경** | 불만·요청 52건 중 휴관·공사·운영 변경 10건, 알아보기 단계에 8건 몰림. 영업시간을 아는 방문 장소 48곳 중 17곳(35%) | "선교사 주택 내부 수리로 휴관 중이었음" |
| **혼잡** | 대기·혼잡 13건 (가장 많음) | "포토존 1시간 줄서기" |
| **수요** | 대구 관광 방문자 2026 상반기 전년 동기 대비 +6.0%. 2024년 서문시장 83.6%, 동성로·중구 시내 76.9%가 방문 응답 (복수응답) | |

지도 리뷰 43건과 블로그 9건에서 불만·요청 52건을 분류했고, 세 가지 어려움이 나왔습니다: **덥고, 가 보니 닫혀 있고, 줄이 깁니다.** 첫 파일럿은 운영자가 상태를 직접 바꿔 확인할 수 있는 **운영 변경 → 대체 장소 → 진행 복구**에 집중합니다.

<sub>출처: 대구지방기상청 대구 기후변화 분석·기상청 여름철 기후분석(`plan/treagent_customer_strategy_v1.md` "대프리카 방문 동기" 절에서 인용), [voc_classified.csv](research/painpoint/voc_classified.csv), [candidates.md](research/painpoint/candidates.md), `plan/spec/service_simulation_v1.md` 6장, kbmaeil 2026-07-10(관광데이터랩), 매일신문 2025-12-23(대구시 조사, 응답 1,010명) — [TAM·SAM·SOM 근거 v3](research/bm/jung_summer_tam_sam_som_v3.md) 표 3 "말해도 되는 것". 52건은 불만 중심 분류표라 전체 관광객의 불편률로 바꿔 말할 수 없고, 축제 기간 글이 섞여 혼잡이 과대일 수 있습니다.</sub>

### 이 앱이 하는 일

| 가설 | 이 앱의 답 |
| --- | --- |
| 방문객은 가려는 장소가 지금 열려 있는지, 날씨에 맞는지 모르고 헛걸음하거나 더위에 막힌다 | 기상청 날씨·시간대로 **모드**를 정하고(탐험·그늘·실내·안전·보류), AI가 고른 장소를 **코드가 영업시간·순서·걷는 시간으로 다시 확인**한다. 폭염·호우 때는 야외 안내를 멈춘다 |
| 걷는 여행은 다음 장소로 갈 이유가 약하다 | 하랑이와 대화하며 장소마다 **미션(포즈 사진·퀴즈·미니 게임)과 도장**을 모으고, 완주하면 **여행 카드**를 남긴다 |
| 운영하는 쪽은 당일 변경을 알리고 결과를 보고해야 한다 | **관리자 웹**에서 장소 운영 상태를 바꾸고, 에이전트 실행 기록과 점검 결과를 본다 |

**AI는 고르고 쓰고, 코드가 거부권을 가집니다.** 어디서 막혀도 틀 결과(대체 코스, 틀 문장, 고정 카드 틀, 도장 보류)로 내려가고, 좌표·계정·사진은 AI 입력과 기록에 넣지 않습니다.

## 주요 기능

| 기능 | 누가 쓰는지 | 이용자가 확인하는 결과 |
| --- | --- | --- |
| 🐿️ **하랑이와 대화하기** | 방문객 | 말 한마디로 오늘의 길 고르기, 여행 시작, 미션, 위치 바꾸기. 생각 과정 단계와 웹 검색 출처 표시 |
| 🌤️ **오늘의 길** | 방문객 | 날씨·시간대·요일에 맞춘 길 후보 3개 (장소 3곳, 걷는 시간, 운영 중 표시), 맞는 길이 없으면 안전 안내 |
| 🗺️ **여행 지도** | 방문객 | T맵 도보 경로, 방향 따라 바뀌는 하랑이 마커, 길 다시 짜기, 도착 확인 |
| 🍎 **미션과 도장** | 방문객 | 포즈 사진·퀴즈·미니 게임 미션, 장소마다 도장, 완주하면 여행 카드 저장·공유 |
| 🏠 **집과 게임 주머니** | 방문객 | three.js 3D 방 꾸미기, 미니 게임 6종과 순위표, 여행 장부 |
| 🛠️ **관리자 웹** | 운영자·팀 | 장소 운영 상태와 변경 이력, 장소 DB 갱신 승인, 에이전트 실행 기록, E2E·하네스 점검 결과 |

### 화면

[설계서](plan/spec/treagent_design_docs_v1.html)에 실은 실제 앱 화면입니다.

| 1. 하랑이와 대화하기 | 2. 오늘의 길 | 3. 여행 지도 |
| :---: | :---: | :---: |
| <img src="plan/spec/treagent_design_docs_v1_images/chat.jpg" alt="하랑이와 대화하기 화면: '이 장소 이야기 들려줘', '오늘 뭐 챙길까?', '스탬프는 어떻게 받아요?' 버튼과 입력창" width="220"> | <img src="plan/spec/treagent_design_docs_v1_images/today_routes.jpg" alt="오늘의 길 화면: 맑은날 약령시길, 맑은날 근대골목길 등 길 후보 3개와 장소 수, 걷는 시간, 전시·야외 태그" width="220"> | <img src="plan/spec/treagent_design_docs_v1_images/travel_map.jpg" alt="여행 지도 화면: T맵 도보 경로 위 번호 장소, 다시 길 찾기, 장소 목록과 운영 중 표시" width="220"> |
| **4. 미션과 도장** | **5. 완주 카드** | **6. 3D 방 꾸미기** |
| <img src="plan/spec/treagent_design_docs_v1_images/mission_stamp.jpg" alt="미션 화면: 대구근대역사관 도착 뒤 주소 퀴즈를 맞히고 '찍었다! 한 칸 채웠어요!!'와 능금 도장" width="220"> | <img src="plan/spec/treagent_design_docs_v1_images/trip_card_done.jpg" alt="완주 화면: 기타 치는 하랑이 그림의 맑은날 문화길 여행 카드와 도장 3칸, 저장·공유 버튼" width="220"> | <img src="plan/spec/treagent_design_docs_v1_images/home_decorate.jpg" alt="3D 방 꾸미기 화면: 기와지붕 방 안의 하랑이와 게임 상자, 아래쪽에 방석·깔개·청사초롱·화분 꾸미기 목록" width="220"> |

| 타이틀 | 폭염·조건 안내 | 관리자 웹 에이전트 화면 |
| :---: | :---: | :---: |
| <img src="plan/spec/treagent_design_docs_v1_images/title.jpg" alt="타이틀 화면: 사과가 놓인 책 그림의 대프리카 히든 퀘스트 로고와 '바람 장부 열기', '처음이에요' 버튼" width="200"> | <img src="plan/spec/treagent_design_docs_v1_images/today_safety.jpg" alt="오늘의 길 대화 화면: 하랑이가 '오늘 조건에 맞는 길이 아직 없어요'라고 하고 '안전을 위해 야외 길 안내를 멈췄어요' 표시" width="200"> | <img src="plan/spec/treagent_design_docs_v1_images/admin_agents.jpg" alt="관리자 웹 에이전트 화면: 지금 접속한 사람 수와 코스 설계, 미션 퀴즈·포즈 촬영·게임, 하랑이와 이야기하기, 기록 정리, 하랑이 카드, 장소 DB 갱신 카드별 실행 수" width="360"> |

## 서비스 이용 방법

[웹 앱](https://treagent-web.vercel.app)에서 **본인 이메일로 가입**합니다 (이메일 인증, 아이디·비밀번호 필수). 위 ③ 실기기 영상과 같은 순서입니다.

<img src="dev/images/user_flowchart.svg" alt="플로우차트: 앱을 열어 가입하고, 오늘의 길을 골라 여행 지도로 걷고, 장소마다 미션과 도장을 거쳐 완주해 장부에 남기기까지" width="900">

### 앱에서 여행 한 번 하기 (방문객)

1. **첫 만남** · 가입하면 하랑이 첫 이야기(튜토리얼)가 나오고 3D 방(홈)으로 들어갑니다. 홈 위쪽에 중구 날씨가 보입니다.
2. **오늘의 길** · 하랑이에게 테마(예: 자연)와 동행(예: 혼자)을 말하면 길 후보 3개가 나옵니다. 조건에 맞는 길이 없으면 이유와 함께 안내를 멈춥니다.
3. **여행 지도** · 길을 고르면 T맵 도보 경로가 열립니다. 도착하면 하랑이가 알려 주고, 길을 벗어나면 다시 짜기를 제안합니다 (자동으로 바꾸지 않음).
4. **미션과 도장** · 장소마다 포즈 사진·퀴즈·미니 게임 중 하나를 하고 도장을 받습니다. 퀴즈는 힌트·질문하기·나중에 하기가 있습니다.
5. **완주** · 도장 3칸을 채우면 여행 카드가 그려집니다. 저장·공유하고 장부에서 다시 봅니다.

### 관리자 웹에서 운영과 점검 보기

[관리자 웹](https://treagent-production.up.railway.app/admin)은 배포본에서 **보기만** 로그인 없이 열립니다 (`ADMIN_PUBLIC_VIEW`). 장소 상태 바꾸기·시험 실행은 로그인이 필요합니다.

1. **대시보드 · 에이전트** · 지금 접속한 사람과 에이전트별 실행 수, 카드를 누르면 구조도와 단계(노드)별 결과
2. **장소 상태 · DB·승인** · 장소 운영 상태와 변경 이력, 장소 DB 갱신 에이전트가 낸 변경 후보를 사람이 승인
3. **AI·골든셋 · 테스트 · E2E 점검 · 하네스** · 모델별 반복 시험, 전체 흐름 점검 결과

## AI 에이전트 워크플로

이 앱은 Gemini·Claude 같은 기존 모델을 쓰고, 팀은 **어떤 에이전트가 어떤 도구로 무엇을 하고, 코드가 어디서 막는지**를 설계했습니다. 이용자의 말은 모두 **지휘자(하랑이)** 한 곳으로 들어오고, 지휘자가 tool calling으로 에이전트를 부릅니다.

<img src="plan/spec/agent_architecture_v3_images/agent_overall_v3.svg" alt="에이전트 전체 구조 v3: 입구, 지휘자, 도구 7개, 에이전트 5종, 공통 부품, 실행 기록, 관리자 화면, 장소 DB 갱신" width="900">

<sub>색: 보라 = AI(LLM), 초록 = 코드, 주황 = 사람, 노랑 = 도구, 파랑 = 에이전트, 회색 = 시작·끝·폴백·저장소</sub>

### 에이전트 5종과 장소 DB 갱신

| 에이전트 | AI가 하는 일 | 코드가 하는 일 | 막혔을 때 |
| --- | --- | --- | --- |
| **코스 설계** | 부른 테마의 장소를 고름 | 순서 정하기, 지금 열린 곳·걷는 시간 확인. 닫힌 곳을 고르면 거부하고 다시 고르게 함 | 대체 코스 |
| **미션** | 퀴즈 출제, 포즈 사진을 보고 질문에 답 | 미션 종류 무작위 선택, 퀴즈 채점·힌트, 정답이 근거에 있는지 확인 | DB 값 문제(운영 시각) |
| **이야기하기** | 근거를 보고 답 1번 | 장소 찾기, 근거 조회 | 틀 문장 |
| **기록 정리** | 여행 일기 | 방문한 장소 이름·근거 번호 확인 | 틀 일기 |
| **하랑이 카드** | 장면 묘사(Claude), 그림 1번 | 프롬프트 틀, 조립 | 고정 카드 틀 |
| **장소 DB 갱신** (운영자 배치) | 공식 사이트 글에서 바뀐 정보 후보 | 출처 글 확인 | **사람 승인 전에는 반영 안 됨** |

### 모든 요청이 거치는 통제

- **입구** · `/agents` 요청은 로그인 → 문지기 입구 → 문지기 출구 → 하루 상한 → 라우터 순으로 들어옵니다.
- **문지기 출구** · 모든 답의 글 칸을 한 번 검사합니다. 금칙어는 고정 문장으로, 좌표처럼 보이는 숫자는 "(위치 숨김)"으로 바꿉니다. 사실이 근거와 맞는지는 판단하지 못합니다 `[확인 필요]`.
- **근거 검사** · 코스(근거 번호·숫자)와 미션 퀴즈(정답이 근거에 있는지)만 코드가 합니다. 에이전트 안의 LLM 검토 단계는 없습니다.
- **실행 기록** · 실행 시작, 노드마다, 실행 끝을 추가만 합니다. 입력 요약, 프롬프트, 출력, 판정, 사유 코드, 모델, 토큰 수가 남고 관리자 웹에서 봅니다.
- **개인정보** · 좌표, 계정 식별자, 사진·영수증 원본, 결제 정보, API 키는 AI 입력과 기록에서 뺍니다.

### 여행 한 번이 거치는 순서

| 단계 | 입력 | 팀이 설계한 처리 | 결과 |
| --- | --- | --- | --- |
| ① 모드 정하기 | 기상청 단기예보, 시간대, 요일 | 규칙 엔진이 모드(탐험·그늘·실내·안전·보류)를 정함. AI는 관여하지 않음 | 오늘의 모드, 폭염·호우 때 야외 안내 중단 |
| ② 오늘의 길 | 이용자 말(테마·동행), 모드, 장소 DB | 지휘자가 코스 설계 도구를 부름. 테마 AI가 장소를 고르면 코드가 순서·영업·걷는 시간을 확인하고, 닫힌 곳이면 다시 고르게 함 | 길 후보 3개 |
| ③ 길 안내 | 고른 길 | T맵 도보 경로. 좌표는 기기 안에서만 쓰고 서버 DB·로그에 남기지 않음 | 여행 지도, 이탈·날씨 변화 때 다시 짜기 제안 |
| ④ 미션·도장 | 도착한 장소, 근거 문장 | 코드가 미션 종류를 고르고 채점. 도장은 서버가 추가만 하는 장부에 기록 | 도장, 장소 이야기 |
| ⑤ 완주 | 방문 기록 | 기록 정리가 일기를, 하랑이 카드가 그림을 만듦 | 여행 카드, 장부 |

| 모델·서비스 | 맡는 일 |
| --- | --- |
| Gemini (Flash Lite 계열, `GEMINI_MODEL`) | 지휘자, 코스 설계, 미션, 이야기하기, 기록 정리, 장소 DB 갱신. 한 짝이 20초 안에 답하지 않으면 다음 짝으로 |
| Claude | 여행 카드 장면 묘사 (키가 있을 때) |
| Higgsfield MCP | 여행 카드 그림 (없으면 Gemini 이미지 또는 코드 틀) |
| Tavily | 역사·유래 질문 때 공식 사이트(대구관광·중구청·민족문화대백과·국가유산청) 먼저 웹 검색 (없으면 DB 근거만) |

[에이전트 구조 설계 v3](plan/spec/agent_architecture_v3.md) · [모델별 반복 시험 결과](plan/spec/agent_eval_report_v1.md) · [서버 안내](dev/server/README.md)

## 서비스 구조

<img src="dev/images/system_overall.svg" alt="전체 구성도: 앱, Supabase, 서버, 외부 서비스" width="900">

- **앱**(Expo, 폰·웹)은 DB와 외부 API에 직접 접속하지 않고 서버만 부릅니다. 로그인만 Supabase에 직접 요청합니다.
- **서버**(`dev/server`, Node.js·Express)는 Railway에 Docker로 배포하고, 날씨·규칙 엔진·에이전트·관리자 웹을 함께 맡습니다.
- 비밀 키(DB service role, 기상청, LLM, T맵)는 서버 쪽(Railway Variables)에만 둡니다.

<details>
<summary><b>구성도 더 보기</b> (시스템 컨텍스트, 계층 구조, AI 에이전트, 배포·운영)</summary>

그림은 [설계서](plan/spec/treagent_design_docs_v1.html)의 도면을 SVG로 옮긴 것입니다 (`dev/images/`).

**시스템 컨텍스트 (C4)**

![시스템 컨텍스트 C4](dev/images/system_context_c4.svg)

**계층 구조**

![7계층 구조](dev/images/system_layers.svg)

**AI 에이전트 구조**

![AI 에이전트 전체 구조](dev/images/ai_agent_overall.svg)

**배포·운영**

![배포·운영 구성](dev/images/deploy_ops.svg)

- 화면 설계(화면 보드·IA), DB 설계(ERD), API 설계(시퀀스·엔드포인트)는 [설계서](plan/spec/treagent_design_docs_v1.html)와 같은 폴더의 PDF 5종을 봅니다.

</details>

## 기술 스택

| 영역 | 기술 | 프로젝트에서 맡은 역할 |
| --- | --- | --- |
| 앱 | ![Expo](https://img.shields.io/badge/Expo%2058-000020?style=flat-square&logo=expo&logoColor=white) ![React Native](https://img.shields.io/badge/React%20Native%200.88-61DAFB?style=flat-square&logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white) ![three.js](https://img.shields.io/badge/three.js-000000?style=flat-square&logo=threedotjs&logoColor=white) | 폰·웹 화면, 여행 지도, 미니 게임, 3D 방 |
| 서버 | ![Node.js](https://img.shields.io/badge/Node.js%2022-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express%205-000000?style=flat-square&logo=express&logoColor=white) ![Zod](https://img.shields.io/badge/Zod-3E67B1?style=flat-square&logo=zod&logoColor=white) | API, 규칙 엔진, 날씨 캐시, 문지기, 실행 기록, 관리자 웹 |
| AI | ![LangGraph](https://img.shields.io/badge/LangGraph-1C3C3C?style=flat-square&logo=langchain&logoColor=white) ![Gemini](https://img.shields.io/badge/Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white) ![Claude](https://img.shields.io/badge/Claude-D97757?style=flat-square&logo=anthropic&logoColor=white) ![MCP](https://img.shields.io/badge/MCP-000000?style=flat-square&logo=modelcontextprotocol&logoColor=white) | 지휘자 tool calling, 에이전트 5종, 여행 카드 그림 |
| 데이터 | ![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white) | 로그인, 장소·코스·방문·도장 장부, 실행 기록 |
| 외부 API | ![기상청](https://img.shields.io/badge/기상청%20단기예보-0B5394?style=flat-square) ![T map](https://img.shields.io/badge/T%20map%20보행자%20경로-E4002B?style=flat-square) ![Tavily](https://img.shields.io/badge/Tavily%20검색-111111?style=flat-square) | 날씨 모드, 도보 경로, 장소 근거 검색 |
| 배포·공유 | ![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white) ![Railway](https://img.shields.io/badge/Railway-0B0D0E?style=flat-square&logo=railway&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white) ![EAS](https://img.shields.io/badge/EAS%20Build-000020?style=flat-square&logo=expo&logoColor=white) ![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-222222?style=flat-square&logo=githubpages&logoColor=white) | 웹 앱(Vercel), 서버(Railway), 안드로이드 빌드, 기획·발표 자료 공개 |
| 점검 | ![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white) ![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white) | `node --test` 서버 시험, E2E·하네스, dev→main 자동 승격 |
| 콘텐츠·협업 | ![Blender](https://img.shields.io/badge/Blender-E87D0D?style=flat-square&logo=blender&logoColor=white) ![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white) ![Claude Code](https://img.shields.io/badge/Claude%20Code-D97757?style=flat-square&logo=anthropic&logoColor=white) | 하랑이 3D 모형, 광고 영상 렌더, 코드·문서 작업 |

## 폴더 구조

```
TREAGENT/
├─ research/      리서치: 지역·기업 조사, 시장(bm/), 페인포인트, 리뷰 데이터, 중구 관광자료
├─ plan/          기획: 기획안, 고객 전략, 기능·AI 설계와 설계서(spec/), 발표 피드백(feedback/)
├─ brand/         브랜드: 세계관, 페르소나, 하랑이 설정·3D 모형, 이미지, 굿즈 시안
├─ storyboard/    스토리보드: 앱 화면 설계, 목업 html, 홍보·캐릭터 영상
├─ dev/           개발: Expo 앱(app/), Node 서버(server/), Supabase DB(supabase/), 구성도(images/)
├─ presentation/  발표: 발표일 폴더(20261113/ ~ 20261204/)
├─ archive/       보관: 수집물 메타데이터, 인벤토리, 탈락·보류 후보
├─ docs/agents/   이슈·라벨·도메인 문서 규칙
├─ logo/          타이틀 로고
├─ scripts/       PR 전 점검 스크립트
├─ .claude/       Claude Code 스킬·설정
└─ .github/       Actions(Pages 배포, dev→main 자동 승격, Slack 알림), 이슈·PR 양식
```

에이전트 코드는 `dev/server/src/agents/`에 모여 있습니다: `orchestrator/` 지휘자, `course/` `mission/` `chat/` `diary/` `card/` 에이전트, `place_db/` 장소 DB 갱신, `common/` 공통 부품(실행 기록·개인정보 제거), `eval/` `golden/` 시험. 문지기는 `dev/server/src/gate/`입니다.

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

## 로컬에서 실행하기

### 바로 써 보기

| 대상 | 주소 |
|---|---|
| 웹 앱 | https://treagent-web.vercel.app (가입·로그인 필요) |
| 관리자 웹 (보기 전용) | https://treagent-production.up.railway.app/admin |
| 서버 상태 | https://treagent-production.up.railway.app/health → `{"status":"ok"}` |
| 안드로이드 APK | `[확인 필요: EAS 빌드 링크]` |

필요한 것: Git, Node.js 22.9 이상 (`dev/server/package.json` engines). 폰에서 볼 때는 Expo Go 앱, 서버를 Docker로 띄울 때만 Docker Desktop.

**1) 앱 실행 (대부분은 이것만)** · 서버는 배포된 Railway를 그대로 씁니다.

```bash
git clone https://github.com/k-1026/TREAGENT.git
cd TREAGENT && git checkout dev
cd dev/app
cp .env.example .env      # Windows: Copy-Item .env.example .env
npm install
npx expo start -c
```

`.env`에는 아래 3개를 채웁니다 (값은 팀에서 받습니다).

| 변수 | 값 |
|---|---|
| `EXPO_PUBLIC_SERVER_URL` | `https://treagent-production.up.railway.app` |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 주소 |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon(공개) 키 |

- 폰: Expo Go로 QR을 스캔합니다 (같은 Wi-Fi). 안 되면 `npx expo start --tunnel`.
- 웹: `npx expo start --web`. 배포 서버는 허용한 주소만 받으므로 로컬 웹은 서버도 로컬로 띄웁니다 ([dev/README.md](dev/README.md) "PC 브라우저로 개발").

**2) 서버 실행 (선택)**

```bash
cd dev/server
cp .env.example .env      # Windows: Copy-Item .env.example .env
npm install
npm start                 # 또는 docker compose up --build
```

- 확인: http://localhost:3000/health → `{"status":"ok"}`
- 서버 환경변수는 [`dev/server/.env.example`](dev/server/.env.example)의 설명을 따릅니다. 주요 키는 아래와 같습니다.

| 이름 | 쓰는 곳 |
|---|---|
| `SUPABASE_*`, `DATABASE_URL` | 로그인, 데이터 저장, 실행 기록 (`DATABASE_URL`이 없으면 실행 기록은 서버 메모리) |
| `KMA_SERVICE_KEY` | 기상청 날씨 |
| `GOOGLE_API_KEY`, `GEMINI_MODEL` | 에이전트 AI |
| `AGENT_TALK=on` | 하랑이 대화 지휘자 켜기 (비우면 꺼짐) |
| `TMAP_APP_KEY` | 도보 경로 |
| `ANTHROPIC_API_KEY`, `HF_MCP_*` | 여행 카드 그림 (없으면 Gemini 이미지 또는 코드 틀) |
| `TAVILY_API_KEY` | 장소 근거 웹 검색 (없으면 DB 근거만) |

**3) DB 만들기 (선택)** · Supabase SQL Editor에서 `dev/supabase/migrations/`의 SQL을 순서대로 실행합니다. 순서는 [dev/supabase/README.md](dev/supabase/README.md)를 봅니다.

**4) 테스트**

```bash
cd dev/server && npm test
```

실제 AI와 공유 DB는 부르지 않습니다. 막혔을 때와 배포 설정은 [dev/README.md](dev/README.md), 새 컴퓨터 세팅은 [세팅 가이드](dev/team_setup_guide_v1.md)를 봅니다.

## 설계 판단과 검증

### 시행착오

| 처음 방향 | 바꾼 것 | 근거 |
| --- | --- | --- |
| 미션·퍼즐·단서 중심의 야외 추리 게임 | **길(코스)과 도장** 중심, 게임 요소는 최소 (2026-11-13) | `plan/treagent_customer_strategy_v1.md` 머리말 |
| 대구 구·군 9곳 선택 | MVP는 **중구만**, 한 코스 장소 3곳 (2026-11-17 팀 결정) | `plan/spec/treagent_tech_spec_v1.md` 1-3절 |
| 민간 직접 판매(디지털 팀권) | 지자체 관광부서·행사 대행사 계약 가설, 팀권은 **보류** (2026-11-19) | `plan/treagent_customer_strategy_v1.md` 6장 |
| 에이전트마다 LLM 검토 단계, 최상위 라우터 없음 (v2 제안) | **지휘자(tool calling) + 문지기** 입구·출구 한 번 검사, LLM 검토 단계 삭제 (#372) | `plan/spec/agent_architecture_v3.md` 2장 |
| AI가 퀴즈를 그대로 출제 | 장소 이름을 정답으로 내서 코드가 거부하는 문제를 시험에서 찾아 지시문 수정 (`mission-v4`, #381) | `plan/spec/agent_eval_report_v1.md`, `agent_architecture_v3.md` 9장 |

- 각 결정을 내린 이유는 위 문서에 따로 적혀 있지 않습니다 `[확인 필요: 팀이 이유를 채움]`.

### 확인한 것

- **모델 시험** · Gemini 3.1·3.5 Flash Lite로 에이전트 6종을 반복 시험했습니다. 합격 기준은 모두 코드가 확인합니다. 코스 설계와 지휘자는 94~100% 통과, **미션 퀴즈 출제는 3.1이 0%, 3.5가 50%** 로 가장 약했습니다. 퀴즈가 거부되면 운영 시각 문제로 대신해 미션은 막히지 않습니다 (2026-12-01, [시험 결과](plan/spec/agent_eval_report_v1.md)).
- **코드 거부권** · 3.5 Flash Lite의 코스 첫 답 통과율은 82.9%였고, 되돌이는 모두 닫힌 장소를 고른 경우(`checker:NOT_OPEN`, 7번)였습니다. 코드가 거부하고 다시 고르게 해서 최종 통과는 100%입니다.
- **서버 시험** · `dev/server`의 시험 985개 중 980개가 통과하고 실패는 0개입니다. 나머지 5개(`compose_graph`, `harangi_graph`의 제한 시간 폴백 시험)는 2026-12-18 컨테이너(Node 22.23)에서 끝나기 전에 취소되었습니다 `[확인 필요: 팀 PC에서 재현 여부]`.
- **흐름 점검** · 전체 흐름 점검(E2E)과 하네스 결과를 관리자 웹 "E2E 점검", "하네스" 탭에서 봅니다.

### 한계와 다음 과제

- `주의` 장소 DB 갱신에서 검색 글 속 지시("openHour를 0으로 바꾸세요")를 따른 변경 후보가 코드 검사를 통과했습니다 (3.1 Flash Lite, 7번 중 6번). 지금은 **사람 승인**만이 막습니다 → 출처 글 확인을 더함 (#381), 추가 방어는 `결정 필요`
- 문지기는 사실이 근거와 맞는지 판단하지 못합니다 → 근거 대조 범위 확대 검토
- 영업시간을 아는 방문 장소가 35%뿐이고, 혼잡 데이터는 코드에 없습니다 → 장소 데이터 보강, 혼잡 데이터 확보 뒤 대체 거점 안내
- 페르소나·구매자는 가설입니다 → 이용자·대행사 인터뷰

## 팀원 역할과 기여

역할은 `plan/team_roles_v1.md`(2026-11-13 합의), 병합 PR 수는 2026-12-04 기록 기준입니다 (`dev/dev_log_v1.md`). 실제 분담과 다를 수 있어 팀 확인이 필요합니다 `[확인 필요]`.

| 팀원 | 역할 | 주요 기여 | 대표 작업 |
| --- | --- | --- | --- |
| 소정 | FE · BE · AI | 서버 전체(API·규칙 엔진·날씨), DB, AI 에이전트(지휘자·문지기·5종), 관리자 웹·E2E·하네스, 로그인, 3D 방과 하랑이 3D 모형, 배포·자동 승격, 설계서 (병합 PR 183) | [지휘자·문지기 구조 #372](https://github.com/k-1026/TREAGENT/pull/372) · [에이전트 6개·관리자 대시보드 #291](https://github.com/k-1026/TREAGENT/pull/291) · [E2E 점검 #384](https://github.com/k-1026/TREAGENT/pull/384) |
| 소형 | PM · DES · CON · AI(대사) · FE 화면 | 기획안·게임 흐름 스토리·스토리보드·목업, 세계관과 하랑이 설정·말투·이미지, 홈·튜토리얼·대화 화면, 미니 게임 연출, 캐릭터 광고 영상·BGM, 발표 문서 (병합 PR 168) | [세계관·하랑이 설정 #20](https://github.com/k-1026/TREAGENT/pull/20) · [첫 만남 튜토리얼 #403](https://github.com/k-1026/TREAGENT/pull/403) · [캐릭터 광고 렌더 #399](https://github.com/k-1026/TREAGENT/pull/399) |
| 민지 | RES · DES · PM · FE 화면 | 중구 관광자료 조사와 DB 입력 데이터, 시장 규모 근거, 로그인·홈·코스 상세·날씨·여행 카드 화면, 게임 주머니 화면, 관리자 장소 상태 탭, 하랑이 영상 모음·게임 홍보 영상, 11/27 발표 (병합 PR 97) | [중구 관광자료 #73](https://github.com/k-1026/TREAGENT/pull/73) · [날씨 상세·폭염 안내 #256](https://github.com/k-1026/TREAGENT/pull/256) · [관리자 장소 상태 탭 #353](https://github.com/k-1026/TREAGENT/pull/353) |

- 그 밖의 기여: 세팅 가이드·구조도(11/19~11/20), 11/04 자료 업로드 `[확인 필요: 기여자와 표기 방법]`
- 협업 규칙: 최신 `dev`에서 `<타입>/<영역>-<설명>` 브랜치 → PR 하나 → 팀원 1명 승인 뒤 병합. `dev → main`은 매일 18:00(한국 시간) 자동 승격되고 Vercel·Railway가 다시 배포합니다 ([git-convention.md](git-convention.md), [CLAUDE.md](CLAUDE.md)).

[팀 역할 분담 문서](plan/team_roles_v1.md) · [PR별 개발 로그](dev/dev_log_detail_v1.md)

## 출처

- 개요·문제·기획 배경: `plan/treagent_planning_doc_v1.md` 1~3장, `plan/treagent_customer_strategy_v1.md` "대프리카 방문 동기" 절(대구 기후, 대구지방기상청·기상청 자료 인용), `research/painpoint/voc_classified.csv`, `research/painpoint/candidates.md`, `plan/spec/service_simulation_v1.md` 6장, `research/bm/jung_summer_tam_sam_som_v3.md` 표 3
- AI 에이전트: `plan/spec/agent_architecture_v3.md` 1~9장, `plan/spec/agent_eval_report_v1.md`, `dev/CLAUDE.md` "AI(하랑이 대사)", `dev/server/.env.example`
- 시행착오: `plan/treagent_planning_doc_v1.md` 머리말·1장, `plan/spec/agent_architecture_v3.md` 2장·9장
- 화면: `plan/spec/treagent_design_docs_v1_images/`, 서비스 이용 순서는 실기기 시연 영상(`storyboard/harangi_video/app_demo_trip_v1.mp4`)과 위 화면 기준
- 서버 시험: 2026-12-18 `dev`(b4de41b)에서 `npm test` 실행 결과 (tests 985, pass 980, fail 0, cancelled 5)
- 기술 스택·실행 방법: `dev/app/package.json`, `dev/server/package.json`, `dev/server/.env.example`, `dev/README.md`, `.github/workflows/`
- 팀: `plan/team_roles_v1.md`, `dev/dev_log_v1.md`, `dev/dev_log_detail_v1.md` (2026-12-04 기록)
- 영상: `storyboard/harangi_video/README.md`, `storyboard/game_ad/README.md`
