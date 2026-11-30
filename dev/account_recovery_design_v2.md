# 계정 찾기·비밀번호 변경 설계 v2

> 메일 링크 방식과 닉네임으로 아이디 찾기는 [account_recovery_design_v3.md](account_recovery_design_v3.md)로 대체했습니다.

## v1에서 바뀐 것

- 비밀번호 찾기를 **코드**에서 **메일 링크**로 바꿉니다.
- 이유: 2026-06-03 이후에 만든 무료 프로젝트는 Supabase 내장 메일을 쓰면 메일 템플릿을 수정할 수 없습니다 (Supabase 공지). 우리 프로젝트는 2026-11-13에 만들었습니다.
- 아이디 찾기와 내 정보의 비밀번호 변경은 v1과 같습니다 ([account_recovery_design_v1.md](account_recovery_design_v1.md)).

## 비밀번호 찾기

```
/forgot_password 이메일 입력 → 메일 받기 → 메일의 링크
→ /forgot_password 새 비밀번호 입력 → 홈
```

| 단계 | 처리 | 파일 |
|---|---|---|
| 메일 보내기 | `resetPasswordForEmail(email, { redirectTo })` | `app/src/app/forgot_password.tsx` |
| 링크 읽기 | 앱이 켜질 때 주소의 `#` 뒤를 한 번 읽고 주소창에서 지움 | `app/src/lib/recovery_link.ts`, `recovery_hash.ts` |
| 본인 확인 | `setSession` | `forgot_password.tsx` |
| 저장 | `updateUser` | `forgot_password.tsx` |
| 이동 | 링크가 웹 첫 주소로 와도 비밀번호 찾기로 옮김 | `app/src/app/_layout.tsx` |

- 링크가 열릴 주소: 웹에서 요청하면 그 웹 주소, 폰 앱에서 요청하면 `https://treagent-web.vercel.app/forgot_password`.
- 폰에서는 링크가 브라우저에서 열립니다. 바꾼 뒤 앱에서 로그인합니다.
- 새 비밀번호 화면에는 어느 계정인지 이메일을 적습니다.
- 만료됐거나 이미 쓴 링크는 다시 받으라고 안내합니다 (비밀번호 찾기 주소로 온 경우).
- 링크를 확인한 뒤 창을 닫으면 옛 비밀번호 그대로 로그인이 남을 수 있습니다.

## Supabase 대시보드 설정 (사람이 직접)

- Authentication → URL Configuration의 Redirect URLs에 아래를 둡니다. 없으면 링크가 Site URL로 열립니다.

```
https://treagent-web.vercel.app/**
http://localhost:8085/**
```

- 두 번째 줄은 로컬 시험용입니다. 포트는 시험하는 주소에 맞춥니다.
- Reset password 메일 템플릿은 기본값(링크)을 그대로 씁니다.

## 알려진 한계

- 내장 메일은 팀원 주소에만, 시간당 2통입니다 (Supabase 문서, 2026-11-30 확인).
- 링크는 한 번만 쓸 수 있습니다. 메일 보안 검사가 먼저 열면 만료될 수 있습니다 (Supabase 문서).
- 주소에 인증값이 있으면 로그인 처리되는 방식이라, 남이 만든 링크를 열면 그 계정으로 로그인될 수 있습니다. 화면의 이메일을 확인합니다.
- 배포 주소에서는 `main`에 올라간 뒤에 동작합니다.

## 결정 필요

- 외부 메일 서버(SMTP)를 연결할지와 무료 한도 `[확인 필요]`.
- 폰 앱으로 바로 돌아오는 주소(`treagent://`).

## 출처

- `dev/app/src/app/forgot_password.tsx`, `dev/app/src/lib/recovery_link.ts`, `dev/app/vercel.json`
- https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/auth/auth-email-templates
