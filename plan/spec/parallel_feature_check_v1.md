# 기능별 병렬 점검·리뷰·수정 루프 설계안 v1

- 작성: 2026-12-04, 초안 (팀 확인 전)
- 목적: 하네스 점검을 **기능(레인)별 에이전트가 동시에** 돌리고, 여러 방식으로 리뷰하고, 실패한 기능만 고친 뒤 전체 점검으로 묶어 확인한다.
- 범위: 로컬 개발 환경(로컬 Supabase)에서만 돈다. 배포 서버·배포 DB에는 점검 데이터를 쓰지 않는다. 공유 DB에는 마지막 결과 요약만 올린다.

## 1. 지금 있는 것 (사실)

- 하네스는 점검 6개를 **한 세션이 순서대로** 돈다: `unit`, `app_types`, `db_tables`, `api_routes`, `e2e`, `features` (`dev/server/scripts/harness.mjs` RUNNERS 줄).
- E2E는 하네스 점검 중 하나다. 가짜 사용자 한 명이 순서대로 돈다: `first_meet` → `first_setup` → `walk_course` → `chat` → `mission_quiz`·`mission_photo`·`mission_game` → `card` → `password_change` → `find_id` → `find_password` → `delete` (`dev/server/scripts/e2e_full_flow.mjs` step 호출부).
  - 뒤 단계가 앞 단계 결과(코스, 방문 장소)를 쓰므로 **E2E는 기능별로 쪼개지 않는다.**
- `features` 점검은 계정·프로필, 날씨, 장소 상태, 방, 일행, 게임, 하랑이 대화, 도장, 일기 API를 한 번씩 부른다 (`harness.mjs` checkFeatures).
- 서버 에이전트 폴더: `card`, `chat`, `course`, `diary`, `mission`, `orchestrator`, `place_db` (`dev/server/src/agents/`).
- ralph-loop는 한 세션 안에서 같은 프롬프트를 반복한다. 병렬 실행 기능은 없다.
- 결과는 `harness_results/*.json`에 남고, `--upload`이면 공유 DB `check_results`에 요약이 올라가 관리자 화면 하네스 탭에 보인다 (`dev/server/src/admin/check_results.js`).

## 2. 레인(기능 단위) 나누기 — 초안

| 레인 | 서버 코드 | 단위 테스트 (파일 이름 앞부분) | features 호출 | E2E 단계 |
|---|---|---|---|---|
| 계정 | `account`, `auth`, `profile`, `gate` | `account_`, `profile_`, `require_login`, `verify_token`, `gate` | `/account/*`, `/profile` | `first_meet`, `first_setup`, `password_change`, `find_id`, `find_password`, `delete` |
| 코스·장소 | `courses`, `places`, `tmap`, `weather`, `agents/course`, `agents/place_db` | `course_`, `courses_`, `select_places`, `order_places`, `weather_`, `kma_`, `transit_`, `route_`, `place_` | `/weather`, `/place-status`, `/parties/:id/recommend` | `walk_course` |
| 하랑이 대화 | `agents/chat`, `agents/orchestrator`, `search` | `agents_talk_`, `orchestrator`, `talk_web_search`, `harangi_`, `web_search` | `/agents/talk` | `chat` |
| 미션 | `agents/mission`, `rules` | `mission_` | `/agents/stamps` | `mission_*` |
| 카드·일기 | `agents/card`, `agents/diary` | `card_` | `/agents/diary` | `card` |
| 게임 | `games` | `games_` | `/games/*` | (없음) |
| 방·일행 | `room`, `party` | `room_`, `parties_`, `party_` | `/room`, `/parties` | (없음) |
| 관리자 | `admin` | `admin_` | (없음) | (없음) |

- 위 표의 테스트 파일 묶음은 파일 이름 기준 초안이다 `[확인 필요]`. 어느 레인에도 안 들어가는 테스트(`llm_call`, `cors`, `app` 등)는 **공통**으로 두고 통합 단계에서 돈다.
- `app_types`, `db_tables`, 전체 `api_routes`, `e2e`는 레인으로 쪼개지 않고 **통합 단계**에서 돈다.

## 3. 한 바퀴의 흐름

```
[0 준비] 최신 dev 받기 → 로컬 Supabase 확인 → 3010 서버를 최신 dev로 켜기
   ↓
[1 점검] 레인 8개 동시에: harness --lane <레인>  (읽기만, 고치지 않음)
   ↓
[2 리뷰] 레인마다 리뷰 관점 2~3개 동시에 → 지적 사항을 다른 에이전트가 반박 검증
   ↓
[3 수정] 실패했거나 검증된 지적이 있는 레인만, 자기 worktree에서 고침 → 레인 단위 테스트 재실행
   ↓
[4 통합] 임시 브랜치에 레인 브랜치를 모두 합침 → 서버 다시 켜기 → 하네스 6개 전체
   ↓
 통과 → [5 보고]      실패 → 실패를 레인에 다시 배정하고 [3]부터 (최대 3바퀴)
```

### 단계별 규칙

- **1 점검**
  - 레인 에이전트는 파일을 고치지 않는다. 결과(통과/실패, 실패 이유)만 돌려준다.
  - 레인마다 테스트 계정을 따로 만든다 (계정 이름에 레인 이름을 붙인다). 끝나면 지운다.
- **2 리뷰** (관점은 4장)
  - 레인 코드만 보고, 지적은 `파일:줄` + 실패 시나리오로 적는다.
  - 지적마다 검증 에이전트 1개가 "정말 문제인가"를 반박해 본다. 살아남은 것만 3단계로 넘긴다.
- **3 수정**
  - 레인마다 최신 `dev`에서 worktree와 브랜치(`fix/<레인>-check-loop`)를 따로 만든다. 같은 파일을 두 레인이 동시에 고치지 않는다.
  - 공통 파일(`app.js`, `admin_router.js` 등)을 고쳐야 하면 그 레인은 멈추고 통합 단계로 넘긴다.
  - 커밋은 자기 브랜치에만 한다. 푸시·PR은 하지 않는다.
- **4 통합**
  - `local/check-loop-<날짜>` 임시 브랜치에 레인 브랜치를 합친다. 충돌이 나면 멈추고 충돌 파일을 보고한다.
  - 3010 서버를 이 브랜치로 다시 켜고 하네스 전체(6개)를 돈다.
- **5 보고**
  - 레인별 표: 점검 결과, 검증된 지적, 고친 파일, 남은 문제.
  - PR은 사람이 확인한 뒤 레인 하나에 PR 하나로 연다 (작업 하나 = 브랜치 하나 = PR 하나).
  - 다 통과하면 마지막에 한 번 `--upload`로 공유 DB에 요약을 올린다.

## 4. 리뷰 관점 (여러 방식)

| 관점 | 도구 | 대상 레인 | 비고 |
|---|---|---|---|
| 정확성 (버그) | `/code-review` 또는 `engineering:code-review` | 전체 | 기본 |
| 반대 입장 공격 | `zizi-skills:adversarial-review` | 전체 | 기본 |
| 보안 | `backend-design:security-reviewer` 에이전트 | 계정, 관리자, 카드·일기 | 로그인·개인 데이터·이미지 업로드가 있는 레인 |
| 다른 모델 의견 | insane-review (ChatGPT Pro 웹) | 사람이 고른 레인 1~2개 | 아래 주의 참고 |

- insane-review 주의
  - 이 세션에는 설치돼 있지 않다. `/plugin install insane-review` 후 재시작이 필요하다.
  - 로그인된 ChatGPT 웹 화면에 코드를 올리는 방식이라 **저장소 코드가 외부(OpenAI)로 나간다.** 쓸 때마다 사람이 대상 폴더를 확인한다.
  - 브라우저 한 개를 쓰므로 동시에 여러 개를 돌릴 수 없다. 병렬 루프 밖에서 따로 돌린다.
  - ChatGPT Pro 구독과, 디버그 포트를 켠 Chrome 로그인이 필요하다 (`insane-review` README).

## 5. 먼저 만들어야 하는 것 (코드 준비, PR 1개)

1. `harness.mjs`에 `--lane <레인>` 옵션
   - 그 레인의 단위 테스트 파일만 돌린다.
   - `features` 호출 중 그 레인 것만 부른다.
   - 결과 JSON에 `lane`을 적고, 테스트 계정 이름에 레인을 붙인다.
2. 레인 정의 파일 1개 (`dev/server/scripts/harness_lanes.mjs`): 2장 표를 코드로 옮긴다. 어느 레인에도 안 들어간 테스트 파일을 찾아 경고한다.
3. 관리자 하네스 탭: 최근 실행을 레인별 줄로 보여 준다 (선택).
4. 단위 테스트: 레인 정의가 테스트 파일 전부를 덮는지, `--lane`이 다른 레인 호출을 하지 않는지.

- 오케스트레이션은 Claude Code **Workflow** 기능으로 돌린다. 저장소에 새 프로그램을 만들지 않는다.

## 6. 비용·시간 (추정)

- 한 바퀴에 에이전트 수: 점검 8 + 리뷰 약 18(레인 8 × 관점 2, 보안 3 추가) + 검증(지적 수만큼) + 수정(실패 레인 수) + 통합 1. 대략 30~40개 `[추정]`.
- Workflow 기본 크기 안내는 "에이전트 5개 미만"이다. 이 규모로 돌리려면 실행 프롬프트에 규모를 명시하거나, 앱 설정의 "Dynamic workflow size"를 바꾼다.
- 시간과 토큰 사용량은 실제로 한 번 돌려 보고 적는다 `[미확인]`.

## 7. 안전 규칙

- 점검·E2E는 로컬 Supabase에서만 (`harness.mjs`의 localhost 검사 유지).
- 배포 DB에 테스트 계정을 만들지 않는다. 공유 DB에는 `--upload` 요약만.
- 사용자 좌표, 키, 토큰을 결과·로그·리뷰 문서에 남기지 않는다.
- 기존 미커밋 변경이 있는 폴더에서는 돌리지 않는다. 새 worktree에서만 고친다.
- `main`·`dev`에 직접 커밋·푸시하지 않는다. 병합은 사람이 한다.

## 8. 실행 프롬프트 (한 번에 붙여 넣기)

Claude Code 입력창에 아래 하나만 붙여 넣으면 준비 코드(5장)부터 병렬 루프(3장)까지 이어서 돈다.
- 정해지지 않은 항목("결정 필요")은 이 문서의 초안 값으로 돈다: 레인 8개, 리뷰 2~3관점, 최대 3바퀴, 수정 브랜치 로컬 커밋 허용, 관리자 화면 레인 표시는 이번에 하지 않음.
- 준비 코드가 이미 `dev`에 있으면 1단계는 건너뛴다.
- 결과는 로컬 브랜치로만 남는다. 푸시·PR·병합은 사람이 보고 나서 한다.

```
워크플로로 돌려줘. plan/spec/parallel_feature_check_v1.md 를 기준으로 아래를 처음부터 끝까지 한 번에 진행해.
이번 실행은 에이전트 40개까지 써도 된다. 이 프롬프트가 아래 범위의 파일 수정과 로컬 커밋을 허락한다 (적용해줘).

[0 준비]
- origin/dev 를 받고, 로컬 Supabase가 켜져 있는지 확인한다. 꺼져 있으면 멈추고 알려줘.
- dev/server/.env.e2e 가 없으면 멈추고 알려줘 (키는 내가 넣는다).

[1 준비 코드 — 문서 5장 1·2·4번]
- dev/server/scripts/harness.mjs 에 --lane 옵션이 이미 있으면 이 단계는 건너뛴다.
- 없으면 최신 dev에서 feat/server-harness-lanes 브랜치(새 worktree)를 만들고:
  2장 레인 표를 dev/server/scripts/harness_lanes.mjs 로 옮기고, harness.mjs 에 --lane 옵션을 넣고, 단위 테스트를 추가한다.
  어느 레인에도 안 들어간 테스트 파일은 "공통"으로 두고 목록을 남긴다.
- 서버 단위 테스트 전체가 통과하면 그 브랜치에 로컬 커밋한다. 이후 단계의 기준 브랜치는 이 브랜치다 (없으면 dev).

[2 점검] 기준 브랜치로 3010 서버(.env.e2e)를 켜고, 레인 8개를 동시에 harness --lane <레인> 으로 돌린다. 고치지 않는다.

[3 리뷰] 레인마다 정확성·반대 입장 2관점, 계정·관리자·카드일기 레인은 보안 관점을 더한다.
지적은 파일:줄 + 실패 시나리오로 적고, 지적마다 검증 에이전트가 반박해 보고 살아남은 것만 넘긴다.

[4 수정] 실패했거나 검증된 지적이 있는 레인만, 기준 브랜치에서 만든 각자 worktree와 fix/<레인>-check-loop 브랜치에서 고친다.
레인 단위 테스트를 다시 돌려 통과하면 그 브랜치에 로컬 커밋한다. 공통 파일(app.js, admin_router.js 등)을 고쳐야 하면 그 레인은 멈추고 보고에 남긴다.

[5 통합] local/check-loop-<오늘 날짜> 브랜치를 기준 브랜치에서 만들어 레인 브랜치를 모두 합친다. 충돌이 나면 멈추고 충돌 파일을 보고한다.
3010 서버를 이 브랜치로 다시 켜고 하네스 6개 전체를 돈다. 실패하면 실패를 레인에 다시 배정해 4부터 반복한다. 최대 3바퀴.

[6 마무리]
- 전부 통과하면 하네스를 --upload 로 한 번 더 돌려 공유 DB에 요약을 올린다. 통과 못 하면 올리지 않는다.
- 레인별 표(점검 결과, 검증된 지적, 고친 파일, 남은 문제)와 만든 브랜치 이름 목록으로 보고한다.

[지킬 것] 로컬 Supabase에서만 점검한다. 배포 DB에 테스트 계정을 만들지 않는다. main·dev에 커밋·푸시하지 않는다.
푸시·PR·병합·브랜치 삭제는 하지 않는다. 좌표·키·토큰을 결과와 보고에 남기지 않는다. 기존 미커밋 변경이 있는 폴더는 건드리지 않는다.
```

**따로: 다른 모델 의견 받기 (insane-review, 설치 후 필요할 때)**

```
/insane-review dev/server/src/agents/mission 미션 3종(퀴즈·포즈 촬영·게임) 판정과 도장 지급 흐름에서 버그와 빠진 예외를 검토해줘
```

- 코드가 ChatGPT로 나가므로 위 한 번에 돌리기에는 넣지 않는다. 대상 폴더를 바꿀 때마다 사람이 확인한다.

## 결정 필요

- 레인 나누기: 2장의 8개로 할지, 더 묶을지 (예: 방·일행 + 게임).
- 리뷰 관점: 기본 2개(정확성, 반대 입장)로 할지, 보안까지 3개로 할지.
- insane-review 사용 여부와 대상 레인 (코드 외부 전송 동의 포함).
- 최대 바퀴 수 (초안 3).
- 수정 에이전트의 로컬 커밋 허용 여부 (통합 단계에서 합치려면 필요).
- 관리자 화면 레인별 표시(5장 3번)를 이번에 넣을지.

## 출처

- `dev/server/scripts/harness.mjs` (RUNNERS, checkFeatures, localhost 검사)
- `dev/server/scripts/e2e_full_flow.mjs` (step 호출부, 미션 3종 반복)
- `dev/server/src/agents/` 폴더 목록, `dev/server/test/` 파일 목록 (2026-12-04 `dev` 기준)
- `dev/server/src/admin/check_results.js`
- https://github.com/fivetaku/gptaku_plugins 의 `plugins/insane-review/README.ko.md` (설치·동작 방식)
- `CLAUDE.md` "저장소 작업", `git-convention.md`
