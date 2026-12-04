# presentation/ — 발표

발표 자료, 대본, 설계서를 발표일 폴더 단위로 둡니다. html은 `main` 반영 뒤 [배포 사이트](https://k-1026.github.io/TREAGENT/)에서 열립니다.

<table><tr><td align="center"><img src="20261118/assets/storyboard_project/slide_01.webp" width="260" alt="11/18 스토리보드 프로젝트"><br><sub>11/18 스토리보드 프로젝트</sub></td><td align="center"><img src="../dev/images/system_overall.svg" width="260" alt="설계서: 전체 구성도"><br><sub>설계서: 전체 구성도</sub></td><td align="center"><img src="../plan/spec/treagent_design_docs_v1_images/admin_dashboard.jpg" width="260" alt="설계서: 관리자 웹"><br><sub>설계서: 관리자 웹</sub></td></tr></table>

## 발표 목록

| 폴더 | 발표 | 최종본 | 내용 |
|---|---|---|---|
| `20261113/` | 2026-11-13 기획 발표 | [20261112_plan_pitch_v10.html](20261113/20261112_plan_pitch_v10.html) ([pdf](20261113/20261112_plan_pitch_v10.pdf)) | 문제·해결·서비스 컨셉·유저 플로우. 초안 v1~v9, 대본 v1·v3, 진행 현황 |
| `20261118/` | 2026-11-18 스토리보드 프로젝트 발표 | `26.11.18_스토리보드 프로젝트.pptx` (pdf·html 같은 폴더) | 스토리보드 15장. html은 pptx 슬라이드 그림(`assets/storyboard_project/`)을 넘겨 보는 형식 |
| `20261118/` | 2026-11-18 이어서 발표 | [20261118_pitch_followup_v3.html](20261118/20261118_pitch_followup_v3.html) (이전 v1·v2) | 지난 발표 이후 결정, 구현 화면, 피치 7장 답변. 대본 [최종](20261118/20261118_pitch_script_final_v1.md), [예상 질문](20261118/20261118_pitch_qa_v1.md), [SOM 시나리오](20261118/20261118_pitch_som_scenarios_v1.md) |
| `20261118/` | 피치 7장 (발표일 `[확인 필요]`) | [20261118_pitch_v1.html](20261118/20261118_pitch_v1.html) | 문제·해결·시장·BM·MVP·팀·요청사항 7장, [개요](20261118/pitch_outline_v1.md) |
| `20261127/` | 2026-11-27 에이전트 발표 | `20261127_agent_pitch_v4.pptx` ([pdf](20261127/20261127_agent_pitch_v4.pdf), [html](20261127/20261127_agent_pitch_v4.html)) | 에이전트 6개 구현, 관리자 화면, 대화·여행 카드·일기 목업 15장. 대본은 슬라이드 노트 |
| `20261204/` | 2026-12-04 설계 결과 발표 | [20261204_plan_design_result_v27.pdf](20261204/20261204_plan_design_result_v27.pdf) ([밝은 배경판](20261204/20261204_plan_design_result_light_v27.pdf)) | 본문 `20261204_plan_design_result_main_v26.pptx`, 부록 `20261204_plan_design_appendix_v5.pptx`. v27 pptx 원본은 125MB라 GitHub 파일 크기 제한(100MB)으로 올리지 않음. 중간 버전도 올리지 않음 |

- 12/03 설계서(html·PDF 5개·pptx)는 발표 자료가 아니라서 [plan/spec/treagent_design_docs_v1.html](../plan/spec/treagent_design_docs_v1.html)로 옮겼습니다 (#559). 설명은 [plan/README.md](../plan/README.md) "설계서"를 봅니다.

## 폴더 규칙

- 발표 하나당 **발표일 폴더** 하나 (`presentation/<YYYYMMDD>/`). 그 발표를 준비하며 만든 초안·최종본·대본·이미지·시연 영상·리허설 메모를 모두 넣습니다.
- 파일명은 `날짜_주제_버전` 형식입니다 (예: `20261112_plan_pitch_v10.html`). 11/18 스토리보드 발표 파일은 팀 요청으로 예외입니다.
- 캐릭터 이미지는 `brand/images/characters/`에 두고 상대경로(`../../brand/images/characters/...`)로 불러옵니다. 발표 전용 이미지만 발표일 폴더 `assets/`에 둡니다.
- 발표 자료 작업은 `presentation` 브랜치에서 합니다 ([git-convention.md](../git-convention.md)).

## 읽을 때 주의

- 11/13 대본 v3(`20261113/20261111_script_v3.md`)는 최종본 v10과 내용이 다릅니다 `[확인 필요]`.
- 구버전 초안 `20261110_plan_pitch_v2.html`, `v5.html`은 삭제된 이미지를 참조해 그림이 깨집니다.

## 출처

- 이 폴더의 파일 목록 (2026-12-04 `git ls-files presentation/`)
