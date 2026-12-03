# Issue tracker: GitHub

이 저장소의 이슈와 명세는 GitHub Issues(`k-1026/TREAGENT`)에서 관리합니다. 모든 작업은 `gh` CLI로 합니다.

## 팀 규칙 (아래 내용보다 우선)

- 이슈를 자동으로 만들지 않습니다. 사용자가 명시적으로 요청한 경우에만 만듭니다.
- 스킬이 "publish to the issue tracker"를 지시해도, 요청이 없었으면 초안만 보여 줍니다.
- 이슈 본문은 `.github/ISSUE_TEMPLATE/task.md` 양식을 확인하고 씁니다.
- 브랜치·커밋·PR은 `git-convention.md`를 따릅니다.

## 명령

- 생성: `gh issue create --title "..." --body "..."` (여러 줄 본문은 heredoc)
- 읽기: `gh issue view <number> --json number,title,body,labels,comments`
- 목록: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` (필요하면 `--label`, `--state` 추가)
- 하위 이슈: `gh issue create --parent <parent> ...` 또는 `gh issue edit <parent> --add-sub-issue <child>` (`gh` 2.94 이상). 구버전은 `gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>`. 하위 이슈를 쓸 수 없으면 본문 맨 위에 `Part of #<parent>`를 적습니다.
- 선행 관계: `gh issue create --blocked-by <n>,<n> ...` 또는 `gh issue edit <child> --add-blocked-by <blocker>` (`gh` 2.94 이상). 구버전은 `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>` (id는 `gh api repos/<owner>/<repo>/issues/<n> --jq .id`). 쓸 수 없으면 본문 맨 위에 `Blocked by: #<n>`을 적습니다.
- 열린 선행 이슈 수: `gh api repos/<owner>/<repo>/issues/<n> --jq .issue_dependencies_summary.blocked_by`
- 댓글: `gh issue comment <number> --body "..."`
- 라벨: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- 닫기: `gh issue comment`로 설명을 남긴 뒤 `gh issue close <number>`
- 이슈와 PR은 번호를 함께 씁니다. `#42`는 `gh pr view 42`로 먼저 확인하고, 아니면 `gh issue view 42`를 씁니다.
- 다른 저장소(`mattpocock/skills` 포함)에는 이슈를 만들지 않습니다.

## Pull requests as a triage surface

**PRs as a request surface: no.** (외부 PR도 요청으로 다루려면 `yes`로 바꿉니다. `/triage`가 읽는 값입니다.)

## When a skill says "publish to the issue tracker"

위 팀 규칙을 확인한 뒤 GitHub 이슈를 만듭니다.

## When a skill says "fetch the relevant ticket"

위 "읽기" 명령을 씁니다.

## Wayfinding operations

`/wayfinder`가 씁니다. 지도(map)는 이슈 1개, 티켓은 그 하위 이슈입니다. 생성은 위 팀 규칙을 따릅니다.

- 지도: `wayfinder:map` 라벨을 붙인 이슈. 본문에 Notes / Decisions-so-far / Fog를 둡니다.
- 티켓: 지도의 하위 이슈. 라벨은 `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). 맡으면 담당자를 지정합니다. 하위 이슈를 쓸 수 없으면 지도 본문의 할 일 목록에 넣고, 티켓 본문 맨 위에 `Part of #<map>`을 적습니다.
- 다음 티켓: `gh api --paginate repos/{owner}/{repo}/issues/<map>/sub_issues --jq '.[] | select(.state == "open" and (.assignees | length) == 0 and .issue_dependencies_summary.blocked_by == 0) | "#\(.number) \(.title)"'` 결과의 첫 번째
- 맡기: `gh issue edit <n> --add-assignee @me` (첫 쓰기 작업)
- 해결: `gh issue comment <n> --body "<답>"` → `gh issue close <n>` → 지도의 Decisions-so-far에 요약과 링크 추가

## 출처

- `CLAUDE.md` "저장소 작업"
- `setup-matt-pocock-skills`의 `issue-tracker-github.md` 양식 (mattpocock/skills)
