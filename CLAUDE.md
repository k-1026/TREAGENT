# CLAUDE.md — TREAGENT 작업 규칙

Claude Code가 이 저장소에서 작업할 때 따르는 규칙입니다.

## 기본 원칙

- 답변과 문서는 한국어로 씁니다.
- 확인하지 않은 정보는 사실처럼 쓰지 않습니다. `[미검증]`, `[확인 필요]`로 표시합니다.
- 출처는 실제로 확인한 주소나 파일 위치만 씁니다. 검색 요약만 보고 인용하지 않습니다.
- 수치는 출처와 기준 연도를 함께 적습니다. 목표 숫자는 쓰지 않습니다 (기획 단계).
- 근거 없는 역사, 유래, 설화는 만들지 않습니다.

## 사실과 창작 구분

- 사실 문장에는 근거 id(파일명:행 또는 파일명 섹션)를 괄호로 붙입니다.
- 창작 항목(이름, 성격, 말버릇, 대사, 세계관 등)은 "창작" 표시와 함께 후보 2개씩만 제안합니다.
- 창작 후보는 하나로 확정하지 않습니다. 결정은 팀이 합니다.
- 결정이 필요한 항목은 문서의 `결정 필요` 섹션에 모읍니다.

## 문서 작성

- 기획 문서는 버전을 파일명에 붙입니다 (예: `기획_요약_v1.md`).
- 불렛 위주로 쓰고, 긴 줄글은 피합니다.
- 스킬 파일(`SKILL.md`)은 40줄 이내, 규칙은 명령형으로 씁니다.

## 자료 아카이빙

- 새 자료 파일명은 `날짜_지역_소스_주제_순번` 형식으로 짓습니다 (예: `20261109_daegu_web_history_tour_01.md`).
- 태그는 `archive/tags.md`의 고정 목록(자산 유형 / 경험·감정 / 활용 목적)에서만 고릅니다.
- 모든 자료는 `archive/metadata.csv`에 한 줄씩 기록합니다.
- 기존 자료 중 이 형식에 맞지 않는 파일은 이름 변경 목록을 먼저 보여 주고 확인받은 뒤 바꿉니다.

## 브랜드·캐릭터 작업

- 브랜드 문구는 `.claude/skills/brand-daeprica/SKILL.md`의 톤을 따릅니다. 짧고 가볍게, 담백하게, 과장 없이.
- 금칙어는 본문과 대사에 쓰지 않습니다 (현재 후보: 유일, 최초, 최고 — `brand/persona_sheet.md` 7장).
- 캐릭터 이름에 설비명이나 상표를 쓰지 않습니다.
- 실존 인물과 실제 가게 이름은 사용 전 허가 범위를 확인합니다.
- 이미지 생성 프롬프트는 `brand/character/prompts.md`에 기록합니다.

## 민감한 소재

- 식민지 시기, 전쟁, 참사 등 민감한 역사 소재는 별도 `주의` 항목으로 표시합니다.
- 참사와 공포를 연출 소재로 쓰지 않습니다.
- 폭염·한파 안전 정보는 기준(시각, 운영 시간, AWS 여부)을 함께 적습니다.

## 개인정보

- 사진의 위치 정보(EXIF)는 공유 전에 제거합니다.
- 실제 사용자 데이터와 개인 메모는 저장소에 올리지 않습니다.
- 개인 식별이 가능한 정보는 예시에도 쓰지 않습니다.

## 저장소 작업

- Git 규칙은 [git-convention.md](git-convention.md)를 따릅니다 (장수 브랜치 3개: `dev`, `main`, `presentation`).
- `dev`: 개발 중인 모든 작업이 모이는 곳. `main`: 최종(시연·제출·배포). `presentation`: 발표 자료(`presentation/`)만.
- 작업 브랜치는 최신 `dev`에서 `<타입>/<영역>-<설명>` 형식으로 만듭니다 (예: `fix/pitch-asset-path`). 발표 자료 작업은 `presentation`에서 만듭니다. 작업 하나 = 브랜치 하나 = PR 하나.
- 이슈는 자동으로 만들지 않습니다. 필요할 때만 사람이 직접 만듭니다.
- `main`, `dev`, `presentation`에 직접 푸시하지 않습니다. 작업 PR은 `dev`로(발표 자료는 `presentation`으로) 엽니다. 병합은 팀원 1명 승인 후 사람이 합니다.
- `dev → main`은 `.github/workflows/promote-dev-to-main.yml`이 정해진 시간에 자동으로 합니다 (PR 생성 → `Create a merge commit` 병합 → `main`을 `dev`에 합치기 → Pages 재배포). 이 경로에는 사람의 승인이 없고, 병합되면 Vercel·Railway가 바로 다시 배포됩니다. 멈출 때는 저장소 변수 `AUTO_PROMOTE`를 `false`로 둡니다. 절차는 git-convention.md의 "`dev` → `main` 올리기"를 따릅니다.
- 자동 승격 외에 `main`으로 가는 변경(`presentation → main`, `hotfix`)은 사람이 PR을 열고 승인한 뒤 병합합니다. `dev`는 `main`에 병합할 때 삭제하지 않습니다.
- 커밋 제목은 `<타입>/<영역>: <내용>` 형식입니다 (예: `fix/개발부분: 발표 자료 이미지 경로 수정`).
- 커밋과 푸시는 사용자가 요청했을 때만 합니다.
- 새 작업은 파일을 고치기 전에 반드시 최신 `dev`(발표 자료는 `presentation`)에서 브랜치를 만들고 시작합니다. 병합이 끝나면 로컬과 원격 작업 브랜치를 지웁니다.
- 커밋·PR·병합 요청을 받으면 `.claude/skills/git-task-commit/SKILL.md` 순서를 따릅니다: 작업별 브랜치와 커밋 → 작업별 PR → 승인 확인 후 병합.
- 기존 미커밋 변경을 임의로 덮어쓰거나 삭제하지 않습니다.
- 파일 삭제는 삭제 대상 목록을 먼저 보여 주고 확인받은 뒤에만 합니다.

## 개발 로그

- 로그는 팀 전체가 하나를 쓰고, 누가 했는지는 `담당` 열로 구분합니다.
- 작업 기록은 `dev/dev_log_v1.md`(날짜별 요약)와 `dev/dev_log_detail_v1.md`(PR별 변경 내용)에 남깁니다.
- 로그는 작업 PR에 섞지 않고, "로그 갱신해 줘" 요청을 받으면 별도 브랜치와 PR로 갱신합니다.
- 마지막 기록 이후의 커밋과 PR을 확인해 해당 날짜에 덧붙입니다. 갱신할 때 새 버전 파일을 만들지 않습니다 ("파일명 기준"의 예외).
- 병합 전 작업은 `미병합`, 실행하지 않은 검증은 `미확인`으로 적습니다.
- 개인정보, 키, 토큰, 개인 PC의 경로와 미커밋 작업은 적지 않습니다.

## 폴더 구조 기준

- 폴더는 **하는 일(대분류)** 기준으로 나눕니다. 대분류는 아래 표의 폴더만 씁니다.
- 새 대분류 폴더는 임의로 만들지 않고, `결정 필요`로 올려 팀이 정한 뒤 이 표와 `README.md`에 함께 반영합니다.

| 대분류 | 폴더 | 넣는 것 |
|---|---|---|
| 리서치 | `research/` | 지역·기업·사례 조사 노트, 밸류체인, 리뷰 데이터(`data/`), 사용자 문제와 고객 여정(`painpoint/`) |
| 기획 | `plan/` | 기획서, 고객 전략, 기능·기술 명세(`spec/`), 발표 피드백 원문과 통합 정리(`feedback/`) |
| 브랜드·콘텐츠 | `brand/` | 페르소나, 세계관, 게임 요소, 캐릭터 설정 문서(`character/`), 이미지(`images/characters/`, `images/items/`), 상품 시안(`product/`) |
| 스토리보드 | `storyboard/` | 훅, 전환 문장, 스토리 구조, 등장인물 |
| 개발 | `dev/` | Expo 앱(`dev/app/`)과 앱에 들어가는 에셋(`dev/app/assets/`), 이후 서버·운영자 웹 |
| 발표 | `presentation/` | 발표일 폴더(`YYYYMMDD/`) 단위의 html, pdf, 대본 |
| 보관 | `archive/` | 수집물·메타데이터(`metadata.csv`, `tags.md`), 인벤토리(`inventory/`), 탈락·보류 후보(`rejected/`) |
| 도구 | `.claude/`, `.github/` | 스킬, 이슈·PR 양식, 자동화 |

- 위치를 고르는 순서: ① 하는 일에 맞는 대분류 → ② 이미 있는 하위 폴더 → ③ 없을 때만 새 하위 폴더 (실제 파일이 들어올 때 만듭니다).
- 하위 폴더는 2단계까지를 기본으로 합니다 (예: `research/company/<이름>/`). 그보다 깊어지면 구조를 먼저 확인받습니다. 예외: `brand/images/characters/`는 종류별 하위 폴더(3단계)를 씁니다 (`sprites/`, `stickers/`, `base/`, `motion/`, `ui/`).
- 같은 성격의 자료를 여러 폴더에 나누지 않습니다. 같은 내용의 다른 형식(md와 html)은 같은 폴더에 둡니다.
- 폐기·보류한 문서는 지우지 않고 `archive/rejected/`로 옮기고, 원래 문서에는 대체 문서 위치를 적습니다.
- 이미지는 쓰는 곳 기준으로 둡니다: 캐릭터 이미지는 `brand/images/characters/`, 아이템·소품·원본 시트는 `brand/images/items/`, 앱 번들용은 `dev/app/assets/`, 발표 전용은 발표일 폴더의 `assets/`.
- 발표 html은 이미지를 상대경로로 불러옵니다. 폴더나 이미지를 옮기면 html의 경로도 함께 고칩니다.

## 파일명 기준

- 기본: **영문 소문자, 숫자, 밑줄(`_`)** 만 씁니다. 공백, 한글, 대문자, 하이픈은 쓰지 않습니다 (예: `keyword_map.md`, `harangi_character.md`).
- 노트 1개 = 파일 1개. 파일명은 내용을 알 수 있는 이름으로 짓고, `final`, `최종`, `new` 같은 말은 쓰지 않습니다.
- 버전이 있는 문서는 끝에 `_v1`, `_v2`를 붙입니다. 새 버전은 새 파일로 만들고, 이전 버전은 정리 전까지 남겨 둡니다.
- 종류별 형식은 아래를 따릅니다.

| 종류 | 형식 | 예 |
|---|---|---|
| 수집 자료 (`archive/`) | `날짜_지역_소스_주제_순번` | `20261109_daegu_web_history_tour_01.md` |
| 발표 파일 | `날짜_주제_버전` | `20261112_plan_pitch_v10.html` |
| 피드백 | `날짜_주제_버전` | `20261113_presentation_feedback_v1.md` |
| 기업·기관 조사 | `research/company/<이름>/` 안의 `onepager.md`, `sources.md` | `research/company/qrstp/onepager.md` |
| 이미지 | `대상_종류` (버전은 끝에) | `harangi_sheet.webp`, `sticker_set_final_v4.webp` |

- 예외: `README.md`, `CLAUDE.md`, `SKILL.md`는 대문자 이름을 유지합니다. `git-convention.md`는 루트 규칙 문서라서 하이픈 이름을 유지합니다. 그 밖의 예외는 팀 확인이 필요합니다.
- 기존 파일 중 이 기준에 맞지 않는 것(한글 파일명, 대문자 파일명 등)은 이름 변경 목록을 먼저 보여 주고 확인받은 뒤 바꿉니다.

## HTML 산출물과 배포 기준

- 저장소의 모든 `.html`은 `main`에 병합될 때(`dev → main`, `presentation → main`) GitHub Pages로 자동 배포되고, 목차(`index.html`)에 자동으로 들어갑니다 (`.github/workflows/deploy-pages.yml`, `.github/scripts/build_site.py`).
- 주소: `https://k-1026.github.io/TREAGENT/<저장소 안 경로>` (예: `.../presentation/20261113/20261112_plan_pitch_v10.html`). 2026-11-13에 배포를 시작했습니다 (Actions "HTML 배포" 성공). 열리지 않으면 Actions 탭의 실행 결과를 확인합니다.
- html은 위 "폴더 구조 기준"의 알맞은 대분류 폴더에 만들고, 파일명은 "파일명 기준"을 따릅니다. 배포 전용 폴더는 따로 만들지 않습니다.
- 모든 html에 `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, **`<title>`** 을 씁니다. `<title>`이 목차의 제목이 됩니다. 한 줄 설명은 `<meta name="description" content="...">`로 쓸 수 있습니다.
- 이미지·다른 문서는 **상대경로**로 불러옵니다 (예: `../../brand/images/characters/base/harangi_sheet.webp`). `/`로 시작하는 절대경로와 `file://` 경로는 쓰지 않습니다. 참조한 저장소 파일은 사이트에 함께 복사됩니다.
- 이미지는 쓰는 곳 기준 위치(위 "폴더 구조 기준")에 두고 html에서 참조합니다. 같은 이미지를 발표 폴더에 복사하지 않습니다.
- 배포에서 빼고 싶은 html은 `.github/site/exclude.txt`에 경로를 적습니다 (목차에도 나오지 않습니다).
- **배포하면 외부에 공개됩니다.** html을 올리기 전에 개인정보, EXIF 위치 정보, 허가받지 않은 실존 인물·가게 이름이 없는지 확인합니다 ("개인정보", "브랜드·캐릭터 작업" 규칙). 확인이 안 된 html은 `exclude.txt`에 먼저 적습니다.
- 올리기 전에 로컬에서 확인합니다: `python3 .github/scripts/build_site.py` 실행 후 `_site/index.html`을 열거나 `python3 -m http.server -d _site`로 봅니다. 경고(없는 파일 참조, `<title>` 없음)가 나오면 고칩니다. `_site/`는 커밋하지 않습니다.
- PR 본문의 `변경한 파일 위치` 표에 새 html의 배포 주소를 비고로 적습니다.

## 이동·이름 변경 작업 기준

- 파일 이동은 `git mv`로 해서 이력을 유지합니다. 커밋 타입은 `rename`입니다.
- 이동·이름 변경 전에 `원래 경로 → 새 경로 → 함께 고칠 인용 위치` 목록을 보여 주고 확인받습니다.
- 이동한 뒤에는 이 저장소의 md·html·csv에서 옛 경로를 검색해 인용을 함께 고칩니다. 마지막에 markdown·html 상대 링크가 깨지지 않았는지 검사하고 결과를 보고합니다.
- 이동 PR에는 내용 수정을 섞지 않습니다. 이동과 내용 수정은 나눠서 올립니다.
- 새 파일을 만들면 `archive/metadata.csv`에 등록하고, 해당 폴더 `README.md`의 목록에도 반영합니다.
- 다른 브랜치가 같은 폴더를 바꾸고 있는지(`git branch -r`) 확인한 뒤 이동합니다.
- PR 본문의 `변경한 파일 위치` 표에 이번 PR에서 추가·이동·수정·삭제한 파일의 경로를 적습니다. 이동·이름 변경은 `이전 경로 → 새 경로`로 적고, 파일이 많으면 폴더 단위로 묶은 뒤 개수를 적습니다.
- 표는 `git status`나 PR의 Files changed와 맞춰 보고, 어긋나면 고친 뒤 올립니다.

## 문서 공통 규칙 (수업 기준)

- 모든 노트 맨 아래에 `## 출처` 목록을 둡니다. 사실 근거 파일 위치나 URL을 적습니다.
- 팀 구조 대응: 리서치 노트는 `research/`, 수집물과 메타데이터는 `archive/`(archive 역할), 인벤토리는 `archive/inventory/`, 브랜드는 `brand/`, 스토리보드는 `storyboard/`.

## Agent skills

### Issue tracker

이슈는 GitHub Issues(`k-1026/TREAGENT`)에서 관리합니다. 자동으로 만들지 않고, 사용자가 요청할 때만 만듭니다. `docs/agents/issue-tracker.md`를 따릅니다.

### Triage labels

기본 라벨 5개(`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`)를 씁니다. `docs/agents/triage-labels.md`를 따릅니다.

### Domain docs

single-context 구성입니다 (루트 `GLOSSARY.md`, `docs/adr/`). `docs/agents/domain.md`를 따릅니다.
