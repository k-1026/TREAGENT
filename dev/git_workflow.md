# 개발 브랜치와 PR 작업 순서

PR이 꼬이지 않게 하는 규칙입니다. 푸시 전에 `scripts/pre_pr_check.ps1`로 확인합니다.

## 1. 작업은 항상 최신 dev에서 새로 시작

```powershell
git fetch origin dev
git worktree add -b feat/<영역>-<주제> <작업 폴더> origin/dev
```

- 병합된 브랜치에는 다시 커밋하지 않습니다. 병합 뒤의 커밋은 squash 병합 때문에 dev와 달라 보이고, 새 PR이 꼬입니다.
- 브랜치 이름은 PR 하나에 하나씩 붙입니다.

## 2. PR 하나에 주제 하나, 빨리 병합

- 주제가 끝나면 바로 PR을 열고, 확인이 끝나면 병합합니다.
- 여러 주제를 한 브랜치에 쌓지 않습니다.
- 충돌이 나면 **최신 dev의 결정을 따릅니다.** 옛 브랜치 내용을 살리려고 최근 결정을 되돌리지 않습니다.

## 3. 임시 코드는 커밋하지 않음

커밋 대상이 아닌 것 (미리보기·로컬 전용):

- `dev/app/src/lib/dev_mock_server.ts` (가상 데이터)
- `dev/app/src/app/dev_index.tsx` (개발용 화면 목록)
- `dev/app/.env` (로그인 우회 설정 포함, Git 무시 대상)
- `EXPO_PUBLIC_DEV_SKIP_AUTH`가 들어간 `_layout.tsx` 변경
- `TEMP preview stub`이 들어간 파일 (예: 임시로 바꾼 `live_mission.tsx`)
- 작업 폴더의 `node_modules` 연결(junction)

`scripts/pre_pr_check.ps1`가 이런 파일이 섞였는지 알려 줍니다.

## 4. 작업 폴더는 브랜치당 하나, 끝나면 정리

- 공유 `node_modules` 연결을 쓰지 않습니다. 작업 폴더마다 자기 설치본을 씁니다.
- 병합이 끝나면 작업 폴더와 로컬 브랜치를 지웁니다.

```powershell
git worktree remove <작업 폴더>
git branch -d feat/<영역>-<주제>
```

## 5. 푸시 전 확인 (스크립트가 자동으로 함)

1. `gh pr view`로 이 브랜치의 PR이 **병합됐는지** 확인합니다. 병합됐다면 새 브랜치를 만듭니다.
2. `git diff origin/dev --stat`으로 dev와 차이가 주제에 맞는지 봅니다.
3. 임시 코드가 섞였는지 봅니다 (3번 목록).
4. 타입 검사 (`tsc --noEmit`)를 돌립니다.

## 6. 커밋과 PR 형식

- 커밋 제목: `<타입>/<영역>: <내용>` (예: `feat/개발부분: ...`)
- PR 본문은 `.github/pull_request_template.md`를 따릅니다.
- 실행하지 않은 검증은 `미확인`으로 적습니다.
