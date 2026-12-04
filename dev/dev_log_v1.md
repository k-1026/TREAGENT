# TREAGENT 개발 로그 v1

대프리카 히든 퀘스트(가칭) 저장소에서 한 작업을 날짜순으로 정리한 기록입니다. 개발뿐 아니라 리서치·기획·브랜드·발표 작업도 포함합니다.

- 기간: 2026-11-03 ~ 2026-12-04 (한국 시간)
- 기준: 2026-12-04 조회, `origin/dev` `72776e1` (이 로그를 올리는 PR은 제외)
- PR별 변경 내용: [dev_log_detail_v1.md](dev_log_detail_v1.md)
- 병합·커밋 기록입니다. 기능이 동작한다는 확인이 아닙니다.

## 전체 요약

| 항목 | 값 |
|---|---|
| 커밋 (원격 브랜치 전체, 병합 커밋 포함) | 694 |
| 커밋 (`origin/dev`) | 601 |
| PR | 477 (병합 468, 열림 0, 닫힘 9) |
| 병합 PR 중 자동 승격(`dev → main`) | 20 |

| 담당 | GitHub 계정 | 병합 PR |
|---|---|---|
| 소형 | `lovechoi527` | 168 |
| 소정 | `so-jung0729` | 183 |
| 민지 | `pmj1124` | 97 |
| 자동 | `app/github-actions` | 20 |

- 담당은 PR을 연 계정 기준입니다. 실제 작업 분담과 다를 수 있습니다.
- PR 도입(2026-11-12) 전 작업은 커밋 작성자 기준입니다.

## 단계별 흐름

| 기간 | 단계 | 주요 작업 |
|---|---|---|
| 11/03~11/11 | 조사·기획 | 저장소 구성, 사례·후기 조사, 대프리카 히든 퀘스트 기획, 하랑이·능금, 발표 v6~v9 |
| 11/12~11/13 | 협업 체계·중간 발표 | PR 규칙, 폴더 정리, 기능 명세 v1, Pages 배포, 발표 v10 |
| 11/15~11/19 | 앱·서버 뼈대 | 로그인·위치, 날씨·추천 API, 장소·코스 DB, AI 길 구성, 브랜치 3개 체계 |
| 11/20~11/24 | 배포·화면 구현 | Railway·Vercel, 자동 승격, 팀 모드, T맵, 목업의 앱 이식, 에이전트 설계 |
| 11/25~11/27 | 에이전트·다듬기 | 에이전트 6개와 `/admin`, 앱 연결, 화면 정리, 카드 저장·공유, 11/27 발표 |
| 11/30 | 보강 | 코스 후보 113개, 도착·미션 흐름 수정, 조사 자료 Supabase 연동, 운영자 장소 상태, 계정 찾기·탈퇴, 홍보 영상 |
| 12/01 | 대화형 전환 | 에이전트 지휘자·문지기 구조, 하랑이 대화로 오늘의 길·여행·미션 진행, 모델별 반복 시험, E2E 점검, 여행 지도 다듬기(4방향 하랑이·길 다시 짜기·위치 권한 안내), 첫 만남 튜토리얼, 구글·카카오 로그인, `/health` 설정 확인, 캐릭터 소개·광고 스크립트 |
| 12/02 | 미니 게임 | 웹 홈 3D 방, 게임 주머니(테트리스·두더지·카드 뒤집기·계단·사천성·카드 쌓기)와 순위표 서버·화면, 게임 설명 페이지, 하랑이 대화 웹 검색, 첫 만남 튜토리얼 다듬기·스킵, 로그인 화면 편의, 3D 방 데모·하랑이 3D 모형, 캐릭터 소개 v18~v41 |
| 12/03 | 화면 맞춤 | 글자 크기 설정과 화면 폭 맞춤, 게임 화면 다듬기, 완주 카드 그림·공유 링크, 홈 3D 섬 방과 꾸미기 저장, 위치 바꾸기·여행 알림을 대화로, 하랑이 말투 다듬기, 폰 3D 방 수정, 안드로이드 APK 빌드 설정, 시장 규모·손익 문서, 미션 3종(포즈·퀴즈·게임), 게임 소리, 가입 마무리, 여행 카드 그리기, 12/03 설계서 |
| 12/04 | 점검·정리 | 관리자 하네스 탭과 점검 결과 공유, E2E 맞춤, 3D 방 점 모형 하랑이, 화면 아래 네비게이션 바 여백, 방 바깥 연출 고르기, 병렬 점검 루프 설계와 실행(서버 레인 7개 수정), 홈·대화·튜토리얼 배경음악, APK 지도 바탕 타일 https, 배포 관리자 웹 보기 공개, 캐릭터 소개 영상 BGM v6 |

## 날짜별 기록

### 2026-11-03 (화)

- 저장소 첫 커밋

| 커밋 | 담당 | 내용 |
|---|---|---|
| `21e9433` | 소형 | first commit |

### 2026-11-04 (수)

- 11/04 발표 파일, 팀 README·작업 규칙 추가
- 리뉴얼 전 가이드 PDF와 조원 조사·기획 통합 보고서 추가

| 커밋 | 담당 | 내용 |
|---|---|---|
| `29c4b75` | 소형 | 1104 발표 최종 파일을 1104발표 폴더에 추가함 |
| `32fa594` | 소형 | 팀 공통 README와 CLAUDE 작업 규칙을 추가함 |
| `994ff68` | 소형 | 리뉴얼 전 도달쑤 가이드 매뉴얼 PDF를 참고 자료로 추가함 |
| `428ab14` | 소형 | 조원 조사와 기획을 합친 통합 보고서를 추가함 |
| `99fbfdb` | cookieyeon | Add files via upload |

### 2026-11-09 (월)

- 저장소를 비우고 새 구조로 다시 시작 (기존 작업은 각 브랜치에 보존)
- 대구 하늘열차 이야기 산책 기획, 해외·개인화 사례, AI 에이전트 서비스 아이디어 조사
- 대프리카 히든 퀘스트 기획안 작성, `brand/`·`storyboard/` 정리

| 커밋 | 담당 | 내용 |
|---|---|---|
| `d8b5ed7` | 소형 | main 브랜치의 기존 파일을 모두 삭제하고 새 README와 CLAUDE.md를 추가함 |
| `50f5ad5` | 소형 | 대구 하늘열차 이야기 산책 기획 문서를 추가함 |
| `4d937ef` | 소형 | README와 CLAUDE.md를 복원함 |
| `d1bb770` | 소형 | README에 브랜치 구성을 추가하고 .gitattributes로 줄바꿈을 통일함 |
| `230ed6f` | 소형 | 분류된 기획·조사·디자인 파일을 main에서 제거함 (각 브랜치에 보존) |
| `4612347` | 소형 | 기획·조사·디자인 폴더를 main에 모으고 발표 폴더를 추가함 |
| `d4cd3f6` | 소형 | 조사와 참고 자료를 자료 폴더로 합치고 이전 버전 기획 요약을 정리함 |
| `3b23f4d` | 소형 | README의 폴더 구성을 기획·자료·디자인·발표로 정리함 |
| `ae6be8c` | 소형 | 해외 관광 벤치마킹 사례 조사를 자료 폴더에 추가함 |
| `893a47e` | 소형 | 관광 외 개인화 콘텐츠 생성 사례를 자료 폴더에 추가함 |
| `d0a9584` | 소형 | 대구 차별화 AI 에이전트 서비스 아이디어를 자료 폴더에 추가함 |
| `71a3809` | 소형 | 대구 2030 대상 AI 에이전트 서비스 아이디어 v2를 자료 폴더에 추가함 |
| `73fdda3` | 소형 | 대프리카 히든 퀘스트 기획안을 자료 폴더에 추가함 |
| `6100242` | 소형 | 대구 히든 퀘스트 기획안 v2를 자료 폴더에 추가함 (사계절 설계, 유치 전략, 코스 설계) |
| `5ba3be3` | 소형 | 기획안을 v1 파일명으로 통합하고 v2 파일을 삭제함 (사계절 설계 내용) |
| `c748b89` | 소형 | 자료·브랜드·스토리보드 작업물을 main에 정리하고 CLAUDE.md 태그 규칙을 반영함 |
| `f8a3901` | 소형 | README 폴더 구성에 brand, storyboard, 스킬 폴더를 추가함 |

### 2026-11-10 (화)

- 폴더·파일을 영문 구조로 정리
- 블로그·커뮤니티 후기 수집, VOC 분류, 여정 지도 v0
- 발표 v6·대본·PDF, 게임 스토리보드 v1, 여름 우선 범위로 수정

| 커밋 | 담당 | 내용 |
|---|---|---|
| `b0d23dc` | 소형 | 예전 TREGENT 작업물을 예전작업물 폴더로 옮기고 새 README·CLAUDE·브랜드 작업을 반영함 |
| `3571ffb` | 소형 | 폴더·파일을 영문 구조로 정리하고 대프리카 표기를 daeprica로 통일함 |
| `85ede37` | 소형 | 리뷰 수집 계획과 블로그·커뮤니티 후기 20건을 기록함 |
| `821759e` | 소형 | 리뷰 지도·블로그 후기 수집분과 3교시 분석, 여정 지도 v0를 기록함 |
| `0407321` | 소형 | 4교시 VOC 분류 v1과 페인포인트 후보를 기록함 |
| `06584c7` | 소형 | 여름 대프리카 퀘스트 기획 발표 자료 v6와 캐릭터 이미지 프롬프트를 기록함 |
| `398e54e` | 소형 | 발표 파일명에 발표일(20261111)을 붙이고 표지에 발표일을 넣음 |
| `022e8ac` | 소형 | 발표 자료 PDF와 최종 HTML, 대본, 캐릭터 이미지를 기록함 |
| `5145275` | 소형 | 발표 PDF에 배경색과 배경 이미지가 나오도록 다시 저장함 |
| `df99225` | 소형 | 게임 스토리보드 v1(퀘스트 흐름, 하랑이 행동·대사 구조)과 프롬프트를 기록함 |
| `8abde1b` | 소형 | README와 기획안을 여름 우선 범위로 수정하고 가을·겨울은 후속 검토로 정리함 |
| `a731202` | 소형 | 발표·스토리보드 파일명을 오늘 날짜로 바꾸고 커밋 규칙을 추가함 |

### 2026-11-11 (수)

- 하랑이 전신·스티커 수정, 홍옥 → 하랑이 이름 변경, 능금 모티프 결정 기록
- 스탬프 투어 산업 리서치·가치사슬, 국가유산 방문자 여권 사례, 벤치마킹
- 발표 v9 html·pdf

| 커밋 | 담당 | 내용 |
|---|---|---|
| `b18a737` | 소형 | SNS 스티커 세트 예시를 조끼와 포쉐트 수정본으로 교체함 |
| `5c1e179` | 소형 | SNS 스티커 세트를 조끼·포쉐트 버전으로 바꾸고 발표 자료 배경과 PDF를 갱신함 |
| `76c4656` | 소형 | 하랑이 전신 3포즈와 스티커 6종을 수정본으로 교체하고 발표 자료와 PDF를 갱신함 |
| `e370f5b` | 소형 | 국가유산 방문자 여권 투어 사례와 소진·키링 기록을 대구 사례 조사에 추가함 |
| `db68b2f` | 소형 | 2026년 국가유산청 보도자료와 방문자 여권 실적 기사를 대구 사례 조사에 추가함 |
| `ceb4488` | 소형 | 특별여권 소진 기록(이뉴스투데이, 2026.06.09)을 대구 사례 조사에 추가함 |
| `2a1efb3` | 소형 | 홍옥 캐릭터 파일을 하랑이 이름으로 바꾸고 능금 조사 6-1~6-3절을 추가함 |
| `9afcd71` | 소형 | 능금 모티프 결정 기록과 하랑이 설정·페르소나를 능금 기준으로 갱신하고 스탬프 사례를 추가함 |
| `1aa7516` | 소형 | old_work 폴더를 저장소 밖으로 옮기고 브랜치 규칙을 개인 브랜치로 바꾸고 발표 대본 md를 추가함 |
| `49ab584` | 소형 | 6종 스티커 최종본을 발표 자료에 반영하고 유사 사례 벤치마킹 문서를 추가함 |
| `f64b79d` | 소정 | 스탬프 투어 운영 주체 6곳의 산업 리서치·가치사슬·병목 페이지와 국가유산진흥원 원페이지를 추가함 |
| `9e0c952` | 소형 | 기업분석 보완: 발표 기획안 v9 html과 pdf를 추가함 |
| `0f619d9` | 소형 | 기업분석 보완: 발표 기획안 v9 pdf의 배경색을 복원함 |
| `181b605` | 소형 | 기업분석 보완: 하랑이 대사창 줄바꿈으로 가독성을 높이고 발표 v9 html과 pdf를 갱신함 |

### 2026-11-12 (목)

- GitHub Flow 협업 규칙·PR 양식·커밋 스킬 도입, 경쟁 서비스 조사
- 서비스 이름을 대프리카 히든 퀘스트(가칭)로 변경, 세계관·캐릭터·게임 컨셉 분리, 스탬프 투어 방향 반영
- Expo 앱 데모(코스 A), 크리에이티브 초안 7종, 고객 전략 v1, 발표 v10

| 커밋 | 담당 | 내용 |
|---|---|---|
| `83897f7` | 소형 | 하랑이·플레이어 설정을 harangi_profile_v1 한 문서로 통합하고 v2~v8 파일을 삭제함 |
| `6c8c94b` | 소형 | 하랑이 설정 문서에 왜 필요한지와 보이는 조건, 능금 스탬프, 기록원 세부 설정을 반영함 |
| `41dd177` | 소형 | 하랑이 설정 문서를 캐릭터, 세계관, 게임 컨셉 세 파일로 나누고 통합 파일을 삭제함 |
| `a0fa33e` | 소형 | 시작일 6/21 확정, 기록원을 길동무로 바꾸고 장부 정의와 지역 방문 보상을 추가함 |
| `1898f15` | 소형 | 길(코스) 복원, 절기 6파트 시즌 구조, 지역 완주 범위, 도사 세계관, 말투 예문을 반영함 |
| `19ac5a5` | 소형 | 길동무 동행 이유 정정, 도사 역사와 역할, 여름 대프리카 이유, 3막 구조, 굿즈와 주머니 설명을 반영함 |
| `55b5234` | 소형 | plan 문서를 스탬프 투어 방향으로 수정하고 도사 역할, 앱 설정, 여행 1회 완주 구조, 3막 확정을 반영함 |
| `a5f883a` | 소형 | 트랙 2종과 서비스 가칭, 캐치프레이즈 후보를 반영하고 하랑이 말투를 사용자 수정본으로 교체함 |
| `7c5eb41` | 소형 | 가상 도시 대프리카와 현실 접점 원칙, 캐치프레이즈 확정, 말투 확정 사항을 반영함 |
| `862480f` | 민지 | docs/기획: 크리에이티브 트랙 초안 7종 추가 |

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [1](https://github.com/k-1026/TREAGENT/pull/1) | 소정 | `main` | docs/git: GitHub Flow 기준 협업 규칙과 PR·이슈 템플릿, 커밋 스킬 추가 |
| [2](https://github.com/k-1026/TREAGENT/pull/2) | 소정 | `main` | rename/research: valuechain과 reviews를 research 아래로 옮기고 참조 경로 갱신 |
| [3](https://github.com/k-1026/TREAGENT/pull/3) | 소정 | `main` | docs/research: 이벤터스·큐알스탬프·퀘스투어 경쟁 서비스 조사와 research 목차 추가 |
| [4](https://github.com/k-1026/TREAGENT/pull/4) | 소정 | `main` | chore/설정: 로컬 미리보기용 정적 서버 설정(launch.json) 추가 |
| [5](https://github.com/k-1026/TREAGENT/pull/5) | 소형 | `main` | docs/기획: 서비스 이름을 대프리카 히든 퀘스트(가칭)로 변경 |
| [7](https://github.com/k-1026/TREAGENT/pull/7) | 소정 | `main` | feat/app: 대프리카 Expo 앱 데모(코스 A)와 app-web 미리보기 설정 추가 |
| [6](https://github.com/k-1026/TREAGENT/pull/6) | 민지 | `main` | docs/기획: 크리에이티브 트랙 초안 7종 추가 |
| [8](https://github.com/k-1026/TREAGENT/pull/8) | 소정 | `main` | docs/기획: 고객 전략 v1 문서와 시각화 HTML 추가 |
| [9](https://github.com/k-1026/TREAGENT/pull/9) | 소형 | `main` | docs/발표: 대프리카 히든 퀘스트 5분 발표 HTML v10 추가 |

### 2026-11-13 (금)

- 대분류 폴더 정리 (`app/` → `dev/app/`, `feedback/` → `plan/feedback/` 등)
- 무료 MVP 기능·기술·담당 명세 v1, 중간 발표 피드백 통합 정리, 팀 역할 분담 v1
- HTML GitHub Pages 자동 배포 구성, Supabase 환경 설정
- 굿즈 시안, 하랑이 이미지, 여름 장소 후보 풀·사실 확인표

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [10](https://github.com/k-1026/TREAGENT/pull/10) | 소형 | `main` | docs/발표: 발표 v10에 유저 플로우 장 추가하고 PDF 생성 |
| [11](https://github.com/k-1026/TREAGENT/pull/11) | 소형 | `main` | rename/presentation: 발표 자료를 발표일 폴더(20261113)로 모으고 참조 경로 갱신 |
| [12](https://github.com/k-1026/TREAGENT/pull/12) | 소형 | `main` | rename/brand: 캐릭터 이미지를 brand/character/images로 옮기고 발표 html 경로 갱신 |
| [13](https://github.com/k-1026/TREAGENT/pull/13) | 소정 | `main` | docs/기획: 무료 MVP 기능·기술·담당 명세 v1 추가 |
| [14](https://github.com/k-1026/TREAGENT/pull/14) | 소정 | `main` | docs/기획: 명세에 위치 기반 추천과 도사 인정 규칙 추가 |
| [15](https://github.com/k-1026/TREAGENT/pull/15) | 민지 | `main` | docs/발표: 발표 자료 피드백 원문 기록 |
| [17](https://github.com/k-1026/TREAGENT/pull/17) | 소형 | `main` | docs/기획: 스토리보드·research·전략 문서의 구컨셉 표시와 금칙어 정리 |
| [16](https://github.com/k-1026/TREAGENT/pull/16) | 소형 | `main` | docs/브랜드: 구버전 설정 문서 정리와 하랑이 신상·시각 방향 복원 |
| [18](https://github.com/k-1026/TREAGENT/pull/18) | 소형 | `main` | docs/브랜드: 조난·탐험 설정과 하랑이 관계 초안 추가 |
| [19](https://github.com/k-1026/TREAGENT/pull/19) | 소형 | `main` | docs/기획: 11/13 중간 발표 피드백 통합 정리 추가 |
| [20](https://github.com/k-1026/TREAGENT/pull/20) | 소형 | `main` | docs/브랜드: 세계관·하랑이 캐릭터 설정 확정 항목 반영과 문서 정리 |
| [22](https://github.com/k-1026/TREAGENT/pull/22) | 소형 | `main` | docs/스토리보드: 등장인물 규모와 중도 참여 정책 v1 추가 |
| [21](https://github.com/k-1026/TREAGENT/pull/21) | 소형 | `main` | docs/리서치: 카카오 곳곳 기업 조사와 유사 사례 비교표 추가 |
| [23](https://github.com/k-1026/TREAGENT/pull/23) | 소정 | `main` | rename/구조: 대분류 정리(painpoint·spec·versions 이동), README·CLAUDE.md 기준 갱신 |
| [24](https://github.com/k-1026/TREAGENT/pull/24) | 소정 | `main` | rename/개발: app/을 dev/app/으로 이동하고 인용 경로 갱신 |
| [25](https://github.com/k-1026/TREAGENT/pull/25) | 소형 | `main` | docs/브랜드: 상품 콜라보 시안과 하랑이 3D 디자인 시안 이미지 추가 |
| [26](https://github.com/k-1026/TREAGENT/pull/26) | 소정 | `main` | rename/기획: feedback/을 plan/feedback/으로 이동하고 한글 파일명을 영문으로 변경 |
| [29](https://github.com/k-1026/TREAGENT/pull/29) | 소정 | `main` | docs/규칙: PR 양식에 변경한 파일 위치 표를 추가하고 CLAUDE.md에 작성 규칙 반영 |
| [30](https://github.com/k-1026/TREAGENT/pull/30) | 소정 | `main` | docs/규칙: README에 프로젝트 한눈에 보기와 목적별 읽는 방법 추가 |
| [31](https://github.com/k-1026/TREAGENT/pull/31) | 소정 | `main` | feat/자동화: html을 GitHub Pages로 자동 배포하고 목차를 만드는 구성과 규칙 추가 |
| [28](https://github.com/k-1026/TREAGENT/pull/28) | 소정 | `main` | fix/자동화: 브랜치 생성 시 이슈가 만들어지지 않는 오류 수정 |
| [34](https://github.com/k-1026/TREAGENT/pull/34) | 소정 | `main` | docs/규칙: README에 html 배포 사이트 주소와 안내 추가 |
| [36](https://github.com/k-1026/TREAGENT/pull/36) | 소정 | `main` | docs/규칙: 배포 완료 사실을 README와 CLAUDE.md에 반영 |
| [38](https://github.com/k-1026/TREAGENT/pull/38) | 소형 | `main` | docs/리서치: 여름 장소 후보 풀과 사실 확인표 v1 추가 |
| [39](https://github.com/k-1026/TREAGENT/pull/39) | 소형 | `main` | docs/브랜드: 가상 굿즈 시안 2종과 굿즈 설명 v1 추가 |
| [41](https://github.com/k-1026/TREAGENT/pull/41) | 소형 | `main` | docs/브랜드: 가상 굿즈 설명을 4종으로 확장 |
| [44](https://github.com/k-1026/TREAGENT/pull/44) | 소형 | `main` | docs/리서치: 여름 장소 사실 확인표에 팀원 확인 값과 코스 영향 메모 추가 |
| [45](https://github.com/k-1026/TREAGENT/pull/45) | 소형 | `main` | docs/기획: 팀 역할 분담 v1 추가 |
| [48](https://github.com/k-1026/TREAGENT/pull/48) | 소정 | `main` | chore/개발부분: Supabase 연동 환경 설정 추가 |
| [50](https://github.com/k-1026/TREAGENT/pull/50) | 민지 | `main` | docs/브랜드: 하랑이 이미지 5종 추가 (행동·아이템·표정·움직임) |
| [52](https://github.com/k-1026/TREAGENT/pull/52) | 소정 | `main` | chore/개발부분: Supabase init 설정 파일 추가 |

### 2026-11-15 (일)

- 대구 능금 출처 검증 기록
- Expo Router 시작점 전환과 lint 설정

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [54](https://github.com/k-1026/TREAGENT/pull/54) | 소형 | `main` | docs/리서치: 대구 능금 출처 검증 기록 v1 추가 |
| [56](https://github.com/k-1026/TREAGENT/pull/56) | 소정 | `main` | chore/개발부분: Expo Router 시작점 전환과 lint 설정 추가 |

### 2026-11-16 (월)

- 앱: 로그인·가입, 현재 위치 읽기, 위치·구·군 선택 화면
- 서버: 뼈대, 날씨 어댑터와 `POST /weather`, 규칙 함수 `decideMode`
- 앱 화면 스토리보드 v1, 게임 흐름 스토리 v1, 중구 관광자료 엑셀 v7

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [58](https://github.com/k-1026/TREAGENT/pull/58) | 소정 | `main` | feat/dev: add login, signup screens and auth context |
| [60](https://github.com/k-1026/TREAGENT/pull/60) | 소정 | `main` | feat/dev: add current location reading |
| [62](https://github.com/k-1026/TREAGENT/pull/62) | 소정 | `main` | feat/dev: add location and district screens |
| [64](https://github.com/k-1026/TREAGENT/pull/64) | 소정 | `main` | feat/dev: make location the first screen |
| [65](https://github.com/k-1026/TREAGENT/pull/65) | 소형 | `main` | docs/리서치: 대구 도시 연혁 보조 근거와 통계 교차 확인 v1 추가 |
| [69](https://github.com/k-1026/TREAGENT/pull/69) | 소정 | `main` | feat/개발부분: 서버 뼈대와 개발 환경 설정 추가 |
| [70](https://github.com/k-1026/TREAGENT/pull/70) | 소정 | `main` | chore/개발부분: expo 58.0.25 패치 업데이트 |
| [73](https://github.com/k-1026/TREAGENT/pull/73) | 민지 | `main` | docs/리서치: 중구 관광자료 엑셀 v7 추가 |
| [76](https://github.com/k-1026/TREAGENT/pull/76) | 민지 | `main` | docs/브랜드: 무료 장소 퀴즈 후보 추가 |
| [71](https://github.com/k-1026/TREAGENT/pull/71) | 소형 | `main` | docs/기획: 앱 화면 스토리보드 v1과 미션 화면(S-15~S-18) 추가 |
| [77](https://github.com/k-1026/TREAGENT/pull/77) | 소형 | `main` | docs/브랜드: 하랑이 모니터 피규어 시안 추가와 굿즈 문서 갱신 |
| [80](https://github.com/k-1026/TREAGENT/pull/80) | 소정 | `main` | feat/개발부분: 날씨 어댑터와 POST /weather 추가 |
| [82](https://github.com/k-1026/TREAGENT/pull/82) | 소정 | `main` | feat/개발부분: 규칙 함수 decideMode와 설정표 rule_config 추가 |
| [86](https://github.com/k-1026/TREAGENT/pull/86) | 소형 | `main` | docs/스토리보드: 타이틀부터 엔딩까지 게임 흐름 스토리 v1 추가 |
| [85](https://github.com/k-1026/TREAGENT/pull/85) | 소형 | `main` | docs/브랜드: 첫 만남 흐름과 열쇠·장부·앨범 구조를 세계관과 하랑이 예문에 반영 |

### 2026-11-17 (화)

- 서버·DB: 장소·코스 테이블, `POST /recommend`, 적합도 표와 중구 장소 43곳
- 앱: 코스 목록과 오늘의 길 화면
- 홈·로그인 목업, 하랑이 포즈·걷기, 컷씬 시안, 팀 결정 6건 명세 반영

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [88](https://github.com/k-1026/TREAGENT/pull/88) | 소정 | `main` | feat/개발부분: 장소 테이블과 DB 읽기, 모드별 장소 선택 추가 |
| [90](https://github.com/k-1026/TREAGENT/pull/90) | 소정 | `main` | feat/개발부분: POST /recommend로 날씨·모드·장소 선택 연결 |
| [94](https://github.com/k-1026/TREAGENT/pull/94) | 소형 | `main` | docs/기획: 홈 화면 구성·목업과 도트 배경 프롬프트 추가 |
| [96](https://github.com/k-1026/TREAGENT/pull/96) | 소형 | `main` | docs/브랜드: 2D 지도 시안 프롬프트 기록 추가 (보류) |
| [98](https://github.com/k-1026/TREAGENT/pull/98) | 소형 | `main` | docs/브랜드: 컷씬 ② 라인아트 애니메이션 시안 추가 |
| [100](https://github.com/k-1026/TREAGENT/pull/100) | 소정 | `main` | feat/개발부분: 앱에서 코스 목록과 오늘의 길 화면 추가 |
| [102](https://github.com/k-1026/TREAGENT/pull/102) | 소정 | `main` | feat/개발부분: 웹 확인용 개발 CORS 허용(CORS_ORIGIN) 추가 |
| [93](https://github.com/k-1026/TREAGENT/pull/93) | 소정 | `main` | feat/개발부분: 코스 테이블과 모드별 오늘의 길(코스 경로) 추가 |
| [104](https://github.com/k-1026/TREAGENT/pull/104) | 소형 | `main` | docs/기획: 홈 목업 보완과 투명 하랑이 PNG 교체 |
| [107](https://github.com/k-1026/TREAGENT/pull/107) | 소형 | `main` | docs/브랜드: 하랑이 도트 포즈 분할과 포즈 목록 추가 |
| [108](https://github.com/k-1026/TREAGENT/pull/108) | 소형 | `main` | docs/기획: 할 일 v1 추가 (DES·CON·PM·AI 대사·FE 화면) |
| [111](https://github.com/k-1026/TREAGENT/pull/111) | 소형 | `main` | docs/기획: 할 일 v1 진행 상황 갱신 |
| [112](https://github.com/k-1026/TREAGENT/pull/112) | 민지 | `main` | docs/발표: 11/18 스토리보드 프로젝트 발표 pptx·pdf·html 추가 |
| [114](https://github.com/k-1026/TREAGENT/pull/114) | 민지 | `main` | docs/브랜드: 하랑이 3D 렌더·첫 화면 영상·픽셀 표정 시트 추가 |
| [116](https://github.com/k-1026/TREAGENT/pull/116) | 소형 | `main` | chore/브랜드: 탈락 시안 폴더(images/archive) 삭제 |
| [118](https://github.com/k-1026/TREAGENT/pull/118) | 소형 | `main` | docs/기획: 기술 명세에 2026-11-17 팀 논의 결정 6건 반영 |
| [126](https://github.com/k-1026/TREAGENT/pull/126) | 소형 | `main` | docs/기획: 코스 A 설명을 시드 코스 C01 기준으로 정리 |
| [120](https://github.com/k-1026/TREAGENT/pull/120) | 소정 | `main` | feat/개발부분: 장소 적합도 표와 중구 장소 43곳 추가 |
| [124](https://github.com/k-1026/TREAGENT/pull/124) | 소형 | `main` | docs/기획: 길동무 수를 장소 방문 때 보이도록 문구와 규칙 수정 |
| [128](https://github.com/k-1026/TREAGENT/pull/128) | 소형 | `main` | docs/기획: 타이틀·로그인·가입·위치 확인·구·군 선택 화면 목업 추가 |
| [132](https://github.com/k-1026/TREAGENT/pull/132) | 민지 | `main` | docs/브랜드: 하랑이 제자리 걷기 애니메이션 추가 |
| [130](https://github.com/k-1026/TREAGENT/pull/130) | 소형 | `main` | feat/브랜드: 하랑이 옆모습 걷기 4프레임 추가와 홈 목업 외출 모션 적용 |
| [125](https://github.com/k-1026/TREAGENT/pull/125) | 소형 | `main` | docs/기획: "능금 스탬프" 표기를 "능금 도장"으로 정리 |
| [134](https://github.com/k-1026/TREAGENT/pull/134) | 소정 | `main` | feat/개발부분: 장소 선택이 역할·모드별 적합도를 읽도록 변경 |
| [136](https://github.com/k-1026/TREAGENT/pull/136) | 소형 | `main` | rename/브랜드: 하랑이 문서를 profile·pose 폴더로 이동 |

### 2026-11-18 (수)

- 발표 피치·후속 발표·대본·예상 질문
- 중구 시장·SOM·단위 경제 근거 조사

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [138](https://github.com/k-1026/TREAGENT/pull/138) | 소형 | `main` | docs/기획: A5 명세 반영에 맞춰 옛 문구 정리 |
| [140](https://github.com/k-1026/TREAGENT/pull/140) | 소형 | `main` | docs/발표: 스토리보드 발표 자료의 옛 결정 문구 정리 |
| [141](https://github.com/k-1026/TREAGENT/pull/141) | 소정 | `main` | docs/발표: 피치 7장 발표 html 초안 v1 추가 |
| [144](https://github.com/k-1026/TREAGENT/pull/144) | 소형 | `main` | docs/발표: 11/18 피치 개요 v1 (7장 체크표 포함) |
| [145](https://github.com/k-1026/TREAGENT/pull/145) | 소형 | `main` | docs/발표: 피치 개요 체크표 가독성 개선과 현황·1문제 보완 |
| [150](https://github.com/k-1026/TREAGENT/pull/150) | 민지 | `main` | docs/발표: 11/18 이어서 발표 html 초안 v1 추가 |
| [152](https://github.com/k-1026/TREAGENT/pull/152) | 민지 | `main` | docs/리서치: 대구 중구 여름 코스 사업 모델 근거 조사 v1 추가 |
| [154](https://github.com/k-1026/TREAGENT/pull/154) | 민지 | `main` | docs/리서치: 대구 중구 시장·SOM·단위 경제 근거 v2 추가 |
| [158](https://github.com/k-1026/TREAGENT/pull/158) | 소형 | `main` | docs/발표: 11/18 피치 후속 발표 v3, 발표 대본, 예상 질문 추가 |
| [162](https://github.com/k-1026/TREAGENT/pull/162) | 민지 | `main` | docs/리서치: 발표 3·4장 보완 조사 v1 추가 |
| [164](https://github.com/k-1026/TREAGENT/pull/164) | 민지 | `main` | docs/리서치: 발표 3·4장 보완 조사 원문 검증과 정정 |
| [165](https://github.com/k-1026/TREAGENT/pull/165) | 민지 | `main` | docs/리서치: 중구 SOM 빈칸 입력 템플릿과 채우는 방법 v1 추가 |
| [168](https://github.com/k-1026/TREAGENT/pull/168) | 민지 | `main` | docs/리서치: 중구 방문자 월별 값 36개월과 증감률 직접 계산 추가 |

### 2026-11-19 (목)

- 브랜치를 `dev`·`main`·`presentation` 3개로 분리, 이슈 자동 생성 중단
- 서버: AI 길 구성·소요시간·하랑이 브리핑 / 앱: 오늘의 길 화면
- 여행 흐름·경로 변경·쉼터 목업, 시장·단가·손익 근거 정리

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [170](https://github.com/k-1026/TREAGENT/pull/170) | 소정 | `main` | docs/규칙: 브랜치를 dev·main·presentation 3개로 나누고 이슈 자동 생성 중단 |
| [159](https://github.com/k-1026/TREAGENT/pull/159) | 소형 | `main` | docs/발표: 최종 발표 대본, 팀·수익 구조·요청 장 수정 |
| [157](https://github.com/k-1026/TREAGENT/pull/157) | 소형 | `main` | feat/스토리보드: 목업 발표 모드 추가 (?only 화면만, ?lock 자동 전환 끔) |
| [172](https://github.com/k-1026/TREAGENT/pull/172) | 민지 | `dev` | docs/리서치: 중구 이용자 규모와 지자체 계약 매출 v3, 계산 시트 추가 |
| [174](https://github.com/k-1026/TREAGENT/pull/174) | 소형 | `main` | feat/스토리보드: 경로 변경(S-07)과 코스 브리핑 씬 재구성 |
| [175](https://github.com/k-1026/TREAGENT/pull/175) | 소정 | `dev` | feat/개발부분: AI 길 구성·소요시간·하랑이 브리핑·새로고침 서버 추가 |
| [176](https://github.com/k-1026/TREAGENT/pull/176) | 소정 | `dev` | feat/개발부분: 앱에 오늘의 길 화면 추가 |
| [178](https://github.com/k-1026/TREAGENT/pull/178) | 소정 | `dev` | docs/리서치: 시장·단가·손익 근거 정리 v2 추가 |
| [177](https://github.com/k-1026/TREAGENT/pull/177) | 소형 | `main` | feat/스토리보드: 쉼터 안내(S-14)와 날씨별 방 배경 적용 |

### 2026-11-20 (금)

- 배포 정비: Dockerfile, `vercel.json`, 매일 18시 `dev → main` 자동 승격
- 프로필과 팀 모드 (DB·서버·앱), 후보 길 3개
- 첫 만남·인증 실패 목업, 스프라이트 채택, 팀원 세팅 가이드

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [179](https://github.com/k-1026/TREAGENT/pull/179) | 소정 | `dev` | feat/개발부분: 서버 Dockerfile과 docker-compose 추가 |
| [180](https://github.com/k-1026/TREAGENT/pull/180) | 소정 | `main` | Dev |
| [181](https://github.com/k-1026/TREAGENT/pull/181) | 소정 | `main` | fix/개발부분: 웹 배포 새로고침 404를 막는 vercel.json 추가 |
| [182](https://github.com/k-1026/TREAGENT/pull/182) | 소정 | `dev` | chore/도구: dev → main 자동 승격 워크플로 추가와 규칙 문서 수정 |
| [183](https://github.com/k-1026/TREAGENT/pull/183) | 소정 | `dev` | docs/개발부분: README에 Railway·Vercel 배포와 환경 맞추기 안내 반영 |
| [184](https://github.com/k-1026/TREAGENT/pull/184) | 소정 | `dev` | chore/도구: 자동 승격 시각을 매일 18시로 변경 |
| [185](https://github.com/k-1026/TREAGENT/pull/185) | 소정 | `main` | chore/도구: dev → main 첫 반영 (자동 승격 워크플로, 배포 문서) |
| [186](https://github.com/k-1026/TREAGENT/pull/186) | 소정 | `dev` | docs/개발부분: 팀원 세팅 가이드 추가 (앱·서버·패키지 전달 방법) |
| [187](https://github.com/k-1026/TREAGENT/pull/187) | 소정 | `dev` | docs/개발부분: 구조도와 세팅 순서도를 색 있는 SVG 그림으로 반영 |
| [189](https://github.com/k-1026/TREAGENT/pull/189) | 소정 | `dev` | fix/개발부분: main을 dev에 합쳐 승격 PR 충돌 해소 |
| [190](https://github.com/k-1026/TREAGENT/pull/190) | 소형 | `dev` | docs/스토리보드: 현재 화면 목업과 디자인 기준, 발표 비교 자료 정리 |
| [191](https://github.com/k-1026/TREAGENT/pull/191) | 소형 | `dev` | docs/브랜드: 여행 아이템 시트 채택과 프롬프트 기록 추가 |
| [192](https://github.com/k-1026/TREAGENT/pull/192) | 소형 | `dev` | feat/스토리보드: 준비물 아이콘 연결과 목업 글자 크기 조정 |
| [193](https://github.com/k-1026/TREAGENT/pull/193) | 소정 | `dev` | feat/개발부분: profiles 표(닉네임·나이대) SQL 추가 |
| [194](https://github.com/k-1026/TREAGENT/pull/194) | 소정 | `dev` | feat/개발부분: 서버 프로필 API 추가 (닉네임 중복 방지·중복 확인) |
| [195](https://github.com/k-1026/TREAGENT/pull/195) | 소정 | `dev` | feat/개발부분: 서버 추천 API에 후보 길 여러 개(count) 추가 |
| [196](https://github.com/k-1026/TREAGENT/pull/196) | 소정 | `dev` | feat/개발부분: 앱 오늘의 길 후보 3개 화면과 프로필(닉네임·나이대) 추가 |
| [197](https://github.com/k-1026/TREAGENT/pull/197) | 소형 | `dev` | feat/스토리보드: 첫 만남 프로필 화면 추가 (닉네임·나이대 필수) |
| [198](https://github.com/k-1026/TREAGENT/pull/198) | 소형 | `dev` | feat/스토리보드: 홈 목업에 인증 실패·하랑이 대사·지역 변경·내 정보 정리 추가 |
| [199](https://github.com/k-1026/TREAGENT/pull/199) | 소정 | `dev` | docs/개발부분: 세팅 가이드에 dev 기준 앱 개발 시 로컬 서버 필요 반영 |
| [200](https://github.com/k-1026/TREAGENT/pull/200) | 소정 | `dev` | feat/개발부분: 팀 후보 길 표(party_route_candidates) SQL 추가와 실행 순서 표 보완 |
| [201](https://github.com/k-1026/TREAGENT/pull/201) | 소정 | `dev` | feat/개발부분: 서버 팀 후보 길 만들기·고르기 추가 (방장이 후보 3개 중 선택) |
| [202](https://github.com/k-1026/TREAGENT/pull/202) | 소정 | `dev` | feat/개발부분: 앱 팀 모드 화면 추가 (팀 만들기·들어가기·대기실·후보 고르기) |
| [203](https://github.com/k-1026/TREAGENT/pull/203) | 소정 | `dev` | chore/도구: main을 dev에 합쳐 자동 승격 충돌 해소 (dev/README.md는 dev 판 유지) |
| [204](https://github.com/k-1026/TREAGENT/pull/204) | 소정 | `dev` | chore/도구: main을 dev에 병합 커밋으로 다시 합침 (자동 승격 충돌 해소, #203 squash 보완) |
| [205](https://github.com/k-1026/TREAGENT/pull/205) | 소정 | `dev` | chore/도구: main을 dev에 병합 커밋으로 합침 (자동 승격 충돌 해소, #203·#204 squash 보완) |
| [207](https://github.com/k-1026/TREAGENT/pull/207) | 소형 | `dev` | feat/브랜드: 메인 화면 스프라이트 3종 채택 (장부·능금·하랑이 꼬리) |

- 자동 승격 PR: [206](https://github.com/k-1026/TREAGENT/pull/206), [209](https://github.com/k-1026/TREAGENT/pull/209)

### 2026-11-23 (월)

- T맵 연동: 도보 경로·장소 검색 API, 지도·여행 화면, 길 안내
- 앱 시작·홈 화면을 목업대로 변경
- 스토리보드: 통합 지도, 운영자 웹·휴관·빈 상태 목업, 결정 요약
- 워크플로우 현황 보드, README 재작성

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [208](https://github.com/k-1026/TREAGENT/pull/208) | 민지 | `dev` | feat/개발부분: 로그인 전 화면을 목업대로 변경 (타이틀·로그인·가입·위치·구·군·처음 만나요) |
| [210](https://github.com/k-1026/TREAGENT/pull/210) | 소정 | `dev` | docs/기획: 워크플로우 현황 보드 html 추가 (강의 산출물 대비 현황, task 배정) |
| [211](https://github.com/k-1026/TREAGENT/pull/211) | 소정 | `dev` | docs/구조: README를 현재 상황과 전체 폴더 구조 기준으로 다시 작성 |
| [214](https://github.com/k-1026/TREAGENT/pull/214) | 소정 | `dev` | docs/구조: README 소개 문장을 맨 위로 옮기고 바로 보기 확인일 표기 정리 |
| [216](https://github.com/k-1026/TREAGENT/pull/216) | 소정 | `dev` | feat/개발부분: 서버 .env.example에 TMAP 앱키 항목 추가 |
| [217](https://github.com/k-1026/TREAGENT/pull/217) | 소형 | `dev` | feat/브랜드: 하랑이 스티커 6종 추가와 컷씬 기본 프롬프트 기록 |
| [218](https://github.com/k-1026/TREAGENT/pull/218) | 소형 | `dev` | feat/브랜드: 열쇠·덮인 장부·부채·납작만두 스프라이트 저장 및 메타데이터 등록 |
| [219](https://github.com/k-1026/TREAGENT/pull/219) | 소형 | `dev` | feat/스토리보드: 앨범 컷씬 재생 시점 결정 (컷씬 A는 두 번째 여행 중반) |
| [220](https://github.com/k-1026/TREAGENT/pull/220) | 소형 | `dev` | docs/기획: 스토리보드 결정 요약 v1 추가 |
| [221](https://github.com/k-1026/TREAGENT/pull/221) | 소형 | `dev` | docs/기획: 목업과 앱 차이 점검 v1 추가 |
| [222](https://github.com/k-1026/TREAGENT/pull/222) | 소형 | `dev` | feat/스토리보드: 운영자 웹 목업 v1 (로그인·권한, 장소 운영 상태, 저장 결과·이력) |
| [223](https://github.com/k-1026/TREAGENT/pull/223) | 민지 | `dev` | feat/개발부분: 화면을 앱·웹 폭에 맞추고 위치 확인 화면 다듬기 |
| [225](https://github.com/k-1026/TREAGENT/pull/225) | 소형 | `main` | Dev |
| [224](https://github.com/k-1026/TREAGENT/pull/224) | 소형 | `dev` | feat/스토리보드: 여행 지도 목업 v1 (티맵 인앱, 도장·미션·완주 흐름) |
| [226](https://github.com/k-1026/TREAGENT/pull/226) | 민지 | `dev` | feat/개발부분: 목업 기준으로 앱 시작 화면 디자인 조정 |
| [227](https://github.com/k-1026/TREAGENT/pull/227) | 소형 | `dev` | feat/스토리보드: 날씨·쉼터 화면 통일 (홈 뱃지 → 날씨, 쉼터는 한 화면으로 연결) |
| [228](https://github.com/k-1026/TREAGENT/pull/228) | 소형 | `dev` | feat/스토리보드: 여행 지도 내 위치 아이콘을 하랑이 정면 시안으로 변경 |
| [230](https://github.com/k-1026/TREAGENT/pull/230) | 민지 | `dev` | feat/개발부분: 홈 화면(S-03) 추가와 위치 확인 화면 연결 정리 |
| [229](https://github.com/k-1026/TREAGENT/pull/229) | 소형 | `dev` | feat/스토리보드: 실시간 지도 화면 통합 (여행 지도·방문 확인·경로 변경을 통합 지도 화면 하나로) |
| [231](https://github.com/k-1026/TREAGENT/pull/231) | 소형 | `dev` | feat/스토리보드: 빈 상태 목업 v1 (장부·앨범·주머니·오늘 페이지) |
| [232](https://github.com/k-1026/TREAGENT/pull/232) | 소형 | `dev` | feat/스토리보드: 휴관 시연 흐름 목업 v1 (운영자 중단 → 이용자 대체 길) |
| [233](https://github.com/k-1026/TREAGENT/pull/233) | 소형 | `dev` | docs/브랜드: 하랑이 고정 요소 표 v1 추가와 스프라이트 설명 바람 무늬로 수정 |
| [235](https://github.com/k-1026/TREAGENT/pull/235) | 소정 | `dev` | feat/개발부분: 도보 경로 응답에 길 안내 지점과 구간 끝 위치 추가 |
| [234](https://github.com/k-1026/TREAGENT/pull/234) | 소형 | `dev` | feat/스토리보드: 지도 내 위치 마커를 이동 상태별 하랑이 방향으로 전환 |
| [236](https://github.com/k-1026/TREAGENT/pull/236) | 소정 | `dev` | feat/개발부분: 여행 지도에 길 안내(위치 추적·남은 거리·이탈 제안·도착 확인) 추가 |

- 자동 승격 PR: [212](https://github.com/k-1026/TREAGENT/pull/212), [213](https://github.com/k-1026/TREAGENT/pull/213), [215](https://github.com/k-1026/TREAGENT/pull/215)

### 2026-11-24 (화)

- 에이전트 구조 설계 v1·v2, 서버 API 로그인 필수화, 기획서·BM 캔버스·레드팀 검증
- 앱 화면 이식: 홈 상태·날씨·장부·경로 변경·미션·내 여행 카드·컷씬
- 미션·컷씬·카드 목업, 하랑이 이미지를 `brand/images/`로 분리
- 자동 승격 스케줄 보강

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [237](https://github.com/k-1026/TREAGENT/pull/237) | 소정 | `dev` | docs/기획: 에이전트 구조 설계 v1과 구조도 SVG 8장 추가 |
| [238](https://github.com/k-1026/TREAGENT/pull/238) | 소정 | `dev` | feat/개발부분: 서버 API 로그인 필수화와 앱 토큰 자동 첨부 |
| [239](https://github.com/k-1026/TREAGENT/pull/239) | 소정 | `dev` | docs/기획: 기획서 v1과 시뮬레이션 3개, BM 캔버스 12블록·가치 제안·레드팀 검증·여정 지도 추가 |
| [241](https://github.com/k-1026/TREAGENT/pull/241) | 소형 | `dev` | feat/스토리보드: 미션 흐름 목업(S-15~S-18)과 지도 연결 |
| [242](https://github.com/k-1026/TREAGENT/pull/242) | 소형 | `dev` | feat/스토리보드: 미션 장부 연결과 지도 도장 반영 |
| [243](https://github.com/k-1026/TREAGENT/pull/243) | 소형 | `dev` | feat/스토리보드: 고정 컷씬 재생 목업과 컷씬 ① 시점 통일 |
| [245](https://github.com/k-1026/TREAGENT/pull/245) | 소형 | `dev` | feat/스토리보드: 지도 컷씬 ② 연결과 미션 후 오늘 페이지 연결 |
| [246](https://github.com/k-1026/TREAGENT/pull/246) | 소형 | `dev` | feat/스토리보드: 빈 상태 공통 일러스트 적용 |
| [247](https://github.com/k-1026/TREAGENT/pull/247) | 소형 | `dev` | feat/스토리보드: 경로 변경 화면(S-07)과 홈·빈 상태 연결 |
| [248](https://github.com/k-1026/TREAGENT/pull/248) | 소형 | `dev` | rename/브랜드: 하랑이 이미지를 brand/images로 분리 (캐릭터·아이템 하위 폴더) |
| [249](https://github.com/k-1026/TREAGENT/pull/249) | 소형 | `dev` | feat/스토리보드: 하랑이와 대화하기 홈 최종 목업 (dev 병합, 이미지 경로 갱신) |
| [250](https://github.com/k-1026/TREAGENT/pull/250) | 소형 | `dev` | fix/스토리보드: 홈 준비물 아이콘 경로를 brand/images/items로 수정 |
| [251](https://github.com/k-1026/TREAGENT/pull/251) | 소형 | `dev` | fix/스토리보드: 홈 장부 '내 여행' 제목 설명 문구 제거 |
| [252](https://github.com/k-1026/TREAGENT/pull/252) | 소형 | `dev` | fix/스토리보드: 장부 지도·내 여행·앨범 탭 모서리와 테두리 통일 |
| [253](https://github.com/k-1026/TREAGENT/pull/253) | 민지 | `dev` | feat/개발부분: 홈 목업 갱신본 반영과 하랑이와 대화하기 화면 추가 |
| [254](https://github.com/k-1026/TREAGENT/pull/254) | 민지 | `dev` | feat/개발부분: 홈 상태 8종과 실제 날씨 배지 연결 |
| [256](https://github.com/k-1026/TREAGENT/pull/256) | 민지 | `dev` | feat/개발부분: 날씨 상세 화면 추가와 홈 폭염·호우·확인 불가 안내 정리 |
| [255](https://github.com/k-1026/TREAGENT/pull/255) | 민지 | `dev` | feat/개발부분: 장부·주머니·오늘 페이지 화면 추가 |
| [257](https://github.com/k-1026/TREAGENT/pull/257) | 민지 | `dev` | feat/개발부분: 경로 변경 화면(S-07) 추가와 홈 알림 띠 연결 |
| [258](https://github.com/k-1026/TREAGENT/pull/258) | 민지 | `dev` | feat/개발부분: 미션 흐름 화면(S-15~S-18) 추가 |
| [259](https://github.com/k-1026/TREAGENT/pull/259) | 소형 | `dev` | feat/스토리보드: 내 여행 카드 목록·전체보기와 하랑이 얼굴 스프라이트 적용 |
| [260](https://github.com/k-1026/TREAGENT/pull/260) | 민지 | `dev` | fix/개발부분: 미션 퀴즈 힌트 버튼 수정과 남은 쉼터 정리, 여행 지도 빈 화면 정리 |
| [261](https://github.com/k-1026/TREAGENT/pull/261) | 소형 | `dev` | fix/스토리보드: 내 여행 카드 대사에서 '하랑이:' 이름 표시 제거 |
| [262](https://github.com/k-1026/TREAGENT/pull/262) | 민지 | `dev` | feat/개발부분: 내 여행 카드(9:16) 목록·미리보기와 하랑이 얼굴 그림 교체 |
| [264](https://github.com/k-1026/TREAGENT/pull/264) | 소형 | `dev` | fix/스토리보드: 카드 대사 위치·아이콘 크기 조정, 저장·공유 버튼 모서리 다듬기 |
| [263](https://github.com/k-1026/TREAGENT/pull/263) | 소정 | `dev` | docs/기획: 에이전트 구조 설계 v2와 구조도 추가 |
| [265](https://github.com/k-1026/TREAGENT/pull/265) | 민지 | `dev` | fix/개발부분: 내 여행 카드를 최신 목업(#261·#264)에 맞춤 |
| [266](https://github.com/k-1026/TREAGENT/pull/266) | 민지 | `dev` | fix/개발부분: 내 여행 카드 화면에서 하랑이 일기 보기 버튼 삭제 |
| [267](https://github.com/k-1026/TREAGENT/pull/267) | 민지 | `dev` | feat/개발부분: 여행 지도 머리글·도장 확인·미션·완주 한 장을 목업에 맞춤 |
| [268](https://github.com/k-1026/TREAGENT/pull/268) | 민지 | `dev` | feat/개발부분: 모든 길·코스 상세 화면을 목업에 맞춤 |
| [269](https://github.com/k-1026/TREAGENT/pull/269) | 민지 | `dev` | feat/개발부분: 컷씬 재생 화면 추가와 앨범 연결 |
| [271](https://github.com/k-1026/TREAGENT/pull/271) | 소정 | `dev` | fix/도구: 자동 승격 스케줄을 정시에서 벗어난 시각으로 여러 번 시도하도록 변경 |

- 자동 승격 PR: [240](https://github.com/k-1026/TREAGENT/pull/240), [270](https://github.com/k-1026/TREAGENT/pull/270)

### 2026-11-25 (수)

- 에이전트 공통 기반과 관리자 화면 `/admin`
- 타이틀·내 정보·홈 화면 목업 맞춤, 완주 카드
- 클릭 시연 페이지 추가 후 삭제, 11/27 발표 자료 초안

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [273](https://github.com/k-1026/TREAGENT/pull/273) | 민지 | `dev` | feat/개발부분: 타이틀 화면 장부를 닫힌 바람 장부 그림으로 교체 |
| [244](https://github.com/k-1026/TREAGENT/pull/244) | 소형 | `dev` | fix/스토리보드: 컷씬 다시 보기 문구 정리 |
| [276](https://github.com/k-1026/TREAGENT/pull/276) | 민지 | `dev` | fix/개발부분: 컷씬 다시 보기 끝 문구를 최신 목업(#244)에 맞춤 |
| [274](https://github.com/k-1026/TREAGENT/pull/274) | 민지 | `dev` | feat/개발부분: 로그인·가입 머리글 장부를 닫힌 바람 장부 그림으로 교체 |
| [277](https://github.com/k-1026/TREAGENT/pull/277) | 민지 | `dev` | feat/개발부분: 내 정보 화면을 목업(#v-me)에 맞춤 |
| [280](https://github.com/k-1026/TREAGENT/pull/280) | 민지 | `dev` | feat/스토리보드: 앱과 따로 만든 클릭 시연 페이지 추가 |
| [281](https://github.com/k-1026/TREAGENT/pull/281) | 소정 | `dev` | feat/개발부분: 에이전트 공통 기반과 관리자 화면(/admin) 추가 |
| [282](https://github.com/k-1026/TREAGENT/pull/282) | 민지 | `dev` | feat/스토리보드: 시연 페이지 v2 — 움직임 넣은 클릭 시연판 |
| [284](https://github.com/k-1026/TREAGENT/pull/284) | 민지 | `dev` | chore/스토리보드: 앱 시연 페이지 v1·v2 삭제 |
| [283](https://github.com/k-1026/TREAGENT/pull/283) | 소정 | `presentation` | docs/발표: 11/27 에이전트·스토리보드 발표 자료 초안과 장별 설명 추가 |
| [279](https://github.com/k-1026/TREAGENT/pull/279) | 민지 | `dev` | chore/개발부분: 안 쓰는 하랑이 버튼 그림과 장부 도형 코드 삭제 |
| [285](https://github.com/k-1026/TREAGENT/pull/285) | 민지 | `dev` | feat/개발부분: 여행 지도 [완주 한 장 보기]를 9:16 완주 카드로 바꿈 |
| [286](https://github.com/k-1026/TREAGENT/pull/286) | 소형 | `dev` | feat/개발부분: 홈 화면을 HTML 목업에 맞춤 (출발 연출·간격·아이콘) |
| [287](https://github.com/k-1026/TREAGENT/pull/287) | 소형 | `main` | feat/title: 타이틀 화면 제목을 로고 이미지로 교체 |
| [288](https://github.com/k-1026/TREAGENT/pull/288) | 민지 | `presentation` | docs/발표: 11/27 에이전트 발표 13장 pptx와 장별 대본 추가 |

- 자동 승격 PR: [272](https://github.com/k-1026/TREAGENT/pull/272)

### 2026-11-26 (목)

- 에이전트 6개, AI 키·모델 전환, 골든셋, 관리자 대시보드, 게임 표 SQL
- 앱에 미션·대화·기록 연결, 대중교통 모드
- 11/27 발표 최종 pptx·pdf·html

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [289](https://github.com/k-1026/TREAGENT/pull/289) | 소정 | `dev` | feat/개발부분: 에이전트 게임 표와 장소 좌표 채움 SQL 추가 |
| [290](https://github.com/k-1026/TREAGENT/pull/290) | 소정 | `dev` | feat/개발부분: 길 안내 서버에 대중교통 모드 추가 |
| [291](https://github.com/k-1026/TREAGENT/pull/291) | 소정 | `dev` | feat/개발부분: 에이전트 6개와 AI 키·모델 전환, 골든셋, 관리자 대시보드 추가 |
| [292](https://github.com/k-1026/TREAGENT/pull/292) | 소정 | `dev` | feat/개발부분: 앱에 미션·대화·기록 연결과 길 안내 지도 개선 |
| [293](https://github.com/k-1026/TREAGENT/pull/293) | 소형 | `dev` | feat/개발부분: 타이틀 로고 이미지 교체와 배치 조정 |
| [294](https://github.com/k-1026/TREAGENT/pull/294) | 소형 | `dev` | feat/개발부분: 위치 화면 말풍선과 가입 화면 문구 정리 |
| [295](https://github.com/k-1026/TREAGENT/pull/295) | 소형 | `dev` | feat/개발부분: 처음 만나요 글자 크기와 온점 정리 |
| [296](https://github.com/k-1026/TREAGENT/pull/296) | 민지 | `presentation` | docs/발표: 11/27 발표 최종 15장 pptx  |
| [297](https://github.com/k-1026/TREAGENT/pull/297) | 민지 | `presentation` | chore/도구: presentation 브랜치에도 Slack 알림 추가 |
| [299](https://github.com/k-1026/TREAGENT/pull/299) | 민지 | `발표` | docs/발표: 11/27 발표 최종 15장 pptx 추가 (v4) |
| [301](https://github.com/k-1026/TREAGENT/pull/301) | 민지 | `발표` | docs/발표: 11/27 발표 대본 v3 추가 |
| [303](https://github.com/k-1026/TREAGENT/pull/303) | 민지 | `발표` | docs/발표: 11/27 발표 pptx를 넘겨 보는 html 추가 |
| [306](https://github.com/k-1026/TREAGENT/pull/306) | 민지 | `presentation` | docs/발표: 11/27 발표 pptx 제목·카드 제목 글꼴 통일 |
| [305](https://github.com/k-1026/TREAGENT/pull/305) | 민지 | `발표` | docs/발표: 11/27 발표 pptx 제목 글꼴을 HY견고딕으로 바꿈 |
| [307](https://github.com/k-1026/TREAGENT/pull/307) | 민지 | `presentation` | docs/발표: 11/27 발표 예전 초안 4개 삭제 |
| [309](https://github.com/k-1026/TREAGENT/pull/309) | 민지 | `발표` | docs/발표: 11/27 발표 pdf 추가 |
| [310](https://github.com/k-1026/TREAGENT/pull/310) | 민지 | `presentation` | docs/발표: 11/27 발표 pdf 추가 |
| [313](https://github.com/k-1026/TREAGENT/pull/313) | 민지 | `발표` | docs/발표: 11/27 발표 머리표 배치와 글꼴 정리 |
| [314](https://github.com/k-1026/TREAGENT/pull/314) | 민지 | `dev` | feat/개발부분: 목업에 맞춰 브리핑→홈 출발, 공유 칩, 첫 완주 컷씬, 빈 화면 버튼 추가 |
| [312](https://github.com/k-1026/TREAGENT/pull/312) | 민지 | `presentation` | docs/발표: 11/27 발표 머리표 배치와 글꼴 정리 |
| [315](https://github.com/k-1026/TREAGENT/pull/315) | 소형 | `dev` | feat/개발부분: 친구와 함께 화면 정리와 하랑이 추가 |

### 2026-11-27 (금)

- 화면 틀·글자·버튼 정리, 위치 없이 진입했을 때 안내
- 내 여행 카드 뒤집기·저장·공유, 도착 확인 실패 카드(S-06)
- 여행 저장·방문 인증·완주 설계 초안과 결정 요청

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [316](https://github.com/k-1026/TREAGENT/pull/316) | 소형 | `dev` | feat/개발부분: 헤더 화면 틀 통일, 날씨 칸 모양, 위치 화면 뒤로 버튼 |
| [317](https://github.com/k-1026/TREAGENT/pull/317) | 민지 | `dev` | fix/개발부분: 위치 없이 오늘의 길에 왔을 때 위치 화면으로 안내, 출발 대사 '길' 겹침 수정 |
| [318](https://github.com/k-1026/TREAGENT/pull/318) | 민지 | `dev` | feat/개발부분: 오늘 페이지 빈 화면에 다른 길 보기 버튼 추가 |
| [320](https://github.com/k-1026/TREAGENT/pull/320) | 민지 | `main` | docs/발표: main에 11/27 발표 pptx·pdf 추가 |
| [321](https://github.com/k-1026/TREAGENT/pull/321) | 민지 | `main` | docs/발표: main에 11/27 발표 html 추가 |
| [319](https://github.com/k-1026/TREAGENT/pull/319) | 소형 | `dev` | feat/개발부분: 오늘의 길 화면 정리, 하랑이 그림 크기 통일, 뒤로 라벨 통일 |
| [323](https://github.com/k-1026/TREAGENT/pull/323) | 민지 | `dev` | docs/기획: 여행 저장·방문 인증·완주 설계 초안 v1 추가 |
| [322](https://github.com/k-1026/TREAGENT/pull/322) | 소형 | `dev` | feat/개발부분: 위치 설정 화면 분리, 홈 아이콘, 옛 테두리와 작은 글자 정리 |
| [324](https://github.com/k-1026/TREAGENT/pull/324) | 소형 | `dev` | feat/개발부분: 여행 지도에 대체 길 보기, 완주 카드에 장부에서 보기 연결 |
| [325](https://github.com/k-1026/TREAGENT/pull/325) | 민지 | `dev` | fix/개발부분: 모든 길·코스 상세에 위치 없이 왔을 때 위치 화면으로 안내 |
| [327](https://github.com/k-1026/TREAGENT/pull/327) | 민지 | `dev` | feat/개발부분: 여행 지도 경로 실패 시 다음 장소 주소·인증 지점 안내 |
| [326](https://github.com/k-1026/TREAGENT/pull/326) | 민지 | `dev` | docs/기획: 여행 저장·방문·완주 결정 요청 v1 추가 |
| [328](https://github.com/k-1026/TREAGENT/pull/328) | 소형 | `dev` | feat/개발부분: 출발 화살표 한 그림화, 나가지 않기 확인 팝업, 오늘 페이지·날씨 뱃지 테두리 맞춤 |
| [329](https://github.com/k-1026/TREAGENT/pull/329) | 소형 | `dev` | feat/개발부분: 여행 지도 한 화면 배치, 코스 카드에 도장·거리·시간 통합 |
| [330](https://github.com/k-1026/TREAGENT/pull/330) | 소형 | `dev` | feat/개발부분: 장부 앨범 빈 화면 버튼을 '오늘의 길 고르기'로 통일 |
| [331](https://github.com/k-1026/TREAGENT/pull/331) | 소형 | `dev` | feat/개발부분: 여행 지도 이탈 팝업, 경로 변경 하랑이 말풍선, 홈 정리 |
| [332](https://github.com/k-1026/TREAGENT/pull/332) | 소형 | `dev` | feat/개발부분: 여행 지도 도착 확인 실패 카드(S-06) 추가 |
| [333](https://github.com/k-1026/TREAGENT/pull/333) | 소형 | `dev` | feat/개발부분: 하랑이 안경 얼굴·지시봉 포즈 스프라이트 추가 |
| [334](https://github.com/k-1026/TREAGENT/pull/334) | 소형 | `dev` | feat/개발부분: 개발용 홈 상태 선택 패널 추가 |
| [335](https://github.com/k-1026/TREAGENT/pull/335) | 소형 | `dev` | feat/브랜드: 하랑이 포즈 스프라이트 4종과 프롬프트 추가 |
| [337](https://github.com/k-1026/TREAGENT/pull/337) | 민지 | `dev` | feat/개발부분: 여행 카드 저장과 공유 칩의 공유창 연결 |
| [336](https://github.com/k-1026/TREAGENT/pull/336) | 소형 | `dev` | feat/개발부분: 내 여행 카드 뒤집기 애니메이션 추가 |
| [338](https://github.com/k-1026/TREAGENT/pull/338) | 소형 | `dev` | feat/개발부분: 내 여행 카드 저장 시 앞뒤 두 장 daeprica 앨범 저장, 앞면 날씨 한 줄 |
| [339](https://github.com/k-1026/TREAGENT/pull/339) | 소형 | `dev` | fix/개발부분: 카드 공유 팝업 개선 (로고·체인 아이콘·문자 추가, 닫기 간격) |
| [340](https://github.com/k-1026/TREAGENT/pull/340) | 민지 | `dev` | fix/개발부분: 여행 카드 앨범 저장이 막혀도 사진첩에 저장, 사진 권한 설정 하나로 (팀 결정 필요) |
| [341](https://github.com/k-1026/TREAGENT/pull/341) | 소형 | `dev` | chore/개발부분: 완주 카드 글자 최소 11px 보장, 쓰지 않는 도장 확인 시트 제거 |
| [342](https://github.com/k-1026/TREAGENT/pull/342) | 소형 | `dev` | feat/개발부분: 미션 화면에 하랑이 얼굴 추가, 미션 내용 보기 펼침 |

### 2026-11-30 (월)

- 중구 장소 조사와 코스 후보 113개·코스 카드·엑셀
- 여행 지도 도착 유지·안내, 미션 나중에 하기 분리
- A5 명세 확정 반영, 역사 소재 규칙, 장소별 미션 초안, 도트 UI 프롬프트
- 조사 자료 Supabase 연동 SQL(장소 이야기·밥집·코스 후보), 밥집 55곳·이야기 보강
- 개발 로그 v1과 갱신 규칙
- 여행 지도: 다음 장소 일시 중단·운영 상태, 날씨 변경 띠·알림창 / 오늘의 길 빈 화면
- 관리자 화면 장소 운영 상태·변경 이력·규칙 상태 탭
- 계정: 아이디 로그인, 메일 코드 방식 계정 찾기, 비밀번호 변경, 회원 탈퇴, CAPTCHA, CORS 여러 주소 허용
- 하랑이 대화 데모, 게임형 홍보 영상 v1, 날씨 아이콘 연결
- `main`에만 있던 PR을 `dev`에 합쳐 자동 승격 충돌 해소, 자동 승격 1회([370](https://github.com/k-1026/TREAGENT/pull/370))
- PR [350](https://github.com/k-1026/TREAGENT/pull/350) 본문 기록: 마이그레이션 15~23번은 2026-11-30에 공유 Supabase DB에 실행했습니다. DB 상태는 직접 확인하지 않았습니다 `[확인 필요]`.

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [343](https://github.com/k-1026/TREAGENT/pull/343) | 민지 | `dev` | docs/기획: 중구 장소 조사와 테마·날씨별 코스 후보 113개, 코스 카드·엑셀 추가 |
| [344](https://github.com/k-1026/TREAGENT/pull/344) | 소정 | `dev` | fix/개발부분: 여행 지도 도착을 유지하고 안내, 미션은 나중에 할 수 있게 분리 |
| [345](https://github.com/k-1026/TREAGENT/pull/345) | 소형 | `main` | docs/기획: A5 명세 확정 상태를 할 일 v1에 반영 |
| [347](https://github.com/k-1026/TREAGENT/pull/347) | 소형 | `dev` | docs/기획: 역사 소재 규칙을 스토리 진행으로 한정 |
| [348](https://github.com/k-1026/TREAGENT/pull/348) | 소형 | `dev` | docs/기획: 장소별 미션 초안(B4)을 할 일 v1에 반영 |
| [349](https://github.com/k-1026/TREAGENT/pull/349) | 소형 | `dev` | docs/브랜드: 도트 UI 에셋 시트 프롬프트 초안 (C2) |
| [350](https://github.com/k-1026/TREAGENT/pull/350) | 민지 | `dev` | feat/개발부분: 조사 자료를 Supabase에 연동 (장소 이야기·밥집·코스 후보), 밥집 55곳·이야기 보강 |
| [351](https://github.com/k-1026/TREAGENT/pull/351) | 소정 | `dev` | docs/개발부분: 개발 로그 v1과 갱신 규칙 추가 |
| [352](https://github.com/k-1026/TREAGENT/pull/352) | 민지 | `dev` | feat/개발부분: 여행 지도에 다음 장소 일시 중단 안내와 도착 확인 막기 |
| [353](https://github.com/k-1026/TREAGENT/pull/353) | 민지 | `dev` | feat/개발부분: 관리자 화면에 장소 운영 상태와 변경 이력 탭 추가 (운영자 웹 S-12·S-13) |
| [354](https://github.com/k-1026/TREAGENT/pull/354) | 민지 | `dev` | feat/개발부분: 오늘의 길을 못 받았을 때 빈 화면과 다시 확인·구·군 바꾸기 버튼 |
| [355](https://github.com/k-1026/TREAGENT/pull/355) | 소형 | `dev` | feat/앱: 홈 날씨 배지에 상태 아이콘(GPT 원본 시트) 연결 |
| [356](https://github.com/k-1026/TREAGENT/pull/356) | 민지 | `dev` | feat/개발부분: 여행 지도에 다음 장소 운영 상태 표시와 날씨 변경 띠·알림창 |
| [357](https://github.com/k-1026/TREAGENT/pull/357) | 민지 | `dev` | feat/개발부분: 관리자 장소 상태 탭에 규칙 상태(읽기 전용) 추가, 승인 후 안내 연결 |
| [359](https://github.com/k-1026/TREAGENT/pull/359) | 소정 | `dev` | feat/개발부분: 아이디·비밀번호 찾기와 내 정보 비밀번호 변경 추가 |
| [358](https://github.com/k-1026/TREAGENT/pull/358) | 소정 | `dev` | fix/개발부분: 이미 가입한 주소로 다시 가입하면 로그인 안내 표시 |
| [360](https://github.com/k-1026/TREAGENT/pull/360) | 소정 | `dev` | feat/개발부분: 내 정보에 회원 탈퇴 추가 |
| [361](https://github.com/k-1026/TREAGENT/pull/361) | 소정 | `dev` | fix/개발부분: 서버가 CORS 허용 주소를 쉼표로 여러 개 받도록 수정 |
| [362](https://github.com/k-1026/TREAGENT/pull/362) | 소정 | `dev` | fix/개발부분: 비밀번호 찾기를 메일 코드에서 메일 링크 방식으로 변경 |
| [363](https://github.com/k-1026/TREAGENT/pull/363) | 소정 | `dev` | feat/스토리보드: 하랑이 대화 데모 추가 (하랑이대화데모) |
| [364](https://github.com/k-1026/TREAGENT/pull/364) | 소정 | `dev` | feat/개발부분: 하랑이 대화의 게임 규칙 질문에 규칙 근거 전달 |
| [366](https://github.com/k-1026/TREAGENT/pull/366) | 소정 | `dev` | chore/도구: main을 dev에 합쳐 자동 승격 충돌 해소 |
| [365](https://github.com/k-1026/TREAGENT/pull/365) | 소정 | `dev` | feat/개발부분: 아이디 로그인, 메일 코드 방식 계정 찾기, CAPTCHA 추가 |
| [367](https://github.com/k-1026/TREAGENT/pull/367) | 소형 | `dev` | docs/브랜드: 날씨 상태 아이콘·홈 배경 GPT 시트 프롬프트 정리 |
| [369](https://github.com/k-1026/TREAGENT/pull/369) | 소정 | `dev` | chore/도구: main 이력을 dev에 합쳐 자동 승격 충돌 해소 |
| [368](https://github.com/k-1026/TREAGENT/pull/368) | 민지 | `dev` | feat/스토리보드: 게임형 홍보 영상 v1과 스토리보드 추가 |

### 2026-12-01 (화)

- 에이전트를 tool calling 지휘자(`POST /agents/talk`)와 문지기 구조로 변경, 장소 DB 갱신은 사람 승인 후 반영
- 하랑이 대화로 오늘의 길·여행·미션 진행, 생각 과정 표시
- 에이전트 모델별 반복 시험과 관리자 비교 표, 영수증 미션 가능 열·장소 변경 후보 표 SQL
- 개발 상태 패널은 `?dev=1`일 때만, '이 길로 갈래' 뒤 여행 지도로 바로 이동 (결정 필요 2, 팀 확인 전)
- 자동 승격 1회([371](https://github.com/k-1026/TREAGENT/pull/371), 한국 시간 00:11)
- PR [373](https://github.com/k-1026/TREAGENT/pull/373)의 SQL 27·28번은 PR 본문 기준 아직 실행하지 않았습니다 `[확인 필요]`.
- 게임형 홍보 영상 v2 (오늘의 길·미션을 하랑이 대화 화면에 맞춤)
- 오늘의 길 생각 중 말풍선에 지금 하는 일 표시, 하랑이 말투 규칙과 정체·취향·꿈 설정 반영
- 서버 에이전트 시험 실패 4건 수정, 전체 흐름 점검(E2E) 실행기와 관리자 E2E 점검 탭
- 경로 계산: 같은 좌표가 연달아 오면 0m 구간으로 처리 (TMAP 400 대응), TMAP 키 안내 수정
- 여행 지도: 하랑이 4방향 그림, [여기서 길 다시 짜기] 연결, 시뮬레이션 미션 대기·버튼 겹침·정지 중 이탈 판정, 미션 중 위치 권한 안내
- 오늘의 길 하랑이 대화 설계 v1·구현 계획 v1 기록
- 자동 승격 1회([387](https://github.com/k-1026/TREAGENT/pull/387), 한국 시간 11:11)
- PR [389](https://github.com/k-1026/TREAGENT/pull/389)·[390](https://github.com/k-1026/TREAGENT/pull/390)·[391](https://github.com/k-1026/TREAGENT/pull/391)은 웹 미리보기와 로컬 서버로만 확인했고, 폰 확인은 미확인입니다.
- 첫 만남 튜토리얼: 대본·목업(스토리보드), 로그인 직후 튜토리얼 화면, 배경·하랑이 위치 조정, 손수건·골목 배경 프롬프트 기록
- 하랑이 프롬프트: 감탄사 줄이기·정체·취향·꿈 반영, 이어서 정체 고정·해요체 통일·지명과 메타 표현 자제
- 로그인 화면에 구글·카카오 로그인 (Supabase·구글·카카오 대시보드 설정은 사람이 직접, 실제 로그인은 미확인)
- 서버: `/health`에 TMAP·AI·대화 키 설정 여부(true/false), TMAP 실패 시 에러 코드만 남기는 진단 로그
- PR [401](https://github.com/k-1026/TREAGENT/pull/401) 본문: Railway가 `main`이 아니라 `dev` 브랜치에서 배포하고 있다고 적혀 있어 `CLAUDE.md` 설명과 다릅니다 `[확인 필요]`.
- 캐릭터 소개 스토리보드 v1~v17, 캐릭터 광고 렌더 스크립트(영상 제외), 타이틀 로고 3종, 하랑이 포즈 look_v1 삭제
- PR 전 점검 스크립트(`scripts/pre_pr_check.ps1`)와 개발 브랜치·PR 작업 순서 문서(`dev/git_workflow.md`)

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [372](https://github.com/k-1026/TREAGENT/pull/372) | 소정 | `dev` | feat/개발부분: 에이전트를 tool calling 지휘자와 문지기 구조로 변경 |
| [373](https://github.com/k-1026/TREAGENT/pull/373) | 소정 | `dev` | feat/개발부분: 영수증 미션 가능 열과 장소 변경 후보 표 SQL 추가 |
| [374](https://github.com/k-1026/TREAGENT/pull/374) | 소정 | `dev` | docs/개발부분: 에이전트 검증 규칙 변경 메모와 카드 장면 틀 후보 기록 |
| [375](https://github.com/k-1026/TREAGENT/pull/375) | 소정 | `dev` | feat/개발부분: 하랑이 대화로 오늘의 길·여행·미션 진행 (지휘자 연결, 생각 과정) |
| [376](https://github.com/k-1026/TREAGENT/pull/376) | 소정 | `dev` | feat/개발부분: 서버 에이전트 모델별 반복 시험과 관리자 화면 비교 표 추가 |
| [377](https://github.com/k-1026/TREAGENT/pull/377) | 소정 | `dev` | fix/개발부분: 개발 상태 패널은 ?dev=1일 때만 표시, '이 길로 갈래' 뒤 여행 지도로 바로 이동 |
| [378](https://github.com/k-1026/TREAGENT/pull/378) | 민지 | `dev` | feat/스토리보드: 게임형 홍보 영상 v2 (오늘의 길·미션을 하랑이 대화로) |
| [379](https://github.com/k-1026/TREAGENT/pull/379) | 소정 | `dev` | docs/개발부분: 개발 로그에 11/30 나머지와 12/01 작업 덧붙이기 (#351~#377) |
| [380](https://github.com/k-1026/TREAGENT/pull/380) | 소정 | `dev` | fix/개발부분: 오늘의 길 생각 중 말풍선과 위 한 줄에 지금 하는 일 표시 |
| [381](https://github.com/k-1026/TREAGENT/pull/381) | 소정 | `dev` | fix/개발부분: 서버 에이전트 시험 실패 4건 수정 (퀴즈 장소 이름, 장소 DB 지시 주입, 일기 장소 누락, 지휘자 지시 바꾸기) |
| [382](https://github.com/k-1026/TREAGENT/pull/382) | 소정 | `dev` | docs/개발부분: TMAP 키 안내를 .env.example에 바로잡기 |
| [383](https://github.com/k-1026/TREAGENT/pull/383) | 소정 | `dev` | fix/개발부분: 경로 계산에서 같은 좌표가 연달아 오면 TMAP 400 대신 0m 구간으로 처리 |
| [384](https://github.com/k-1026/TREAGENT/pull/384) | 소정 | `dev` | feat/개발부분: 전체 흐름 점검(E2E) 실행기와 관리자 화면 E2E 점검 탭 추가 |
| [385](https://github.com/k-1026/TREAGENT/pull/385) | 소정 | `dev` | docs/기획: 오늘의 길 하랑이 대화 설계 v1과 구현 계획 v1 기록 |
| [386](https://github.com/k-1026/TREAGENT/pull/386) | 소형 | `dev` | fix/개발부분: 하랑이 말투 규칙 조정과 정체·취향·꿈 설정 반영 |
| [388](https://github.com/k-1026/TREAGENT/pull/388) | 소정 | `dev` | fix/개발부분: 지도 내 위치 하랑이를 걷는 방향별 4방향 그림으로 전환 |
| [389](https://github.com/k-1026/TREAGENT/pull/389) | 소정 | `dev` | feat/개발부분: 경로 변경 화면의 [여기서 길 다시 짜기]를 지금 위치에서 길 다시 받기로 연결 |
| [390](https://github.com/k-1026/TREAGENT/pull/390) | 소정 | `dev` | fix/개발부분: 걷기 시뮬레이션은 장소 미션을 마칠 때까지 멈추고, 지도 위 버튼 겹침과 정지 중 이탈 판정 수정 |
| [391](https://github.com/k-1026/TREAGENT/pull/391) | 소정 | `dev` | fix/개발부분: 미션 중 위치를 못 읽으면 이유별 안내와 [위치 권한 허용하기]·[설정 열기]를 보여 주기 |
| [392](https://github.com/k-1026/TREAGENT/pull/392) | 소정 | `dev` | docs/개발부분: 개발 로그에 12/01 나머지 작업 덧붙이기 (#378~#391) |
| [393](https://github.com/k-1026/TREAGENT/pull/393) | 소형 | `dev` | feat/스토리보드: 튜토리얼 첫 만남 대본과 목업 추가 |
| [394](https://github.com/k-1026/TREAGENT/pull/394) | 소형 | `dev` | fix/개발부분: 하랑이 프롬프트 감탄사·정체·취향·꿈 설정 반영 |
| [395](https://github.com/k-1026/TREAGENT/pull/395) | 소형 | `dev` | docs/브랜드: 튜토리얼 손수건 프롬프트와 골목 배경 기록 추가 |
| [396](https://github.com/k-1026/TREAGENT/pull/396) | 소형 | `dev` | fix/개발부분: TMAP 실패 시 에러 코드만 남기는 진단 로그 추가 |
| [397](https://github.com/k-1026/TREAGENT/pull/397) | 소형 | `dev` | docs/스토리보드: 캐릭터 소개 스토리보드 v1~v17 추가 |
| [398](https://github.com/k-1026/TREAGENT/pull/398) | 소형 | `dev` | chore/도구: PR 전 점검 스크립트와 개발 브랜치·PR 작업 순서 문서 추가 |
| [399](https://github.com/k-1026/TREAGENT/pull/399) | 소형 | `dev` | feat/스토리보드: 캐릭터 광고 렌더 스크립트 추가 (영상 파일 제외) |
| [400](https://github.com/k-1026/TREAGENT/pull/400) | 소형 | `dev` | chore/브랜드: 타이틀 로고 이미지 3종 추가 |
| [401](https://github.com/k-1026/TREAGENT/pull/401) | 소정 | `dev` | fix/개발부분: /health에 TMAP·AI·대화 키 설정 여부를 true/false로 보여 주기 |
| [402](https://github.com/k-1026/TREAGENT/pull/402) | 소정 | `dev` | feat/개발부분: 로그인 화면에 구글·카카오 로그인 추가 |
| [403](https://github.com/k-1026/TREAGENT/pull/403) | 소형 | `dev` | feat/개발부분: 로그인 직후 첫 만남 튜토리얼 화면 추가 |
| [404](https://github.com/k-1026/TREAGENT/pull/404) | 소형 | `dev` | fix/브랜드: 하랑이 포즈 look_v1 삭제 (v2로 대체) |
| [405](https://github.com/k-1026/TREAGENT/pull/405) | 소형 | `dev` | feat/개발부분: 첫 만남 튜토리얼 배경과 하랑이 위치 조정 |
| [406](https://github.com/k-1026/TREAGENT/pull/406) | 소형 | `dev` | fix/개발부분: 하랑이 정체 고정, 해요체 통일, 메타 표현 자제 |

### 2026-12-02 (수)

- 웹 홈 화면을 three.js 3D 방으로 바꾸고 하랑이 이동 조작(방향키·방향 패드·바닥 누르기) 추가. 앱(iOS·Android)은 기존 2D 그대로 (`expo-gl` 필요, `[확인 필요]`)
- 하랑이 게임 모음(`/games`, 주머니에서 진입)과 하랑이 테트리스, 게임 규칙 문서(`dev/app/src/games/CLAUDE.md`)
- 하랑이 두더지잡기(가칭 "쏙쏙 하랑이", `/games/mole`): 하랑이 10점, 놀란 하랑이 20점, 30초. 이름·보너스는 결정 필요
- 내 정보에 첫 만남 다시 보기, 내 정보 스크롤바를 앱 색으로
- 캐릭터 소개 스토리보드 v18~v41, 캐릭터 광고 렌더 스크립트 v18~v41(영상 제외), 하랑이 포즈 look v2, 튜토리얼 프롬프트 기록 추가분
- 게임 주머니 게임 추가: 카드 뒤집기(짝맞추기), 계단 오르기, 사천성, 카드 쌓기(솔리테어, 모드 5개). 목록은 게임별 아이콘을 단 정사각형 카드 2열로 바꿈
- 게임 이름 정리(대프리카 오르기·하랑이 숨바꼭질·대프리카 사천성·대프리카 창고 정리·혼자 카드놀이). 이름은 창작 항목이라 팀 확인 전
- 미니 게임 순위표: 서버가 "한 수 목록"으로 점수를 다시 계산(`/games/start`·`/games/finish`·`/games/board`). 이번 주·전체, 장소 순위. 게임 시작 전 설명 페이지와 내 순위 공유
- 게임 화면 다듬기: 테트리스 속도·배경, 계단 오르기 배경(나무 그늘 돌계단 길), 숨바꼭질 풀밭 언덕 배경, 카드 쌓기 자동 채우기·완성 이벤트, 판 고르기 상자 모양, 하랑이 기본 얼굴 단독 그림
- 하랑이 대화: 웹 검색 도구(Tavily), 답 길이 제한 없앰, 해요체 다듬기, 검색 결과 기억 300개 상한, 잡담에서는 검색하지 않음, "길동무 님" 호칭, 자기소개에 이름 허용
- 첫 만남 튜토리얼 피드백 1·2차(능금 등장, 손수건 끌기, 길 안내 카드, 장부 반짝임)와 스킵 버튼
- 로그인·가입 편의(비밀번호 보기, Enter 제출, 구글 로고, 필수 표시, 카카오 버튼 숨김), 아이디 찾기·서버 호출 실패 콘솔 기록, 로그인 열쇠 스프라이트, 프로필 다시 해 보기 시 토큰 갱신
- 홈: 3D 방 하랑이 잘림 방지와 머리 위 말풍선, 말풍선 후보 2종 무작위, 개발용 자리표시 문구 제거. 오늘의 길 동행에 "연인과" 추가
- 집 3D 방 데모(`dev/room_demo/`, 떠 있는 섬 방·날씨 7가지)와 하랑이 3D 모형 v1~v6(`brand/character/model/`), 에이전트 구조 설계 v3 문서
- 계단 오르기 배경에 3·1운동길 관련으로 보이는 태극기·안내 깃발이 들어 있음 (PR [439](https://github.com/k-1026/TREAGENT/pull/439) `주의`, 게임 배경 사용 여부 팀 확인 필요)
- 계단 오르기·숨바꼭질 배경 그림은 사용자 시안을 잘라 쓴 것으로, 원 출처와 사용 허가는 `[확인 필요]`
- 자동 승격 3회([408](https://github.com/k-1026/TREAGENT/pull/408) 07:28, [434](https://github.com/k-1026/TREAGENT/pull/434) 15:59, [436](https://github.com/k-1026/TREAGENT/pull/436) 16:16, 한국 시간), 사람이 연 `dev → main` 2회([441](https://github.com/k-1026/TREAGENT/pull/441), [447](https://github.com/k-1026/TREAGENT/pull/447)). [446](https://github.com/k-1026/TREAGENT/pull/446)은 병합하지 않고 닫음
- 이날 게임·화면 PR 대부분은 웹 미리보기로만 확인했고, 폰 터치·성능은 미확인입니다 (각 PR 본문 기준).

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [407](https://github.com/k-1026/TREAGENT/pull/407) | 소정 | `dev` | feat/개발부분: 웹 홈 화면을 three.js 3D 방으로 바꾸고 하랑이 이동 조작 추가 |
| [409](https://github.com/k-1026/TREAGENT/pull/409) | 소형 | `dev` | docs/스토리보드: 캐릭터 소개 스토리보드 v18~v41 추가 |
| [410](https://github.com/k-1026/TREAGENT/pull/410) | 소형 | `dev` | feat/스토리보드: 캐릭터 광고 렌더 스크립트 v18~v41 추가 (영상 파일 제외) |
| [411](https://github.com/k-1026/TREAGENT/pull/411) | 소형 | `dev` | chore/브랜드: 하랑이 포즈 look v2 이미지 추가 |
| [412](https://github.com/k-1026/TREAGENT/pull/412) | 소정 | `dev` | feat/개발부분: 하랑이 게임 모음과 하랑이 테트리스 추가 (주머니에서 진입) |
| [413](https://github.com/k-1026/TREAGENT/pull/413) | 소형 | `dev` | docs/브랜드: 튜토리얼 프롬프트 기록 업데이트 (병합 이후 추가분) |
| [414](https://github.com/k-1026/TREAGENT/pull/414) | 소형 | `dev` | feat/개발부분: 내 정보에 첫 만남 다시 보기 추가 |
| [415](https://github.com/k-1026/TREAGENT/pull/415) | 소형 | `dev` | fix/개발부분: 내 정보 스크롤바를 앱 톤으로 맞춤 |
| [416](https://github.com/k-1026/TREAGENT/pull/416) | 소정 | `dev` | feat/개발부분: 하랑이 카드 뒤집기 게임 추가 (게임 모음·도착 창에서 진입) |
| [417](https://github.com/k-1026/TREAGENT/pull/417) | 소정 | `dev` | feat/개발부분: 하랑이 두더지잡기(쏙쏙 하랑이) 게임 추가 |
| [418](https://github.com/k-1026/TREAGENT/pull/418) | 소정 | `dev` | docs/개발부분: 개발 로그에 12/01 나머지와 12/02 작업 덧붙이기 (#392~#417) |
| [419](https://github.com/k-1026/TREAGENT/pull/419) | 소형 | `dev` | fix/개발부분: 로그인 열쇠 연출을 로즈골드 열쇠 스프라이트로 변경 |
| [420](https://github.com/k-1026/TREAGENT/pull/420) | 소정 | `dev` | feat/개발부분: 하랑이 계단 오르기 게임 추가 (게임 모음에서 진입) |
| [421](https://github.com/k-1026/TREAGENT/pull/421) | 소정 | `dev` | fix/개발부분: 게임 모음 이름을 게임 주머니로 바꾸고 주머니 칸 개수 안내를 게임 목록에서 세도록 수정 |
| [422](https://github.com/k-1026/TREAGENT/pull/422) | 소정 | `dev` | feat/개발부분: 로그인·가입 화면 입력 편의 개선 (비밀번호 보기, Enter 제출, 구글 로고, 필수 표시) |
| [423](https://github.com/k-1026/TREAGENT/pull/423) | 소정 | `dev` | fix/개발부분: 아이디 찾기와 서버 호출 실패 시 콘솔에 오류 코드 출력 |
| [424](https://github.com/k-1026/TREAGENT/pull/424) | 소형 | `dev` | fix/개발부분: 첫 만남 튜토리얼 피드백 반영 (능금 등장·장부 이동·문구·홈 연결) |
| [425](https://github.com/k-1026/TREAGENT/pull/425) | 소정 | `dev` | docs/기획: 에이전트 구조 설계 v3 (현재 서버 구현 기준) 문서와 구조도 추가 |
| [426](https://github.com/k-1026/TREAGENT/pull/426) | 소형 | `dev` | fix/앱: 프로필 다시 해 보기 시 로그인 토큰을 먼저 갱신 |
| [427](https://github.com/k-1026/TREAGENT/pull/427) | 소정 | `dev` | feat/개발부분: 하랑이 사천성 게임 추가 (게임 주머니에서 진입) |
| [428](https://github.com/k-1026/TREAGENT/pull/428) | 소형 | `dev` | fix/개발부분: 첫 만남 튜토리얼 2차 피드백 반영 (손수건 드래그·길 안내 카드·장부 반짝임) |
| [429](https://github.com/k-1026/TREAGENT/pull/429) | 민지 | `dev` | feat/개발부분: 게임 주머니 목록에 게임별 아이콘 추가 |
| [430](https://github.com/k-1026/TREAGENT/pull/430) | 소형 | `dev` | fix/개발부분: 3D 방 하랑이 잘림 방지와 머리 위 말풍선 (5초 후 사라짐) |
| [431](https://github.com/k-1026/TREAGENT/pull/431) | 소정 | `dev` | feat/개발부분: 하랑이 카드 쌓기(솔리테어) 게임 추가 (모드 5개) |
| [432](https://github.com/k-1026/TREAGENT/pull/432) | 민지 | `dev` | feat/개발부분: 게임 주머니 목록을 정사각형 카드 2열로 바꿈 |
| [433](https://github.com/k-1026/TREAGENT/pull/433) | 민지 | `dev` | feat/개발부분: 하랑이 카드 쌓기 게임 아이콘 추가 |
| [435](https://github.com/k-1026/TREAGENT/pull/435) | 소형 | `dev` | feat/개발부분: 카드 쌓기에 자동 채우기와 완성 이벤트 추가, 그림 안 보이던 문제 수정 |
| [437](https://github.com/k-1026/TREAGENT/pull/437) | 민지 | `dev` | fix/개발부분: 카드 쌓기 조작법을 판 고르기 화면에서 게임 화면 안내 줄로 옮김 |
| [438](https://github.com/k-1026/TREAGENT/pull/438) | 민지 | `dev` | feat/개발부분: 하랑이 테트리스 기본 배경을 바랜 노랑으로, 밝은 판과 아이콘도 맞춤 |
| [439](https://github.com/k-1026/TREAGENT/pull/439) | 민지 | `dev` | feat/개발부분: 계단 오르기 배경을 나무 그늘 돌계단 길로, 나무 판자 계단·하랑이 크기·아이콘도 바꿈 |
| [440](https://github.com/k-1026/TREAGENT/pull/440) | 소형 | `dev` | fix/개발부분: 지휘자 말투와 룸 말풍선 후보 2종 무작위 출력 |
| [441](https://github.com/k-1026/TREAGENT/pull/441) | 소형 | `main` | dev → main: 지휘자 말투·룸 말풍선·테트리스 배경 반영 |
| [442](https://github.com/k-1026/TREAGENT/pull/442) | 소정 | `dev` | feat/개발부분: 하랑이 대화에 웹 검색 추가, 답 길이 제한 없앰, 해요체 다듬기 |
| [443](https://github.com/k-1026/TREAGENT/pull/443) | 소정 | `dev` | feat/개발부분: 오늘의 길 동행에 "연인과" 추가 |
| [444](https://github.com/k-1026/TREAGENT/pull/444) | 소형 | `dev` | fix/개발부분: 홈 말풍선에서 승인 대사 대기와 빈 장소 안내 문구 제거 |
| [445](https://github.com/k-1026/TREAGENT/pull/445) | 소정 | `dev` | fix/개발부분: 웹 검색 결과 기억 저장소에 개수 상한(300개) 추가 |
| [447](https://github.com/k-1026/TREAGENT/pull/447) | 소형 | `main` | dev → main: 홈 말풍선 승인 문구 제거 외 미반영 커밋 |
| [448](https://github.com/k-1026/TREAGENT/pull/448) | 소형 | `dev` | fix/개발부분: 지휘자 잡담에서 웹 검색 끄고 말투를 밝게, 여러분 대신 길동무 님 |
| [449](https://github.com/k-1026/TREAGENT/pull/449) | 민지 | `dev` | fix/개발부분: 하랑이 테트리스 떨어지는 속도를 빠르게 (1레벨 520ms, 레벨당 50ms 감소) |
| [450](https://github.com/k-1026/TREAGENT/pull/450) | 소형 | `dev` | fix/개발부분: 자기소개 문장에서는 하랑이 이름을 허용 |
| [451](https://github.com/k-1026/TREAGENT/pull/451) | 소형 | `dev` | feat/개발부분: 첫 만남 튜토리얼에 스킵 버튼 추가 |
| [452](https://github.com/k-1026/TREAGENT/pull/452) | 소정 | `dev` | feat/개발부분: 미니 게임 순위표 서버 (한 수 목록 재계산, 이번 주·전체, 장소 순위) |
| [453](https://github.com/k-1026/TREAGENT/pull/453) | 소정 | `dev` | feat/개발부분: 미니 게임 기록 보내기와 순위표 화면 (게임 주머니·장소 순위) |
| [454](https://github.com/k-1026/TREAGENT/pull/454) | 민지 | `dev` | feat/개발부분: 게임 주머니 목록에서 계단 오르기를 맨 앞으로 (테트리스와 순서 바꿈) |
| [455](https://github.com/k-1026/TREAGENT/pull/455) | 민지 | `dev` | feat/개발부분: 쏙쏙 하랑이 기본 화면을 하늘·풀밭 언덕 그림으로, 하랑이가 그림 속 구멍에서 나오게 |
| [456](https://github.com/k-1026/TREAGENT/pull/456) | 민지 | `dev` | fix/개발부분: 카드 뒤집기·사천성 판 고르기를 순위 보기 위로, 네모 상자 두 개로, 가운데 정렬 |
| [457](https://github.com/k-1026/TREAGENT/pull/457) | 민지 | `dev` | fix/개발부분: 카드 쌓기 판 고르기를 정사각형 카드 2열로 |
| [458](https://github.com/k-1026/TREAGENT/pull/458) | 민지 | `dev` | fix/개발부분: 하랑이 테트리스 레벨이 오를 때마다 20%씩 빨라지게 (바닥 50ms) |
| [459](https://github.com/k-1026/TREAGENT/pull/459) | 소정 | `dev` | feat/개발부분: 집 3D 방 데모 추가 (떠 있는 섬 방, 날씨 7가지, 3D 하랑이) |
| [460](https://github.com/k-1026/TREAGENT/pull/460) | 소형 | `dev` | fix/개발부분: 게임 이름 정리와 창고 정리 시작 시 카드 미리 보기 |
| [461](https://github.com/k-1026/TREAGENT/pull/461) | 소형 | `dev` | fix/개발부분: 하랑이 기본 얼굴을 단독 그림으로, 판 고르기 얼굴 84px |
| [462](https://github.com/k-1026/TREAGENT/pull/462) | 소형 | `dev` | fix/개발부분: 혼자 카드놀이 아이콘 뒷면 얼굴을 단독 그림으로 |
| [463](https://github.com/k-1026/TREAGENT/pull/463) | 소정 | `dev` | feat/개발부분: 게임 시작 전 설명 페이지, 게임별 순위표, 내 순위 공유하기 |
| [464](https://github.com/k-1026/TREAGENT/pull/464) | 소정 | `dev` | feat/브랜드: 하랑이 3D 모형 v1~v6 Blender 원본·만들기 스크립트·glb 추가 |
| [465](https://github.com/k-1026/TREAGENT/pull/465) | 소정 | `dev` | feat/개발부분: 방 데모 하랑이를 v6 모형(목 둘레 깃 없음)으로 교체 |

### 2026-12-03 (목)

- 글자 크기 설정(내 정보, 작게~아주 크게)과 앱 전체 `Text` 교체, 폰은 화면 폭에 맞추고 웹은 430 고정, 그림 위 글자 크기 고정(`FontScaleCap`)
- 게임 화면: 테트리스 판 10×16과 "한 줄!" 효과, 창고 정리 미리 보기 1.5초, 카드놀이 한 번 눌러 옮기기, 게임 화면 아래 네비게이션 자리
- 완주 카드: 미리 만든 하랑이 그림 16장 중 하나, 하랑이 한마디 후보(창작, 임시), [링크 복사], 공유 링크(`/trip_card?shared=1`)는 로그인 없이 열림 (사용자 결정, 팀 확인 전)
- 카드놀이 화면에 빠진 import 추가 (`dev`에서 타입 검사 오류)
- 홈 화면을 3D 섬 방으로: 별 메뉴(★), 방 안 라벨로 화면 이동, 방 꾸미기, 배치 계정 저장(`/room` API, `room_layouts` 표). 폰에서 방이 뜨지 않던 문제 수정(#478: WebView는 받은 파일을 바로 열고, GL은 WebGL2 판정 우회). 안드로이드 Expo Go에서 WebView 방식으로 뜨는 것은 확인, 아이폰·GL 방식은 미확인 (PR 본문 기준)
- 위치 바꾸기와 여행 중 이탈·날씨·휴관 알림을 하랑이 대화와 칩으로, 폰 키보드가 대화창을 가리던 문제 수정. 길은 사용자가 칩을 고를 때만 바뀜
- 하랑이 대화: 감탄사 줄이기, 다람쥐 얘기는 정체를 물을 때만, 일반 대화 답에는 근거 줄을 붙이지 않음 (`PROMPT_VERSION` `orch-v9`)
- 게임 다듬기: 창고 정리·사천성 칸·얼굴·카드 뒷면, 계단 판자 84×20, 카드놀이 규칙 설명 13px, 카드놀이 자동 채우기 날아가기와 완성 연출
- 안드로이드 APK 빌드 설정(EAS `preview`): 앱 이름 `대프리카`, 패키지 `com.treagent.daeprica`, 업로드를 앱 폴더로 제한하는 `.easignore`. 이름·패키지·EAS 계정은 팀 확인 전
- 시장 규모·손익 v1, 3년 손익 시뮬레이션 v2(3명 인건비 포함), 기획 요약 v2 html(배포 제외), 여행사 납품 방식 v1 문서 추가. 가정값 여러 개가 `[확인 필요]` (PR 본문 기준)
- 개발 로그에 12/02 나머지와 12/03 작업 덧붙임 (2회)
- 혼자 카드놀이: 판 고르기 상자 정리, 완성 연출을 줄지어 튕기는 카드로, 무늬를 그림으로, 개발용 확인 판, 정지 아이콘 통일과 자동 채우기 위치 수정
- 게임: 공통 글자 규칙(`game_text.ts`), 게임 화면 아래 빈칸 줄이기, 사천성 다시 섞일 때 안내, 게임마다 배경음악·효과음과 소리 켜기·끄기, 웃는 하랑이 얼굴 새 그림, 게임 주머니 카드 묶음 위치
- 홈: ★ 메뉴 아이콘 정리, 메뉴 버튼을 능금도장 그림으로, 방 하랑이를 3D 그림(앞·옆·뒤)과 걷는 모습 → 입체감 → 새 메시 모형(#519)으로, 방 바닥 햇빛 자국 제거
- 미션을 포즈 촬영·퀴즈·게임으로 바꾸고 걷기 시뮬레이션·완주 카드 팝업·장부 카드 추가, 지도 회전 화살표를 실제 꺾이는 방향으로
- 여행 카드를 여행 하나에 한 장 그리기(Claude 장면 묘사 + Higgsfield MCP). 실제 키 호출과 Supabase 마이그레이션 실행은 미확인 (PR [499](https://github.com/k-1026/TREAGENT/pull/499) 본문 기준)
- 가입 마무리(이메일 인증·아이디·비밀번호 필수)와 구글 로그인만 남기기. 인증 메일 발송은 Gmail SMTP 535로 막혀 미확인 (PR [509](https://github.com/k-1026/TREAGENT/pull/509) 본문 기준)
- 순위표 보안 검사(사람당 열린 판 3개, 동작 빠르기·실제 시간 검사), `game_plays` 공유 DB 실행 기록, 대화 화면 아래 시스템 바 여백, 하랑이 몸 색을 "빨간 능금"으로
- 도구: `main` 승격 이력을 `dev`에 합치기(#486·#487은 squash로 병합돼 무효, #490을 merge commit으로), `main → dev` 합치기는 merge commit만 쓰는 규칙, Vercel은 `main`·`dev` 푸시만 배포하고 `dev/app`이 안 바뀐 커밋은 빌드 건너뛰기, 에이전트 스킬 설정. [502](https://github.com/k-1026/TREAGENT/pull/502)(배포 기준을 `dev`로)는 병합하지 않고 닫음
- 발표(`presentation`): 12/03 설계서 html·화면 캡처·PDF·PPT, 12/04 발표 정체성 조각 html v1·v2
- 스토리보드: 캐릭터 홍보 영상 v53 렌더러, 하랑이 영상 모음 8개. 영상 내용 검수(실존 인물·가게 이름, 금칙어)는 미확인 (PR [523](https://github.com/k-1026/TREAGENT/pull/523) 본문 기준)
- 개발 로그에 12/03 저녁 작업 덧붙임 (#484)
- 서버 테스트는 #471에서 914개 중 912 통과, 실패 2개는 이전부터 실패하던 항목입니다 (PR 본문 기준).
- 폰 실기기 확인은 미확인입니다 (각 PR 본문 기준).

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [466](https://github.com/k-1026/TREAGENT/pull/466) | 소정 | `dev` | fix/개발부분: 테트리스 16줄·한 줄 효과, 카드놀이 한 번 눌러 옮기기, 게임 화면 아래 네비게이션 자리 |
| [467](https://github.com/k-1026/TREAGENT/pull/467) | 소정 | `dev` | feat/개발부분: 글자 크기 설정과 화면 폭 맞춤, 글자·그림 겹침 수정 |
| [468](https://github.com/k-1026/TREAGENT/pull/468) | 소정 | `dev` | feat/개발부분: 완주 카드 미리 만든 그림·하랑이 한마디·공유(링크 복사) 연결 |
| [469](https://github.com/k-1026/TREAGENT/pull/469) | 소정 | `dev` | feat/개발부분: 위치 바꾸기·여행 중 알림을 하랑이 대화로, 키보드 대응과 칩 정리 |
| [470](https://github.com/k-1026/TREAGENT/pull/470) | 소정 | `dev` | fix/개발부분: 카드놀이 화면에 빠진 useNavSpace import 추가 |
| [471](https://github.com/k-1026/TREAGENT/pull/471) | 소정 | `dev` | feat/개발부분: 홈 화면을 3D 섬 방으로 (꾸미기·계정 저장 포함) |
| [472](https://github.com/k-1026/TREAGENT/pull/472) | 소정 | `dev` | docs/개발부분: 개발 로그에 12/02 나머지와 12/03 작업 덧붙이기 (#416~#470) |
| [473](https://github.com/k-1026/TREAGENT/pull/473) | 소형 | `dev` | fix/개발부분: 창고 정리·사천성 화면 다듬기 (칸 정사각형, 하랑이 얼굴 확대, 뒷면 디자인, 막대 정렬) |
| [474](https://github.com/k-1026/TREAGENT/pull/474) | 소형 | `dev` | fix/개발부분: 하랑이 대화 감탄사 줄이고 일반 대화에는 근거 숨김 |
| [475](https://github.com/k-1026/TREAGENT/pull/475) | 민지 | `dev` | feat/개발부분: 계단 오르기 나무 판자를 살짝 키움 (74×18 → 84×20) |
| [476](https://github.com/k-1026/TREAGENT/pull/476) | 민지 | `dev` | fix/개발부분: 혼자 카드놀이 판 고르기 규칙 설명 글씨를 크고 진하게 (11px 옅은 갈색 → 13px 진한 밤색) |
| [477](https://github.com/k-1026/TREAGENT/pull/477) | 소형 | `dev` | feat/개발부분: 혼자 카드놀이 자동 채우기 날아가기와 완성 연출 추가 |
| [478](https://github.com/k-1026/TREAGENT/pull/478) | 소정 | `dev` | fix/개발부분: 폰 홈 3D 방이 안 뜨던 문제 수정 (WebView 파일 열기, GL WebGL2 판정) |
| [479](https://github.com/k-1026/TREAGENT/pull/479) | 소정 | `dev` | docs/기획: 시장 규모·손익 v1, 3년 손익 시뮬레이션 v2, 요약 v2, 여행사 납품 방식 v1 추가 |
| [480](https://github.com/k-1026/TREAGENT/pull/480) | 소정 | `dev` | chore/개발부분: 안드로이드 APK 빌드 설정 추가 (EAS) |
| [481](https://github.com/k-1026/TREAGENT/pull/481) | 소정 | `dev` | docs/개발부분: 개발 로그에 12/03 나머지 작업 덧붙이기 (#469~#477) |
| [482](https://github.com/k-1026/TREAGENT/pull/482) | 민지 | `dev` | fix/개발부분: 혼자 카드놀이 판 고르기 상자 정리 (낱말 줄바꿈·가운데 정렬·같은 줄 높이 맞춤·화면 세로 가운데) |
| [483](https://github.com/k-1026/TREAGENT/pull/483) | 소형 | `dev` | fix/개발부분: 혼자 카드놀이 완성 연출을 튕기는 카드로 바꾸고 결과창을 뒤로 미룸 |
| [484](https://github.com/k-1026/TREAGENT/pull/484) | 소정 | `dev` | docs/개발부분: 개발 로그에 12/03 저녁 작업 덧붙이기 (#478~#481) |
| [486](https://github.com/k-1026/TREAGENT/pull/486) | 소정 | `dev` | fix/도구: main의 squash 승격 커밋(#441·#447) 이력을 dev에 합치기 (내용 변경 없음) |
| [487](https://github.com/k-1026/TREAGENT/pull/487) | 소정 | `dev` | fix/도구: main 승격 이력을 dev에 합치기 다시 (#486이 squash로 병합돼 이력이 빠짐) |
| [488](https://github.com/k-1026/TREAGENT/pull/488) | 소형 | `dev` | fix/개발부분: 혼자 카드놀이 완성 연출을 줄지어 튕기는 카드로 변경 |
| [489](https://github.com/k-1026/TREAGENT/pull/489) | 소형 | `dev` | fix/개발부분: 하랑이 몸 색을 빨간 능금으로, 사과로 바꿔 부르지 않음 |
| [490](https://github.com/k-1026/TREAGENT/pull/490) | 소정 | `dev` | fix/도구: main 승격 이력을 dev에 합치기 (merge commit 전용, #486·#487 squash로 무효) |
| [491](https://github.com/k-1026/TREAGENT/pull/491) | 민지 | `dev` | feat/개발부분: 게임 화면 글자 크기·굵기·색 통일 (공통 글자 규칙 game_text.ts) |
| [492](https://github.com/k-1026/TREAGENT/pull/492) | 소정 | `dev` | docs/도구: main을 dev에 합치는 PR은 merge commit으로만 병합하도록 규칙 추가 |
| [494](https://github.com/k-1026/TREAGENT/pull/494) | 소형 | `dev` | fix/개발부분: 혼자 카드놀이 무늬를 그림으로 바꾸고 개발용 확인 판 추가 |
| [495](https://github.com/k-1026/TREAGENT/pull/495) | 민지 | `dev` | feat/개발부분: 게임 주머니 카드 묶음을 살짝 아래로 |
| [496](https://github.com/k-1026/TREAGENT/pull/496) | 소정 | `dev` | fix/도구: Vercel은 main·dev 푸시만 배포하도록 제한 (하루 배포 한도 초과 방지) |
| [497](https://github.com/k-1026/TREAGENT/pull/497) | 민지 | `dev` | feat/개발부분: 홈 ★ 메뉴 아이콘 정리 (주머니 칸 빼기, 오늘 페이지·장부·마이페이지·게임주머니 아이콘 교체) |
| [498](https://github.com/k-1026/TREAGENT/pull/498) | 소정 | `dev` | fix/개발부분: 대화 화면 아래 시스템 바 여백과 여행 대화 정리 |
| [499](https://github.com/k-1026/TREAGENT/pull/499) | 소정 | `dev` | feat/개발부분: 여행 카드를 여행 하나에 한 장 그리기 (Claude 장면 묘사 + Higgsfield MCP) |
| [500](https://github.com/k-1026/TREAGENT/pull/500) | 소정 | `dev` | fix/개발부분: 게임 화면 아래 빈칸 줄이고 혼자 카드놀이 카드 크게 |
| [501](https://github.com/k-1026/TREAGENT/pull/501) | 소형 | `dev` | docs/supabase: 29번 game_plays 공유 DB 실행 기록 추가 |
| [504](https://github.com/k-1026/TREAGENT/pull/504) | 소형 | `dev` | feat/개발부분: 사천성 다시 섞일 때 판 위쪽에 안내 표시 |
| [505](https://github.com/k-1026/TREAGENT/pull/505) | 소정 | `dev` | fix/도구: dev/app이 안 바뀐 커밋은 Vercel 빌드 건너뛰기 |
| [506](https://github.com/k-1026/TREAGENT/pull/506) | 민지 | `dev` | feat/개발부분: 홈 3D 방 하랑이를 3D 그림(앞·옆·뒤)으로 바꾸고 걷는 모습 추가 |
| [507](https://github.com/k-1026/TREAGENT/pull/507) | 소형 | `dev` | feat/개발부분: 웃는 하랑이 얼굴을 새 그림으로 교체 |
| [508](https://github.com/k-1026/TREAGENT/pull/508) | 소정 | `dev` | fix/개발부분: 순위표 보안 검사 반영 (사람당 열린 판 3개, 동작 빠르기·실제 시간 검사) |
| [509](https://github.com/k-1026/TREAGENT/pull/509) | 소정 | `dev` | feat/개발부분: 가입 마무리(이메일 인증·아이디·비밀번호 필수)와 구글 로그인만 남기기 |
| [510](https://github.com/k-1026/TREAGENT/pull/510) | 소정 | `presentation` | docs/발표: 12/03 설계서 html 추가 (시스템·AI 아키텍처, 화면·DB·API 설계) |
| [511](https://github.com/k-1026/TREAGENT/pull/511) | 소정 | `dev` | chore/도구: 에이전트 스킬 설정 (interview-me 스킬, 이슈 트래커·라벨·도메인 문서) |
| [512](https://github.com/k-1026/TREAGENT/pull/512) | 소형 | `dev` | fix/개발부분: 정지 아이콘 통일, 카드 쌓기 자동 채우기 위치·그림·완성 연출 수정 |
| [513](https://github.com/k-1026/TREAGENT/pull/513) | 민지 | `dev` | feat/개발부분: 방 하랑이 그림에 입체감 더하기 (그림은 그대로, 그림자는 뺌) |
| [514](https://github.com/k-1026/TREAGENT/pull/514) | 소정 | `presentation` | docs/발표: 12/03 설계서 남은 화면 캡처와 PDF·PPT 추가 |
| [515](https://github.com/k-1026/TREAGENT/pull/515) | 소형 | `dev` | feat/개발부분: 홈 메뉴 버튼을 능금도장 그림으로 변경 |
| [516](https://github.com/k-1026/TREAGENT/pull/516) | 소형 | `presentation` | docs/발표: 12/04 발표 정체성 조각 html 추가 (v1, v2) |
| [517](https://github.com/k-1026/TREAGENT/pull/517) | 소정 | `dev` | feat/개발부분: 미션을 포즈 촬영·퀴즈·게임으로 바꾸고 걷기 시뮬레이션·완주 카드 팝업·장부 카드 추가, 화면 개발 문구 정리 |
| [518](https://github.com/k-1026/TREAGENT/pull/518) | 소정 | `dev` | fix/개발부분: 지도 회전 화살표를 실제 꺾이는 방향으로 그리기 |
| [519](https://github.com/k-1026/TREAGENT/pull/519) | 소정 | `dev` | feat/개발부분: 홈 3D 방 하랑이를 새 메시 모형으로 바꾸기 |
| [520](https://github.com/k-1026/TREAGENT/pull/520) | 민지 | `dev` | feat/개발부분: 게임마다 배경음악 넣기, 대프리카 오르기 한 칸 효과음, 소리 켜기·끄기 버튼 |
| [521](https://github.com/k-1026/TREAGENT/pull/521) | 소형 | `dev` | fix/개발부분: 방 바닥 햇빛 자국 제거 |
| [522](https://github.com/k-1026/TREAGENT/pull/522) | 소형 | `dev` | feat/스토리보드: 캐릭터 홍보 영상 v53 렌더러·스토리보드 추가 |
| [523](https://github.com/k-1026/TREAGENT/pull/523) | 민지 | `dev` | feat/스토리보드: 하랑이 영상 모음 8개 추가 (광고·릴스·소개·게임 영상) |

- 자동 승격 PR: [485](https://github.com/k-1026/TREAGENT/pull/485), [493](https://github.com/k-1026/TREAGENT/pull/493), [503](https://github.com/k-1026/TREAGENT/pull/503), [524](https://github.com/k-1026/TREAGENT/pull/524)

### 2026-12-04 (금)

- 12/03 설계서와 PDF·PPT를 `dev`에도 추가(#525), `presentation`에서 설계서를 최신 `dev` 화면·관리자 탭·DB 표에 맞춰 갱신(#537)
- 관리자 웹: 대시보드 막대 그래프 수정, 하네스(전체 점검) 탭과 탭별 설명 상자, 하네스·E2E 결과 요약을 공유 DB에 올려 배포된 관리자 화면에서 보기
- E2E 점검을 새 미션 3종과 완주 카드 요청 형식에 맞춤, 서버 게임 규칙 복사본 다시 만들기, "누구야" 같은 인물 질문을 웹 검색하도록 잡담 판정 수정
- 홈 3D 방 하랑이를 점 모형(가우시안 스플랫)으로: 조끼·배 색 나누기, 몸 윤곽과 팔 테두리, 더 낮은 시점, 밤 하늘 가로선 제거. 점 모형 원본의 출처와 사용 허가는 `[확인 필요]` (PR [532](https://github.com/k-1026/TREAGENT/pull/532) 본문 기준)
- 폰 시스템 네비게이션 바가 있으면 모든 화면 내용과 버튼을 그 위로 올림 (홈·첫 만남 안내 아래 띠 수정 포함)
- 홈 방 바깥 연출(날씨·시간)을 꾸미기에서 자동 또는 직접 고르기
- 기능별 병렬 점검·리뷰·수정 루프 설계안 v1과 한 번에 돌리는 실행 프롬프트
- 배경음악: 홈 낮·밤 곡(3초 교차)과 비·더위 효과음, 하랑이와 대화하기 화면 곡과 소리 버튼, 첫 만남 튜토리얼 장소별 곡(1.2초 교차), 멈출 때 0.8초 줄이기. 기기에서 듣는 확인은 미확인 (각 PR 본문 기준)
- 기능별 병렬 점검 루프 실행: 하네스 `--lane` 옵션과 레인 8개 정의(#543), 레인별 검증된 지적 수정 7건(계정 #544, 코스·장소 #545, 하랑이 대화 #546, 미션 #547, 카드·일기 #548, 게임 #549, 관리자 #550). 로컬 통합에서 하네스 6개 통과·E2E 50세트 통과, 배포 서버 확인은 미확인 (PR 본문 기준)
- 레인 수정 PR의 임시값(로그인 실패 한도 30, 이용자당 미션 티켓 5개, 게임 시간 하한 150ms·60ms, 관리자 쿠키 신뢰 30일)은 팀 결정 전입니다 `[결정 필요]`
- APK 여행 지도의 바탕 지도가 회색으로 나오던 문제: TMAP 타일을 https로 받도록 바꾸고, 확대 버튼을 TMAP 로고·축척 막대 위로 올림(#552). APK 다시 빌드한 확인은 미확인 (PR 본문 기준)
- 배포 관리자 웹을 로그인 없이 보기만 열기: 서버 변수 `ADMIN_PUBLIC_VIEW=true`이면 GET·HEAD만 통과, 장소 상태 변경·시험 실행 같은 POST는 계속 로그인(#554). 실행 기록에 개인 식별 정보가 있는지 `[확인 필요]`, 배포 주소에서 열리는지는 미확인 (PR 본문 기준)
- 캐릭터 소개 영상(25.47초) BGM v6 생성 스크립트·음원과 BGM을 넣은 영상 v59(#553). 청취 검수는 미확인 (PR 본문 기준)
- 폰 실기기(안드로이드·아이폰)와 배포 화면 확인은 미확인입니다 (각 PR 본문 기준).

| PR | 담당 | 대상 | 제목 |
|---|---|---|---|
| [525](https://github.com/k-1026/TREAGENT/pull/525) | 소정 | `dev` | docs/발표: 12/03 설계서와 PDF·PPT를 dev에 추가 |
| [526](https://github.com/k-1026/TREAGENT/pull/526) | 소정 | `dev` | fix/개발부분: 관리자 대시보드 막대 그래프가 보이게 고치고 화면 정리 |
| [527](https://github.com/k-1026/TREAGENT/pull/527) | 소정 | `dev` | fix/개발부분: E2E 점검을 새 미션 3종과 완주 카드 요청 형식에 맞추기 |
| [528](https://github.com/k-1026/TREAGENT/pull/528) | 소정 | `dev` | feat/개발부분: 관리자 웹에 하네스(전체 점검) 탭과 탭별 설명 상자 추가 |
| [529](https://github.com/k-1026/TREAGENT/pull/529) | 소정 | `dev` | fix/개발부분: 서버 게임 규칙 복사본 다시 만들고 "누구야" 질문을 웹 검색하도록 잡담 판정 고치기 |
| [530](https://github.com/k-1026/TREAGENT/pull/530) | 소정 | `dev` | feat/개발부분: 하네스·E2E 점검 결과 요약을 공유 DB에 올려 배포된 관리자 화면에서 보이게 하기 |
| [532](https://github.com/k-1026/TREAGENT/pull/532) | 소정 | `dev` | feat/개발부분: 홈 3D 방 하랑이를 점 모형(가우시안 스플랫)으로 바꾸고 조끼·팔 테두리, 정면 시점, 하늘 지평선 정리 |
| [533](https://github.com/k-1026/TREAGENT/pull/533) | 소정 | `dev` | fix/개발부분: 폰 네비게이션 바가 있으면 모든 화면 내용을 그 위로 올리기 |
| [534](https://github.com/k-1026/TREAGENT/pull/534) | 소정 | `dev` | feat/개발부분: 홈 방 바깥 연출을 꾸미기에서 자동 또는 직접 고르기 |
| [535](https://github.com/k-1026/TREAGENT/pull/535) | 소정 | `dev` | docs/기획: 기능별 병렬 점검·리뷰·수정 루프 설계안 v1과 한 번에 돌리는 실행 프롬프트 추가 |
| [537](https://github.com/k-1026/TREAGENT/pull/537) | 소정 | `presentation` | docs/발표: 12/03 설계서를 최신 dev 화면·관리자 탭·DB 표에 맞춰 갱신하고 PDF 다시 내보내기 |
| [538](https://github.com/k-1026/TREAGENT/pull/538) | 소정 | `dev` | docs/개발부분: 개발 로그에 12/03 남은 작업과 12/04 작업 덧붙이기 (#482~#537) |
| [539](https://github.com/k-1026/TREAGENT/pull/539) | 소형 | `dev` | feat/개발부분: 홈 낮·밤 배경음악과 비·더위 효과음 추가 |
| [540](https://github.com/k-1026/TREAGENT/pull/540) | 소형 | `dev` | feat/개발부분: 하랑이와 대화하기 화면 배경음악 추가 |
| [541](https://github.com/k-1026/TREAGENT/pull/541) | 소형 | `dev` | feat/개발부분: 배경음악을 멈출 때 0.8초 줄이기 |
| [542](https://github.com/k-1026/TREAGENT/pull/542) | 소형 | `dev` | feat/개발부분: 첫 만남 튜토리얼 배경음악 추가 (장소별 곡, 교차) |
| [543](https://github.com/k-1026/TREAGENT/pull/543) | 소정 | `dev` | feat/개발부분: 하네스 --lane 옵션과 레인 정의 추가 |
| [544](https://github.com/k-1026/TREAGENT/pull/544) | 소정 | `dev` | fix/개발부분: 계정 점검 루프 지적 수정 |
| [545](https://github.com/k-1026/TREAGENT/pull/545) | 소정 | `dev` | fix/개발부분: 코스·장소 점검 루프 지적 수정 |
| [546](https://github.com/k-1026/TREAGENT/pull/546) | 소정 | `dev` | fix/개발부분: 하랑이 대화 점검 루프 지적 수정 |
| [547](https://github.com/k-1026/TREAGENT/pull/547) | 소정 | `dev` | fix/개발부분: 미션 점검 루프 지적 수정 |
| [548](https://github.com/k-1026/TREAGENT/pull/548) | 소정 | `dev` | fix/개발부분: 카드 장면 묘사 금지 목록 판정, 일기 퀴즈 통과 표시, 이미지 작업 기다리기 상한 고치기 |
| [549](https://github.com/k-1026/TREAGENT/pull/549) | 소정 | `dev` | fix/개발부분: 시간 게임의 0초 기록과 두더지 몰아 누르기 막기 |
| [550](https://github.com/k-1026/TREAGENT/pull/550) | 소정 | `dev` | fix/개발부분: 관리자 화면 미션 중단 오분류, 레인 실행 구분, E2E 실행 기록 상한, 로그인 전체 잠금 고치기 |
| [551](https://github.com/k-1026/TREAGENT/pull/551) | 소정 | `dev` | docs/개발부분: 개발 로그에 12/04 배경음악과 점검 루프 레인 수정 덧붙이기 (#538~#550) |
| [552](https://github.com/k-1026/TREAGENT/pull/552) | 소정 | `dev` | fix/개발부분: APK 여행 지도 바탕 타일을 https로 받고 확대 버튼 위치 정리 |
| [553](https://github.com/k-1026/TREAGENT/pull/553) | 소형 | `dev` | feat/스토리보드: 캐릭터 소개 영상 BGM v6 추가 |
| [554](https://github.com/k-1026/TREAGENT/pull/554) | 소정 | `dev` | fix/개발부분: 배포 관리자 웹을 ADMIN_PUBLIC_VIEW로 로그인 없이 보기만 열기 |

- 자동 승격 PR: [531](https://github.com/k-1026/TREAGENT/pull/531), [536](https://github.com/k-1026/TREAGENT/pull/536)

## 아직 병합되지 않은 작업 (2026-12-04 조회)

### 열린 PR

- 없음 (이 로그를 올리는 PR은 제외)

### 병합하지 않고 닫은 PR

| PR | 대상 | 제목 |
|---|---|---|
| [32](https://github.com/k-1026/TREAGENT/pull/32) | `main` | Claude/festive carson n689xo |
| [171](https://github.com/k-1026/TREAGENT/pull/171) | `presentation` | docs/발표: 20261118 발표 자료 PDF 추가 |
| [173](https://github.com/k-1026/TREAGENT/pull/173) | `dev` | feat/스토리보드: 홈 목업에 여행 흐름(S-04~S-08) 연결 |
| [188](https://github.com/k-1026/TREAGENT/pull/188) | `main` | dev → main: 2026-11-20 자동 승격 |
| [275](https://github.com/k-1026/TREAGENT/pull/275) | `dev` | fix/스토리보드: 빈 상태 목업을 브랜치 최신본으로 맞추고 일러스트 경로 갱신 |
| [278](https://github.com/k-1026/TREAGENT/pull/278) | `presentation` | docs/발표: 11/27 발표 HTML 초안 추가 |
| [346](https://github.com/k-1026/TREAGENT/pull/346) | `main` | docs/기획: 역사 소재 규칙을 스토리 진행으로 한정 |
| [446](https://github.com/k-1026/TREAGENT/pull/446) | `main` | dev → main: 홈 말풍선 승인 문구 제거 외 미반영 커밋 |
| [502](https://github.com/k-1026/TREAGENT/pull/502) | `dev` | docs/도구: 웹·서버 배포 기준을 dev로 바꾸고 Vercel은 dev만 배포 |

- 닫은 이유는 확인하지 않았습니다. 같은 내용이 다른 PR로 반영됐을 수 있습니다 `[확인 필요]`.

### PR이 없는 원격 브랜치

| 브랜치 | 마지막 커밋 | 날짜 |
|---|---|---|
| `chore/storyboard-wip-backup` | chore/스토리보드: 미커밋 작업 보관 (홈 목업 변경, 장부 일기 배치 비교, 카드 뒤집기 목업) | 2026-11-24 |
| `chore/wip-backup-map-district` | chore/지도: 미커밋 작업 보관 (구역 지도 프롬프트, 홈 목업 수정, 지도 에셋) | 2026-11-25 |
| `docs/기획-ai-작동방식-흐름` | Merge remote-tracking branch 'origin/dev' into docs/기획-ai-작동방식-흐름 | 2026-11-19 |
| `docs/기획-날씨-시트-결과-기록` | docs/브랜드: 날씨 아이콘 GPT 시트 원본 저장 (7-3 최종 시트) | 2026-11-30 |
| `docs/기획-장소선택-기준` | docs/기획: AI 장소 선택 기준 설명 페이지 추가 | 2026-11-19 |
| `feat/storyboard-stop-gps-fail` | feat/스토리보드: 방문 인증 실패 상태 추가 (S-06 권한·측위·거리·응답 누락) | 2026-11-20 |
| `fix/app-default-place` | fix/개발부분: 새로고침해도 시작 위치가 비지 않게 기본 중구로 시작 | 2026-11-25 |
| `발표` | docs/발표: 11/27 발표 머리표 배치와 글꼴 정리 (#313) | 2026-11-26 |

## 이 로그에 없는 것

- GitHub·Supabase·Railway·Vercel·Slack 화면에서 직접 바꾼 설정 (PR이나 커밋에 적힌 것만 반영)
- claude.ai 공유 보드, 팀 대화, 회의 내용
- 저장소 밖 강의 실습 폴더의 작업
- Claude Code 대화 기록 (작업 결과가 커밋된 것만 반영)
- 각자 PC에만 있는 작업

## 결정 필요

- [ ] 로그 위치를 `dev/`로 둘지 (전체 작업 로그라 `archive/`도 후보)
- [ ] 로그를 누가 언제 갱신할지 (갱신 방법은 `CLAUDE.md` "개발 로그")
- [ ] 점검 루프 레인 수정의 임시값: 로그인 실패 한도 30(#544), 이용자당 미션 티켓 5개·시각 퀴즈 정답 범위(#547), 게임 시간 하한 150ms·60ms(#549), 관리자 쿠키 신뢰 30일(#550, D-19)
- [ ] 아이폰에서 카드 저장에 daeprica 앨범을 쓸지 (PR [340](https://github.com/k-1026/TREAGENT/pull/340) 본문의 결정 칸이 비어 있음, 이후 결정 여부 `[확인 필요]`)

## 출처

- `git log --remotes`, `git rev-list --count` (2026-12-04 조회)
- GitHub PR 목록과 본문: `gh pr list --state all` (2026-12-04 조회), <https://github.com/k-1026/TREAGENT/pulls?q=is%3Apr>
- 담당 이름과 역할: `README.md` "누가 무엇을", `plan/team_roles_v1.md`
- 날짜별 요약은 커밋·PR 제목을 줄여 쓴 것입니다.
