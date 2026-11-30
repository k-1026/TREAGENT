# 계정 찾기·비밀번호 변경 설계 v1

> 비밀번호 찾기(코드 방식)와 메일 템플릿 설정은 [account_recovery_design_v2.md](account_recovery_design_v2.md)로 대체했습니다.

## 목적

- 로그인하지 못하는 사용자가 아이디(이메일)를 확인하고 비밀번호를 다시 설정합니다.
- 로그인한 사용자가 내 정보에서 비밀번호를 바꿉니다.
- 하지 않는 것: 휴대폰 인증, 소셜 로그인, 비밀번호 규칙 변경 (8자 이상 유지).

## 배경

- 2026-11-30 기록: 재설정 메일의 링크를 누르면 로그인 처리 뒤 웹 첫 주소로 이동했고, 앱에 새 비밀번호 화면이 없었습니다 (Supabase auth 로그).
- 앱은 메일 링크의 인증값을 읽지 않습니다 (`dev/app/src/lib/supabase.ts`의 `detectSessionInUrl: false`).

## 화면

| 화면 | 흐름 | 파일 |
|---|---|---|
| 로그인 | 아이디 찾기·비밀번호 찾기 링크 | `app/src/app/login.tsx` |
| 아이디 찾기 `/find_id` | 닉네임 → 가린 이메일 | `app/src/app/find_id.tsx` |
| 비밀번호 찾기 `/forgot_password` | 이메일 → 코드 받기 → 코드·새 비밀번호 → 홈 | `app/src/app/forgot_password.tsx` |
| 내 정보 | 비밀번호 변경 팝업: 현재·새·확인 | `app/src/components/password_form.tsx` |

## 서버 `POST /account/find-id`

- 본문 `{ nickname }`. 응답: `{ maskedEmail }`, 404 `NOT_FOUND`, 400 `INVALID_INPUT`, 429 `TOO_MANY_ATTEMPTS`.
- 로그인 검사 없이 엽니다. 접속 위치별 10분 5회, 전체 10분 100회 (임시 값 `[확인 필요]`).
- 이메일은 앞 두 글자만 보여 줍니다 (이름 부분이 두 글자 이하면 한 글자).
- 닉네임·이메일은 로그에 남기지 않습니다.
- 횟수 기록은 서버 메모리에 있어 서버를 다시 켜면 초기화됩니다.

## 비밀번호 처리

- 찾기: `resetPasswordForEmail` → `verifyOtp(type: 'recovery')` → `updateUser`.
- `_layout.tsx`는 `/forgot_password`에서 자동 이동과 프로필 로딩 대기를 하지 않습니다.
- 코드 확인 뒤 저장이 실패하면 화면에 남아 다시 시도합니다. "로그인으로 돌아가기"를 누르면 로그아웃합니다.
- 코드 확인 뒤 앱을 닫으면 옛 비밀번호 그대로 로그인이 남을 수 있습니다.
- 변경: 현재 비밀번호로 `signInWithPassword` 확인 → `updateUser`.

## 비교한 방식

| 항목 | 선택 | 제외 |
|---|---|---|
| 비밀번호 찾기 | 메일의 6자리 코드 | 메일 링크: 복귀 주소와 웹 처리가 필요 |
| 아이디 찾기 | 닉네임 + 서버 조회 | 안내만: 찾아 주지 못함 / 앱의 DB 직접 조회: 개발 절대 규칙 2 위반 |

## Supabase 대시보드 설정 (사람이 직접)

1. Authentication의 Reset Password 메일 템플릿에서 링크를 빼고 코드를 넣습니다.

```html
<h2>비밀번호 재설정</h2>
<p>앱에 아래 코드를 입력해 주세요.</p>
<p>{{ .Token }}</p>
```

2. 메일 코드 길이를 확인합니다 (화면 안내는 6자리 기준, 입력칸은 10자리까지).
3. 팀 밖 주소로 보내려면 외부 메일 서버(SMTP)를 연결합니다. 내장 메일은 팀원 주소에만, 시간당 2통입니다 (Supabase 문서, 2026-11-30 확인).

## 결정 필요

- 아이디 찾기 횟수 제한 값.
- 외부 메일 서버와 무료 한도 `[확인 필요]`.
- 내장 메일 상태에서 템플릿을 고칠 수 있는지 `[확인 필요]`.
- Railway에서 접속 위치(`X-Forwarded-For`)가 기대대로 오는지 `[확인 필요]`.
- 서버의 DB 접속 계정이 `auth.users`를 읽을 수 있는지 `[확인 필요]`.

## 출처

- `dev/app/src/lib/supabase.ts`, `dev/app/src/app/_layout.tsx`
- `dev/server/src/routes/account.js`, `dev/server/src/auth/rate_limiter.js`
- `dev/supabase/migrations/create_profiles.sql`
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/auth/passwords
- Supabase 프로젝트 auth 로그 (2026-11-30 조회)
