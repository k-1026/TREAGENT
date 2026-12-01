# 푸시 전 확인 스크립트 (dev/git_workflow.md 5번)
# 사용: powershell -ExecutionPolicy Bypass -File scripts\pre_pr_check.ps1 [-Repo <작업 폴더 경로>]
# 문제가 있으면 경고를 출력하고 마지막에 실패 코드(1)로 끝난다.

param(
  [string]$Repo = (Get-Location).Path,
  [string]$Owner = 'k-1026/TREAGENT'
)

$ErrorActionPreference = 'Continue'
$problems = 0
function Warn($msg) { Write-Host "[경고] $msg" -ForegroundColor Yellow; $script:problems++ }
function Ok($msg) { Write-Host "[확인] $msg" -ForegroundColor Green }

Push-Location $Repo
try {
  git rev-parse --is-inside-work-tree | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Host "[오류] git 작업 폴더가 아닙니다: $Repo" -ForegroundColor Red; exit 1 }

  # 1. 브랜치 확인
  $branch = (git branch --show-current).Trim()
  if (-not $branch) { Warn '브랜치가 아닌 상태입니다 (detached HEAD).' }
  elseif ($branch -in @('dev', 'main')) { Warn "$branch 에서 직접 작업하고 있습니다. 새 브랜치를 만드세요." }
  else { Ok "브랜치: $branch" }

  # 2. 이 브랜치의 PR이 이미 병합됐는지 확인
  if ($branch -and $branch -notin @('dev', 'main')) {
    $prJson = gh pr list --repo $Owner --head $branch --state all --json number,state --jq '.' 2>$null
    if ($prJson -and $prJson -ne '[]') {
      $prs = $prJson | ConvertFrom-Json
      $merged = $prs | Where-Object { $_.state -eq 'MERGED' }
      if ($merged) { Warn "이 브랜치의 PR #$(($merged | Select-Object -Last 1).number) 은 이미 병합됐습니다. 새 브랜치를 만드세요." }
      else { Ok ("PR 상태: " + (($prs | ForEach-Object { "#$($_.number) $($_.state)" }) -join ', ')) }
    } else { Ok 'PR 없음 (새 브랜치로 보입니다)' }
  }

  # 3. dev 최신과 차이
  git fetch origin dev -q 2>$null
  Write-Host ''
  $ahead = (git rev-list --count origin/dev..HEAD).Trim()
  $behind = (git rev-list --count HEAD..origin/dev).Trim()
  Write-Host "--- 이 브랜치의 변경 (dev에 없는 커밋 $ahead 개)" -ForegroundColor Cyan
  if ([int]$ahead -gt 0) { git diff --stat origin/dev...HEAD | Select-Object -Last 15 } else { Write-Host '  (없음: 주제가 dev에 이미 들어 있거나 아직 커밋이 없습니다)' }
  if ([int]$behind -gt 0) { Write-Host "  참고: dev가 이 브랜치보다 $behind 개 커밋 앞서 있습니다. 새 브랜치를 dev에서 다시 만드는 것을 권장합니다." -ForegroundColor DarkYellow }
  Write-Host ''

  # 4. 임시 코드가 섞였는지 확인
  $changed = @(git status --porcelain | ForEach-Object { $_.Substring(3) })
  $forbidden = @(
    'dev/app/src/lib/dev_mock_server.ts',
    'dev/app/src/app/dev_index.tsx',
    'dev/app/.env'
  )
  foreach ($f in $forbidden) {
    if ($changed -contains $f) { Warn "임시 파일이 변경 목록에 있습니다: $f (커밋하지 마세요)" }
  }
  foreach ($f in $changed) {
    $full = Join-Path $Repo $f
    if ((Test-Path $full) -and ($f -match '\.(tsx?|json)$')) {
      $hit = Select-String -Path $full -Pattern 'EXPO_PUBLIC_DEV_SKIP_AUTH|TEMP preview stub|dev_mock_server' -SimpleMatch:$false -ErrorAction SilentlyContinue
      if ($hit) { Warn "임시 코드가 들어 있습니다: $f" }
    }
  }
  # 커밋 예정(스테이지된) 파일도 같은 검사
  $staged = @(git diff --cached --name-only)
  foreach ($f in $staged) {
    if ($forbidden -contains $f) { Warn "스테이지된 임시 파일: $f" }
  }
  if ($problems -eq 0) { Ok '임시 코드 없음' }

  # 5. 타입 검사 (dev/app 에 node_modules가 있을 때만)
  $appDir = Join-Path $Repo 'dev/app'
  $tsc = Join-Path $appDir 'node_modules/typescript/bin/tsc'
  if (Test-Path "$tsc") {
    Write-Host '--- 타입 검사' -ForegroundColor Cyan
    Push-Location $appDir
    $out = & node "node_modules/typescript/bin/tsc" --noEmit -p . 2>&1
    Pop-Location
    $errs = @($out | Where-Object { $_ -match 'error TS' })
    if ($errs.Count -gt 0) { Warn ("타입 오류 $($errs.Count)개 (처음 5개): " + (($errs | Select-Object -First 5) -join ' | ')) }
    else { Ok '타입 검사 통과' }
  } else {
    Warn 'dev/app/node_modules 가 없어서 타입 검사를 건너뜁니다 (npm install 또는 설치본 연결 필요).'
  }
}
finally {
  Pop-Location
}

Write-Host ''
if ($problems -eq 0) { Write-Host '모두 통과했습니다. PR을 열어도 됩니다.' -ForegroundColor Green; exit 0 }
else { Write-Host "경고 $problems 개. 위 내용을 확인한 뒤 진행하세요." -ForegroundColor Yellow; exit 1 }
