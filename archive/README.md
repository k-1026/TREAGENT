# archive/ — 보관

저장소 자료의 **기록 대장**(메타데이터·태그)과, 핵심 자산을 고른 과정(인벤토리), 쓰지 않기로 한 후보를 둡니다. 지우지 않고 남기는 곳입니다.

<table><tr><td align="center"><img src="rejected/harangi_tail_draft_a_v1.webp" width="200" alt="꼬리 시안 A"><br><sub>탈락: 하랑이 꼬리 시안 A</sub></td><td align="center"><img src="rejected/harangi_tail_draft_b_v1.webp" width="200" alt="꼬리 시안 B"><br><sub>탈락: 하랑이 꼬리 시안 B</sub></td></tr></table>

## 기록 대장

| 파일 | 내용 |
|---|---|
| [metadata.csv](metadata.csv) | 저장소 자료를 한 줄씩 기록한 목록. 열: `file_name, title, type, location, collected_date, collector, source_url, license, notes` |
| [tags.md](tags.md) | 태그 고정 목록 (자산 유형 / 경험·감정 / 활용 목적) |
| [check_report.md](check_report.md) | 메타데이터 점검 보고서 |
| [crosscheck.md](crosscheck.md) | 교차검증 표 (웹 검색 기반) |
| [source_map.md](source_map.md) | 소스 맵: 대프리카, 서문시장·동성로, 3호선 하늘열차 |

- 새 파일을 만들면 `metadata.csv`에 한 줄을 더하고, `file_name`은 이 폴더 기준 상대경로로 적습니다 (예: `../research/keyword_map.md`).

## 인벤토리 (`inventory/`)

대구 자산 후보를 모아 점수를 매기고 핵심 자산을 고른 기록입니다.

| 파일 | 내용 |
|---|---|
| [inventory_v1.csv](inventory/inventory_v1.csv), [xlsx](inventory/inventory_v1.xlsx) | 자산 인벤토리 원본 |
| [candidates.md](inventory/candidates.md) | 후보 목록 (사람 편집 반영본) |
| [aggregate.md](inventory/aggregate.md), [share_summary.md](inventory/share_summary.md) | 집계표, 공유용 집계 |
| [evidence_check.md](inventory/evidence_check.md) | 근거 검사 보고서 |
| [top3_rationale.md](inventory/top3_rationale.md) | 핵심 자산 선정 근거표 (v2) |
| [track_creative_evidence.md](inventory/track_creative_evidence.md), [track_creative_v2.md](inventory/track_creative_v2.md) | 크리에이티브 트랙 가중치 재계산과 재평가 |

## 스토리 자료 (`story/`)

| 파일 | 내용 |
|---|---|
| [daeprica_research_note.md](story/daeprica_research_note.md) | 대프리카 리서치 노트 (지명 유래·반복 장면) |
| [story_assets.md](story/story_assets.md) | 스토리 자산 목록 |

## 탈락·보류 (`rejected/`)

| 위치 | 내용 |
|---|---|
| `rejected/daeprica/` | 쓰지 않은 컨셉 후보, 캐릭터 기본 시트, 훅 v1, 트랙 초안 |
| `rejected/harangi_tail_draft_*_v1.webp` | 하랑이 꼬리 시안 A·B |

## 규칙

- 새 수집 자료 파일명은 `날짜_지역_소스_주제_순번` 형식입니다 (예: `20261109_daegu_web_history_tour_01.md`).
- 태그는 `tags.md`의 고정 목록에서만 고릅니다.
- 폐기·보류한 문서는 지우지 않고 `rejected/`로 옮기고, 원래 문서에 대체 문서 위치를 적습니다.
- 민감한 역사 소재(식민지 시기, 전쟁, 참사)는 `주의` 항목으로 따로 표시합니다.

## 출처

- 이 폴더 문서들의 제목과 파일 목록, `metadata.csv` 머리글 (2026-12-04)
- 규칙: `CLAUDE.md` "자료 아카이빙", "민감한 소재", "폴더 구조 기준"
